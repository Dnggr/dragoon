// Dragoon room server (Phase 3). One authoritative sim per room (the same pure step() the browser runs in Practice), 20 ticks per
// second, a snapshot to every player each tick. Plain Node + `ws`. No database, no login: a room lives in memory until its last
// player leaves. Run: `npm start` (PORT from the environment, default 8080). Protocol: docs/ARCHITECTURE.md, format: public/shared/snap.js.
import http from 'node:http';
import { randomInt } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { createState, addDragon, step, startZone, startObjective, SKILLS, TICK_MS } from '../public/shared/sim.js';
import { MAP } from '../public/shared/map.js';
import { topUp } from '../public/shared/loot.js';
import { encode, packPickup } from '../public/shared/snap.js';
import { DEFAULT_LOOK } from '../public/looks.js';

const MAX_PLAYERS = 4;          // per room (PROPOSED, ARCHITECTURE said 2 to 4)
const MAX_ROOMS = 20;           // per server: the free host is small
const MAX_MSG = 1024;           // bytes a client message may have (an input is about 120)
const MAX_RATE = 100;           // messages per second per client (an input is 20 per second), more = dropped
const SNAP_EVERY = 1;           // a snapshot every N ticks (1 = 20 per second). The client interpolates whatever spacing it gets
const IDLE_MS = 2000;           // a client silent this long (a background tab, a stalled phone) gets a neutral input: heading kept, triggers released
const IDLE = { fire: false, cast: false, skill: false };
const MAX_BUFFER = 1_000_000;   // bytes waiting to be sent to one client: more means it cannot keep up, so it is cut off (a delta stream cannot skip a snapshot)
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no I, O, 0, 1: a code is read aloud and typed

const text = (v, max, fallback) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max) : '') || fallback;
const num = (v, lim) => (Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : undefined);
const matches = (re, v) => typeof v === 'string' && re.test(v);     // RegExp.test(undefined) would test the text "undefined"
const ID24 = /^[a-z0-9_-]{1,24}$/, HEX = /^#[0-9a-fA-F]{6}$/;

// Name, color, look and skill come from the client, so each is forced into a safe shape: the color ends up in CSS and canvas on every other
// player's screen, so only a plain #rrggbb passes. Look ids are checked for shape only (the sprite manifest lives with the client).
function profile(m) {
  const look = Object.fromEntries(Object.entries(DEFAULT_LOOK).map(([k, d]) => [k, matches(ID24, m.look?.[k]) ? m.look[k] : d]));
  return { name: text(m.name, 12, 'Player'), color: matches(HEX, m.color) ? m.color : '#e8453c', look, skill: SKILLS.includes(m.skill) ? m.skill : 'boost' };
}

// One input = the object the sim takes: only known fields, finite numbers inside sane limits, booleans only when really true.
const cleanInput = (m) => ({ angle: num(m.angle, 10), aim: num(m.aim, 10), aimX: num(m.aimX, 1000), aimY: num(m.aimY, 1000), fire: m.fire === true, cast: m.cast === true, skill: m.skill === true });

// The world of one room for one tick: loot topped up, the sim stepped, bullets numbered, the tick's events kept for the next snapshot.
// `room` = { state, known, events, score, bid, pid } (startMatch makes them). Exported with snapshotOf for tools/measure-snap.mjs and the tests.
export function advance(room, inputs) {
  const s = room.state;
  topUp(s);
  step(s, inputs);
  for (const b of s.bullets) b.id ??= ++room.bid;          // a bullet has no id in the sim, the client needs one to slide it between snapshots
  room.events.push(...s.events);
}

// What changed since the last snapshot, as the wire message (public/shared/snap.js): the pickup delta, the score when it changed, the events so far.
export function snapshotOf(room) {
  const s = room.state, live = new Set(s.pickups), adds = [], gone = [];
  for (const p of s.pickups) if (!room.known.has(p)) { const id = ++room.pid; room.known.set(p, id); adds.push(packPickup(p, id)); }
  for (const [p, id] of room.known) if (!live.has(p)) { gone.push(id); room.known.delete(p); }
  const score = JSON.stringify(s.score), msg = encode(s, { adds, gone, events: room.events, score: score === room.score ? undefined : s.score });
  room.score = score;
  room.events = [];
  return msg;
}

export function startServer({ port = 8080, allowedOrigins = process.env.ALLOWED_ORIGINS } = {}) {
  const rooms = new Map();                       // code -> room
  const allow = allowedOrigins ? allowedOrigins.split(',').map((o) => o.trim()) : null;
  let nextId = 0;

  const server = http.createServer((req, res) => {       // /health is for the host's health check and for the client's wake-up ping
    res.writeHead(req.url === '/health' ? 200 : 404, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' });
    res.end(req.url === '/health' ? 'ok' : 'Dragoon server');
  });
  const wss = new WebSocketServer({ server, maxPayload: MAX_MSG });

  const send = (c, obj) => { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(obj)); };
  function broadcast(room, obj) {
    const data = JSON.stringify(obj);
    for (const c of room.clients.values()) {
      if (c.ws.readyState !== 1) continue;
      c.ws.send(data);
      if (c.ws.bufferedAmount > MAX_BUFFER) c.ws.terminate();
    }
  }
  const lobby = (room) => broadcast(room, { t: 'lobby', room: room.code, host: room.host, started: !!room.state,
    players: [...room.clients.values()].map((c) => ({ id: c.id, name: c.name, color: c.color, look: c.look, skill: c.skill })) });

  function newCode() {
    for (;;) {
      const code = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
      if (!rooms.has(code)) return code;
    }
  }

  function enter(room, c) {
    room.clients.set(c.id, c);
    c.room = room;
    send(c, { t: 'joined', id: c.id, room: room.code });
    lobby(room);
    if (room.state) {                            // a match is running: spawn right away and hand over the pickups the others already have
      c.spawn = true;
      send(c, { t: 'start', pa: [...room.known].map(([p, id]) => packPickup(p, id)) });
    }
  }

  function leave(c) {
    const room = c.room;
    if (!room) return;
    c.room = null;
    room.clients.delete(c.id);
    if (room.state) delete room.state.dragons[c.id];
    if (!room.clients.size) { rooms.delete(room.code); return; }
    if (room.host === c.id) room.host = room.clients.keys().next().value;
    lobby(room);
  }

  function startMatch(room, battle) {
    const s = room.state = createState(MAP.w, MAP.h, MAP.walls);
    if (battle) { startZone(s); startObjective(s); }
    topUp(s);
    Object.assign(room, { known: new Map(), events: [], score: '', bid: 0, pid: 0 });   // known: pickup object -> wire id, what the clients have now
    for (const c of room.clients.values()) c.spawn = true;
    lobby(room);
    broadcast(room, { t: 'start', pa: [] });                // the first snapshot carries every pickup as an add
  }

  function onMessage(c, raw) {
    const now = Date.now();
    if (now - c.since >= 1000) { c.since = now; c.count = 0; }
    if (++c.count > MAX_RATE) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'create' && !c.room) {
      if (rooms.size >= MAX_ROOMS) return send(c, { t: 'error', msg: 'The server is full, try again in a minute' });
      Object.assign(c, profile(m));
      const room = { code: newCode(), host: c.id, clients: new Map(), state: null };
      rooms.set(room.code, room);
      enter(room, c);
    } else if (m.t === 'join' && !c.room) {
      const room = rooms.get(text(m.room, 6, '').toUpperCase());
      if (!room) return send(c, { t: 'error', msg: 'Room not found' });
      if (room.clients.size >= MAX_PLAYERS) return send(c, { t: 'error', msg: 'Room is full' });
      Object.assign(c, profile(m));
      enter(room, c);
    } else if (!c.room) return;
    else if (m.t === 'start' && c.room.host === c.id && !c.room.state) startMatch(c.room, m.battle !== false);
    else if (m.t === 'input') { c.input = cleanInput(m); c.last = now; }
    else if (m.t === 'respawn' && c.room.state?.dragons[c.id]?.alive === false) c.spawn = true;
    else if (m.t === 'leave') leave(c);
  }

  wss.on('connection', (ws, req) => {
    const origin = req.headers.origin;
    if (allow && origin && !allow.includes(origin)) return ws.close(1008, 'origin not allowed');
    const c = { id: `p${++nextId}`, ws, room: null, input: {}, last: Date.now(), spawn: false, since: 0, count: 0 };
    ws.live = true;
    ws.on('pong', () => { ws.live = true; });
    ws.on('message', (raw) => {
      try { onMessage(c, raw.toString()); } catch (err) { console.error('message handler failed:', err); }   // one bad client must not take the server down
    });
    ws.on('close', () => leave(c));
    ws.on('error', () => ws.terminate());
  });

  // One tick of one room: spawn the ones who asked to, run the world, then send a snapshot when one is due.
  function tickRoom(room) {
    const s = room.state, now = Date.now();
    for (const c of room.clients.values()) if (c.spawn && addDragon(s, c.id, c.name, c.color, c.look, c.skill)) c.spawn = false;
    advance(room, Object.fromEntries([...room.clients.values()].map((c) => [c.id, now - c.last > IDLE_MS ? IDLE : c.input])));
    if (s.tick % SNAP_EVERY === 0) broadcast(room, snapshotOf(room));
  }

  // ponytail: one setTimeout chain for all rooms, aimed at the next tick time so the rate does not drift; after a long stall it skips ahead instead of racing to catch up
  let next = performance.now(), timer;
  function loop() {
    let n = 0;
    while (performance.now() >= next && n++ < 3) {
      for (const room of rooms.values()) if (room.state) tickRoom(room);
      next += TICK_MS;
    }
    if (performance.now() >= next) next = performance.now() + TICK_MS;
    timer = setTimeout(loop, Math.max(0, next - performance.now()));
  }
  loop();

  const beat = setInterval(() => {              // drop connections that stopped answering (a closed laptop, a lost network), also ones that never joined a room
    for (const ws of wss.clients) {
      if (!ws.live) { ws.terminate(); continue; }
      ws.live = false;
      ws.ping();
    }
  }, 30_000);

  return new Promise((resolve) => server.listen(port, () => resolve({
    port: server.address().port, rooms, wss,
    close() { clearTimeout(timer); clearInterval(beat); for (const ws of wss.clients) ws.terminate(); wss.close(); return new Promise((r) => server.close(r)); },
  })));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { port } = await startServer({ port: Number(process.env.PORT) || 8080 });
  console.log(`Dragoon server on port ${port}`);
}

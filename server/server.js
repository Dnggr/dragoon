import http from 'node:http';
import { readFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { createState, addDragon, step, startZone, startObjective, setTeams, TICK_MS } from '../public/shared/sim.js';
import { newBot, botInput, BOT_NAMES, BOT_COLORS } from '../public/shared/bot.js';
import { pickMap } from '../public/shared/map.js';
import { topUp } from '../public/shared/loot.js';
import { encode, packPickup } from '../public/shared/snap.js';
import { DEFAULT_LOOK } from '../public/looks.js';

const MAX_PLAYERS = 4;
const HOTPOT = 'HOTPOT';
const TEAM_ROOM = 'TEAMDM';
const HOTPOT_SIZE = 8;
const COOP_BOTS_MAX = 9;
const HOTPOT_MAX = 12;
const BOT_RESPAWN = 100;
const BOT_LEVEL = ['easy', 'medium', 'hard'];
const MAX_ROOMS = 20;
const MAX_MSG = 1024;
const MAX_RATE = 100;
const SNAP_EVERY = 1;
const IDLE_MS = 2000;
const IDLE = { fire: false, cast: false, skill: false };
const MAX_BUFFER = 1_000_000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const text = (v, max, fallback) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max) : '') || fallback;
const num = (v, lim) => (Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : undefined);
const matches = (re, v) => typeof v === 'string' && re.test(v);
const ID24 = /^[a-z0-9_-]{1,24}$/, HEX = /^#[0-9a-fA-F]{6}$/;

const normOrigin = (o) => o.trim().replace(/\/+$/, '').toLowerCase();
const originRule = (o) => new RegExp('^' + o.replace(/[.+?^$()|{}\[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]*') + '$');

const KINDS = { skin: 'skins', gun: 'guns', bullet: 'bullets', missile: 'missiles' };
let manifest = {};
try { manifest = JSON.parse(readFileSync(new URL('../public/assets/sprites/manifest.json', import.meta.url), 'utf8')); } catch { }
const botLook = () => Object.fromEntries(Object.entries(KINDS).map(([k, group]) => {
  const items = (manifest[group]?.items ?? []).filter((i) => matches(ID24, i.id));
  return [k, items.length ? items[randomInt(items.length)].id : DEFAULT_LOOK[k]];
}));

function profile(m) {
  const look = Object.fromEntries(Object.entries(DEFAULT_LOOK).map(([k, d]) => [k, matches(ID24, m.look?.[k]) ? m.look[k] : d]));
  return { name: text(m.name, 12, 'Player'), color: matches(HEX, m.color) ? m.color : '#e8453c', look };
}

const cleanInput = (m) => ({ angle: num(m.angle, 10), aim: num(m.aim, 10), aimX: num(m.aimX, 1000), aimY: num(m.aimY, 1000), fire: m.fire === true, cast: m.cast === true, skill: m.skill === true });

export function advance(room, inputs) {
  const s = room.state;
  topUp(s);
  step(s, inputs);
  for (const b of s.bullets) b.id ??= ++room.bid;
  room.events.push(...s.events);
}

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
  const rooms = new Map();
  const allow = allowedOrigins ? allowedOrigins.split(',').map(normOrigin).filter(Boolean).map(originRule) : null;
  const originOk = (origin) => !allow || !origin || allow.some((re) => re.test(normOrigin(origin)));
  let nextId = 0;

  const server = http.createServer((req, res) => {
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
    players: [...room.clients.values(), ...(room.bots ?? [])].map((c) => ({ id: c.id, name: c.name, color: c.color, look: c.look })) });

  function newCode() {
    for (;;) {
      const code = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
      if (!rooms.has(code)) return code;
    }
  }

  function enter(room, c) {
    room.clients.set(c.id, c);
    c.room = room;
    if (room.hotpot) balanceBots(room);
    if (room.mode === 'coop') room.state.teamOf[c.id] = 0;
    send(c, { t: 'joined', id: c.id, room: room.code });
    lobby(room);
    if (room.state) {
      c.spawn = true;
      room.score = '';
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
    if (room.hotpot) balanceBots(room);
    lobby(room);
  }

  function balanceBots(room) {
    const want = Math.max(0, HOTPOT_SIZE - room.clients.size);
    while (room.bots.length > want) {
      const s = room.state, n = [0, 0];
      for (const d of Object.values(s.dragons)) if (d.team !== undefined) n[d.team]++;
      const big = n[1] > n[0] ? 1 : 0, i = s.teams ? Math.max(0, room.bots.findLastIndex((b) => s.dragons[b.id]?.team === big)) : room.bots.length - 1;
      const id = room.bots.splice(i, 1)[0].id;
      delete s.dragons[id];
      delete s.score[id];
      if (s.teamOf) delete s.teamOf[id];
    }
    while (room.bots.length < want) {
      const slot = [...BOT_NAMES.keys()].find((i) => !room.bots.some((b) => b.slot === i)), level = BOT_LEVEL[slot % 3];
      room.bots.push({ id: `bot${slot}`, slot, level, name: BOT_NAMES[slot], color: BOT_COLORS[slot], look: botLook(), ai: newBot(level), wait: 0 });
    }
  }

  function startMatch(room, battle, mode) {
    const m = pickMap(), s = room.state = createState(m.w, m.h, m.walls, m.id);
    if (mode === 'teams') setTeams(s);
    room.mode = mode;
    if (mode === 'coop') {
      room.bots = [];
      const want = Math.min(COOP_BOTS_MAX, room.clients.size * 2 + 1);
      for (let slot = 0; slot < want; slot++) room.bots.push({ id: `bot${slot}`, slot, level: BOT_LEVEL[slot % 3], name: BOT_NAMES[slot], color: BOT_COLORS[slot], look: botLook(), ai: newBot(BOT_LEVEL[slot % 3]), wait: 0 });
      setTeams(s, Object.fromEntries([...[...room.clients.keys()].map((id) => [id, 0]), ...room.bots.map((b) => [b.id, 1])]));
    }
    if (battle) { startZone(s); startObjective(s); }
    topUp(s);
    Object.assign(room, { known: new Map(), events: [], score: '', bid: 0, pid: 0 });
    for (const c of room.clients.values()) c.spawn = true;
    lobby(room);
    broadcast(room, { t: 'start', pa: [] });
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
    } else if (m.t === 'hotpot' && !c.room) {
      Object.assign(c, profile(m));
      const code = m.mode === 'teams' ? TEAM_ROOM : HOTPOT;
      let room = rooms.get(code);
      if (!room) {
        if (rooms.size >= MAX_ROOMS) return send(c, { t: 'error', msg: 'The server is full, try again in a minute' });
        room = { code, host: null, clients: new Map(), state: null, hotpot: true, bots: [] };
        rooms.set(code, room);
        startMatch(room, true, m.mode === 'teams' ? 'teams' : undefined);
      }
      if (room.clients.size >= HOTPOT_MAX) return send(c, { t: 'error', msg: `${code === HOTPOT ? 'Hotpot' : 'Team Deathmatch'} is full, try again in a minute` });
      enter(room, c);
    } else if (m.t === 'join' && !c.room) {
      const room = rooms.get(text(m.room, 6, '').toUpperCase());
      if (!room || room.hotpot) return send(c, { t: 'error', msg: 'Room not found' });
      if (room.clients.size >= MAX_PLAYERS) return send(c, { t: 'error', msg: 'Room is full' });
      Object.assign(c, profile(m));
      enter(room, c);
    } else if (!c.room) return;
    else if (m.t === 'start' && c.room.host === c.id && !c.room.state) startMatch(c.room, m.battle !== false, m.mode);
    else if (m.t === 'input') { c.input = cleanInput(m); c.last = now; }
    else if (m.t === 'emote' && Number.isInteger(m.i)) c.emote = m.i;
    else if (m.t === 'respawn' && c.room.state?.dragons[c.id]?.alive === false) c.spawn = true;
    else if (m.t === 'leave') leave(c);
    else if (m.t === 'ping' && Number.isFinite(m.at)) send(c, { t: 'pong', at: m.at });
  }

  wss.on('connection', (ws, req) => {
    const origin = req.headers.origin;
    if (!originOk(origin)) {
      ws.send(JSON.stringify({ t: 'error', msg: `${origin} is not allowed to use this server. On Render, add it to ALLOWED_ORIGINS (no trailing slash).` }));
      return ws.close(1008, 'origin not allowed');
    }
    const c = { id: `p${++nextId}`, ws, room: null, input: {}, last: Date.now(), spawn: false, since: 0, count: 0 };
    ws.live = true;
    ws.on('pong', () => { ws.live = true; });
    ws.on('message', (raw) => {
      try { onMessage(c, raw.toString()); } catch (err) { console.error('message handler failed:', err); }
    });
    ws.on('close', () => leave(c));
    ws.on('error', () => ws.terminate());
  });

  function tickRoom(room) {
    const s = room.state, now = Date.now();
    for (const c of room.clients.values()) {
      if (!s.dragons[c.id]) c.spawn = true;
      if (c.spawn && addDragon(s, c.id, c.name, c.color, c.look)) c.spawn = false;
    }
    const inputs = Object.fromEntries([...room.clients.values()].map((c) => {
      const inp = now - c.last > IDLE_MS ? IDLE : c.input, e = c.emote;
      c.emote = null;
      return [c.id, Number.isInteger(e) ? { ...inp, emote: e } : inp];
    }));
    for (const b of room.bots ?? []) {
      const d = s.dragons[b.id];
      if (!d || (!d.alive && ++b.wait > BOT_RESPAWN)) {
        const nd = addDragon(s, b.id, b.name, b.color, b.look);
        if (nd) { nd.bot = b.level; b.wait = 0; }
      }
      if (s.dragons[b.id]?.alive) inputs[b.id] = botInput(s, b.id, b.ai);
    }
    advance(room, inputs);
    if (s.tick % SNAP_EVERY === 0) broadcast(room, snapshotOf(room));
  }

  function guarded(room) {
    try { tickRoom(room); } catch (err) {
      console.error(`room ${room.code} crashed and was closed:`, err);
      broadcast(room, { t: 'error', msg: 'The room hit a server error and was closed. Please join again.' });
      rooms.delete(room.code);
      for (const c of room.clients.values()) { c.room = null; c.ws.close(1011, 'room crashed'); }
    }
  }

  let next = performance.now(), timer;
  function loop() {
    let n = 0;
    while (performance.now() >= next && n++ < 3) {
      for (const room of rooms.values()) if (room.state) guarded(room);
      next += TICK_MS;
    }
    if (performance.now() >= next) next = performance.now() + TICK_MS;
    timer = setTimeout(loop, Math.max(0, next - performance.now()));
  }
  loop();

  const beat = setInterval(() => {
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

import { TICK_MS, BOSS_ID, wyrmOf, TEAMS } from './shared/sim.js';
import { decode, unpackPickup } from './shared/snap.js';
import { DEFAULT_LOOK } from './looks.js';
import { MAP, mapOf } from './shared/map.js';

let wallsKey = '', wallsCache = MAP.walls;
function wallsOf(map, broken) {
  const key = `${map}:${broken.join()}`;
  if (key !== wallsKey) { wallsKey = key; wallsCache = mapOf(map).walls.filter((w) => !broken.includes(w.i)); }
  return wallsCache;
}
import { SERVER_URL } from './config.js';

export const serverUrl = () => {
  const u = SERVER_URL.trim().replace(/\/+$/, '').replace(/^http/i, 'ws');
  return u || (location.protocol === 'http:' ? `ws://${location.hostname}:8080` : '');
};

export function connect(url, h) {
  let ws, tries = 0, opened = false, stopped = false;
  const attempt = () => {
    try { ws = new WebSocket(url); } catch { queueMicrotask(() => h.close(false)); return; }
    ws.onopen = () => { opened = true; h.open(); };
    ws.onmessage = (e) => { try { h.message(JSON.parse(e.data)); } catch (err) { console.error('bad message', err); } };
    ws.onclose = () => {
      if (stopped) return;
      if (!opened && ++tries < 20) { h.waiting(tries); setTimeout(attempt, 3000); } else h.close(opened);
    };
  };
  attempt();
  const sendRaw = (text) => { if (ws?.readyState === 1) ws.send(text); };
  return { send: (o) => sendRaw(JSON.stringify(o)), sendRaw, close: () => { stopped = true; ws?.close(); } };
}

const DELAY_MIN = 1.2;
const DELAY_MAX = 3;
const KEEP = 30;
const QUEUE_MAX = 200;
const TELEPORT = 5;

export function createBuffer(onEvents) {
  let snaps, queue, pickups, pickupList, score, rt, prev, view, jitter;
  let roster = {};
  const reset = (full = []) => {
    snaps = []; queue = []; rt = null; prev = 0; score = {}; jitter = 0.35;
    pickups = new Map(full.map((p) => [p[0], unpackPickup(p)]));
    pickupList = [...pickups.values()];
    view = { tick: 0, w: MAP.w, h: MAP.h, walls: MAP.walls, map: null, dragons: {}, pickups: pickupList, bullets: [], mines: [], score, zone: null, point: null, events: [] };
  };
  reset();
  const delay = () => Math.min(DELAY_MAX, Math.max(DELAY_MIN, 1 + jitter * 3));

  function apply(s, withEvents) {
    let moved = false;
    for (const id of s.gone) moved = pickups.delete(id) || moved;
    for (const p of s.adds) { pickups.set(p.id, p); moved = true; }
    if (s.score) score = s.score;
    if (withEvents && s.events.length) onEvents(s.events);
    return moved;
  }
  function release() {
    let moved = false;
    while (queue.length && queue[0].k <= rt) moved = apply(queue.shift(), true) || moved;
    if (moved) pickupList = [...pickups.values()];
  }

  function dragon(id, da, db, v) {
    const base = roster[id] ?? (id === BOSS_ID ? wyrmOf(v) : { name: '?', color: '#8a93a6', look: DEFAULT_LOOK });
    const who = da.team === undefined ? base : { ...base, color: TEAMS[da.team].color };
    if (!da.alive) return { ...da, name: who.name, color: who.color, look: who.look, equip: null };
    const jump = db?.alive && Math.hypot(db.body[0].x - da.body[0].x, db.body[0].y - da.body[0].y) > TELEPORT;
    const body = da.body.map((a, i) => { const b = !jump && db?.alive ? db.body[i] : null; return { ...a, x: b ? b.x : a.x, y: b ? b.y : a.y }; });
    return { ...da, body, name: who.name, color: who.color, look: who.look, grind: false };
  }

  return {
    reset,
    setRoster(players) { roster = Object.fromEntries(players.map((p) => [p.id, p])); },
    push(msg) {
      const s = decode(msg), before = snaps.at(-1);
      s.at = performance.now();
      if (before) jitter += (Math.min(3, Math.abs((s.at - before.at) / TICK_MS / Math.max(1, s.k - before.k) - 1)) - jitter) * 0.05;
      snaps.push(s);
      queue.push(s);
      if (snaps.length > KEEP) snaps.shift();
      if (queue.length > QUEUE_MAX) {
        let moved = false;
        for (const old of queue.splice(0, queue.length - KEEP)) moved = apply(old, false) || moved;
        if (moved) pickupList = [...pickups.values()];
      }
    },
    frame(now) {
      const last = snaps.at(-1);
      if (!last) return null;
      const target = last.k + (now - last.at) / TICK_MS - delay();
      if (rt === null || Math.abs(target - rt) > 6) rt = target;
      else rt += (now - prev) / TICK_MS + (target - rt) * 0.05;
      rt = Math.min(rt, last.k);
      prev = now;
      release();
      let i = snaps.length - 1;
      while (i > 0 && snaps[i].k > rt) i--;
      const a = snaps[i], b = snaps[i + 1], u = b ? Math.min(1, Math.max(0, (rt - a.k) / (b.k - a.k))) : 0;
      const byId = b && (b.byId ??= new Map(b.bullets.map((x) => [x.id, x])));
      Object.assign(view, {
        tick: a.k, map: a.map, teams: a.teams, walls: wallsOf(a.map, a.broken), broken: a.broken, wallHp: a.wallHp, pickups: pickupList, score, zone: a.zone, point: a.point, bounty: a.bounty, drop: a.drop, boss: a.boss,
        dragons: Object.fromEntries(Object.entries(a.dragons).map(([id, da]) => [id, dragon(id, da, b?.dragons[id], a.boss?.v)])),
        bullets: a.bullets.map((x) => {
          const y = byId?.get(x.id), n = b ? b.k - a.k : 0;
          return { ...x, px: x.x, py: x.y, x: y ? y.x : x.x + x.vx * n, y: y ? y.y : x.y + x.vy * n };
        }),
        mines: a.mines.map((m) => ({ ...m, color: a.teams && a.dragons[m.owner]?.team !== undefined ? TEAMS[a.dragons[m.owner].team].color : roster[m.owner]?.color ?? '#8a93a6' })),
      });
      return { state: view, alpha: u, last, now: rt + delay() };
    },
  };
}

// Online play (Phase 3), client side: the WebSocket, and the snapshot buffer that turns 20 snapshots a second into smooth frames.
// No DOM here. The buffer hands render.js / main.js a state with the same shape the sim has (see docs/ARCHITECTURE.md), so nothing
// downstream knows whether it is looking at a Practice game or a room.
import { TICK_MS } from './shared/sim.js';
import { decode, unpackPickup } from './shared/snap.js';
import { DEFAULT_LOOK } from './looks.js';
import { MAP } from './shared/map.js';
import { SERVER_URL } from './config.js';

// The server to talk to: config.js when it is set (a deployed client is https and needs wss), else the same host on port 8080 for local
// and LAN testing over plain http. '' = no server known, the multiplayer buttons stay off.
export const serverUrl = () => SERVER_URL || (location.protocol === 'http:' ? `ws://${location.hostname}:8080` : '');

// A socket that retries while it has never been open: a free host that was asleep refuses the first tries and wakes up within a minute.
// handlers: open(), message(obj), waiting(try), close(wasOpen). No reconnect after an open socket drops (parked, see CHECKLIST).
export function connect(url, h) {
  let ws, tries = 0, opened = false, stopped = false;
  const attempt = () => {
    try { ws = new WebSocket(url); } catch { queueMicrotask(() => h.close(false)); return; }   // a bad URL, or ws:// from an https page (async: the caller has not stored the handle yet)
    ws.onopen = () => { opened = true; h.open(); };
    ws.onmessage = (e) => { try { h.message(JSON.parse(e.data)); } catch (err) { console.error('bad message', err); } };
    ws.onclose = () => {
      if (stopped) return;
      if (!opened && ++tries < 20) { h.waiting(tries); setTimeout(attempt, 3000); } else h.close(opened);
    };
  };
  attempt();
  return { send: (o) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); }, close: () => { stopped = true; ws?.close(); } };
}

const DELAY = 2;            // ticks the picture runs behind the newest snapshot (100 ms): enough to always have two snapshots to slide between
const KEEP = 30;            // snapshots kept
const TELEPORT = 5;         // a head that moved more than this between two snapshots was respawned, not driven: no sliding

// onEvents(list) is called when the picture reaches the tick the events happened in, so effects and the banner line up with the dragons.
export function createBuffer(onEvents) {
  let snaps, queue, pickups, pickupList, score, rt, prev, view;
  let roster = {};            // id -> { name, color, look, skill }, from the lobby message (it survives a reset: the lobby comes first)
  const reset = (full = []) => {
    snaps = []; queue = []; rt = null; prev = 0; score = {};
    pickups = new Map(full.map((p) => [p[0], unpackPickup(p)]));
    pickupList = [...pickups.values()];
    view = { tick: 0, w: MAP.w, h: MAP.h, walls: MAP.walls, dragons: {}, pickups: pickupList, bullets: [], mines: [], score, zone: null, point: null, events: [] };
  };
  reset();

  // Things that change the world for good (pickups, score) and one-off events wait until the picture reaches their tick.
  function release() {
    let moved = false;
    while (queue.length && queue[0].k <= rt) {
      const s = queue.shift();
      for (const id of s.gone) moved = pickups.delete(id) || moved;
      for (const p of s.adds) { pickups.set(p.id, p); moved = true; }
      if (s.score) score = s.score;
      if (s.events.length) onEvents(s.events);
    }
    if (moved) pickupList = [...pickups.values()];
  }

  // The dragon at time u (0..1) between snapshot a and b: discrete things from a (they line up with the events), blocks slid from a to b.
  function dragon(id, da, db) {
    const who = roster[id] ?? { name: '?', color: '#8a93a6', look: DEFAULT_LOOK, skill: 'boost' };
    if (!da.alive) return { ...da, name: who.name, color: who.color, look: who.look, equip: who.skill };
    const jump = db?.alive && Math.hypot(db.body[0].x - da.body[0].x, db.body[0].y - da.body[0].y) > TELEPORT;
    const body = da.body.map((a, i) => { const b = !jump && db?.alive ? db.body[i] : null; return { ...a, x: b ? b.x : a.x, y: b ? b.y : a.y }; });   // a.px/py = a.x/y: it starts where it was
    return { ...da, body, name: who.name, color: who.color, look: who.look, equip: who.skill, grind: false };
  }

  return {
    reset,
    setRoster(players) { roster = Object.fromEntries(players.map((p) => [p.id, p])); },
    push(msg) {
      const s = decode(msg);
      s.at = performance.now();
      snaps.push(s);
      queue.push(s);
      if (snaps.length > KEEP) snaps.shift();
    },
    // The state to draw now and how far (0..1) the picture is between its two snapshots. null until the first snapshot arrived.
    frame(now) {
      const last = snaps.at(-1);
      if (!last) return null;
      const target = last.k + (now - last.at) / TICK_MS - DELAY;          // where the picture should be if snapshots came on time
      if (rt === null || Math.abs(target - rt) > 6) rt = target;          // first frame, or far off (a stall): jump
      else rt += (now - prev) / TICK_MS + (target - rt) * 0.05;           // otherwise run at real speed and lean gently toward the target
      rt = Math.min(rt, last.k);                                          // never past the newest snapshot (a starved buffer freezes instead of guessing)
      prev = now;
      release();
      let i = snaps.length - 1;
      while (i > 0 && snaps[i].k > rt) i--;
      const a = snaps[i], b = snaps[i + 1], u = b ? Math.min(1, Math.max(0, (rt - a.k) / (b.k - a.k))) : 0;
      const byId = b && (b.byId ??= new Map(b.bullets.map((x) => [x.id, x])));
      Object.assign(view, {
        tick: a.k, pickups: pickupList, score, zone: a.zone, point: a.point,
        dragons: Object.fromEntries(Object.entries(a.dragons).map(([id, da]) => [id, dragon(id, da, b?.dragons[id])])),
        bullets: a.bullets.map((x) => {                                  // matched by id: slid to where it is in b, else carried on at its speed
          const y = byId?.get(x.id), n = b ? b.k - a.k : 0;
          return { ...x, px: x.x, py: x.y, x: y ? y.x : x.x + x.vx * n, y: y ? y.y : x.y + x.vy * n };
        }),
        mines: a.mines.map((m) => ({ ...m, color: roster[m.owner]?.color ?? '#8a93a6' })),
      });
      return { state: view, alpha: u };
    },
  };
}

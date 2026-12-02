// Network snapshot format (Phase 3). Pure: no DOM, no sockets. The server calls `encode`, the client calls `decode`, both live here so they
// cannot drift apart. A snapshot is plain JSON with positional arrays for the hot data (blocks, bullets, dragons) and short keys:
//   { t:'s', k: tick, d: [dragon], b: [bullet], m: [mine], pa: [pickup], pr: [id], z: zone|null, p: point|null, sc?: score, ev: [event] }
// Numbers are rounded to 2 decimals. Static facts about a dragon (name, color, look, skill) are NOT in it: they travel in the lobby
// message (the roster) and the client joins them by id. Pickups are a delta (added, removed ids) against the last snapshot, the full list
// travels once in `start`. See docs/ARCHITECTURE.md (Network protocol) for the measured sizes.

export const MAX_BLOCKS = 64;      // blocks sent per dragon (a longer dragon is drawn cut off; the server still simulates all of it)
export const MAX_BULLETS = 300;    // bullets sent per snapshot
export const MAX_EVENTS = 120;     // effect events sent per snapshot (cosmetic, kills and captures are rare so they survive)
const BLOCK_TYPES = ['head', 'plate', 'core', 'gun', 'rapid', 'missile', 'shield'];
const PICKUP_TYPES = ['frag', 'gun', 'rapid', 'shield', 'missile'];
const BULLET_KINDS = ['basic', 'missile', 'auto'];
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;

const pack = {
  block: (b) => (b.ta === undefined ? [r2(b.x), r2(b.y), r1(b.hp), b.max, BLOCK_TYPES.indexOf(b.type)] : [r2(b.x), r2(b.y), r1(b.hp), b.max, BLOCK_TYPES.indexOf(b.type), r2(b.ta)]),
  // [id, alive, angle, aim, aimWant, ptx, pty (or no point), frags, level, shield, sdelay, scd, boost, breath, heal, burn, emp, mcd, reload, blocks]
  // a dead dragon is just [id, 0]
  dragon: (d) => (d.alive
    ? [d.id, 1, r2(d.angle), r2(d.aim), r2(d.aimWant), d.pt ? r2(d.pt.x) : null, d.pt ? r2(d.pt.y) : null, d.frags, d.level, r1(d.shield), d.sdelay, d.scd, d.boost, d.breath, d.heal, d.burn, d.emp, d.mcd, r1(d.reload),
      d.body.slice(0, MAX_BLOCKS).map(pack.block)]
    : [d.id, 0]),
  bullet: (b) => [b.id, r2(b.x), r2(b.y), r3(b.vx), r3(b.vy), BULLET_KINDS.indexOf(b.kind), b.owner, b.ttl],
  mine: (m) => [r2(m.x), r2(m.y), m.owner],
  pickup: (p, id) => [id, r2(p.x), r2(p.y), PICKUP_TYPES.indexOf(p.type), p.color],
  zone: (z) => z && { x: r2(z.x), y: r2(z.y), r: r2(z.r), nx: r2(z.nx), ny: r2(z.ny), nr: r2(z.nr), phase: z.phase, stage: z.stage, t: z.t, len: z.len, dps: z.dps },
  point: (p) => p && { x: r2(p.x), y: r2(p.y), r: p.r, owner: p.owner, p: r1(p.p), n: p.n, wait: p.wait },
  event: (e) => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v])),
};

// A pickup on the wire: [id, x, y, type, color]. The server hands out the ids (a pickup has none in the sim), so two orbs on the same spot stay two.
export const packPickup = pack.pickup;

// Server side. `s` = the sim state, `adds`/`gone` = the pickup delta since the last snapshot, `events` = the events since the last snapshot,
// `score` = the score object only when it changed (else undefined). Bullets need an `id` (the server hands them out before this is called).
// `adds` = packed pickups (packPickup), `gone` = ids of the pickups that left since the last snapshot.
export function encode(s, { adds, gone, events, score }) {
  return {
    t: 's', k: s.tick,
    d: Object.values(s.dragons).map(pack.dragon),
    b: s.bullets.slice(0, MAX_BULLETS).map(pack.bullet),
    m: s.mines.map(pack.mine),
    pa: adds, pr: gone,
    z: pack.zone(s.zone), p: pack.point(s.point),
    ...(score ? { sc: score } : {}),
    ev: events.slice(0, MAX_EVENTS).map(pack.event),
  };
}

const unpack = {
  block: ([x, y, hp, max, type, ta]) => ({ x, y, px: x, py: y, hp, max, type: BLOCK_TYPES[type], ...(ta === undefined ? {} : { ta }) }),
  dragon: ([id, alive, angle, aim, aimWant, ptx, pty, frags, level, shield, sdelay, scd, boost, breath, heal, burn, emp, mcd, reload, body]) => (alive
    ? { id, alive: true, angle, aim, aimWant, pt: ptx === null ? null : { x: ptx, y: pty }, frags, level, shield, sdelay, scd, boost, breath, heal, burn, emp, mcd, reload, body: body.map(unpack.block) }
    : { id, alive: false, body: [] }),
  bullet: ([id, x, y, vx, vy, kind, owner, ttl]) => ({ id, x, y, vx, vy, kind: BULLET_KINDS[kind], owner, ttl }),
  pickup: ([id, x, y, type, color]) => ({ id, x, y, type: PICKUP_TYPES[type], color }),
};

export const unpackPickup = (a) => unpack.pickup(a);

// Client side: the message becomes a snapshot with the same shapes the sim uses (blocks with px/py, dragons by id), except for the
// roster fields (name, color, look, equip), which `net.js` adds. Mines get their color there too. Pickups stay a delta (apply `gone` first, then `adds`).
export function decode(msg) {
  return {
    k: msg.k, at: 0,
    dragons: Object.fromEntries(msg.d.map((a) => [a[0], unpack.dragon(a)])),
    bullets: msg.b.map(unpack.bullet),
    mines: msg.m.map(([x, y, owner]) => ({ x, y, owner })),
    adds: msg.pa.map(unpack.pickup), gone: msg.pr,
    zone: msg.z, point: msg.p, score: msg.sc, events: msg.ev,
  };
}

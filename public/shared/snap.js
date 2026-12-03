import { SKILLS } from './sim.js';

export const MAX_BLOCKS = 64;
export const MAX_BULLETS = 300;
export const MAX_EVENTS = 120;
const BLOCK_TYPES = ['head', 'plate', 'core', 'gun', 'rapid', 'missile', 'shield'];
const PICKUP_TYPES = ['frag', 'gun', 'rapid', 'shield', 'missile', 'crate'];
const BULLET_KINDS = ['basic', 'missile', 'auto'];
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;

const pack = {
  block: (b) => (b.ta === undefined ? [r2(b.x), r2(b.y), r1(b.hp), b.max, BLOCK_TYPES.indexOf(b.type)] : [r2(b.x), r2(b.y), r1(b.hp), b.max, BLOCK_TYPES.indexOf(b.type), r2(b.ta)]),
  dragon: (d) => (d.alive
    ? [d.id, 1, r2(d.angle), r2(d.aim), r2(d.aimWant), d.pt ? r2(d.pt.x) : null, d.pt ? r2(d.pt.y) : null, d.frags, d.level, r1(d.shield), d.sdelay, d.scd, d.boost, d.breath, d.heal, d.burn, d.emp, d.mcd, r1(d.reload),
      d.body.slice(0, MAX_BLOCKS).map(pack.block), SKILLS.indexOf(d.equip), d.boss ? d.size : 0, d.chill ?? 0, d.team ?? -1]
    : [d.id, 0, d.team ?? -1]),
  bullet: (b) => [b.id, r2(b.x), r2(b.y), r3(b.vx), r3(b.vy), BULLET_KINDS.indexOf(b.kind), b.owner, b.ttl],
  mine: (m) => [r2(m.x), r2(m.y), m.owner],
  pickup: (p, id) => [id, r2(p.x), r2(p.y), PICKUP_TYPES.indexOf(p.type), p.color],
  zone: (z) => z && { x: r2(z.x), y: r2(z.y), r: r2(z.r), nx: r2(z.nx), ny: r2(z.ny), nr: r2(z.nr), phase: z.phase, stage: z.stage, t: z.t, len: z.len, dps: z.dps },
  point: (p) => p && { x: r2(p.x), y: r2(p.y), r: p.r, owner: p.owner, p: r1(p.p), n: p.n, wait: p.wait, ...(p.crown ? { crown: true, ct: p.ct } : {}) },
  event: (e) => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v])),
};

export const packPickup = pack.pickup;

export function encode(s, { adds, gone, events, score }) {
  return {
    t: 's', k: s.tick,
    d: Object.values(s.dragons).map(pack.dragon),
    b: s.bullets.slice(0, MAX_BULLETS).map(pack.bullet),
    m: s.mines.map(pack.mine),
    pa: adds, pr: gone,
    mp: s.map, ...(s.teams ? { tm: 1 } : {}), ...(s.broken?.length ? { wb: s.broken } : {}), ...(Object.keys(s.wallHp ?? {}).length ? { wd: Object.entries(s.wallHp).map(([i, hp]) => [Number(i), Math.round(hp)]) } : {}), z: pack.zone(s.zone), p: pack.point(s.point),
    bo: s.bounty, bs: s.boss && { x: r2(s.boss.x), y: r2(s.boss.y), r: s.boss.r, t: s.boss.t, live: s.boss.live, in: s.boss.in, hp: Math.round(s.boss.hp), max: s.boss.max, v: s.boss.v, f: s.boss.fires.map((f) => [r1(f.x), r1(f.y), f.t]) }, dr: s.drop && { x: r2(s.drop.x), y: r2(s.drop.y), t: s.drop.t },
    ...(score ? { sc: score } : {}),
    ev: events.slice(0, MAX_EVENTS).map(pack.event),
  };
}

const unpack = {
  block: ([x, y, hp, max, type, ta]) => ({ x, y, px: x, py: y, hp, max, type: BLOCK_TYPES[type], ...(ta === undefined ? {} : { ta }) }),
  dragon: ([id, alive, angle, aim, aimWant, ptx, pty, frags, level, shield, sdelay, scd, boost, breath, heal, burn, emp, mcd, reload, body, skill, size, chill, team]) => (alive
    ? { id, alive: true, angle, aim, aimWant, pt: ptx === null ? null : { x: ptx, y: pty }, frags, level, shield, sdelay, scd, boost, breath, heal, burn, emp, mcd, reload, body: body.map(unpack.block), equip: SKILLS[skill] ?? null, chill, ...(team >= 0 ? { team } : {}), ...(size ? { boss: true, size } : {}) }
    : { id, alive: false, body: [], ...(angle >= 0 ? { team: angle } : {}) }),
  bullet: ([id, x, y, vx, vy, kind, owner, ttl]) => ({ id, x, y, vx, vy, kind: BULLET_KINDS[kind], owner, ttl }),
  pickup: ([id, x, y, type, color]) => ({ id, x, y, type: PICKUP_TYPES[type], color }),
};

export const unpackPickup = (a) => unpack.pickup(a);

export function decode(msg) {
  return {
    k: msg.k, at: 0,
    dragons: Object.fromEntries(msg.d.map((a) => [a[0], unpack.dragon(a)])),
    bullets: msg.b.map(unpack.bullet),
    mines: msg.m.map(([x, y, owner]) => ({ x, y, owner })),
    adds: msg.pa.map(unpack.pickup), gone: msg.pr,
    map: msg.mp ?? null, teams: !!msg.tm, broken: msg.wb ?? [], wallHp: Object.fromEntries(msg.wd ?? []), zone: msg.z, point: msg.p, bounty: msg.bo ?? null, boss: msg.bs ? { ...msg.bs, fires: (msg.bs.f ?? []).map(([x, y, t]) => ({ x, y, t })) } : null, drop: msg.dr ?? null, score: msg.sc, events: msg.ev,
  };
}

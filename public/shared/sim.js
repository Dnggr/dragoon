export const TICK_MS = 50;
const DT = TICK_MS / 1000;
export const SPEED = 6;
export const HEAD_HP = 150;
export const SEG_HP = 50;
export const PLATE_HP = 70;
export const CORE_HP = 60;
export const HEAD_SIDE = 0.95;
export const SEG_SIDE = 0.7;
export const PICKUP_SIDE = 0.7;
export const FRAG_SIDE = 0.3;
export const HEAD_R = 0.5;
export const SEG_R = 0.4;
export const GUN_LEN = 0.85;
export const BULLET_R = 0.15;
export const MAX_GUNS = 5;
export const MAX_AUTO = 4;
export const AUTO_TICKS = 12;
export const AIM_TURN = 5;
export const SPREAD = 0.05;
export const spread = (j, n) => (j - (n - 1) / 2) * SPREAD;
const AIM_MIN = 1;
export const KILL_CREDIT = 100;
export const WEAPONS = {
  basic:   { speed: 12, range: 15, dmg: 4,  r: BULLET_R },
  missile: { speed: 9,  range: 26, dmg: 10, r: 0.2, turn: 0.1, seek: 18 },
  auto:    { speed: 12, range: 10, dmg: 1,  r: 0.12 },
};
const ttlOf = (w) => Math.ceil(w.range / (w.speed * DT));
export const MAX_MISSILES = 3;
export const MISSILE_CD = 120;
export const MAX_SHIELD = 120;
const SHIELD_STEP = 40;
export const SHIELD_DELAY = 80;
const SHIELD_REGEN = 5;
export const VOLLEY_TICKS = 1000 / TICK_MS / 2.5;
const RAPID_STEP = 0.1;
export const MAX_RAPID = 5;
export const BOOST_TICKS = 30;
export const BOOST_CD = 200;
export const BOOST_MULT = 2;
export const SKILLS = ['boost', 'repair', 'breath', 'emp', 'mines'];
export const SKILL_CD = { boost: BOOST_CD, repair: 400, breath: 180, emp: 280, mines: 160 };
export const REPAIR_HP = 60;
export const REPAIR_TICKS = 80;
export const BREATH_TICKS = 40;
export const BREATH_RANGE = 4;
export const BREATH_HALF = 0.45;
export const BREATH_DPS = 12;
export const BURN_DPS = 3;
export const BURN_TICKS = 60;
export const EMP_RADIUS = 5;
export const EMP_TICKS = 40;
export const MINE_DMG = 30;
export const MINE_R = 0.4;
export const MINE_TTL = 600;
export const MAX_MINES = 3;
const secs = (n) => Math.round((n * 1000) / TICK_MS);
export const ZONE_PHASES = [
  { r: 170, wait: secs(60), shrink: secs(45), dps: 2 },
  { r: 110, wait: secs(50), shrink: secs(40), dps: 4 },
  { r: 64, wait: secs(45), shrink: secs(35), dps: 7 },
  { r: 36, wait: secs(40), shrink: secs(30), dps: 11 },
  { r: 18, wait: secs(35), shrink: secs(25), dps: 16 },
  { r: 10, wait: secs(30), shrink: secs(20), dps: 20 },
];
export const ZONE_HOLD = secs(45);
export const START_R = 70;
export const ROUND_PAUSE = secs(10);
export const POINT_R = 5;
export const POINT_TICKS = 100;
export const POINT_PAUSE = 100;
const POINT_SHARDS = 10;
const POINT_ORBS = 3;
export const BUMP_DPS = 15;
export const NIMBLE_LEN = 10;
const NIMBLE_TURN = 1.0;
const NIMBLE_HIT = 0.2;
const SPACING = 0.8;
export const START_LEN = 5;
const TURN_MAX = 4.5;
const TURN_MIN = 1.5;
const TURN_LOSS = 0.04;
export const WALL_LIP = 0.7;
export const GRIND_DPS = 15;
const GRIND_SLOW = 0.6;
export const HEAD_WALL_R = 0.6;
const SEG_WALL_R = 0.45;
const BULK_PER_BLOCK = 0.03;
const TOUCH = 0.82;
const PICKUP_RANGE = 0.8;
const SAFE_SPAWN = 6;
const TYPES = ['gun', 'rapid', 'shield', 'missile'];
const MOD_CAP = { gun: MAX_GUNS - 1 + MAX_AUTO, rapid: MAX_RAPID, missile: MAX_MISSILES - 1, shield: MAX_SHIELD / SHIELD_STEP };
const PLATE_ORB = 0.5;
const baseHp = (type) => (type === 'head' ? HEAD_HP : type === 'plate' ? PLATE_HP : type === 'core' ? CORE_HP : SEG_HP);

export const FRAGS_PER_LEVEL = 10;
export const MAX_FRAGS = 100;
const SCALE_PER_FRAG = 0.01;
const HP_PER_LEVEL = 0.10;
const DMG_PER_LEVEL = 0.08;

export const capOf = (type, level) => Math.max(1, Math.round((MOD_CAP[type] * level) / (MAX_FRAGS / FRAGS_PER_LEVEL)));

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomColor = () => `hsl(${Math.floor(rand(0, 360))} 85% 60%)`;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const inDisc = (cx, cy, r) => { const a = rand(0, 2 * Math.PI), k = Math.sqrt(Math.random()) * r; return [cx + Math.cos(a) * k, cy + Math.sin(a) * k]; };
export const nimbleOf = (d) => Math.min(1, Math.max(0, (NIMBLE_LEN - d.body.length) / (NIMBLE_LEN - 1)));
const turnRate = (d) => Math.max(TURN_MIN, TURN_MAX - TURN_LOSS * d.body.length) + NIMBLE_TURN * nimbleOf(d);
export const hitK = (d) => scaleOf(d) * (1 - NIMBLE_HIT * nimbleOf(d));
const hpMult = (level) => 1 + HP_PER_LEVEL * level;

export function statsOf(d) {
  const n = { gun: 0, rapid: 0, missile: 0, shield: 0 };
  for (const b of d.body) if (b.type in n) n[b.type]++;
  return {
    guns: Math.min(MAX_GUNS, 1 + n.gun),
    autos: Math.min(MAX_AUTO, Math.max(0, n.gun - (MAX_GUNS - 1))),
    rapid: Math.min(MAX_RAPID, n.rapid),
    missiles: Math.min(MAX_MISSILES, 1 + n.missile),
    shieldMax: Math.min(MAX_SHIELD, n.shield * SHIELD_STEP),
  };
}
export const barrelsOf = (d) => d.body.filter((b, i) => i === 0 || b.type === 'gun').slice(0, MAX_GUNS);
export const autosOf = (d) => d.body.filter((b) => b.type === 'gun').slice(MAX_GUNS - 1, MAX_GUNS - 1 + MAX_AUTO);
export function barrelAngle(d, seg, j, n) {
  let a = d.aim;
  if (d.pt && Math.hypot(d.pt.x - seg.x, d.pt.y - seg.y) > AIM_MIN) a = Math.atan2(d.pt.y - seg.y, d.pt.x - seg.x) - angleDiff(d.aim, d.aimWant);
  return a + spread(j, n);
}
export const hasCore = (d) => d.body.some((b) => b.type === 'core');
export const powered = hasCore;

export const scaleOf = (d) => 1 + SCALE_PER_FRAG * Math.min(d.frags, MAX_FRAGS);
export const damageMult = (d) => 1 + DMG_PER_LEVEL * d.level;
export const bulkOf = (d) => scaleOf(d) * (1 + BULK_PER_BLOCK * Math.max(0, d.body.length - START_LEN));

function angleDiff(a, b) {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  else if (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}

export function hitsWall(s, x, y, r) {
  if (x < r || y < r || x > s.w - r || y > s.h - r) return true;
  return s.walls.some((w) =>
    dist(x, y, Math.min(Math.max(x, w.x), w.x + w.w), Math.min(Math.max(y, w.y), w.y + w.h + WALL_LIP)) < r);
}

function clear(s, ax, ay, bx, by) {
  const n = Math.ceil(dist(ax, ay, bx, by) / 0.5);
  for (let i = 1; i < n; i++) if (hitsWall(s, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, 0.05)) return false;
  return true;
}

function pushOut(s, seg, r) {
  const ox = seg.x, oy = seg.y;
  seg.x = Math.min(Math.max(seg.x, r), s.w - r);
  seg.y = Math.min(Math.max(seg.y, r), s.h - r);
  for (const w of s.walls) {
    const bottom = w.y + w.h + WALL_LIP;
    const cx = Math.min(Math.max(seg.x, w.x), w.x + w.w), cy = Math.min(Math.max(seg.y, w.y), bottom);
    const d = dist(seg.x, seg.y, cx, cy);
    if (d >= r) continue;
    if (d > 1e-6) { seg.x = cx + ((seg.x - cx) / d) * r; seg.y = cy + ((seg.y - cy) / d) * r; continue; }
    const gaps = [seg.x - w.x, w.x + w.w - seg.x, seg.y - w.y, bottom - seg.y];
    const m = Math.min(...gaps);
    if (m === gaps[0]) seg.x = w.x - r;
    else if (m === gaps[1]) seg.x = w.x + w.w + r;
    else if (m === gaps[2]) seg.y = w.y - r;
    else seg.y = bottom + r;
  }
  return dist(ox, oy, seg.x, seg.y);
}

export function createState(w = 80, h = 60, walls = []) {
  return { tick: 0, w, h, walls, dragons: {}, pickups: [], bullets: [], mines: [], score: {}, zone: null, point: null, events: [] };
}

export function addDragon(s, id, name, color, look) {
  const mx = Math.min(10, s.w / 3), my = Math.min(10, s.h / 3), z = s.zone, c = z && { x: z.nx, y: z.ny, r: z.phase === 0 && z.stage === 'wait' ? Math.min(z.nr, START_R) : z.nr };
  const ahead = c ? [3, 6] : [3, 6, 9, 12, 15], safe = c ? Math.min(SAFE_SPAWN, c.r * 0.4) : SAFE_SPAWN;
  for (let tries = 0; tries < 200; tries++) {
    const [x, y] = c ? inDisc(c.x, c.y, Math.max(0, c.r - 3)) : [rand(mx, s.w - mx), rand(my, s.h - my)];
    if (x < mx || y < my || x > s.w - mx || y > s.h - my) continue;
    const angle = Math.atan2((c ? c.y : s.h / 2) - y, (c ? c.x : s.w / 2) - x);
    const body = Array.from({ length: START_LEN }, (_, i) => {
      const bx = x - Math.cos(angle) * SPACING * i, by = y - Math.sin(angle) * SPACING * i;
      const type = i === 0 ? 'head' : i === 2 ? 'core' : 'plate', hp = baseHp(type);
      return { x: bx, y: by, px: bx, py: by, hp, max: hp, type };
    });
    if (body.some((seg) => hitsWall(s, seg.x, seg.y, HEAD_R + 1))) continue;
    if (ahead.some((k) => hitsWall(s, x + Math.cos(angle) * k, y + Math.sin(angle) * k, HEAD_R + 1))) continue;
    const crowded = Object.values(s.dragons).some((o) =>
      o.alive && o.body.some((seg) => dist(x, y, seg.x, seg.y) < safe));
    if (crowded) continue;
    s.dragons[id] = { id, name, color, alive: true, grind: false, angle, target: angle, aim: angle, aimWant: angle, pt: null, by: null, byAge: 0, burnBy: null, fire: false, cast: false, reload: 0, mcd: 0, shield: 0, sdelay: 0, equip: null, use: false, scd: 0, boost: 0, breath: 0, heal: 0, burn: 0, emp: 0, acd: 0, frags: 0, level: 0, look, body };
    return s.dragons[id];
  }
}

export function spawnPickup(s, type) {
  const z = s.zone;
  for (let i = 0; i < 50; i++) {
    const [x, y] = z ? inDisc(z.nx, z.ny, Math.max(0, z.nr - 1)) : [rand(1, s.w - 1), rand(1, s.h - 1)];
    if (x > 1 && y > 1 && x < s.w - 1 && y < s.h - 1 && !hitsWall(s, x, y, 0.5)) {
      s.pickups.push({ x, y, type: type || pick(TYPES), color: randomColor() });
      return;
    }
  }
}

export function step(s, inputs = {}) {
  s.tick++;
  s.events = [];
  tickZone(s);
  const alive = Object.values(s.dragons).filter((d) => d.alive);
  Object.entries(s.dragons).forEach(([id, d]) => {
    if (!d.alive) return;
    const inp = inputs[id] || {};
    if (Number.isFinite(inp.angle)) d.target = inp.angle;
    if (Number.isFinite(inp.aim)) d.aimWant = inp.aim;
    if (Number.isFinite(inp.aimX) && Number.isFinite(inp.aimY)) d.pt = { x: inp.aimX, y: inp.aimY };
    else if (Number.isFinite(inp.aim)) d.pt = null;
    if (d.pt && dist(d.pt.x, d.pt.y, d.body[0].x, d.body[0].y) > 0.2) d.aimWant = Math.atan2(d.pt.y - d.body[0].y, d.pt.x - d.body[0].x);
    turnAim(d);
    if (typeof inp.fire === 'boolean') d.fire = inp.fire;
    if (typeof inp.cast === 'boolean') d.cast = inp.cast;
    if (typeof inp.skill === 'boolean') d.use = inp.skill;
    moveDragon(s, d);
  });
  bump(s, alive);
  moveBullets(s);
  tickMines(s);
  const dead = alive.filter(isDead);
  for (const d of dead) scatter(s, d);
  tickPoint(s);
  for (const [id, d] of Object.entries(s.dragons)) {
    if (!d.alive) continue;
    cutDead(s, d);
    collect(s, d);
    fire(s, id, d);
    autoFire(s, id, d);
    launch(s, id, d);
    useSkill(s, id, d);
    storm(s, d);
    status(d);
    regen(d);
  }
}

function moveBullets(s) {
  s.bullets = s.bullets.filter((b) => {
    b.px = b.x;
    b.py = b.y;
    if (b.kind === 'missile') seek(s, b);
    b.x += b.vx;
    b.y += b.vy;
    const hit = hitDragon(s, b);
    if (hit) { strike(s, b, hit); return false; }
    if (hitsWall(s, b.x, b.y, b.r)) { impact(s, b); return false; }
    if (--b.ttl > 0) return true;
    s.events.push({ t: b.kind === 'missile' ? 'boom' : 'fizzle', x: b.x, y: b.y, c: s.dragons[b.owner]?.color });
    return false;
  });
}

function seek(s, b) {
  const w = WEAPONS.missile;
  let best, bd = w.seek;
  for (const [id, o] of Object.entries(s.dragons)) {
    if (!o.alive || id === b.owner) continue;
    const dd = dist(b.x, b.y, o.body[0].x, o.body[0].y);
    if (dd < bd) { bd = dd; best = o.body[0]; }
  }
  if (!best) return;
  const a = Math.atan2(b.vy, b.vx);
  const na = a + Math.max(-w.turn, Math.min(w.turn, angleDiff(a, Math.atan2(best.y - b.y, best.x - b.x))));
  b.vx = Math.cos(na) * w.speed * DT;
  b.vy = Math.sin(na) * w.speed * DT;
}

function along(b, x, y) {
  const dx = b.x - b.px, dy = b.y - b.py, len = dx * dx + dy * dy;
  return len ? Math.min(1, Math.max(0, ((x - b.px) * dx + (y - b.py) * dy) / len)) : 0;
}

export function hitDragon(s, b) {
  let best;
  for (const [id, o] of Object.entries(s.dragons)) {
    if (!o.alive || id === b.owner) continue;
    const k = hitK(o);
    o.body.forEach((seg, i) => {
      for (const [x, y] of [[seg.x, seg.y], [seg.px, seg.py]]) {
        const t = along(b, x, y);
        if (dist(b.px + (b.x - b.px) * t, b.py + (b.y - b.py) * t, x, y) < b.r + (i ? SEG_R : HEAD_R) * k && (!best || t < best.t)) best = { o, seg, t };
      }
    });
  }
  return best;
}

function strike(s, b, { o, seg, t }) {
  const x = b.px + (b.x - b.px) * t, y = b.py + (b.y - b.py) * t, shielded = seg === o.body[0] && o.shield > 0 && !o.emp;
  hurt(o, seg, b.dmg, b.owner);
  const e = { t: b.kind === 'missile' ? 'boom' : 'hit', x, y, a: Math.atan2(b.vy, b.vx), c: o.color, shield: shielded, dmg: b.dmg, id: o.id, by: b.owner };
  s.events.push(e);
}

function hurt(d, seg, amount, by) {
  d.sdelay = SHIELD_DELAY;
  if (by) { d.by = by; d.byAge = 0; }
  if (seg === d.body[0] && !d.emp) {
    const soak = Math.min(d.shield, amount);
    d.shield -= soak;
    amount -= soak;
  }
  seg.hp -= amount;
}

function regen(d) {
  if (d.sdelay > 0) { d.sdelay--; return; }
  const cap = statsOf(d).shieldMax;
  if (powered(d) && !d.emp && d.shield < cap) d.shield = Math.min(cap, d.shield + SHIELD_REGEN * DT);
}

function useSkill(s, id, d) {
  d.scd = Math.max(d.scd - 1, 0);
  if (!powered(d) || d.emp > 0) { d.boost = d.breath = d.heal = 0; return; }
  if (d.boost > 0) d.boost--;
  if (d.breath > 0) { d.breath--; flame(s, id, d); }
  if (d.heal > 0) { d.heal--; d.body[0].hp = Math.min(d.body[0].max, d.body[0].hp + REPAIR_HP / REPAIR_TICKS); }
  if (!d.equip || !d.use || d.scd > 0) return;
  d.scd = SKILL_CD[d.equip];
  const h = d.body[0];
  if (d.equip === 'boost') { d.boost = BOOST_TICKS; s.events.push({ t: 'boost', x: h.x, y: h.y, a: d.angle, c: d.color }); }
  else if (d.equip === 'repair') { d.heal = REPAIR_TICKS; s.events.push({ t: 'repair', x: h.x, y: h.y, c: d.color }); }
  else if (d.equip === 'breath') d.breath = BREATH_TICKS;
  else if (d.equip === 'emp') pulse(s, id, d);
  else layMine(s, id, d);
}

function flame(s, id, d) {
  const h = d.body[0], dmg = BREATH_DPS * DT * damageMult(d);
  for (const o of Object.values(s.dragons)) {
    if (o === d || !o.alive) continue;
    let best, bd = BREATH_RANGE;
    for (const seg of o.body) {
      const dd = dist(h.x, h.y, seg.x, seg.y);
      if (dd < bd && Math.abs(angleDiff(d.aim, Math.atan2(seg.y - h.y, seg.x - h.x))) < BREATH_HALF && clear(s, h.x, h.y, seg.x, seg.y)) { bd = dd; best = seg; }
    }
    if (!best) continue;
    hurt(o, best, dmg, id);
    o.burn = BURN_TICKS;
    o.burnBy = id;
  }
  s.events.push({ t: 'flame', x: h.x + Math.cos(d.aim) * 0.6, y: h.y + Math.sin(d.aim) * 0.6, a: d.aim, c: d.color });
}

function pulse(s, id, d) {
  const h = d.body[0];
  for (const [oid, o] of Object.entries(s.dragons)) {
    if (!o.alive || oid === id || !o.body.some((b) => dist(h.x, h.y, b.x, b.y) < EMP_RADIUS)) continue;
    o.emp = EMP_TICKS;
    o.boost = o.breath = o.heal = 0;
  }
  s.events.push({ t: 'emp', x: h.x, y: h.y, r: EMP_RADIUS, c: d.color });
}

function layMine(s, id, d) {
  const tail = d.body.at(-1), own = s.mines.filter((m) => m.owner === id);
  if (own.length >= MAX_MINES) s.mines.splice(s.mines.indexOf(own[0]), 1);
  s.mines.push({ x: tail.x, y: tail.y, owner: id, color: d.color, dmg: MINE_DMG * damageMult(d), ttl: MINE_TTL });
  s.events.push({ t: 'mine', x: tail.x, y: tail.y, c: d.color });
}

function tickMines(s) {
  s.mines = s.mines.filter((m) => {
    if (--m.ttl <= 0) return false;
    for (const [id, o] of Object.entries(s.dragons)) {
      if (!o.alive || id === m.owner) continue;
      const k = hitK(o), seg = o.body.find((b, i) => dist(b.x, b.y, m.x, m.y) < MINE_R + (i ? SEG_R : HEAD_R) * k);
      if (!seg) continue;
      hurt(o, seg, m.dmg, m.owner);
      s.events.push({ t: 'boom', x: m.x, y: m.y, c: o.color });
      return false;
    }
    return true;
  });
}

export const inZone = (s, x, y) => !s.zone || dist(x, y, s.zone.x, s.zone.y) <= s.zone.r;
export const inNext = (s, x, y, margin = 0) => !s.zone || dist(x, y, s.zone.nx, s.zone.ny) <= s.zone.nr - margin;
export const zoneFrac = (s) => (s.zone ? Math.min(1, (Math.PI * s.zone.nr ** 2) / (s.w * s.h)) : 1);

export function startZone(s) {
  const z = (s.zone = { x: s.w / 2, y: s.h / 2, r: Math.hypot(s.w, s.h) / 2, fx: 0, fy: 0, fr: 0, nx: 0, ny: 0, nr: 0, phase: 0, stage: 'wait', t: 0, len: 0, dps: 0 });
  nextCircle(s, z);
}

function nextCircle(s, z) {
  const ph = ZONE_PHASES[z.phase], nr = Math.min(ph.r, z.r), m = Math.min(25, s.w / 4, s.h / 4);
  let x, y;
  for (let i = 0; i < 30; i++) {
    [x, y] = inDisc(z.x, z.y, z.r - nr);
    x = Math.min(Math.max(x, m), s.w - m);
    y = Math.min(Math.max(y, m), s.h - m);
    if (!hitsWall(s, x, y, 3)) break;
  }
  Object.assign(z, { nx: x, ny: y, nr, stage: 'wait', t: ph.wait, len: ph.wait });
  if (s.point && !inNext(s, s.point.x, s.point.y)) placePoint(s);
}

function tickZone(s) {
  const z = s.zone;
  if (!z) return;
  z.t--;
  if (z.stage === 'shrink') {
    const u = 1 - z.t / z.len;
    z.x = z.fx + (z.nx - z.fx) * u;
    z.y = z.fy + (z.ny - z.fy) * u;
    z.r = z.fr + (z.nr - z.fr) * u;
  }
  if (z.t > 0) return;
  if (z.stage === 'wait') {
    const ph = ZONE_PHASES[z.phase];
    Object.assign(z, { stage: 'shrink', t: ph.shrink, len: ph.shrink, fx: z.x, fy: z.y, fr: z.r, dps: ph.dps });
    s.events.push({ t: 'zone', closing: true });
  } else if (z.stage === 'shrink') {
    Object.assign(z, { x: z.nx, y: z.ny, r: z.nr });
    if (++z.phase < ZONE_PHASES.length) nextCircle(s, z);
    else Object.assign(z, { stage: 'hold', t: ZONE_HOLD, len: ZONE_HOLD });
  } else if (z.stage === 'hold') {
    const board = ranking(s).slice(0, 5).map((r) => ({ id: r.d.id, n: r.d.name, c: r.d.color, k: r.kills, d: r.deaths }));
    Object.assign(z, { stage: 'over', t: ROUND_PAUSE, len: ROUND_PAUSE, dps: 0 });
    s.events.push({ t: 'round', n: s.round ?? 1, win: board[0]?.id, board });
  } else newRound(s);
}

export const ranking = (s) => Object.values(s.dragons)
  .map((d) => ({ d, kills: 0, deaths: 0, ...s.score[d.id] }))
  .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || b.d.frags - a.d.frags);

export function newRound(s) {
  const old = Object.values(s.dragons);
  Object.assign(s, { dragons: {}, pickups: [], bullets: [], mines: [], score: {}, round: (s.round ?? 1) + 1 });
  startZone(s);
  if (s.point) startObjective(s);
  for (const o of old) {
    const d = addDragon(s, o.id, o.name, o.color, o.look);
    if (d && o.bot) d.bot = o.bot;
  }
  s.events.push({ t: 'zone', reset: true });
}

function storm(s, d) {
  const z = s.zone, h = d.body[0];
  if (z && z.dps && !inZone(s, h.x, h.y)) hurt(d, h, z.dps * DT);
}

export function startObjective(s) {
  s.point = { x: s.w / 2, y: s.h / 2, r: POINT_R, owner: null, p: 0, n: 0, wait: 0 };
  placePoint(s);
}

function placePoint(s) {
  const pt = s.point, z = s.zone;
  for (let i = 0; i < 120; i++) {
    const [x, y] = z ? inDisc(z.nx, z.ny, z.nr * 0.6) : [rand(15, s.w - 15), rand(15, s.h - 15)];
    if (hitsWall(s, x, y, i < 60 ? POINT_R : 1.5)) continue;
    Object.assign(pt, { x, y, owner: null, p: 0, n: 0, wait: 0 });
    s.events.push({ t: 'point', x, y });
    return;
  }
}

function tickPoint(s) {
  const pt = s.point;
  if (!pt) return;
  if (pt.wait > 0) { if (--pt.wait === 0) placePoint(s); return; }
  const on = Object.values(s.dragons).filter((d) => d.alive && dist(d.body[0].x, d.body[0].y, pt.x, pt.y) < pt.r);
  pt.n = on.length;
  if (on.length > 1) return;
  if (!on.length) { pt.p = Math.max(0, pt.p - 0.5); if (!pt.p) pt.owner = null; return; }
  const d = on[0];
  if (pt.owner && pt.owner !== d.id) { pt.p -= 2; if (pt.p > 0) return; pt.p = 0; }
  pt.owner = d.id;
  if (++pt.p < POINT_TICKS) return;
  for (let i = 0; i < POINT_SHARDS; i++) eatShard(s, d);
  for (let i = 0; i < POINT_ORBS; i++) { const [x, y] = inDisc(pt.x, pt.y, 2); s.pickups.push({ x, y, type: pick(TYPES), color: d.color }); }
  grantSkill(d);
  s.events.push({ t: 'capture', x: pt.x, y: pt.y, c: d.color, id: d.id, k: d.name, skill: d.equip });
  Object.assign(pt, { owner: null, p: 0, n: 0, wait: POINT_PAUSE });
}

function grantSkill(d) {
  d.equip = pick(SKILLS.filter((k) => k !== d.equip));
  d.scd = 0;
  d.boost = d.breath = d.heal = 0;
}

function status(d) {
  d.byAge++;
  if (d.burn > 0) { d.burn--; hurt(d, d.body[0], BURN_DPS * DT, d.burnBy); }
  if (d.emp > 0) d.emp--;
}

function centerCore(d) {
  const c = d.body.findIndex((b) => b.type === 'core'), m = Math.max(1, d.body.length >> 1);
  if (c < 0 || c === m || d.body[m]?.type !== 'plate') return;
  const [core, plate] = [d.body[c], d.body[m]];
  for (const k of ['type', 'hp', 'max']) [core[k], plate[k]] = [plate[k], core[k]];
}

function turnAim(d) {
  const max = AIM_TURN * DT;
  d.aim += Math.max(-max, Math.min(max, angleDiff(d.aim, d.aimWant)));
}

function impact(s, b) {
  let lo = 0, hi = 1;
  const at = (f) => [b.px + (b.x - b.px) * f, b.py + (b.y - b.py) * f];
  for (let i = 0; i < 6; i++) {
    const m = (lo + hi) / 2;
    if (hitsWall(s, ...at(m), b.r)) hi = m; else lo = m;
  }
  const [x, y] = at(lo), [hx, hy] = at(hi);
  const edge = hx < b.r * 1.5 || hy < b.r * 1.5 || hx > s.w - b.r * 1.5 || hy > s.h - b.r * 1.5;
  s.events.push({ t: b.kind === 'missile' ? 'boom' : 'wall', x, y, a: Math.atan2(b.vy, b.vx), edge, c: s.dragons[b.owner]?.color });
}

function shoot(s, id, d, kind, x, y, a, extra = {}) {
  const w = WEAPONS[kind], speed = w.speed * DT;
  if (hitsWall(s, x, y, w.r)) {
    s.events.push({ t: kind === 'missile' ? 'boom' : 'wall', x, y, a, edge: false, c: d.color });
    return;
  }
  s.bullets.push({ x, y, px: x, py: y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: w.r, owner: id, kind,
    ttl: ttlOf(w), life: ttlOf(w), dmg: w.dmg * damageMult(d), ...extra });
}

function fire(s, id, d) {
  d.reload = Math.max(d.reload - 1, -1);
  if (!d.fire || d.reload > 0) return;
  d.reload += VOLLEY_TICKS / (1 + RAPID_STEP * statsOf(d).rapid);
  const k = scaleOf(d), barrels = barrelsOf(d);
  barrels.forEach((seg, j) => {
    const a = barrelAngle(d, seg, j, barrels.length);
    const x = seg.x + Math.cos(a) * GUN_LEN * k, y = seg.y + Math.sin(a) * GUN_LEN * k;
    shoot(s, id, d, 'basic', x, y, a);
    s.events.push({ t: 'muzzle', x, y, a, c: d.color });
  });
}

function autoFire(s, id, d) {
  d.acd = Math.max(d.acd - 1, 0);
  const k = scaleOf(d);
  let fired = false;
  for (const g of autosOf(d)) {
    let best, bd = WEAPONS.auto.range;
    for (const [oid, o] of Object.entries(s.dragons)) {
      if (!o.alive || oid === id) continue;
      for (const seg of o.body) {
        const dd = dist(g.x, g.y, seg.x, seg.y);
        if (dd < bd && clear(s, g.x, g.y, seg.x, seg.y)) { bd = dd; best = seg; }
      }
    }
    if (!best) continue;
    const a = g.ta = Math.atan2(best.y - g.y, best.x - g.x);
    if (d.acd > 0) continue;
    const x = g.x + Math.cos(a) * GUN_LEN * 0.6 * k, y = g.y + Math.sin(a) * GUN_LEN * 0.6 * k;
    shoot(s, id, d, 'auto', x, y, a);
    s.events.push({ t: 'muzzle', x, y, a, c: d.color, small: true });
    fired = true;
  }
  if (fired) d.acd = AUTO_TICKS;
}

function launch(s, id, d) {
  d.mcd = Math.max(d.mcd - 1, 0);
  if (!d.cast || d.mcd > 0) return;
  d.mcd = MISSILE_CD;
  const head = d.body[0], k = scaleOf(d), n = statsOf(d).missiles;
  for (let i = 0; i < n; i++) {
    const a = d.aim + (i - (n - 1) / 2) * 0.22;
    const x = head.x + Math.cos(a) * GUN_LEN * k, y = head.y + Math.sin(a) * GUN_LEN * k;
    shoot(s, id, d, 'missile', x, y, a);
    s.events.push({ t: 'muzzle', x, y, a, c: d.color, big: true });
  }
}

function moveDragon(s, d) {
  for (const seg of d.body) { seg.px = seg.x; seg.py = seg.y; }
  const max = turnRate(d) * DT;
  d.angle += Math.max(-max, Math.min(max, angleDiff(d.angle, d.target)));
  const head = d.body[0], v = SPEED * DT * (d.boost > 0 ? BOOST_MULT : d.grind ? GRIND_SLOW : 1);
  head.x += Math.cos(d.angle) * v;
  head.y += Math.sin(d.angle) * v;
  d.grind = pushOut(s, head, HEAD_WALL_R * scaleOf(d)) > 0.01;
  if (d.grind) {
    hurt(d, head, GRIND_DPS * DT);
    s.events.push({ t: 'grind', x: head.x, y: head.y, a: d.angle, c: d.color });
  }
  const gap = SPACING * scaleOf(d);
  for (let i = 1; i < d.body.length; i++) {
    const prev = d.body[i - 1], seg = d.body[i];
    const dx = seg.x - prev.x, dy = seg.y - prev.y, len = Math.hypot(dx, dy);
    if (len > gap) {
      seg.x = prev.x + (dx * gap) / len;
      seg.y = prev.y + (dy * gap) / len;
    }
    const moved = pushOut(s, seg, SEG_WALL_R * scaleOf(d));
    if (moved > 0.03 && i % 2 === 0) s.events.push({ t: 'scrape', x: seg.x, y: seg.y, c: d.color });
  }
}

const isDead = (d) => d.body[0].hp <= 0;

function bump(s, list) {
  const hurt1 = new Set();
  const shove = (d, seg, i, dx, dy) => {
    seg.x += dx;
    seg.y += dy;
    pushOut(s, seg, (i ? SEG_WALL_R : HEAD_WALL_R) * scaleOf(d));
  };
  for (let a = 0; a < list.length; a++) {
    for (let b = a + 1; b < list.length; b++) {
      const A = list[a], B = list[b], ka = hitK(A), kb = hitK(B);
      let told = false;
      A.body.forEach((p, i) => B.body.forEach((q, j) => {
        const need = TOUCH * ((i ? SEG_R : HEAD_R) * ka + (j ? SEG_R : HEAD_R) * kb);
        let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
        if (d >= need) return;
        if (d < 1e-6) { dx = Math.cos(A.angle); dy = Math.sin(A.angle); d = 1; }
        const push = (need - d) / 2, nx = dx / d, ny = dy / d;
        shove(A, p, i, -nx * push, -ny * push);
        shove(B, q, j, nx * push, ny * push);
        for (const [dr, seg, other] of [[A, p, B], [B, q, A]]) if (!hurt1.has(seg)) { hurt1.add(seg); hurt(dr, seg, BUMP_DPS * DT, other.id); }
        if (!i) A.grind = true;
        if (!j) B.grind = true;
        if (!told) { told = true; s.events.push({ t: 'bump', x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, a: Math.atan2(dy, dx), c: A.color, c2: B.color }); }
      }));
    }
  }
}

function drop(s, d, blocks, bonus = 0) {
  const put = (x, y, type) => s.pickups.push({
    x: Math.min(Math.max(x, 0.3), s.w - 0.3), y: Math.min(Math.max(y, 0.3), s.h - 0.3), type, color: d.color });
  for (const seg of blocks) {
    if (TYPES.includes(seg.type)) put(seg.x, seg.y, seg.type);
    else if (Math.random() < PLATE_ORB) put(seg.x, seg.y, pick(TYPES));
  }
  const shards = Math.min(120, blocks.length * 2 + bonus);
  for (let i = 0; i < shards; i++) {
    const seg = blocks[i % blocks.length];
    put(seg.x + rand(-0.5, 0.5), seg.y + rand(-0.5, 0.5), 'frag');
  }
}

function scatter(s, d) {
  const by = d.by && d.byAge <= KILL_CREDIT && d.by !== d.id ? s.dragons[d.by] : null;
  const sc = (id) => (s.score[id] ??= { kills: 0, deaths: 0 });
  sc(d.id).deaths++;
  if (by) sc(by.id).kills++;
  s.events.push({ t: 'kill', kid: by?.id, k: by?.name, kc: by?.color, vid: d.id, v: d.name, vc: d.color });
  s.events.push({ t: 'death', x: d.body[0].x, y: d.body[0].y, c: d.color, k: scaleOf(d) });
  drop(s, d, d.body, Math.floor(d.frags / 2));
  d.alive = false;
  d.body = [];
}

function cutDead(s, d) {
  const i = d.body.findIndex((seg, n) => n > 0 && seg.hp <= 0);
  if (i < 0) return;
  s.events.push({ t: 'cut', x: d.body[i].x, y: d.body[i].y, c: d.color, k: scaleOf(d) });
  drop(s, d, d.body.slice(i));
  d.body.length = i;
  d.shield = Math.min(d.shield, statsOf(d).shieldMax);
  centerCore(d);
}

function collect(s, d) {
  const h = d.body[0], range = PICKUP_RANGE * scaleOf(d);
  for (let i = s.pickups.length - 1; i >= 0; i--) {
    const p = s.pickups[i], dx = p.x - h.x, dy = p.y - h.y;
    if (dx > range || dx < -range || dy > range || dy < -range || dx * dx + dy * dy > range * range) continue;
    s.pickups.splice(i, 1);
    s.events.push({ t: 'pickup', x: p.x, y: p.y, c: p.color, orb: p.type !== 'frag' });
    if (p.type === 'frag') { eatShard(s, d); continue; }
    const type = !hasCore(d) ? 'core' : d.body.filter((b) => b.type === p.type).length < capOf(p.type, d.level) ? p.type : 'plate';
    growTail(d, type);
    centerCore(d);
    if (type === 'shield') d.shield = Math.min(statsOf(d).shieldMax, d.shield + SHIELD_STEP);
  }
}

function growTail(d, type) {
  const tail = d.body.at(-1), max = Math.round(baseHp(type) * hpMult(d.level));
  d.body.push({ x: tail.x, y: tail.y, px: tail.px, py: tail.py, hp: max, max, type });
}

function eatShard(s, d) {
  d.frags++;
  const level = Math.floor(Math.min(d.frags, MAX_FRAGS) / FRAGS_PER_LEVEL);
  if (level === d.level) return;
  d.level = level;
  s.events.push({ t: 'level', x: d.body[0].x, y: d.body[0].y, c: d.color });
  d.body.forEach((seg) => {
    const max = Math.round(baseHp(seg.type) * hpMult(level));
    seg.hp += max - seg.max;
    seg.max = max;
  });
}

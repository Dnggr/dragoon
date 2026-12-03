import { pickMap, mapOf } from './map.js';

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
  { r: 170, wait: secs(35), shrink: secs(30), dps: 2 },
  { r: 110, wait: secs(30), shrink: secs(28), dps: 4 },
  { r: 64, wait: secs(28), shrink: secs(25), dps: 7 },
  { r: 36, wait: secs(25), shrink: secs(22), dps: 11 },
  { r: 18, wait: secs(22), shrink: secs(20), dps: 16 },
  { r: 10, wait: secs(20), shrink: secs(18), dps: 20 },
];
export const ZONE_HOLD = secs(60);
export const CROWN_TICKS = secs(20);
const CROWN_WARN = [secs(10), secs(15)];
export const BOSS_ID = 'boss';
export const TEAMS = [{ name: 'RED', color: '#ff4d4d' }, { name: 'BLUE', color: '#3d9bff' }];
export const TEAM_GOAL = 25;
const WYRM_LOOK = { skin: 'basilisk', gun: 'heavy3d', bullet: 'plasma', missile: 'hornet3d' };
export const WYRMS = [
  { name: 'THE VOID WYRM', color: '#8b3dff', rgb: '160,80,255', hint: 'plasma novas and homing missiles' },
  { name: 'THE FROST WYRM', color: '#3fb8ff', rgb: '80,190,255', hint: 'its shots freeze you: you slow down' },
  { name: 'THE FIRE WYRM', color: '#ff5a1f', rgb: '255,110,30', hint: 'its trail burns: do not cross it' },
].map((w) => ({ ...w, look: WYRM_LOOK }));
export const wyrmOf = (v) => WYRMS[v] ?? WYRMS[0];
export const todayWyrm = (now = Date.now()) => Math.floor(now / 86400000) % WYRMS.length;
export const BOSS_WHO = WYRMS[0];
export const CHILL_TICKS = secs(2.5);
const CHILL_SLOW = 0.6;
const FIRE_EVERY = 4;
const FIRE_LIFE = secs(6);
const FIRE_R = 2.2;
export const BOSS_LAIR = 40;
export const BOSS_WARN = secs(10);
export const BOSS_PHASE = 1;
const BOSS_LEAVE_PHASE = 4;
const BOSS_SIZE = 2.6;
const BOSS_SPEED = 0.5;
const BOSS_LEVEL = 10;
export const BOSS_HEAD = 900;
const BOSS_BLOCK = 160;
const BOSS_NOVA = secs(5);
const BOSS_NOVA_N = 20;
const BOSS_VOLLEY = secs(7);
const BOSS_BUMP = 4;
const BOSS_SHARDS = 60;
const BOSS_ORBS = 8;
const BOSS_CRATES = 2;
const BOSS_BODY = 'head gun plate gun plate plate gun rapid core plate gun rapid plate missile gun plate plate gun rapid plate gun plate plate plate'.split(' ');
export const BOUNTY_MIN = 2;
const BOUNTY_SHARDS = 30;
const BOUNTY_ORBS = 4;
export const MULTI_TICKS = secs(5);
export const SHUTDOWN_STREAK = 3;
export const DROP_WARN = secs(12);
const CRATE_SHARDS = 15;
const CRATE_ORBS = 3;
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

export const scaleOf = (d) => d.size ?? 1 + SCALE_PER_FRAG * Math.min(d.frags, MAX_FRAGS);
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

export function createState(w = 80, h = 60, walls = [], map = null) {
  return { tick: 0, w, h, walls, map, stats: {}, broken: [], wallHp: {}, dragons: {}, pickups: [], bullets: [], mines: [], score: {}, zone: null, point: null, bounty: null, drop: null, boss: null, events: [] };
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
    if (s.boss?.live && dist(x, y, s.boss.x, s.boss.y) < s.boss.r + 4) continue;
    const crowded = Object.values(s.dragons).some((o) =>
      o.alive && o.body.some((seg) => dist(x, y, seg.x, seg.y) < safe));
    if (crowded) continue;
    if (s.boss) s.boss.in = s.boss.in.filter((i) => i !== id);
    const d = (s.dragons[id] = newDragon(id, name, color, look, angle, body));
    if (s.teams) { d.team = s.teamOf[id] ??= smallerTeam(s, id); d.color = TEAMS[d.team].color; }
    return d;
  }
}

function smallerTeam(s, id) {
  const n = [0, 0];
  for (const d of Object.values(s.dragons)) if (d.id !== id && !d.boss && d.team !== undefined) n[d.team]++;
  return n[1] < n[0] ? 1 : 0;
}

export function setTeams(s, teamOf = {}) {
  s.teams = true;
  s.teamOf = teamOf;
}

export const mates = (s, a, b) => !!s.teams && !!a && !!b && a.team !== undefined && a.team === b.team;

function newDragon(id, name, color, look, angle, body) {
  return { id, name, color, alive: true, grind: false, angle, target: angle, aim: angle, aimWant: angle, pt: null, by: null, byAge: 0, burnBy: null, fire: false, cast: false, reload: 0, mcd: 0, shield: 0, sdelay: 0, equip: null, use: false, scd: 0, boost: 0, breath: 0, heal: 0, burn: 0, emp: 0, acd: 0, frags: 0, level: 0, look, body };
}

const nearLair = (s, x, y, pad) => !!s.boss && dist(x, y, s.boss.x, s.boss.y) < s.boss.r + pad;
export const locked = (s, d) => !!s.boss?.live && s.boss.in.includes(d.id);
export const safeInLair = (s, x, y) => !!s.boss?.live && dist(x, y, s.boss.x, s.boss.y) < s.boss.r;
const inLair = (s, d) => !!s.boss?.live && !d.boss && d.alive && d.body.length > 0 && dist(d.body[0].x, d.body[0].y, s.boss.x, s.boss.y) < s.boss.r;
export const truce = (s, a, b) => !!a && !!b && a !== b && !a.boss && !b.boss && (inLair(s, a) || inLair(s, b) || mates(s, a, b));
let world = null;
export const WALL_HP = 240;
const VENT_PERIOD = secs(9);
export const VENT_WARN = secs(2);
const VENT_BURN = secs(1.5);
const VENT_STAGGER = 37;
const VENT_DPS = 30;
export const GRASS_SEE = 7;
const ICE_GRIP = 0.06;
const ICE_BOOST = 1.15;
export const EMOTES = 4;
const EMOTE_GAP = secs(1.5);
const TAUNT_CHANCE = 0.3;
const statOf = (s, id) => (s.stats[id] ??= { dmg: 0, len: 0, cuts: 0, boss: 0 });
function emote(s, d, i) {
  if (s.tick - (d.emoteAt ?? -EMOTE_GAP) < EMOTE_GAP) return;
  d.emoteAt = s.tick;
  s.events.push({ t: 'emote', id: d.id, i });
}

function awards(s) {
  const rows = Object.entries(s.stats).filter(([id]) => s.dragons[id] && !s.dragons[id].boss);
  const best = (label, val, min) => {
    const top = rows.map(([id, t]) => [id, val(id, t)]).filter(([, v]) => v >= min).sort((a, b) => b[1] - a[1])[0];
    return top && { a: label, id: top[0], n: s.dragons[top[0]].name, c: s.dragons[top[0]].color, v: Math.round(top[1]) };
  };
  const sc = (id) => s.score[id] ?? { kills: 0, deaths: 0 };
  return [
    best('Destroyer', (id, t) => t.dmg, 50),
    best('Boss Slayer', (id, t) => t.boss, 20),
    best('Titan', (id, t) => t.len, 8),
    best('Butcher', (id, t) => t.cuts, 5),
    best('Survivor', (id) => sc(id).kills * 2 - sc(id).deaths * 3, 1),
  ].filter(Boolean);
}

function planBoss(s) {
  const z = s.zone;
  for (let i = 0; i < 80; i++) {
    const [x, y] = inDisc(z.nx, z.ny, z.nr * 0.3);
    if (x < BOSS_LAIR || y < BOSS_LAIR || x > s.w - BOSS_LAIR || y > s.h - BOSS_LAIR || hitsWall(s, x, y, 5)) continue;
    const v = s.wyrm ?? todayWyrm();
    s.boss = { x, y, r: BOSS_LAIR, t: BOSS_WARN, live: false, hp: BOSS_HEAD, max: BOSS_HEAD, dmg: {}, in: [], nova: BOSS_NOVA, volley: BOSS_VOLLEY, v, fires: [] };
    s.events.push({ t: 'bosswarn', x, y, v });
    if (s.point && !s.point.crown && !s.point.wait && nearLair(s, s.point.x, s.point.y, POINT_R)) placePoint(s);
    return;
  }
}

function spawnBoss(s) {
  const b = s.boss, k = BOSS_SIZE, angle = rand(0, Math.PI * 2);
  const body = BOSS_BODY.map((type, i) => {
    const x = b.x - Math.cos(angle) * SPACING * k * i * 0.5, y = b.y - Math.sin(angle) * SPACING * k * i * 0.5, hp = i ? BOSS_BLOCK : BOSS_HEAD;
    return { x, y, px: x, py: y, hp, max: hp, type };
  });
  const w = wyrmOf(b.v), d = newDragon(BOSS_ID, w.name, w.color, w.look, angle, body);
  Object.assign(d, { boss: true, size: BOSS_SIZE, speed: BOSS_SPEED, level: BOSS_LEVEL, frags: MAX_FRAGS });
  s.dragons[BOSS_ID] = d;
  b.live = true;
  s.events.push({ t: 'boss', x: b.x, y: b.y, v: b.v });
}

function tickBoss(s) {
  const b = s.boss;
  if (!b) return;
  if (!b.live) { if (--b.t <= 0) spawnBoss(s); return; }
  const d = s.dragons[BOSS_ID];
  if (!d?.alive) return;
  const h = d.body[0];
  b.fires = b.fires.filter((f) => --f.t > 0);
  if (b.v === 2) {
    const tail = d.body[d.body.length - 1];
    if (s.tick % FIRE_EVERY === 0) b.fires.push({ x: tail.x, y: tail.y, t: FIRE_LIFE });
    for (const o of Object.values(s.dragons)) {
      if (!o.alive || o.boss || !b.fires.some((f) => dist(o.body[0].x, o.body[0].y, f.x, f.y) < FIRE_R)) continue;
      o.burn = BURN_TICKS;
      o.burnBy = BOSS_ID;
    }
  }
  b.hp = Math.max(0, h.hp);
  b.in = b.in.filter((id) => s.dragons[id]?.alive);
  for (const o of Object.values(s.dragons)) {
    if (!inLair(s, o) || b.in.includes(o.id)) continue;
    b.in.push(o.id);
    s.events.push({ t: 'locked', id: o.id, x: o.body[0].x, y: o.body[0].y, c: o.color });
  }
  const near = Object.values(s.dragons).filter((o) => o.alive && !o.boss && dist(o.body[0].x, o.body[0].y, b.x, b.y) < b.r + 6);
  const foe = near.sort((p, q) => dist(p.body[0].x, p.body[0].y, h.x, h.y) - dist(q.body[0].x, q.body[0].y, h.x, h.y))[0];
  const home = dist(h.x, h.y, b.x, b.y) > b.r * 0.75;
  if (foe) {
    const f = foe.body[0], fd = dist(f.x, f.y, h.x, h.y);
    d.target = home ? Math.atan2(b.y - h.y, b.x - h.x) : Math.atan2(f.y - h.y, f.x - h.x);
    d.pt = { x: f.x, y: f.y };
    d.aimWant = Math.atan2(f.y - h.y, f.x - h.x);
    d.fire = fd < WEAPONS.basic.range * 1.2;
  } else {
    const a = s.tick / 60;
    d.target = Math.atan2(b.y + Math.sin(a) * b.r * 0.5 - h.y, b.x + Math.cos(a) * b.r * 0.5 - h.x);
    d.fire = false;
    d.pt = null;
  }
  if (--b.nova <= 0 && foe) {
    b.nova = BOSS_NOVA;
    for (let i = 0; i < BOSS_NOVA_N; i++) {
      const a = (i / BOSS_NOVA_N) * Math.PI * 2 + s.tick * 0.01;
      shoot(s, BOSS_ID, d, 'basic', h.x + Math.cos(a) * BOSS_SIZE * 0.8, h.y + Math.sin(a) * BOSS_SIZE * 0.8, a);
    }
    s.events.push({ t: 'nova', x: h.x, y: h.y, c: d.color });
  }
  if (--b.volley <= 0 && foe) {
    b.volley = BOSS_VOLLEY;
    for (const o of near.slice(0, 3)) {
      const a = Math.atan2(o.body[0].y - h.y, o.body[0].x - h.x), x = h.x + Math.cos(a) * BOSS_SIZE, y = h.y + Math.sin(a) * BOSS_SIZE;
      shoot(s, BOSS_ID, d, 'missile', x, y, a);
      s.events.push({ t: 'muzzle', x, y, a, c: d.color, big: true });
    }
  }
}

function bossDown(s, d) {
  const b = s.boss, h = d.body[0], by = d.by && d.byAge <= KILL_CREDIT ? s.dragons[d.by] : null, w = wyrmOf(b?.v);
  const ids = Object.entries(b?.dmg ?? {}).filter(([id, v]) => v >= 20 && s.dragons[id]).sort((p, q) => q[1] - p[1]).map(([id]) => id);
  s.events.push({ t: 'bossdown', x: h.x, y: h.y, kid: by?.id, k: by?.name, kc: by?.color, ids, in: b?.in ?? [], v: b?.v ?? 0 });
  s.events.push({ t: 'death', x: h.x, y: h.y, c: d.color, k: BOSS_SIZE });
  drop(s, d, d.body, BOSS_SHARDS);
  for (let i = 0; i < BOSS_ORBS; i++) { const [x, y] = inDisc(h.x, h.y, 3); s.pickups.push({ x, y, type: pick(TYPES), color: w.color }); }
  for (let i = 0; i < BOSS_CRATES; i++) { const [x, y] = inDisc(h.x, h.y, 2.5); s.pickups.push({ x, y, type: 'crate', color: '#ffd24a' }); }
  delete s.dragons[BOSS_ID];
  s.boss = null;
}

function bossLeave(s) {
  if (!s.boss) return;
  const d = s.dragons[BOSS_ID];
  if (d) s.events.push({ t: 'bossleave', x: d.body[0].x, y: d.body[0].y });
  delete s.dragons[BOSS_ID];
  s.boss = null;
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
  world = s;
  tickZone(s);
  tickBoss(s);
  tickVents(s);
  teamGoal(s);
  const alive = Object.values(s.dragons).filter((d) => d.alive);
  Object.entries(s.dragons).forEach(([id, d]) => {
    if (!d.alive) return;
    const inp = inputs[id] || {};
    if (Number.isFinite(inp.angle)) d.target = inp.angle;
    if (Number.isFinite(inp.aim)) d.aimWant = inp.aim;
    if (Number.isInteger(inp.emote) && inp.emote >= 0 && inp.emote < EMOTES) emote(s, d, inp.emote);
    if (s.stats && !d.boss) { const t = statOf(s, id); if (d.body.length > t.len) t.len = d.body.length; }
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
  tickDrop(s);
  tickBounty(s);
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
    if (hitsWall(s, b.x, b.y, b.r)) { chip(s, b); impact(s, b); return false; }
    if (--b.ttl > 0) return true;
    s.events.push({ t: b.kind === 'missile' ? 'boom' : 'fizzle', x: b.x, y: b.y, c: s.dragons[b.owner]?.color });
    return false;
  });
}

function chip(s, b) {
  const w = s.walls.find((w) => w.b && dist(b.x, b.y, Math.min(Math.max(b.x, w.x), w.x + w.w), Math.min(Math.max(b.y, w.y), w.y + w.h + WALL_LIP)) < b.r + 0.05);
  if (!w) return;
  const hp = (s.wallHp[w.i] ?? WALL_HP) - b.dmg;
  s.wallHp[w.i] = hp;
  if (hp > 0) return;
  s.walls = s.walls.filter((x) => x !== w);
  s.broken.push(w.i);
  delete s.wallHp[w.i];
  s.events.push({ t: 'wallbreak', x: w.x + w.w / 2, y: w.y + w.h / 2, w: w.w, h: w.h });
}

export const ventPhase = (tick, i) => {
  const t = (tick + i * VENT_STAGGER) % VENT_PERIOD;
  return t < VENT_PERIOD - VENT_WARN - VENT_BURN ? 0 : t < VENT_PERIOD - VENT_BURN ? 1 : 2;
};
export const inGrass = (s, x, y) => !!s.map && mapOf(s.map).grass.some((g) => dist(x, y, g.x, g.y) < g.r);
export const hidden = (s, d, x, y) => !d.boss && !d.fire && d.alive && d.body.length > 0 && dist(d.body[0].x, d.body[0].y, x, y) > GRASS_SEE && inGrass(s, d.body[0].x, d.body[0].y);
const onIce = (s, x, y) => !!s.map && mapOf(s.map).ice.some((p) => dist(x, y, p.x, p.y) < p.r);

function tickVents(s) {
  if (!s.map) return;
  mapOf(s.map).vents.forEach((v, i) => {
    const ph = ventPhase(s.tick, i);
    if (ph === 2 && ventPhase(s.tick - 1, i) !== 2) s.events.push({ t: 'erupt', x: v.x, y: v.y, r: v.r });
    if (ph !== 2) return;
    for (const d of Object.values(s.dragons)) {
      if (!d.alive || d.boss) continue;
      for (const seg of d.body) if (dist(seg.x, seg.y, v.x, v.y) < v.r) hurt(d, seg, VENT_DPS * DT, undefined, 'lava');
    }
  });
}

function seek(s, b) {
  const w = WEAPONS.missile;
  let best, bd = w.seek;
  for (const [id, o] of Object.entries(s.dragons)) {
    if (!o.alive || id === b.owner || truce(s, o, s.dragons[b.owner])) continue;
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
  const shooter = s.dragons[b.owner];
  for (const [id, o] of Object.entries(s.dragons)) {
    if (!o.alive || id === b.owner || truce(s, o, shooter)) continue;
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
  hurt(o, seg, b.dmg, b.owner, b.kind);
  if (b.owner === BOSS_ID && s.boss?.v === 1 && !o.boss) { o.chill = CHILL_TICKS; s.events.push({ t: 'chill', x, y, id: o.id }); }
  const e = { t: b.kind === 'missile' ? 'boom' : 'hit', x, y, a: Math.atan2(b.vy, b.vx), c: o.color, shield: shielded, dmg: b.dmg, id: o.id, by: b.owner };
  s.events.push(e);
}

function hurt(d, seg, amount, by, what) {
  if (by && world && truce(world, d, world.dragons[by])) return;
  if (d.boss && by && world?.boss) world.boss.dmg[by] = (world.boss.dmg[by] ?? 0) + amount;
  if (by && by !== d.id && world?.stats) { const t = statOf(world, by); if (d.boss) t.boss += amount; else t.dmg += amount; }
  d.sdelay = SHIELD_DELAY;
  if (what) d.hit = what;
  if (by) { d.by = by; d.byAge = 0; d.byWhat = what; }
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
    if (o === d || !o.alive || truce(s, o, d)) continue;
    let best, bd = BREATH_RANGE;
    for (const seg of o.body) {
      const dd = dist(h.x, h.y, seg.x, seg.y);
      if (dd < bd && Math.abs(angleDiff(d.aim, Math.atan2(seg.y - h.y, seg.x - h.x))) < BREATH_HALF && clear(s, h.x, h.y, seg.x, seg.y)) { bd = dd; best = seg; }
    }
    if (!best) continue;
    hurt(o, best, dmg, id, 'breath');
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
      if (!o.alive || id === m.owner || truce(s, o, s.dragons[m.owner])) continue;
      const k = hitK(o), seg = o.body.find((b, i) => dist(b.x, b.y, m.x, m.y) < MINE_R + (i ? SEG_R : HEAD_R) * k);
      if (!seg) continue;
      hurt(o, seg, m.dmg, m.owner, 'mine');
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
    const bd = s.boss ? dist(x, y, s.boss.x, s.boss.y) : 0;
    if (s.boss && i < 25 && (bd > nr + s.boss.r * 0.3 || bd < s.boss.r * 0.6)) continue;
    if (!hitsWall(s, x, y, 3)) break;
  }
  Object.assign(z, { nx: x, ny: y, nr, stage: 'wait', t: ph.wait, len: ph.wait });
  if (s.point && z.phase === ZONE_PHASES.length - 1) crownOn(s);
  else if (s.point && !inNext(s, s.point.x, s.point.y)) placePoint(s);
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
    if (z.phase === BOSS_PHASE) planBoss(s);
    else if (z.phase < ZONE_PHASES.length - 1) planDrop(s);
    if (z.phase === BOSS_LEAVE_PHASE) bossLeave(s);
  } else if (z.stage === 'shrink') {
    Object.assign(z, { x: z.nx, y: z.ny, r: z.nr });
    if (++z.phase < ZONE_PHASES.length) nextCircle(s, z);
    else Object.assign(z, { stage: 'hold', t: ZONE_HOLD, len: ZONE_HOLD });
  } else if (z.stage === 'hold') {
    const ct = s.point?.ct ?? {}, best = Object.keys(ct).filter((id) => s.dragons[id]).sort((a, b) => ct[b] - ct[a])[0];
    endRound(s, best, false);
  } else newRound(s);
}

function endRound(s, win, crowned) {
  const ct = s.point?.ct ?? {}, rows = ranking(s);
  const i = rows.findIndex((r) => r.d.id === win);
  if (i > 0) rows.unshift(...rows.splice(i, 1));
  const board = rows.slice(0, 5).map((r) => ({ id: r.d.id, n: r.d.name, c: r.d.color, k: r.kills, d: r.deaths, cr: Math.floor(((ct[r.d.id] ?? 0) * TICK_MS) / 1000) }));
  Object.assign(s.zone, { stage: 'over', t: ROUND_PAUSE, len: ROUND_PAUSE, dps: 0 });
  if (s.point) Object.assign(s.point, { owner: null, n: 0 });
  const me = Object.fromEntries(Object.entries(s.stats).map(([id, t]) => [id, [Math.round(t.dmg), t.len, t.cuts, Math.round(t.boss), Math.floor(((ct[id] ?? 0) * TICK_MS) / 1000)]]));
  const team = s.teams ? s.dragons[win]?.team ?? teamLead(s) : undefined;
  const wins = team === undefined ? [] : Object.values(s.dragons).filter((d) => d.team === team).map((d) => d.id);
  s.events.push({ t: 'round', n: s.round ?? 1, win: board[0]?.id, board, crown: crowned, aw: awards(s), st: me, ...(team === undefined ? {} : { team, wins, tk: teamKills(s) }) });
}

function crownOn(s) {
  const z = s.zone, pt = s.point;
  let x = z.nx, y = z.ny;
  for (let i = 0; i < 80 && hitsWall(s, x, y, POINT_R * 0.6); i++) [x, y] = inDisc(z.nx, z.ny, z.nr * 0.6);
  Object.assign(pt, { x, y, owner: null, p: 0, n: 0, wait: 0, crown: true, ct: {} });
  s.events.push({ t: 'crown', x, y });
}

function tickCrown(s) {
  const pt = s.point;
  if (s.zone?.stage === 'over') return;
  const on = Object.values(s.dragons).filter((d) => d.alive && !d.boss && dist(d.body[0].x, d.body[0].y, pt.x, pt.y) < pt.r);
  pt.n = on.length;
  if (!on.some((d) => d.id === pt.owner)) {
    const near = on.sort((a, b) => dist(a.body[0].x, a.body[0].y, pt.x, pt.y) - dist(b.body[0].x, b.body[0].y, pt.x, pt.y))[0];
    pt.owner = near?.id ?? null;
  }
  if (!pt.owner) { pt.p = 0; return; }
  const d = s.dragons[pt.owner], t = (pt.ct[d.id] = (pt.ct[d.id] ?? 0) + 1);
  pt.p = t;
  if (CROWN_WARN.includes(t)) s.events.push({ t: 'crownwarn', id: d.id, k: d.name, c: d.color, s: Math.round((t * TICK_MS) / 1000) });
  if (t >= CROWN_TICKS) endRound(s, d.id, true);
}

function teamGoal(s) {
  if (!s.teams || !s.zone || s.zone.stage === 'over') return;
  const won = teamKills(s).findIndex((k) => k >= TEAM_GOAL);
  if (won < 0) return;
  const best = ranking(s).find((r) => r.d.team === won);
  if (best) endRound(s, best.d.id, false);
}

export const teamKills = (s) => {
  const k = [0, 0];
  for (const d of Object.values(s.dragons)) if (d.team !== undefined) k[d.team] += s.score[d.id]?.kills ?? 0;
  return k;
};
const teamLead = (s) => { const [r, b] = teamKills(s); return b > r ? 1 : 0; };

export const ranking = (s) => Object.values(s.dragons)
  .filter((d) => !d.boss)
  .map((d) => ({ d, kills: 0, deaths: 0, ...s.score[d.id] }))
  .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || b.d.frags - a.d.frags);

export function newRound(s) {
  const old = Object.values(s.dragons);
  if (s.map) { const m = pickMap(s.map); Object.assign(s, { map: m.id, walls: m.walls, broken: [], wallHp: {} }); }
  Object.assign(s, { dragons: {}, pickups: [], bullets: [], mines: [], score: {}, bounty: null, drop: null, boss: null, stats: {}, round: (s.round ?? 1) + 1 });
  startZone(s);
  if (s.point) startObjective(s);
  for (const o of old) {
    if (o.boss) continue;
    const d = addDragon(s, o.id, o.name, o.color, o.look);
    if (d && o.bot) d.bot = o.bot;
  }
  s.events.push({ t: 'zone', reset: true });
}

function storm(s, d) {
  if (d.boss || inLair(s, d)) return;
  const z = s.zone, h = d.body[0];
  if (z && z.dps && !inZone(s, h.x, h.y)) hurt(d, h, z.dps * DT, undefined, 'storm');
}

export function startObjective(s) {
  s.point = { x: s.w / 2, y: s.h / 2, r: POINT_R, owner: null, p: 0, n: 0, wait: 0 };
  placePoint(s);
}

function placePoint(s) {
  const pt = s.point, z = s.zone;
  for (let i = 0; i < 120; i++) {
    const [x, y] = z ? inDisc(z.nx, z.ny, z.nr * (i < 40 ? 0.6 : 0.9)) : [rand(15, s.w - 15), rand(15, s.h - 15)];
    if (hitsWall(s, x, y, i < 60 ? POINT_R : 1.5) || (i < 100 && nearLair(s, x, y, POINT_R))) continue;
    Object.assign(pt, { x, y, owner: null, p: 0, n: 0, wait: 0 });
    s.events.push({ t: 'point', x, y });
    return;
  }
}

function tickPoint(s) {
  const pt = s.point;
  if (!pt) return;
  if (pt.crown) return tickCrown(s);
  if (pt.wait > 0) { if (--pt.wait === 0) placePoint(s); return; }
  const on = Object.values(s.dragons).filter((d) => d.alive && !d.boss && dist(d.body[0].x, d.body[0].y, pt.x, pt.y) < pt.r);
  pt.n = on.length;
  if (new Set(on.map((d) => (s.teams ? d.team : d.id))).size > 1) return;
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

function planDrop(s) {
  const z = s.zone;
  for (let i = 0; i < 60; i++) {
    const [x, y] = inDisc(z.nx, z.ny, z.nr * 0.6);
    if (x < 2 || y < 2 || x > s.w - 2 || y > s.h - 2 || hitsWall(s, x, y, 1.5) || (i < 50 && nearLair(s, x, y, 3))) continue;
    s.drop = { x, y, t: DROP_WARN };
    s.events.push({ t: 'drop', x, y });
    return;
  }
}

function tickDrop(s) {
  const dr = s.drop;
  if (!dr || --dr.t > 0) return;
  s.pickups.push({ x: dr.x, y: dr.y, type: 'crate', color: '#ffd24a' });
  s.events.push({ t: 'land', x: dr.x, y: dr.y });
  s.drop = null;
}

function openCrate(s, d, p) {
  grantSkill(d);
  for (let i = 0; i < CRATE_SHARDS; i++) eatShard(s, d);
  for (let i = 0; i < CRATE_ORBS; i++) gainOrb(d, pick(TYPES));
  d.shield = statsOf(d).shieldMax;
  s.events.push({ t: 'crate', x: p.x, y: p.y, c: d.color, id: d.id, k: d.name, skill: d.equip });
}

function bountyOf(s) {
  let best = BOUNTY_MIN - 1, who = [];
  for (const d of Object.values(s.dragons)) {
    if (!d.alive || d.boss) continue;
    const k = s.score[d.id]?.kills ?? 0;
    if (k > best) { best = k; who = [d.id]; } else if (k === best) who.push(d.id);
  }
  if (!who.length) return null;
  return who.includes(s.bounty) ? s.bounty : who.length === 1 ? who[0] : null;
}

function tickBounty(s) {
  const id = bountyOf(s);
  if (id === s.bounty) return;
  s.bounty = id;
  const d = id && s.dragons[id];
  if (d) s.events.push({ t: 'bounty', id, k: d.name, c: d.color, n: s.score[id]?.kills ?? 0 });
}

function grantSkill(d) {
  d.equip = pick(SKILLS.filter((k) => k !== d.equip));
  d.scd = 0;
  d.boost = d.breath = d.heal = 0;
}

function status(d) {
  d.byAge++;
  if (d.chill > 0) d.chill--;
  if (d.burn > 0) { d.burn--; hurt(d, d.body[0], BURN_DPS * DT, d.burnBy, 'burn'); }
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
      if (!o.alive || oid === id || truce(s, o, d)) continue;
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
  const head = d.body[0], v = SPEED * DT * (d.speed ?? 1) * (d.boost > 0 ? BOOST_MULT : d.grind && !d.boss ? GRIND_SLOW : 1) * (d.chill > 0 ? CHILL_SLOW : 1);
  const fx = Math.cos(d.angle) * v, fy = Math.sin(d.angle) * v, slip = !d.boss && onIce(s, head.x, head.y);
  d.vx = slip ? (d.vx ?? fx) + (fx * ICE_BOOST - (d.vx ?? fx)) * ICE_GRIP : fx;
  d.vy = slip ? (d.vy ?? fy) + (fy * ICE_BOOST - (d.vy ?? fy)) * ICE_GRIP : fy;
  head.x += d.vx;
  head.y += d.vy;
  if (locked(s, d)) keepIn(s.boss, head, HEAD_R * 1.5);
  d.grind = pushOut(s, head, HEAD_WALL_R * scaleOf(d)) > 0.01;
  if (d.grind && !d.boss) {
    hurt(d, head, GRIND_DPS * DT, undefined, 'wall');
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

export function predictMove(s, d, angle) {
  if (Number.isFinite(angle)) d.target = angle;
  moveDragon(s, d);
}

function keepIn(b, p, pad) {
  const dx = p.x - b.x, dy = p.y - b.y, len = Math.hypot(dx, dy), max = b.r - pad;
  if (len <= max) return;
  p.x = b.x + (dx * max) / len;
  p.y = b.y + (dy * max) / len;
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
        const push = (need - d) / 2, nx = dx / d, ny = dy / d, wa = A.boss ? 0 : B.boss ? 2 : 1, wb = B.boss ? 0 : A.boss ? 2 : 1;
        shove(A, p, i, -nx * push * wa, -ny * push * wa);
        shove(B, q, j, nx * push * wb, ny * push * wb);
        for (const [dr, seg, other] of [[A, p, B], [B, q, A]]) if (!hurt1.has(seg)) { hurt1.add(seg); hurt(dr, seg, BUMP_DPS * DT * (other.boss ? BOSS_BUMP : 1), other.id, 'bump'); }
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
  if (d.boss) return bossDown(s, d);
  const by = d.by && d.byAge <= KILL_CREDIT && d.by !== d.id ? s.dragons[d.by] : null;
  const sc = (id) => (s.score[id] ??= { kills: 0, deaths: 0, streak: 0 });
  const vs = sc(d.id), lost = vs.streak ?? 0, wanted = s.bounty === d.id;
  vs.deaths++;
  vs.streak = 0;
  const e = { t: 'kill', kid: by?.id, k: by?.name, kc: by?.color, vid: d.id, v: d.name, vc: d.color, lost, w: by ? d.byWhat : d.hit, kl: by?.body.length, kv: by?.level };
  if (by) {
    const ks = sc(by.id);
    ks.kills++;
    ks.streak = (ks.streak ?? 0) + 1;
    ks.multi = s.tick - (ks.at ?? -Infinity) <= MULTI_TICKS ? (ks.multi ?? 1) + 1 : 1;
    ks.at = s.tick;
    Object.assign(e, { streak: ks.streak, multi: ks.multi, shut: lost >= SHUTDOWN_STREAK, rev: ks.foe === d.id, bounty: wanted });
    if (ks.foe === d.id) ks.foe = null;
    vs.foe = by.id;
  }
  if (wanted) s.bounty = null;
  s.events.push(e);
  if (by?.bot && !by.boss && Math.random() < TAUNT_CHANCE) emote(s, by, Math.random() < 0.5 ? 0 : 3);
  s.events.push({ t: 'death', x: d.body[0].x, y: d.body[0].y, c: d.color, k: scaleOf(d) });
  drop(s, d, d.body, Math.floor(d.frags / 2) + (wanted ? BOUNTY_SHARDS : 0));
  if (wanted) for (let i = 0; i < BOUNTY_ORBS; i++) { const [x, y] = inDisc(d.body[0].x, d.body[0].y, 1.5); s.pickups.push({ x, y, type: pick(TYPES), color: '#ffd24a' }); }
  d.alive = false;
  d.body = [];
}

function cutDead(s, d) {
  const i = d.body.findIndex((seg, n) => n > 0 && seg.hp <= 0);
  if (i < 0) return;
  const by = d.by && d.byAge <= KILL_CREDIT && d.by !== d.id ? d.by : undefined;
  s.events.push({ t: 'cut', x: d.body[i].x, y: d.body[i].y, c: d.color, k: scaleOf(d), n: d.body.length - i, by });
  if (by && s.stats) statOf(s, by).cuts += d.body.length - i;
  drop(s, d, d.body.slice(i));
  d.body.length = i;
  d.shield = Math.min(d.shield, statsOf(d).shieldMax);
  centerCore(d);
}

function collect(s, d) {
  if (d.boss) return;
  const h = d.body[0], range = PICKUP_RANGE * scaleOf(d);
  for (let i = s.pickups.length - 1; i >= 0; i--) {
    const p = s.pickups[i], dx = p.x - h.x, dy = p.y - h.y;
    if (dx > range || dx < -range || dy > range || dy < -range || dx * dx + dy * dy > range * range) continue;
    s.pickups.splice(i, 1);
    s.events.push({ t: 'pickup', x: p.x, y: p.y, c: p.color, orb: p.type !== 'frag' });
    if (p.type === 'frag') { eatShard(s, d); if (s.zone?.phase === 0) eatShard(s, d); continue; }
    if (p.type === 'crate') { openCrate(s, d, p); continue; }
    gainOrb(d, p.type);
  }
}

function gainOrb(d, kind) {
  const type = !hasCore(d) ? 'core' : d.body.filter((b) => b.type === kind).length < capOf(kind, d.level) ? kind : 'plate';
  growTail(d, type);
  centerCore(d);
  if (type === 'shield') d.shield = Math.min(statsOf(d).shieldMax, d.shield + SHIELD_STEP);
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

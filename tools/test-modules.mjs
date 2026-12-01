// Pass A + B + Session 17 + Session 18 tests (caps by level, zone and storm, control point, bots with zone and point; crosshair aim, kill credit, score; typed blocks, head shield, stats from blocks, real loot, core, body as armor, short = nimble, shooting depth,
// bots, the five skills on E, Burn and EMP, tail mines, automatic tail guns, dragons grinding each other instead of dying).
// Run from the repo root: node tools/test-modules.mjs
// No dependencies. Exits with code 1 if anything fails.
import { createState, addDragon, step, statsOf, barrelsOf, autosOf, barrelAngle, KILL_CREDIT, hasCore, powered, hitDragon, hitK, nimbleOf, spread, SHIELD_DELAY, MAX_GUNS, MAX_AUTO, AUTO_TICKS, WEAPONS, PLATE_HP, SEG_HP, HEAD_HP, CORE_HP, BOOST_TICKS, BOOST_CD, BOOST_MULT, SKILLS, SKILL_CD, REPAIR_HP, REPAIR_TICKS, BREATH_TICKS, BREATH_RANGE, BURN_DPS, BURN_TICKS, EMP_RADIUS, EMP_TICKS, MINE_DMG, MINE_TTL, MAX_MINES, BUMP_DPS, SPEED, TICK_MS, AIM_TURN, SPREAD, NIMBLE_LEN, capOf, startZone, startObjective, inZone, inNext, zoneFrac, spawnPickup, hitsWall, ZONE_PHASES, POINT_R, POINT_TICKS } from '../public/shared/sim.js';
import { MAP } from '../public/shared/map.js';
import { LEVELS, newBot, botInput, botSkill } from '../public/shared/bot.js';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

// A dragon in the middle of a big empty map, flying right, with the given block types behind the head.
function setup(types = [], id = 'a', equip, walls = []) {
  const s = createState(400, 400, walls);
  const d = addDragon(s, id, id, '#f00', undefined, equip);
  d.angle = d.target = 0;
  const all = ['head', ...types];
  d.body = all.map((type, i) => {
    const hp = type === 'head' ? HEAD_HP : type === 'plate' ? PLATE_HP : type === 'core' ? CORE_HP : SEG_HP;
    const x = 200 - 0.8 * i;
    return { x, y: 200, px: x, py: 200, hp, max: hp, type };
  });
  d.aim = d.aimWant = 0;
  return { s, d };
}
// Put the orb of `type` on the head and step once.
function eat(s, d, type) {
  s.pickups.push({ x: d.body[0].x, y: d.body[0].y, type, color: '#fff' });
  step(s);
}
// Fire one bullet from `from` at the block `seg` (just on top of where it was) and step once.
// A head is hit by a shot that comes from the front (it flies at +x, so the shot ends where the head will be after this tick);
// a tail block is hit by a shot that starts right on it.
function shootAt(s, owner, seg, kind = 'basic', dmg = 10) {
  const head = seg === Object.values(s.dragons).find((d) => d.body[0] === seg)?.body[0];
  const b = head ? { x: seg.px + 0.3, px: seg.px + 0.9, vx: -0.6 } : { x: seg.px + 0.001, px: seg.px, vx: 0.001 };
  s.bullets.push({ ...b, y: seg.py, py: seg.py, vy: 0, r: 0.15, owner, kind, ttl: 50, life: 50, dmg });
  step(s);
}
const types = (d) => d.body.map((b) => b.type);

// ---- starter body ----
{
  const s = createState(200, 150, []);
  const d = addDragon(s, 'a', 'A', '#f00', { skin: 'tiger' });
  ok(types(d).join() === 'head,plate,core,plate,plate', 'starter body is a head, a plate, the core, 2 plates (core mid-body)');
  ok(d.body[0].hp === HEAD_HP && d.body.filter((b) => b.type === 'plate').every((b) => b.hp === PLATE_HP && b.max === PLATE_HP) && d.body[2].hp === CORE_HP, 'head 150 HP, plates 70 HP, core 60 HP');
  ok(hasCore(d) && powered(d) && d.boost === 0 && d.scd === 0 && d.equip === 'boost' && d.aimWant === d.aim, 'a fresh dragon has a core, Wing Boost equipped and ready, and its turret points where it wants');
  ok(PLATE_HP > SEG_HP, 'a plate is tougher than a module');
  const st = statsOf(d);
  ok(st.guns === 1 && st.rapid === 0 && st.missiles === 1 && st.shieldMax === 0, 'base kit: 1 barrel, 1 missile, no rapid, no shield');
  ok(d.look.skin === 'tiger' && !('guns' in d) && !('rapid' in d) && !('missiles' in d), 'look stored, loose counters gone');
}

// ---- an orb becomes a block of its own type ----
{
  const { s, d } = setup(['plate', 'core', 'plate']);                    // a dragon with a core: its orbs become their own type
  for (const t of ['gun', 'rapid', 'missile', 'shield']) eat(s, d, t);
  ok(types(d).join() === 'head,plate,plate,core,gun,rapid,missile,shield', 'each orb adds a block of its own type at the tail (the core stays mid-body)');
  ok(d.body.slice(4).every((b) => b.hp === SEG_HP), 'module blocks have 50 HP');
  const st = statsOf(d);
  ok(st.guns === 2 && st.rapid === 1 && st.missiles === 2 && st.shieldMax === 40, 'stats count the blocks (guns 2, rapid 1, missiles 2, shield 40)');
  ok(near(d.shield, 40), 'a fresh shield block comes charged (+40)');
  ok(barrelsOf(d).length === 2 && barrelsOf(d)[0] === d.body[0] && barrelsOf(d)[1] === d.body[4], 'barrels sit on the head and on the gun block');
}

// ---- caps: a capped orb is only a plate (at the top level, where the ceilings of every type are reachable) ----
{
  const { s, d } = setup(['plate', 'core']);
  d.level = 10;
  for (let i = 0; i < 12; i++) eat(s, d, 'gun');
  ok(statsOf(d).guns === MAX_GUNS && statsOf(d).autos === MAX_AUTO && d.body.filter((b) => b.type === 'gun').length === MAX_GUNS - 1 + MAX_AUTO, 'gun blocks stop at 8: 4 manual (5 barrels with the head) + 4 automatic tail guns');
  ok(d.body.length === 1 + 2 + 12 && d.body.slice(-4).every((b) => b.type === 'plate'), 'orbs past the cap still grow the body, as plates');
  for (let i = 0; i < 5; i++) eat(s, d, 'shield');
  ok(statsOf(d).shieldMax === 120 && d.body.filter((b) => b.type === 'shield').length === 3, 'shield blocks stop at 3 (120)');
  for (let i = 0; i < 7; i++) eat(s, d, 'rapid');
  ok(statsOf(d).rapid === 5, 'rapid stops at 5');
  for (let i = 0; i < 4; i++) eat(s, d, 'missile');
  ok(statsOf(d).missiles === 3, 'missiles stop at 3 per cast');
}

// ---- Session 18: caps grow with level (capOf), orbs past the cap for your level are plates ----
{
  const row = (L) => ['gun', 'rapid', 'missile', 'shield'].map((k) => capOf(k, L)).join(',');
  ok(row(0) === '1,1,1,1', 'level 0: one block of each module type is allowed');
  ok(row(10) === '8,5,2,3', 'level 10: the old ceilings (gun 8, rapid 5, missile 2, shield 3)');
  ok([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every((L, i, a) => i === 0 || ['gun', 'rapid', 'missile', 'shield'].every((k) => capOf(k, L) >= capOf(k, L - 1))), 'caps never shrink as the level goes up');
  const { s, d } = setup(['plate', 'core']);
  for (let i = 0; i < 4; i++) eat(s, d, 'gun');
  ok(d.body.filter((b) => b.type === 'gun').length === 1 && d.body.filter((b) => b.type === 'plate').length === 4, 'level 0: 4 gun orbs give 1 gun block, the other 3 are plates');
  d.level = 5;
  for (let i = 0; i < 6; i++) eat(s, d, 'gun');
  ok(d.body.filter((b) => b.type === 'gun').length === capOf('gun', 5) && capOf('gun', 5) === 4, 'level 5: gun blocks stop at 4');
  // shards raise the level, so the cap grows by playing
  const t2 = setup(['plate', 'core']);
  for (let i = 0; i < 30; i++) { t2.s.pickups.push({ x: t2.d.body[0].x, y: t2.d.body[0].y, type: 'frag', color: '#fff' }); step(t2.s); }
  ok(t2.d.level === 3 && capOf('gun', t2.d.level) === 2, '30 shards = level 3, gun cap 2');
}

// ---- Session 18: the zone (PUBG style) ----
const REAL = { w: 200, h: 150 };
const fresh = (zone = true, point = false) => { const s = createState(REAL.w, REAL.h, []); if (zone) startZone(s); if (point) startObjective(s); return s; };
{
  const s = fresh();
  const z = s.zone;
  ok(z.r >= Math.hypot(REAL.w, REAL.h) / 2 - 1e-9 && inZone(s, 0, 0) && inZone(s, REAL.w, REAL.h), 'a new round starts with a circle that covers the whole map');
  ok(z.stage === 'wait' && z.nr === ZONE_PHASES[0].r && Math.hypot(z.nx - z.x, z.ny - z.y) + z.nr <= z.r + 1e-6, 'the first next circle is smaller and inside the current one');
  const seen = [];
  let nested = true, last = '';
  for (let t = 0; t < 20 * 320; t++) {
    step(s);
    const c = s.zone;                                  // a new round replaces the zone object
    if (c.stage === 'wait' && Math.hypot(c.nx - c.x, c.ny - c.y) + c.nr > c.r + 1e-6 && c.nr < c.r) nested = false;
    const key = c.stage + c.phase;
    if (key !== last) { seen.push(`${c.stage}${c.phase}`); last = key; }
    if (s.events.some((e) => e.t === 'zone' && e.reset)) break;
  }
  ok(nested, 'every next circle lies inside the circle it comes from');
  ok(seen.join(' ') === 'wait0 shrink0 wait1 shrink1 wait2 shrink2 wait3 shrink3 wait4 shrink4 hold5 wait0', 'the zone walks through all 5 phases, holds the last circle, then a new round starts: ' + seen.join(' '));
  ok(s.zone.stage === 'wait' && s.zone.phase === 0 && s.zone.r > 100, 'after the hold the zone is back at full size');
}
{
  const s = fresh();
  const z = s.zone;
  z.stage = 'shrink'; z.t = z.len = 200; Object.assign(z, { fx: 100, fy: 75, fr: 100, nx: 60, ny: 60, nr: 40, x: 100, y: 75, r: 100 });
  for (let t = 0; t < 100; t++) step(s);
  ok(near(z.r, 70, 0.01) && near(z.x, 80, 0.01), 'halfway through the shrink the circle is halfway to the next one');
  for (let t = 0; t < 100; t++) step(s);
  ok(z.stage === 'wait' && z.phase === 1 && near(z.fr, 100) && z.r === 40, 'the shrink ends exactly on the next circle and the next phase starts');
}
{
  // storm damage: head outside only, shield soaks it, no kill credit, nothing inside
  const s = fresh();
  Object.assign(s.zone, { x: 100, y: 75, r: 10, nx: 100, ny: 75, nr: 10, dps: 10, stage: 'hold', t: 1e9 });
  const d = addDragon(s, 'a', 'A', '#f00');
  const put = (x) => { Object.assign(d.body[0], { x, y: 75 }); };
  let hp = d.body[0].hp;
  for (let t = 0; t < 20; t++) { put(100); step(s); }
  ok(d.body[0].hp === hp && d.shield === 0 + d.shield, 'inside the circle: no storm damage');
  d.shield = 0; hp = d.body[0].hp;
  for (let t = 0; t < 20; t++) { put(150); d.shield = 0; step(s); }
  ok(near(hp - d.body[0].hp, 10, 0.01), 'a head outside takes dps damage per second (10 -> 10 HP in 1 s)');
  d.shield = 40; hp = d.body[0].hp;
  for (let t = 0; t < 20; t++) { put(150); step(s); }
  ok(d.body[0].hp === hp && near(d.shield, 30, 0.01), 'the head shield soaks the storm first');
  d.body[0].hp = 1; d.shield = 0; d.by = 'x'; d.byAge = 1e9;
  const ev = [];
  for (let t = 0; t < 40 && d.alive; t++) { put(150); step(s); ev.push(...s.events.filter((e) => e.t === 'kill')); }
  ok(!d.alive && ev.length === 1 && !ev[0].kid, 'dying in the storm is a plain death, nobody gets the kill');
}
{
  // spawns and loot go where the zone is going, not into the storm
  const s = fresh();
  for (let t = 0; t < 20 * 80; t++) step(s);       // into phase 1 waiting: next circle r 55
  const z = s.zone;
  let bad = 0, fail = 0;
  for (let i = 0; i < 100; i++) { const t2 = createState(REAL.w, REAL.h, []); t2.zone = structuredClone(z); const d = addDragon(t2, 'x', 'x', '#fff'); if (!d) fail++; else if (!inNext(t2, d.body[0].x, d.body[0].y)) bad++; }
  ok(fail === 0 && bad === 0, 'respawns land inside the next circle (100 of 100)');
  for (let i = 0; i < 100; i++) spawnPickup(s, i % 2 ? 'frag' : undefined);
  ok(s.pickups.every((p) => inNext(s, p.x, p.y)), 'new pickups spawn inside the next circle');
  ok(near(zoneFrac(createState(REAL.w, REAL.h, [])), 1) && zoneFrac(s) < 0.4 && zoneFrac(s) > 0.2, 'the pickup quota shrinks with the circle (no zone = 1)');
  // spawns still work in the last circle with a few dragons already there
  const e = fresh();
  Object.assign(e.zone, { x: 100, y: 75, r: 9, nx: 100, ny: 75, nr: 9, stage: 'hold', t: 1e9 });
  let spawned = 0;
  for (let i = 0; i < 4; i++) if (addDragon(e, 'o' + i, 'o', '#fff')) spawned++;
  ok(spawned >= 3, 'the last circle (radius 9) still takes at least 3 dragons: ' + spawned);
}
{
  // no zone, no point: nothing changes
  const s = createState(REAL.w, REAL.h, []);
  ok(s.zone === null && s.point === null && inZone(s, -50, -50) && inNext(s, -50, -50), 'without startZone / startObjective there is no zone and no point');
}

// ---- Session 18: the control point ----
{
  const s = fresh(false, true);
  const pt = s.point;
  ok(pt.wait === 0 && pt.r === POINT_R && !hitsWall(s, pt.x, pt.y, POINT_R) && pt.x > 15 && pt.x < REAL.w - 15, 'the point starts on open ground away from the border');
  const z = fresh(true, true);
  ok(inNext(z, z.point.x, z.point.y), 'with a zone the point starts inside the next circle');
  const a = addDragon(s, 'a', 'A', '#f00'), b = addDragon(s, 'b', 'B', '#0f0');
  const put = (d, dx = 0, dy = 0) => d.body.forEach((q, i) => { q.x = pt.x + dx - 0.8 * i; q.y = pt.y + dy; q.px = q.x; q.py = q.y; });
  for (let t = 0; t < 40; t++) { put(a); put(b, 40, 40); step(s); }
  ok(pt.owner === 'a' && pt.p === 40 && pt.n === 1, 'one head alone on the point fills the bar (1 per tick)');
  for (let t = 0; t < 30; t++) { put(a); put(b, 1, 1); step(s); }
  ok(pt.n === 2 && pt.p === 40, 'two heads on the point freeze it (contested)');
  for (let t = 0; t < 10; t++) { put(a, 40, 40); put(b, 40, -40); step(s); }
  ok(near(pt.p, 35) , 'an empty point drains slowly (half a tick per tick)');
  for (let t = 0; t < 30; t++) { put(a, 40, 40); put(b); step(s); }
  ok(pt.owner === 'b' && pt.p > 0 && pt.p < 20, 'someone else alone drains the old progress at 2 per tick and takes over');
  // a dead dragon does not count
  a.alive = false;
  const lv = b.level, fr = b.frags, orbs0 = s.pickups.filter((q) => q.type !== 'frag').length, len0 = b.body.length;
  a.alive = true;
  let cap;
  for (let t = 0; t < POINT_TICKS + 5 && !cap; t++) { put(a, 40, 40); put(b); step(s); cap = s.events.find((e) => e.t === 'capture'); }
  ok(cap && cap.id === 'b' && b.frags === fr + 10 && b.level === lv + 1, 'a full bar is a capture: +10 shards = one level');
  ok(s.pickups.filter((q) => q.type !== 'frag').length + (b.body.length - len0) === orbs0 + 3, 'a capture drops 3 module orbs on the point (the holder eats the ones it sits on: first pick)');
  ok(pt.wait > 0 && pt.owner === null && pt.p === 0, 'after a capture the point rests');
  const old = [pt.x, pt.y];
  for (let t = 0; t < 120; t++) { put(a, 40, 40); put(b, 40, -40); step(s); }
  ok(pt.wait === 0 && (pt.x !== old[0] || pt.y !== old[1]), 'then it jumps to a new spot');
}
{
  // the point follows the zone: when the next circle leaves it outside, it moves inside
  const s = fresh(true, true);
  s.point.x = 5; s.point.y = 5;                      // far corner, outside any later circle
  const z = s.zone;
  z.stage = 'shrink'; z.t = 1; z.len = 10;
  Object.assign(z, { fx: z.x, fy: z.y, fr: z.r, nx: 100, ny: 75, nr: 85 });
  step(s);                                           // closes, picks the next circle and relocates the point
  ok(z.phase === 1 && inNext(s, s.point.x, s.point.y), 'a point left outside the next circle jumps inside it');
}

// ---- Session 18: bots and the zone / point ----
{
  const s = fresh(true, true);
  const z = s.zone;
  Object.assign(z, { x: 100, y: 75, r: 30, nx: 100, ny: 75, nr: 30, stage: 'hold', t: 1e9, dps: 5 });
  s.point.wait = 99999; // no point, only the zone
  const d = addDragon(s, 'b', 'B', '#0f0');
  Object.assign(d.body[0], { x: 160, y: 75 }); d.body.forEach((q, i) => { q.x = 160 - 0.8 * i; q.y = 75; q.px = q.x; q.py = q.y; });
  d.angle = d.target = Math.PI / 2;
  const bot = newBot('medium');
  let heading = 0;
  for (let t = 0; t < 60; t++) { const inp = botInput(s, 'b', bot); heading = inp.target ?? heading; step(s, { b: inp }); }
  const h = d.body[0];
  ok(!d.alive || Math.hypot(h.x - 100, h.y - 75) < Math.hypot(160 - 100, 0), 'a bot outside the circle turns back toward it');
}
{
  const s = fresh(false, true);
  const pt = s.point, d = addDragon(s, 'h', 'H', '#0f0');
  Object.assign(d.body[0], { x: pt.x - 30, y: pt.y }); d.body.forEach((q, i) => { q.x = pt.x - 30 - 0.8 * i; q.y = pt.y; q.px = q.x; q.py = q.y; });
  d.angle = d.target = 0;
  const bot = newBot('hard');
  const d0 = Math.hypot(d.body[0].x - pt.x, d.body[0].y - pt.y);
  for (let t = 0; t < 60 && d.alive; t++) step(s, { h: botInput(s, 'h', bot) });
  ok(d.alive && Math.hypot(d.body[0].x - pt.x, d.body[0].y - pt.y) < d0 - 5, 'a Hard bot with nobody around flies to the control point');
  const e = createState(REAL.w, REAL.h, []);
  startObjective(e);
  const lazy = addDragon(e, 'e', 'E', '#0f0');
  Object.assign(lazy.body[0], { x: e.point.x - 30, y: e.point.y });
  ok(newBot('easy') && LEVELS.easy.goal === false && LEVELS.medium.goal && LEVELS.hard.goal, 'Easy ignores the control point, Medium and Hard go for it');
}
{
  // a mixed game on the real map: 12 bots, a zone and a point, 3 minutes, nobody crashes and the loop keeps working
  const s = createState(MAP.w, MAP.h, MAP.walls);
  startZone(s); startObjective(s);
  const bots = [];
  for (const [level, n] of [['easy', 4], ['medium', 4], ['hard', 4]]) for (let i = 0; i < n; i++) bots.push({ id: 'bot' + bots.length, level, ai: newBot(level), wait: 0 });
  let maxMs = 0, ticks = 0, deaths = 0, stormDeaths = 0, minAlive = 99;
  const spawn = (b) => addDragon(s, b.id, b.id, '#fff', undefined, botSkill(b.level));
  bots.forEach(spawn);
  for (let t = 0; t < 20 * 180; t++) {
    const inputs = {};
    for (const b of bots) { const d = s.dragons[b.id]; if (!d || (!d.alive && ++b.wait > 100)) { spawn(b); b.wait = 0; } if (s.dragons[b.id]?.alive) inputs[b.id] = botInput(s, b.id, b.ai); }
    if (t % 4 === 0) for (let i = 0; i < 3; i++) spawnPickup(s, 'frag');
    const t0 = performance.now(); step(s, inputs); maxMs = Math.max(maxMs, performance.now() - t0); ticks++;
    for (const e of s.events) if (e.t === 'death') { deaths++; if (!inZone(s, e.x, e.y)) stormDeaths++; }
    minAlive = Math.min(minAlive, Object.values(s.dragons).filter((d) => d.alive).length);
  }
  console.log(`12 bots, 3 min: ${deaths} deaths (${stormDeaths} outside the circle), slowest tick ${maxMs.toFixed(1)} ms`);
  ok(deaths > 10 && maxMs < 50, '12 mixed bots fight for 3 minutes inside the 50 ms tick budget (slowest ' + maxMs.toFixed(1) + ' ms)');
  ok(stormDeaths < deaths * 0.25, 'bots mostly stay out of the storm (' + stormDeaths + ' of ' + deaths + ' deaths outside the circle)');
}

// ---- barrels fire from the blocks ----
{
  const { s, d } = setup(['gun', 'plate', 'gun']);
  d.fire = true;
  step(s);
  ok(s.bullets.length === 3, 'head + 2 gun blocks = 3 bullets per volley');
  const { s: s2, d: d2 } = setup(['plate', 'plate', 'plate']);
  d2.fire = true;
  step(s2);
  ok(s2.bullets.length === 1, 'no gun block = only the head barrel fires');
  const { s: s3, d: d3 } = setup(['missile', 'missile']);
  d3.cast = true;
  step(s3);
  ok(s3.bullets.filter((b) => b.kind === 'missile').length === 3, 'head + 2 missile pods = 3 missiles per cast');
}

// ---- head shield soaks head hits only ----
{
  const { s: s1, d: a } = setup(['plate', 'shield', 'plate']);
  const foe = addDragon(s1, 'f', 'F', '#0f0');
  foe.body.forEach((b) => { b.x = b.px = 10; b.y = b.py = 10; });
  a.shield = 40;
  shootAt(s1, 'f', a.body[0], 'basic', 10);
  ok(near(a.shield, 30) && a.body[0].hp === HEAD_HP, 'head hit: shield 40 -> 30, head HP untouched');
  shootAt(s1, 'f', a.body[0], 'basic', 40);
  ok(a.shield === 0 && near(a.body[0].hp, HEAD_HP - 10), 'head hit past the shield: shield 0, the 10 left over goes to the head');
  const { s: s2, d: b } = setup(['plate', 'plate', 'shield']);
  const foe2 = addDragon(s2, 'f', 'F', '#0f0');
  foe2.body.forEach((x) => { x.x = x.px = 10; x.y = x.py = 10; });
  b.shield = 40;
  const tail = b.body.at(-1);
  shootAt(s2, 'f', tail, 'basic', 10);
  ok(near(b.shield, 40) && near(tail.hp, SEG_HP - 10), 'body (tail) hit bypasses the shield: shield stays 40, block loses 10');
  const mid = b.body[1];
  const hp0 = mid.hp;
  ok(hp0 === PLATE_HP, 'plate at full HP');
  // missiles follow the same rule
  const { s: s3, d: c } = setup(['plate', 'shield']);
  const foe3 = addDragon(s3, 'f', 'F', '#0f0');
  foe3.body.forEach((x) => { x.x = x.px = 10; x.y = x.py = 10; });
  c.shield = 40;
  shootAt(s3, 'f', c.body[0], 'missile', 10);
  ok(near(c.shield, 30), 'a missile hit on the head is soaked by the shield too');
}

// ---- grinding drains the head shield first ----
{
  const s = createState(60, 60, []);
  const d = addDragon(s, 'a', 'A', '#f00');
  d.body = [{ x: 0.7, y: 30, px: 0.7, py: 30, hp: HEAD_HP, max: HEAD_HP, type: 'head' }, { x: 1.5, y: 30, px: 1.5, py: 30, hp: 70, max: 70, type: 'shield' }];
  d.angle = d.target = Math.PI;
  d.shield = 40;
  step(s);
  ok(d.shield < 40 && d.body[0].hp === HEAD_HP, 'grinding the border costs shield first, head HP untouched');
}

// ---- regen timing ----
{
  const { s, d } = setup(['core', 'shield']);
  const foe = addDragon(s, 'f', 'F', '#0f0');
  foe.body.forEach((b) => { b.x = b.px = 10; b.y = b.py = 10; });
  d.shield = 40;
  shootAt(s, 'f', d.body[0], 'basic', 20);
  ok(near(d.shield, 20), 'hit takes the shield to 20');
  for (let i = 0; i < SHIELD_DELAY - 1; i++) step(s);
  ok(near(d.shield, 20), `no refill during the first ${SHIELD_DELAY - 1} quiet ticks`);
  for (let i = 0; i < 20; i++) step(s);
  ok(d.shield > 20 && near(d.shield, 20 + 5 * 0.05 * 19, 0.3), `refill starts after ${SHIELD_DELAY} ticks (about 5 HP/s)`);
  for (let i = 0; i < 400; i++) step(s);
  ok(near(d.shield, 40), 'refill stops at the cap (40 with one shield block)');
  // a body hit also restarts the timer
  d.shield = 20;
  shootAt(s, 'f', d.body.at(-1), 'basic', 1);
  const before = d.shield;
  for (let i = 0; i < SHIELD_DELAY - 2; i++) step(s);
  ok(near(d.shield, before), 'damage to a body block restarts the refill timer');
  // no shield block = no refill
  const { s: s2, d: e } = setup(['plate']);
  e.shield = 0;
  for (let i = 0; i < 200; i++) step(s2);
  ok(e.shield === 0, 'no shield block: nothing to refill');
}

// ---- a cut recomputes everything and drops the right orbs ----
{
  const { s, d } = setup(['plate', 'gun', 'rapid', 'missile', 'shield']);
  d.shield = 40;
  ok(statsOf(d).guns === 2 && statsOf(d).shieldMax === 40, 'before the cut: 2 barrels, shield cap 40');
  d.body[2].hp = 0;                                     // the gun block: cut there, gun + rapid + missile + shield go
  step(s);
  ok(types(d).join() === 'head,plate', 'cut at the gun block removes it and everything behind it');
  const st = statsOf(d);
  ok(st.guns === 1 && st.rapid === 0 && st.missiles === 1 && st.shieldMax === 0, 'stats recomputed after the cut (base kit again)');
  ok(d.shield === 0, 'the shield pool shrinks with its block');
  const orbs = s.pickups.filter((p) => p.type !== 'frag').map((p) => p.type);
  for (const t of ['gun', 'rapid', 'missile', 'shield']) ok(orbs.includes(t), `the cut dropped a ${t} orb of its own type`);
  ok(s.pickups.some((p) => p.type === 'frag'), 'and shards');
  ok(d.alive, 'the front part lives');
}
{
  const { s, d } = setup(['gun', 'gun', 'rapid', 'shield', 'shield']);
  d.body[0].hp = 0;                                     // dead: everything scatters
  step(s);
  const count = (t) => s.pickups.filter((p) => p.type === t).length;
  ok(!d.alive && count('gun') >= 2 && count('rapid') >= 1 && count('shield') >= 2, 'death drops each module as its own orb (2 gun, 1 rapid, 2 shield at least)');
  // plates drop shards or a random orb: over many plates about half give an orb
  const s2 = createState(400, 400, []);
  const d2 = addDragon(s2, 'p', 'P', '#fff');
  d2.body = Array.from({ length: 401 }, (_, i) => ({ x: 100 + i * 0.1, y: 100, px: 100, py: 100, hp: 70, max: 70, type: i ? 'plate' : 'head' }));
  d2.body[0].hp = 0;
  step(s2);
  const orbs = s2.pickups.filter((p) => p.type !== 'frag').length;
  ok(orbs > 120 && orbs < 280, `plates drop a random orb about half of the time (${orbs} of 401)`);
}

// ---- level up keeps plate HP higher than module HP ----
{
  const { s, d } = setup(['plate', 'gun']);
  for (let i = 0; i < 10; i++) s.pickups.push({ x: d.body[0].x, y: d.body[0].y, type: 'frag', color: '#fff' });
  step(s);
  ok(d.level === 1 && d.body[1].max === Math.round(PLATE_HP * 1.1) && d.body[2].max === Math.round(SEG_HP * 1.1) && d.body[0].max === Math.round(HEAD_HP * 1.1), 'level 1: +10% max HP per block type (head 165, plate 77, module 55)');
}


// ---- core: mid-body, outage after a cut, rebuild ----
{
  const { s, d } = setup(['plate', 'core', 'plate', 'plate']);          // head, plate, core, plate, plate
  d.body[2].hp = 20;                                                   // a damaged core keeps its HP when it moves
  eat(s, d, 'gun');
  ok(types(d).join() === 'head,plate,plate,core,plate,gun', 'the core moves toward the middle when the body grows (modules stay put)');
  ok(d.body[3].hp === 20 && d.body[2].hp === PLATE_HP, 'it takes its HP with it');
  eat(s, d, 'shield'); eat(s, d, 'rapid');
  ok(types(d).join() === 'head,plate,plate,plate,core,gun,shield,rapid' && d.body.findIndex((b) => b.type === 'core') === d.body.length >> 1, 'and stays at body.length / 2');
  const { s: s2, d: e } = setup(['gun', 'core', 'gun', 'gun']);        // the middle block is a module: nothing moves
  eat(s2, e, 'plate');
  ok(types(e).join() === 'head,gun,core,gun,gun,plate', 'a module is never swapped out of the middle');
  const { s: s3, d: f } = setup(['plate', 'core', 'plate', 'plate']);
  for (let i = 0; i < 10; i++) s3.pickups.push({ x: f.body[0].x, y: f.body[0].y, type: 'frag', color: '#fff' });
  step(s3);
  ok(f.level === 1 && f.body[2].max === Math.round(CORE_HP * 1.1), 'level 1 raises the core to 66 HP like any other block');
}
{
  // no core: no shield refill and no skill, and no timer builds a new one: the next orb the dragon eats becomes the core
  const mk = () => { const r = setup(['shield', 'core', 'plate', 'plate']); r.d.shield = 20; r.d.sdelay = 0; return r; };
  const { s: ctl, d: c } = mk();
  for (let i = 0; i < 10; i++) step(ctl);
  ok(c.shield > 20, 'control: with the core up the shield refills right away (sdelay 0)');
  const { s, d } = mk();
  d.body[2].hp = 0;                                                    // the core: it and everything behind it are cut
  step(s);
  ok(types(d).join() === 'head,shield' && !hasCore(d) && !powered(d), 'cutting the core cuts everything behind it, the dragon has no core');
  for (let i = 0; i < 300; i++) step(s, { a: { skill: true } });
  ok(near(d.shield, 20) && !hasCore(d) && types(d).join() === 'head,shield', 'no core: no shield refill, and no timer builds a new core (300 ticks = 15 s later)');
  ok(d.boost === 0 && d.scd === 0, 'no core: E does nothing');
  eat(s, d, 'gun');
  ok(types(d).join() === 'head,shield,core' && hasCore(d) && powered(d), 'the next orb grows the core instead of its own type');
  eat(s, d, 'gun');
  ok(types(d).join() === 'head,shield,core,gun', 'with a core again orbs become their own type');
  for (let i = 0; i < 10; i++) step(s);
  ok(d.shield > 20, 'and the shield refills again');
  ok(!s.pickups.some((p) => p.type === 'core') && s.pickups.some((p) => p.type === 'frag'), 'the cut core block drops shards (and maybe a random orb), never a "core" orb');
}
{
  const { s, d } = setup(['plate', 'plate', 'core', 'plate']);        // head, p, p, core, p: cut at the core, 2 plates are left
  d.body[3].hp = 0;
  step(s);
  eat(s, d, 'rapid');
  ok(types(d).join() === 'head,plate,core,plate' && d.body[2].hp === CORE_HP, 'the new core sits mid-body with fresh core HP (swapped with the middle plate)');
  const { s: s2, d: g } = setup(['plate', 'core', 'plate']);
  const foe = addDragon(s2, 'f', 'F', '#0f0');
  foe.body.forEach((b) => { b.x = b.px = 10; b.y = b.py = 10; });
  shootAt(s2, 'f', g.body[2], 'basic', 100);                          // a real shot kills the core block
  ok(!hasCore(g) && !powered(g), 'a shot that kills the core takes the core away the same way');
}

// ---- Wing Boost (E) ----
{
  const { s, d } = setup(['plate', 'core', 'plate']);
  step(s, { a: { skill: true } });
  ok(d.boost === BOOST_TICKS && d.scd === BOOST_CD && s.events.some((e) => e.t === 'boost'), 'E casts Wing Boost: boost timer and cooldown start, a boost event is sent');
  const x0 = d.body[0].x;
  step(s, { a: { skill: false } });
  ok(near(d.body[0].x - x0, SPEED * (TICK_MS / 1000) * BOOST_MULT, 1e-9), 'a boosted tick moves the head BOOST_MULT x as far (0.6 instead of 0.3 units)');
  for (let i = 0; i < BOOST_TICKS - 2; i++) step(s);
  const x1 = d.body[0].x;
  ok(d.boost === 1, 'the boost has one tick left after BOOST_TICKS - 1 ticks');
  step(s);
  ok(d.boost === 0 && near(x1 + 0.6, d.body[0].x, 1e-9) && near(x0 + 0.6 * BOOST_TICKS, d.body[0].x, 1e-6), `the boost covers exactly ${BOOST_TICKS} fast ticks (${0.6 * BOOST_TICKS} units)`);
  const x2 = d.body[0].x;
  step(s);
  ok(near(d.body[0].x - x2, 0.3, 1e-9), 'then the speed is normal again');
  // cooldown: holding E does not recast before the cooldown ends, and recasts when it ends
  const { s: s2, d: e } = setup(['plate', 'core', 'plate']);
  step(s2, { a: { skill: true } });
  for (let i = 0; i < BOOST_CD - 1; i++) step(s2, { a: { skill: true } });
  ok(e.boost === 0 && e.scd === 1, 'holding E does not recast during the cooldown');
  step(s2, { a: { skill: true } });
  ok(e.boost === BOOST_TICKS && e.scd === BOOST_CD, 'and recasts the moment the cooldown is over');
  // cutting the core ends a running boost
  const { s: s3, d: f } = setup(['plate', 'core', 'plate']);
  step(s3, { a: { skill: true } });
  f.body[2].hp = 0;
  step(s3);
  ok(!hasCore(f) && f.boost === 0, 'losing the core ends a running boost');
  // a boost ignores the wall slow: slide along the border for 10 ticks, with and without it
  const slide = (boost) => {
    const { s: w, d: g } = setup(['plate', 'core', 'plate']);
    g.body.forEach((b, i) => { b.x = b.px = 399.4 - 0.8 * i; });
    g.angle = g.target = 0.3;
    if (boost) { step(w, { a: { skill: true } }); step(w, { a: { skill: false } }); }
    const y0 = g.body[0].y;
    for (let i = 0; i < 10; i++) step(w);
    return g.body[0].y - y0;
  };
  const dn = slide(false), db = slide(true);
  ok(db / dn > 3, `sliding along the border: a boost is ${(db / dn).toFixed(2)}x as fast as the normal 60% grind (it ignores the slow)`);
}

// ---- dragons grind each other instead of dying ----
// a heading right with its head at (199, 200), b heading left with its head at (201, 200): a head-on ram.
function duo(plates = 4) {
  const s = createState(400, 400, []);
  const mk = (id, x, angle, dir) => {
    const d = addDragon(s, id, id, '#f00');
    d.angle = d.target = angle;
    d.aim = d.aimWant = angle;
    d.body = Array.from({ length: plates + 1 }, (_, i) => {
      const type = i ? 'plate' : 'head', hp = i ? PLATE_HP : HEAD_HP, bx = x - dir * 0.8 * i;
      return { x: bx, y: 200, px: bx, py: 200, hp, max: hp, type };
    });
    return d;
  };
  return { s, a: mk('a', 199, 0, 1), b: mk('b', 201, Math.PI, -1) };
}
{
  const { s, a, b } = duo();
  let bumps = 0, minGap = 9;
  for (let i = 0; i < 40; i++) {
    step(s);
    bumps += s.events.filter((e) => e.t === 'bump').length;
    minGap = Math.min(minGap, Math.hypot(a.body[0].x - b.body[0].x, a.body[0].y - b.body[0].y));
  }
  ok(a.alive && b.alive, 'a head-on ram no longer kills anybody');
  ok(bumps > 20, `the bump event fires every tick of contact (${bumps} in 40 ticks, one per pair per tick)`);
  ok(near(a.body[0].hp, HEAD_HP - BUMP_DPS * (TICK_MS / 1000) * bumps, 1e-6) && near(b.body[0].hp, a.body[0].hp, 1e-6),
    `both heads lost ${(HEAD_HP - a.body[0].hp).toFixed(2)} HP: BUMP_DPS per second of contact, the same for both, once per tick`);
  ok(minGap > 0.7 && a.grind && b.grind, `they are pushed apart (closest ${minGap.toFixed(2)} units, not overlapping) and both heads grind (slowed)`);
}
{
  const { s, a, b } = duo();
  a.shield = 30; a.sdelay = 0;
  step(s); step(s); step(s); step(s); step(s); step(s);
  ok(a.shield < 30 && a.body[0].hp === HEAD_HP && b.body[0].hp < HEAD_HP, 'the head shield soaks the bump damage first (the head without a shield takes it)');
}
// a's head (heading right) runs into the side of b's body (b heads up, its 10 blocks trail below the head)
function sideHit(bHp = PLATE_HP) {
  const s = createState(400, 400, []);
  const mk = (id, hx, hy, angle, bx, by, n, hp0) => {
    const d = addDragon(s, id, id, '#f00');
    d.angle = d.target = angle; d.aim = d.aimWant = angle;
    d.body = Array.from({ length: n }, (_, i) => {
      const x = hx - bx * i, y = hy - by * i, type = i ? 'plate' : 'head', hp = i ? hp0 : HEAD_HP;
      return { x, y, px: x, py: y, hp, max: hp, type };
    });
    return d;
  };
  return { s, a: mk('a', 205, 207, 0, 0.8, 0, 5, PLATE_HP), b: mk('b', 209, 205, -Math.PI / 2, 0, -0.8, 10, bHp) };
}
{
  const { s, a, b } = sideHit();
  const n = 30;
  for (let i = 0; i < n; i++) step(s);
  const hurt = b.body.filter((x, i) => i && x.hp < PLATE_HP).length;
  ok(a.alive && b.alive && hurt > 0 && a.body[0].hp < HEAD_HP, `head vs the side of a body: nobody dies, the head took ${(HEAD_HP - a.body[0].hp).toFixed(1)} and ${hurt} body block(s) of b were damaged`);
  ok(a.body[0].hp >= HEAD_HP - BUMP_DPS * (TICK_MS / 1000) * n - 1e-9, 'a block is hurt once per tick however many blocks it touches');
}
{
  // a block ground down to 0 HP cuts the tail like any other damage
  const { s, a, b } = sideHit(1);
  const len = b.body.length;
  for (let i = 0; i < 40; i++) step(s);
  ok(a.alive && b.alive && b.body.length < len, `grinding a weak body cuts it (${len} blocks -> ${b.body.length}), the dragon lives`);
  ok(s.pickups.length > 0, 'the cut part scatters as pickups');
}
{
  // head HP 0 from bumping is a death, with the usual scatter
  const { s, a, b } = duo();
  a.body[0].hp = 1;
  for (let i = 0; i < 12; i++) step(s);
  ok(!a.alive && b.alive, 'a head ground down to 0 HP dies (and only that one)');
}
{
  // cost: 6 dragons of 30 blocks packed together
  const s = createState(200, 150, []);
  for (let k = 0; k < 6; k++) {
    const d = addDragon(s, `d${k}`, 'd', '#fff');
    d.body = Array.from({ length: 30 }, (_, i) => ({ x: 100 + (i % 6) * 0.5, y: 75 + (i % 5) * 0.5, px: 100, py: 75, hp: 70, max: 70, type: i ? 'plate' : 'head' }));
  }
  const t0 = performance.now();
  for (let i = 0; i < 100; i++) step(s);
  const ms = (performance.now() - t0) / 100;
  ok(ms < 5 && Object.values(s.dragons).every((d) => d.body.every((b) => Number.isFinite(b.x) && Number.isFinite(b.y))), `6 dragons x 30 blocks piled on one spot: ${ms.toFixed(2)} ms per tick, no NaN`);
}

// ---- body as armor: a shot hits the first block it touches ----
// Frozen dragon (no stepping): rays fly at the head from every direction in 0.6 unit steps like real bullets, hitDragon tells
// which block they touch first.
function frozen(len) {
  const s = createState(400, 400, []);
  const d = addDragon(s, 'a', 'A', '#f00');
  d.body = Array.from({ length: len }, (_, i) => {
    const hp = i ? PLATE_HP : HEAD_HP, x = 200 - 0.8 * i;
    return { x, y: 200, px: x, py: 200, hp, max: hp, type: i ? 'plate' : 'head' };
  });
  d.angle = d.target = 0;
  return { s, d };
}
function rays(s, d, from = 0, to = 360, R = 8) {
  const h = d.body[0];
  let headFirst = 0, bodyFirst = 0;
  for (let k = from; k < to; k++) {
    const a = (k * Math.PI) / 180;
    let x = h.x + Math.cos(a) * R, y = h.y + Math.sin(a) * R, got = null;
    for (let i = 0; i < Math.ceil(R / 0.6) + 4 && !got; i++) {
      const b = { px: x, py: y, x: x - Math.cos(a) * 0.6, y: y - Math.sin(a) * 0.6, r: 0.15, owner: 'foe' };
      got = hitDragon(s, b); x = b.x; y = b.y;
    }
    if (got && got.seg === h) headFirst++; else if (got) bodyFirst++;
  }
  return { headFirst, bodyFirst };
}
{
  const { s, d } = frozen(10);
  const rear = rays(s, d, 150, 211), front = rays(s, d, -29, 30);
  ok(rear.headFirst === 0 && rear.bodyFirst === 61, 'straight chain: every shot from the rear arc (60 degrees) hits a body block first, never the head');
  ok(front.bodyFirst === 0 && front.headFirst === 59, 'and every shot from the front arc hits the head');
  const straight = rays(s, d);
  // a bullet flying along the chain from behind eats the TAIL END first
  const b = { px: 190, py: 200, x: 190.6, y: 200, r: 0.15, owner: 'foe' };
  let got = null;
  for (let i = 0; i < 30 && !got; i++) { got = hitDragon(s, b); b.px = b.x; b.x += 0.6; }
  ok(got && got.seg === d.body.at(-1), 'a shot along the chain from behind hits the last block, not the head');

  // a coil: the dragon circles for 150 ticks, then it is frozen and shot at from all around
  const cov = [];
  for (const len of [5, 10, 16, 24]) {
    const { s: cs, d: c } = frozen(len);
    for (let i = 0; i < 150; i++) { c.target = c.angle + 1; step(cs); }
    for (const b of c.body) { b.px = b.x; b.py = b.y; }
    cov.push([len, rays(cs, c).bodyFirst]);
  }
  console.log(`armor coverage, directions out of 360 where a body block is hit before the head: straight chain ${straight.bodyFirst}; coil `
    + cov.map(([l, n]) => `${l} blocks ${n}`).join(', '));
  ok(cov.find(([l]) => l === 10)[1] > 180 && cov.find(([l]) => l === 16)[1] > 180, 'a coiled dragon of 10 to 16 blocks covers more than half of all directions');
  ok(cov.every(([, n]) => n > straight.bodyFirst), 'every coil covers more directions than a straight chain does');
}
{
  // in the real step(): a shot from behind chews the tail, the head is untouched
  const { s, d } = setup(['plate', 'plate', 'plate', 'plate']);
  const foe = addDragon(s, 'f', 'F', '#0f0');
  foe.body.forEach((b) => { b.x = b.px = 10; b.y = b.py = 10; });
  const tail = d.body.at(-1);
  s.bullets.push({ x: tail.x - 1, px: tail.x - 1.6, y: 200, py: 200, vx: 0.6, vy: 0, r: 0.15, owner: 'f', kind: 'basic', ttl: 50, life: 50, dmg: 10 });
  for (let i = 0; i < 10; i++) step(s);
  ok(d.body[0].hp === HEAD_HP && near(tail.hp, PLATE_HP - 10), 'step(): a bullet from behind hurts the tail block, the head stays at full HP');
}

// ---- short = nimble ----
{
  ok(near(nimbleOf({ body: new Array(1) }), 1) && nimbleOf({ body: new Array(NIMBLE_LEN) }) === 0 && nimbleOf({ body: new Array(30) }) === 0, 'nimble is 1 for a lone head, 0 from 10 blocks up');
  const turned = (plates) => {
    const { s, d } = setup(Array(plates).fill('plate'));
    d.target = Math.PI / 2;
    step(s);
    return d.angle;
  };
  const long = turned(19), short = turned(1);
  ok(near(long, (4.5 - 0.04 * 20) * 0.05, 1e-9), 'a long dragon (20 blocks) turns as before: 0.185 rad per tick');
  ok(short > long * 1.3, `a cut dragon (2 blocks) turns faster: ${short.toFixed(3)} vs ${long.toFixed(3)} rad per tick`);
  // hitbox: a shot passes the head at 0.6 units, it hits a normal dragon but misses a short one
  const graze = (len) => {
    const s = createState(400, 400, []);
    const d = addDragon(s, 'a', 'A', '#f00');
    d.body = Array.from({ length: len }, (_, i) => ({ x: 50, y: 50 + 0.8 * i, px: 50, py: 50 + 0.8 * i, hp: 100, max: 100, type: i ? 'plate' : 'head' }));
    return hitDragon(s, { px: 49.7, py: 49.4, x: 50.3, y: 49.4, r: 0.15, owner: 'foe' });
  };
  ok(graze(12) && !graze(2), 'a graze at 0.6 units hits a 12 block dragon and misses a 2 block one (smaller hitbox)');
  const { d: a } = frozen(2), { d: b } = frozen(12);
  ok(hitK(a) < hitK(b) && near(hitK(b), 1), 'hitK: smaller for the short dragon, exactly 1 for a long one');
}

// ---- shooting depth: turret turn rate, spread ----
{
  const { s, d } = setup([]);
  step(s, { a: { aim: Math.PI } });
  ok(near(d.aim, AIM_TURN * 0.05, 1e-9) && near(d.aimWant, Math.PI), `the turret does not snap: ${AIM_TURN} rad/s = 0.25 rad per tick`);
  for (let i = 0; i < 11; i++) step(s);
  ok(near(d.aim, 12 * AIM_TURN * 0.05, 1e-9), 'it keeps turning at the same speed (12 ticks = 3.0 rad)');
  step(s); step(s);
  ok(near(d.aim, Math.PI, 1e-9), 'and arrives after 13 ticks (a 180 degree flick takes about 0.65 s)');
  const { s: s2, d: e } = setup([]);
  step(s2, { a: { aim: -3 } });
  ok(near(e.aim, -AIM_TURN * 0.05, 1e-9), 'it takes the short way round (negative here)');
  const { s: s3, d: f } = setup([]);
  f.fire = true;
  step(s3, { a: { aim: Math.PI } });
  const v = s3.bullets[0], ang = Math.atan2(v.vy, v.vx);
  ok(near(ang, 0.25, 1e-6), 'a shot flies along the turret (0.25 rad), not along the cursor (PI)');
}
{
  const fireAngles = (types) => {
    const { s, d } = setup(types);
    d.fire = true;
    step(s);
    return s.bullets.map((b) => Math.atan2(b.vy, b.vx)).sort((a, b) => a - b);
  };
  const one = fireAngles([]);
  ok(one.length === 1 && near(one[0], 0, 1e-9), '1 barrel: no spread, the shot flies exactly along the aim');
  const five = fireAngles(['gun', 'gun', 'gun', 'gun']);
  ok(five.length === 5 && five.every((a, i) => near(a, (i - 2) * SPREAD, 1e-9)), `5 barrels fan out ${SPREAD} rad apart (-0.1 .. +0.1)`);
  ok(near(spread(0, 1), 0) && near(spread(0, 2), -SPREAD / 2) && near(spread(1, 2), SPREAD / 2), 'spread() is symmetric around the aim');
  const hits = (R) => five.filter((a) => R * Math.abs(Math.sin(a)) < 0.55).length;   // lateral miss distance vs block radius 0.4 + bullet 0.15
  ok(hits(5) === 5 && hits(8) === 3 && hits(15) === 1, `a close-range shotgun: 5 of 5 shots on a target at 5 units, ${hits(8)} at 8, ${hits(15)} at 15 (angles only)`);
}

// ---- bots: parts first on Medium and Hard, head on Easy; Hard coils up when wounded and close ----
{
  const arena = (foeTypes, foeAngle = Math.PI / 2, foeX = 110) => {
    const s = createState(200, 150, []);
    const me = addDragon(s, 'b', 'B', '#f00'), foe = addDragon(s, 'f', 'F', '#0f0');
    me.body.forEach((b, i) => { b.x = b.px = 100 - 0.8 * i; b.y = b.py = 100; });
    me.angle = me.target = 0;
    const dir = foeAngle === Math.PI / 2 ? [0, -1] : [1, 0];                 // body trails behind the head
    foe.body = foeTypes.map((type, i) => {
      const x = foeX + dir[0] * 0.8 * i, y = 100 + dir[1] * 0.8 * i;
      return { x, y, px: x, py: y, hp: 50, max: 50, type };
    });
    foe.angle = foe.target = foeAngle;
    return { s, me, foe };
  };
  const mean = (level, foeTypes, ...rest) => {
    let sum = 0, tb;
    for (let i = 0; i < 400; i++) {
      const { s } = arena(foeTypes, ...rest);
      const bot = newBot(level);
      bot.t = bot.cfg.think - 1;                                           // decide on this call
      sum += botInput(s, 'b', bot).aim;
      tb = bot.tb;
    }
    return { m: sum / 400, tb };
  };
  const exposed = ['head', 'plate', 'gun', 'plate', 'core'];              // foe heading +y, body trailing to -y: the gun block sits at (110, 98.4)
  const toGun = Math.atan2(-1.6, 10);
  const easy = mean('easy', exposed), med = mean('medium', exposed), hard = mean('hard', exposed);
  ok(Math.abs(easy.m) < 0.06, `Easy aims at the head (mean aim ${easy.m.toFixed(3)}, head is at 0)`);
  ok(Math.abs(med.m - toGun) < 0.03 && Math.abs(hard.m - toGun) < 0.03, `Medium and Hard aim at the gun block (${med.m.toFixed(3)} / ${hard.m.toFixed(3)}, gun is at ${toGun.toFixed(3)})`);
  {
    const { s } = arena(exposed), bot = newBot('medium'); bot.t = bot.cfg.think - 1;
    botInput(s, 'b', bot);
    ok(bot.tb === s.dragons.f.body[2], 'the target is the frontmost gun block or core (the gun block, before the core)');
    s.dragons.f.body[3].type = 'gun'; bot.tb = s.dragons.f.body[3]; bot.t = bot.cfg.think - 1;
    botInput(s, 'b', bot);
    ok(bot.tb === s.dragons.f.body[3], 'a valid target is kept (no flipping between blocks, the turret could never line up)');
  }
  {
    const { s } = arena(['head', 'plate', 'core', 'plate'], 0, 110), bot = newBot('medium');      // foe heading +x, body trailing to +x: head and plate sit between us and the core
    bot.t = bot.cfg.think - 1;
    botInput(s, 'b', bot);
    ok(bot.tb === undefined, 'a covered core is skipped: head and plate are on our line of fire, so the bot falls back to the head');
  }
  // Hard coils up when wounded and the target is close: a tight turn (1 rad off the heading) instead of the usual circling (1.4)
  const turnOf = (level, hpFrac, dx) => {
    let sum = 0;
    for (let i = 0; i < 60; i++) {
      const { s, me, foe } = arena(['head', 'plate', 'plate'], 0, 100 + dx);
      me.body[0].hp = me.body[0].max * hpFrac;
      const bot = newBot(level); bot.t = bot.cfg.think - 1;
      sum += Math.abs(botInput(s, 'b', bot).angle);
    }
    return sum / 60;
  };
  ok(near(turnOf('hard', 0.5, 4), 1.0, 0.02), 'Hard, wounded (50%), target 4 units away: coils (turns 1.0 rad off its heading)');
  ok(near(turnOf('hard', 1, 4), 1.4, 0.02), 'Hard at full HP circles as usual (1.4)');
  ok(near(turnOf('hard', 0.5, 8), 1.4, 0.02), 'Hard, wounded but the target is 8 units away: no coil');
  ok(near(turnOf('medium', 0.5, 4), 1.4, 0.02), 'Medium never coils');
}

// ---- helpers for the skill and tail gun tests ----
// Dragons that fly right at the same speed keep their distances inside one step(), so restoring every block after each step
// holds a scene still.
function pinned(list) {
  const mem = list.map((d) => d.body.map((b) => [b.x, b.y]));
  return () => list.forEach((d, k) => d.body.forEach((b, i) => { [b.x, b.y] = mem[k][i]; b.px = b.x; b.py = b.y; }));
}
// A dragon `id` flying right with its head at (hx, hy) and `types` trailing to the left, full HP.
function mkFoe(s, id, hx, types = ['head', 'plate', 'plate', 'plate'], hy = 200, equip) {
  const f = addDragon(s, id, id, '#0f0', undefined, equip);
  f.angle = f.target = f.aim = f.aimWant = 0;
  f.body = types.map((type, i) => {
    const hp = type === 'head' ? HEAD_HP : type === 'plate' ? PLATE_HP : type === 'core' ? CORE_HP : SEG_HP, x = hx - 0.8 * i;
    return { x, y: hy, px: x, py: hy, hp, max: hp, type };
  });
  return f;
}
const seen = (s, t) => s.events.filter((e) => e.t === t).length;

// ---- equip: one of the five skills, anything else is Wing Boost ----
{
  const s = createState(200, 150, []);
  ok(SKILLS.length === 5 && SKILLS.every((k) => k in SKILL_CD), 'five skills, each with a cooldown');
  ok(SKILLS.every((k, i) => addDragon(s, `d${i}`, 'D', '#f00', undefined, k).equip === k), 'addDragon equips any of them');
  ok(addDragon(s, 'x', 'X', '#f00', undefined, 'laser').equip === 'boost' && addDragon(s, 'y', 'Y', '#f00').equip === 'boost', 'an unknown or missing skill id becomes Wing Boost');
}

// ---- tail guns: gun blocks past the 4th are automatic and weak ----
{
  const { s, d } = setup(['gun', 'gun', 'gun', 'gun', 'gun']);
  ok(barrelsOf(d).length === MAX_GUNS && autosOf(d).length === 1 && autosOf(d)[0] === d.body[5] && statsOf(d).autos === 1, 'the 5th gun block is an automatic tail gun, the head and the first 4 gun blocks are the manual barrels');
  d.fire = true;
  step(s);
  ok(s.bullets.length === 5 && s.bullets.every((b) => b.kind === 'basic'), 'the trigger fires only the 5 manual barrels, the tail gun has no target and stays quiet');
}
{
  const { s, d } = setup(['gun', 'gun', 'gun', 'gun', 'gun']);
  mkFoe(s, 'f', 204);                                    // its nearest block is 5.6 units from the tail gun at x 196
  step(s);                                               // nobody holds fire
  const autos = s.bullets.filter((b) => b.kind === 'auto');
  ok(autos.length === 1 && s.bullets.length === 1 && autos[0].owner === 'a', 'a foe in range: the tail gun shoots by itself (no trigger held, no aim)');
  ok(near(autos[0].dmg, WEAPONS.auto.dmg) && WEAPONS.auto.dmg <= WEAPONS.basic.dmg / 4, `its shot does ${WEAPONS.auto.dmg} damage against ${WEAPONS.basic.dmg} for a manual barrel (much smaller)`);
  ok(Math.abs(autosOf(d)[0].ta) < 0.1 && autos[0].vx > 0, 'its barrel turns toward the foe (ta) and the shot flies that way');
  ok(seen(s, 'muzzle') === 1 && s.events.find((e) => e.t === 'muzzle').small === true, 'with a small muzzle flash');
}
{
  const { s } = setup(['gun', 'gun', 'gun', 'gun', 'gun']);
  mkFoe(s, 'f', 214);                                    // 15.6 units away: out of the tail gun's range (10)
  step(s);
  ok(s.bullets.length === 0, 'a foe out of range (10 units): no shot');
  for (const wall of [true, false]) {
    const { s: w } = setup(['gun', 'gun', 'gun', 'gun', 'gun'], 'a', undefined, wall ? [{ x: 201.4, y: 150, w: 1, h: 100 }] : []);
    mkFoe(w, 'f', 206);
    step(w);
    ok(w.bullets.length === (wall ? 0 : 1), wall ? 'a wall between the tail gun and the foe: no shot' : 'control without the wall: it shoots');
  }
}
{
  const { s, d } = setup(['gun', 'gun', 'gun', 'gun', 'gun']);
  const f = mkFoe(s, 'f', 206);
  const reset = pinned([d, f]);
  let volleys = 0;
  for (let i = 0; i < 60; i++) { step(s); reset(); volleys += s.events.filter((e) => e.t === 'muzzle' && e.small).length; }
  ok(volleys === Math.ceil(60 / AUTO_TICKS), `one volley every ${AUTO_TICKS} ticks (${volleys} in 60 ticks)`);
  ok(f.body.some((b) => b.hp < b.max), 'and the shots do land on the foe');
}
{
  const { s, d } = setup(['gun', 'gun', 'gun', 'gun', 'gun', 'gun']);        // 6 gun blocks: the 5th and 6th are tail guns
  ok(statsOf(d).autos === 2, 'two tail guns with six gun blocks');
  d.body[5].hp = 0;                                      // the 5th gun block (the first tail gun): everything behind it goes too
  step(s);
  ok(types(d).join() === 'head,gun,gun,gun,gun' && statsOf(d).autos === 0 && barrelsOf(d).length === 5, 'a cut at the tail takes the tail guns first, the 5 manual barrels stay');
  ok(s.pickups.filter((p) => p.type === 'gun').length >= 2, 'and they drop gun orbs');
}
{
  const s = createState(200, 150, []);
  for (let k = 0; k < 6; k++) {
    const d = addDragon(s, `d${k}`, 'd', '#fff');
    d.body = Array.from({ length: 30 }, (_, i) => ({ x: 60 + k * 14 + (i % 6) * 0.6, y: 60 + (i % 5) * 0.6, px: 60, py: 60, hp: 70, max: 70, type: i === 0 ? 'head' : i < 9 ? 'gun' : 'plate' }));
  }
  const t0 = performance.now();
  for (let i = 0; i < 100; i++) step(s);
  const ms = (performance.now() - t0) / 100;
  ok(ms < 5 && Object.values(s.dragons).every((d) => d.body.every((b) => Number.isFinite(b.x))), `6 dragons x 30 blocks with 4 tail guns each: ${ms.toFixed(2)} ms per tick, no NaN`);
}

// ---- Fire Breath ----
{
  // the foe's nearest block is body[3], 2.1 units from our head, body[2] is 2.9, body[1] 3.7, the head 4.5 (out of range 4)
  const { s, d } = setup(['plate', 'core', 'plate'], 'a', 'breath');
  const f = mkFoe(s, 'f', 204.5);
  const reset = pinned([d, f]);
  step(s, { a: { skill: true } }); reset();
  ok(d.breath === BREATH_TICKS && d.scd === SKILL_CD.breath && f.body[3].hp === PLATE_HP && f.burn === 0, 'E casts Fire Breath: the flame timer and the 9 s cooldown start, nothing burns in the cast tick');
  let flames = 0;
  for (let i = 0; i < BREATH_TICKS; i++) { step(s); reset(); flames += seen(s, 'flame'); }
  ok(flames === BREATH_TICKS && d.breath === 0, `the flame lasts ${BREATH_TICKS} ticks (2 s), one flame event per tick`);
  ok(near(f.body[3].hp, PLATE_HP - 12 * 2, 1e-6), '12 damage per second for 2 s = 24 on the nearest block of the foe');
  ok(f.body[2].hp === PLATE_HP && f.body[1].hp === PLATE_HP, 'only the FIRST block in the cone is hurt (the body is armor), the ones behind it are not');
  ok(f.burn > 0 && f.body[0].hp < HEAD_HP, 'the foe burns, and the burn hurts its head (out of the cone itself)');
  for (let i = 0; i < 70; i++) { step(s); reset(); }
  const burned = HEAD_HP - f.body[0].hp;
  ok(f.burn === 0 && burned > 14.6 && burned < 15, `the burn runs out 3 s after the last flame (head lost ${burned.toFixed(2)} = ${BURN_DPS} per second for about 5 s)`);
  ok(near(f.body[3].hp, PLATE_HP - 24, 1e-6), 'and it hurts nothing else once the flame is over');
}
{
  const { s, d } = setup(['plate', 'core', 'plate'], 'a', 'breath');
  const f = mkFoe(s, 'f', 203, ['head', 'plate', 'plate', 'plate'], 203);        // 45 to 84 degrees off the aim: outside the cone
  const reset = pinned([d, f]);
  step(s, { a: { skill: true } }); reset();
  for (let i = 0; i < 20; i++) { step(s); reset(); }
  ok(f.body.every((b) => b.hp === b.max) && f.burn === 0, 'a foe beside us (outside the cone of 0.45 rad each side) is not hurt');
}
for (const wall of [true, false]) {
  const { s, d } = setup(['plate', 'core', 'plate'], 'a', 'breath', wall ? [{ x: 201.4, y: 150, w: 1, h: 100 }] : []);
  const f = mkFoe(s, 'f', 205.2);
  const reset = pinned([d, f]);
  step(s, { a: { skill: true } }); reset();
  for (let i = 0; i < 20; i++) { step(s); reset(); }
  ok(wall ? f.body.every((b) => b.hp === b.max) && f.burn === 0 : f.body[3].hp < PLATE_HP && f.burn > 0, wall ? 'a wall between us and the foe stops the flame' : 'control without the wall: the flame hits');
}
{
  const { s, d } = setup(['plate', 'core', 'plate'], 'a', 'breath');
  d.body[2].hp = 0;                                      // no core: the skill does nothing
  step(s);
  step(s, { a: { skill: true } });
  ok(!hasCore(d) && d.breath === 0 && d.scd === 0, 'no core: E does nothing for Fire Breath either');
}

// ---- Repair Nanites ----
{
  const { s, d } = setup(['plate', 'core', 'plate'], 'a', 'repair');
  d.body[0].hp = 60;
  d.body[1].hp = 10;
  step(s, { a: { skill: true } });
  ok(d.heal === REPAIR_TICKS && d.scd === SKILL_CD.repair && seen(s, 'repair') === 1 && d.body[0].hp === 60, 'E casts Repair Nanites: the heal timer and the long cooldown start, nothing is healed in the cast tick');
  ok(SKILL_CD.repair > SKILL_CD.boost && SKILL_CD.repair > SKILL_CD.breath && SKILL_CD.repair > SKILL_CD.emp, 'its cooldown is the longest of the skills (no other healing exists)');
  for (let i = 0; i < REPAIR_TICKS / 2; i++) step(s);
  ok(near(d.body[0].hp, 60 + REPAIR_HP / 2, 1e-6), `2 s in: half of the ${REPAIR_HP} HP is back`);
  for (let i = 0; i < REPAIR_TICKS / 2; i++) step(s);
  ok(near(d.body[0].hp, 60 + REPAIR_HP, 1e-6) && d.heal === 0, `4 s in: all ${REPAIR_HP} HP are back and the heal is over`);
  ok(d.body[1].hp === 10, 'only the head is healed, a damaged body block stays damaged');
}
{
  const { s, d } = setup(['plate', 'core'], 'a', 'repair');
  d.body[0].hp = 140;
  step(s, { a: { skill: true } });
  for (let i = 0; i < REPAIR_TICKS + 2; i++) step(s);
  ok(d.body[0].hp === HEAD_HP, 'healing stops at the head\'s max HP');
  const { s: s2, d: e } = setup(['plate', 'core'], 'a', 'repair');
  e.body[0].hp = 50;
  step(s2, { a: { skill: true } });
  for (let i = 0; i < 20; i++) step(s2);
  e.emp = 3;
  step(s2);
  const hp = e.body[0].hp;
  for (let i = 0; i < 10; i++) step(s2);
  ok(e.heal === 0 && near(e.body[0].hp, hp, 1e-9), 'an EMP stops a running repair');
}

// ---- Burn (status) ----
{
  const { s, d } = setup([]);
  d.burn = BURN_TICKS;
  for (let i = 0; i < BURN_TICKS; i++) step(s);
  ok(d.burn === 0 && near(HEAD_HP - d.body[0].hp, BURN_DPS * 3, 1e-6), `burn: ${BURN_DPS} damage per second for 3 s = ${BURN_DPS * 3} on the head, then it is over`);
  const { s: s2, d: e } = setup([]);
  e.burn = 20;
  e.shield = 2;
  for (let i = 0; i < 20; i++) step(s2);
  ok(near(e.shield, 0) && near(HEAD_HP - e.body[0].hp, BURN_DPS - 2, 1e-6), 'the head shield soaks burn damage like any head damage');
}

// ---- EMP pulse ----
{
  const { s, d } = setup(['plate', 'core', 'plate'], 'a', 'emp');
  const f = mkFoe(s, 'f', 206, ['head', 'plate', 'core', 'plate', 'shield'], 200, 'boost');     // head 6 units away, its nearest block 2.8
  const g = mkFoe(s, 'g', 300);                                                                    // far outside the pulse
  f.shield = 20;
  f.sdelay = 0;
  f.boost = 10;
  const reset = pinned([d, f, g]);
  step(s, { a: { skill: true } }); reset();
  ok(f.emp >= EMP_TICKS - 1 && f.emp <= EMP_TICKS && seen(s, 'emp') === 1 && d.scd === SKILL_CD.emp, `EMP pulse: a foe with ANY block within ${EMP_RADIUS} units (not only the head) is disabled for about ${EMP_TICKS / 20} s`);
  ok(f.boost === 0 && g.emp === 0 && d.emp === 0, 'its running skill stops, a far dragon and the caster are not affected');
  for (let i = 0; i < 10; i++) { step(s); reset(); }
  ok(near(f.shield, 20), 'the EMP\'d dragon\'s shield does not refill (it would have, the quiet timer is 0)');
  step(s, { f: { skill: true } }); reset();
  ok(f.boost === 0 && f.scd === 0, 'and it cannot cast its skill');
  const hp0 = f.body[0].hp;
  shootAt(s, 'a', f.body[0], 'basic', 10);
  ok(near(f.body[0].hp, hp0 - 10) && near(f.shield, 20), 'a hit on the head under EMP goes straight to the head, the shield soaks nothing (and keeps its 20)');
  let n = 0;
  while (f.emp > 0 && n++ < 100) { step(s); }
  ok(n <= EMP_TICKS, `the EMP is over after about ${EMP_TICKS} ticks (${n})`);
  step(s);
  ok(f.boost > 0, 'then the skill works again (E was still held)');
  shootAt(s, 'a', f.body[0], 'basic', 10);
  ok(near(f.shield, 10), 'and the shield soaks again, with the HP it had before');
}
{
  const { s, d } = setup(['shield', 'core', 'plate']);
  d.shield = 20; d.sdelay = 0; d.emp = 30;
  for (let i = 0; i < 25; i++) step(s);
  const during = d.shield;
  for (let i = 0; i < 20; i++) step(s);
  ok(near(during, 20) && d.shield > 20, 'no shield refill while the EMP lasts (25 ticks), refill again right after');
}

// ---- Tail mines ----
{
  const { s, d } = setup(['plate', 'core', 'plate', 'plate'], 'a', 'mines');
  step(s, { a: { skill: true } });
  const tail = d.body.at(-1), m = s.mines[0];
  ok(s.mines.length === 1 && near(m.x, tail.x) && near(m.y, tail.y) && m.owner === 'a' && d.scd === SKILL_CD.mines && seen(s, 'mine') === 1, 'E drops a mine on the tail block and starts the cooldown');
  for (let i = 0; i < 20; i++) step(s);
  ok(s.mines.length === 1 && m.ttl === MINE_TTL - 20, 'the owner is immune (its own tail sat on the mine) and the mine ages');
  // an enemy head arrives from below, moving up: after its move it is 0.58 units from the mine (mine 0.4 + head 0.5)
  const f = addDragon(s, 'f', 'F', '#0f0');
  f.angle = f.target = -Math.PI / 2;
  f.body = Array.from({ length: 4 }, (_, i) => ({ x: m.x + 0.5, y: m.y + 0.6 + 0.8 * i, px: m.x + 0.5, py: m.y + 0.6 + 0.8 * i, hp: i ? PLATE_HP : HEAD_HP, max: i ? PLATE_HP : HEAD_HP, type: i ? 'plate' : 'head' }));
  f.shield = 0;
  step(s);
  ok(s.mines.length === 0 && seen(s, 'boom') >= 1 && near(f.body[0].hp, HEAD_HP - MINE_DMG), `the first enemy block that touches it takes ${MINE_DMG} damage and the mine is gone`);
}
{
  const { s, d } = setup(['plate', 'core', 'plate', 'plate'], 'a', 'mines');
  step(s, { a: { skill: true } });
  for (let i = 0; i < 20; i++) step(s);                  // the owner flies on, so its tail does not bump the foe
  const m = s.mines[0];
  const f = addDragon(s, 'f', 'F', '#0f0');
  f.angle = f.target = -Math.PI / 2;
  f.body = Array.from({ length: 3 }, (_, i) => ({ x: m.x + 0.5, y: m.y + 0.6 + 0.8 * i, px: m.x + 0.5, py: m.y + 0.6 + 0.8 * i, hp: i ? PLATE_HP : HEAD_HP, max: i ? PLATE_HP : HEAD_HP, type: i ? 'plate' : 'head' }));
  f.shield = 40;
  step(s);
  ok(s.mines.length === 0 && near(f.shield, 40 - MINE_DMG) && f.body[0].hp === HEAD_HP, 'a mine on a shielded head is soaked by the shield first');
}
{
  const { s, d } = setup(['plate', 'core', 'plate', 'plate'], 'a', 'mines');
  const xs = [];
  for (let i = 0; i < MAX_MINES + 1; i++) {
    d.scd = 0;
    step(s, { a: { skill: true } });
    xs.push(s.mines.at(-1).x);
    step(s, { a: { skill: false } });
  }
  ok(s.mines.length === MAX_MINES && s.mines.every((m, i) => near(m.x, xs[i + 1])), `at most ${MAX_MINES} mines per dragon: the 4th drops the oldest`);
  s.mines[0].ttl = 1;
  step(s);
  ok(s.mines.length === MAX_MINES - 1, 'a mine whose time is up is removed');
}

// ---- bot skill rules ----
{
  // a bot 'b' at (100,100) heading right with a skill; foe = { dx, dy, shield, emp } puts a foe 'f' of 3 plates there
  const press = (level, equip, { foe, hp = 1, grind = false } = {}) => {
    const s = createState(200, 150, []);
    const me = addDragon(s, 'b', 'B', '#f00', undefined, equip);
    me.body.forEach((b, i) => { b.x = b.px = 100 - 0.8 * i; b.y = b.py = 100; });
    me.angle = me.target = me.aim = me.aimWant = 0;
    me.body[0].hp = me.body[0].max * hp;
    me.grind = grind;
    if (foe) {
      const f = addDragon(s, 'f', 'F', '#0f0');
      f.body = ['head', 'plate', 'plate'].map((type, i) => ({ x: 100 + foe.dx, y: 100 + foe.dy + 0.8 * i, px: 100 + foe.dx, py: 100 + foe.dy + 0.8 * i, hp: 70, max: 70, type }));
      f.shield = foe.shield ?? 0;
      f.emp = foe.emp ?? 0;
    }
    const bot = newBot(level);
    bot.t = bot.cfg.think - 1;
    return botInput(s, 'b', bot).skill;
  };
  ok(press('hard', 'boost', { grind: true }) && press('easy', 'boost', { grind: true }), 'boost: a bot pressed into a wall or another dragon (grind) boosts out');
  ok(!press('hard', 'boost') && !press('hard', 'boost', { foe: { dx: 10, dy: 0 } }), 'boost: not when nothing is wrong');
  ok(press('hard', 'boost', { foe: { dx: 10, dy: 0 }, hp: 0.2 }) && !press('easy', 'boost', { foe: { dx: 10, dy: 0 }, hp: 0.2 }), 'boost: a smart bot (Medium, Hard) boosts away from a fight at low HP, Easy does not run');
  ok(press('hard', 'repair', { hp: 0.55 }) && !press('hard', 'repair', { hp: 0.7 }), `repair: Hard repairs under ${LEVELS.hard.repairAt * 100}% head HP, not above`);
  ok(!press('easy', 'repair', { hp: 0.45 }) && press('easy', 'repair', { hp: 0.3 }), `repair: Easy waits until ${LEVELS.easy.repairAt * 100}%`);
  ok(press('hard', 'breath', { foe: { dx: 3, dy: 0 } }) && !press('hard', 'breath', { foe: { dx: 8, dy: 0 } }), `breath: only at close range (under ${BREATH_RANGE} units)`);
  ok(!press('hard', 'breath', { foe: { dx: 0, dy: 3 } }), 'breath: not while the turret points somewhere else');
  ok(press('hard', 'emp', { foe: { dx: 3, dy: 0, shield: 40 } }) && !press('hard', 'emp', { foe: { dx: 3, dy: 0, shield: 0 } }), 'emp: only at a SHIELDED target');
  ok(!press('hard', 'emp', { foe: { dx: 7, dy: 0, shield: 40 } }) && !press('hard', 'emp', { foe: { dx: 3, dy: 0, shield: 40, emp: 10 } }), `emp: not outside ${EMP_RADIUS} units, not on a target that already has one`);
  ok(press('hard', 'mines', { foe: { dx: -6, dy: 0 } }) && !press('hard', 'mines', { foe: { dx: 6, dy: 0 } }) && !press('hard', 'mines', { foe: { dx: -15, dy: 0 } }), 'mines: a close foe behind us (chased) yes, one in front or far away no');
  const known = Object.entries(LEVELS).every(([l, c]) => c.skills.every((k) => SKILLS.includes(k)));
  let off = 0;
  for (const l of Object.keys(LEVELS)) for (let i = 0; i < 40; i++) if (!LEVELS[l].skills.includes(botSkill(l))) off++;
  ok(known && off === 0 && LEVELS.easy.skills.length === 2 && LEVELS.hard.skills.length === 5, 'botSkill only hands out the skills a level knows (Easy 2, Medium 4, Hard all 5)');
}
{
  // in real fights a Hard bot with each skill casts it (8 games of 1000 ticks against a Hard bot, the second one has a shield pool for EMP)
  const counts = {};
  for (const equip of SKILLS) {
    let casts = 0;
    for (let g = 0; g < 8; g++) {
      const s = createState(60, 45, []);
      const a = addDragon(s, 'a', 'A', '#f00', undefined, equip), b = addDragon(s, 'b', 'B', '#0f0', undefined, equip === 'boost' ? 'repair' : 'boost');
      if (!a || !b) { g--; continue; }
      b.shield = 120;
      const ba = newBot('hard'), bb = newBot('hard');
      for (let t = 0; t < 1000 && a.alive && b.alive; t++) {
        step(s, { a: botInput(s, 'a', ba), b: botInput(s, 'b', bb) });
        if (a.scd === SKILL_CD[equip]) casts++;
      }
    }
    counts[equip] = casts;
  }
  console.log('bot casts in 8 games each (Hard vs Hard):', JSON.stringify(counts));
  ok(SKILLS.every((k) => counts[k] > 0), 'a Hard bot casts every one of the five skills in real fights');
}

// ---- crosshair aim (Session 17): every barrel shoots at the cursor point ----
// Distance from the point P to the straight line a bullet flies on (0 = it passes right through P).
const missBy = (b, px, py) => Math.abs((px - b.x) * b.vy - (py - b.y) * b.vx) / Math.hypot(b.vx, b.vy);
{
  // head + 2 gun blocks at 2.4 and 3.2 units behind it, the cursor 8 units to the SIDE of the head: the worst case for parallel barrels
  const mk = () => { const r = setup(['plate', 'core', 'gun', 'gun']); return r; };
  const tickIn = (s, inp, n) => { for (let i = 0; i < n; i++) step(s, { a: inp }); };
  let { s, d } = mk();
  tickIn(s, { aim: Math.PI / 2, aimX: 200, aimY: 208 }, 9);                // the turret needs 7 ticks (0.35 s) to turn 90 degrees, wait for it
  s.bullets.length = 0;
  d.reload = 0;
  tickIn(s, { fire: true }, 1);
  const shots = s.bullets.filter((b) => b.kind === 'basic');
  ok(shots.length === 3, 'head + 2 gun blocks = 3 bullets per volley');
  ok(shots.every((b) => missBy(b, 200, 208) < 0.5), `with a point, all 3 barrels shoot through the crosshair (misses ${shots.map((b) => missBy(b, 200, 208).toFixed(2)).join(', ')} units, the fan is +-0.05 rad)`);
  ok(d.pt && d.pt.x === 200 && d.pt.y === 208, 'the point is stored on the dragon');

  ({ s, d } = mk());
  tickIn(s, { aim: Math.PI / 2 }, 9);                                      // old input: angle only
  s.bullets.length = 0;
  d.reload = 0;
  tickIn(s, { fire: true }, 1);
  const old = s.bullets.filter((b) => b.kind === 'basic');
  ok(d.pt === null && old.every((b, j) => near(Math.atan2(b.vy, b.vx), Math.PI / 2 + spread(j, 3), 1e-6)), 'an input with only `aim` has no point: the barrels fly parallel along the turret, fanned (the old behavior)');
  ok(Math.max(...old.map((b) => missBy(b, 200, 208))) > 2.5, 'which is why the rear barrels missed the crosshair by 2.4 and 3.2 units');

  ({ s, d } = mk());
  tickIn(s, { aim: Math.PI / 2, aimX: 200, aimY: 208 }, 1);                // one tick: the turret has turned only 0.25 rad of the 1.57
  const head = d.body[0], gun = d.body[4];
  ok(d.aim > 0.2 && d.aim < 0.3 && near(d.aimWant, Math.PI / 2, 1e-6), 'a flick: the turret lags (0.25 rad per tick), the wanted angle is already there');
  ok(near(barrelAngle(d, head, 0, 1), d.aim, 0.05), 'the head barrel follows the turret while it lags (to within the one tick the head moved since the angle was set)');
  ok(near(barrelAngle(d, gun, 0, 1) - Math.atan2(208 - gun.y, 200 - gun.x), d.aim - d.aimWant, 1e-9) && d.aim - d.aimWant < -1, 'a gun block lags by the same amount (toward the point, minus the turret error)');
  tickIn(s, {}, 8);
  ok(near(barrelAngle(d, gun, 0, 1), Math.atan2(208 - gun.y, 200 - gun.x), 1e-9), 'settled: it points exactly at the crosshair');

  ({ s, d } = mk());
  tickIn(s, { aim: Math.PI / 2, aimX: 200, aimY: 208 }, 10);
  const before = d.aimWant;
  tickIn(s, {}, 10);                                                       // no new input, the head flew 3 units on
  ok(d.body[0].x > 202 && near(d.aimWant, Math.atan2(208 - d.body[0].y, 200 - d.body[0].x), 0.05) && d.aimWant > before + 0.1, 'the wanted angle follows the point while the head moves (it used to stay frozen)');

  ({ s, d } = mk());
  tickIn(s, { aim: 0.3, aimX: d.body[4].x + 0.5, aimY: d.body[4].y }, 3);   // the point is half a unit from the rear gun block
  ok(near(barrelAngle(d, d.body[4], 0, 1), d.aim, 1e-9), 'a point closer than 1 unit to a barrel: the barrel just follows the turret');
  tickIn(s, { aimX: NaN, aimY: 5, aim: 1 }, 1);
  ok(d.pt === null, 'a non-finite point is ignored, the angle-only fallback applies');
}
{
  // bots send a point too (their aim error stays, the barrels converge on the target)
  const s = createState(400, 400, []);
  const a = addDragon(s, 'a', 'a', '#f00'), b = addDragon(s, 'b', 'b', '#0f0');
  a.body.forEach((g, i) => { g.x = g.px = 200 - 0.8 * i; g.y = g.py = 200; });
  b.body.forEach((g, i) => { g.x = g.px = 210 - 0.8 * i; g.y = g.py = 200; });
  const bot = newBot('hard'), out = botInput(s, 'a', bot);
  ok(Number.isFinite(out.aimX) && Number.isFinite(out.aimY) && Math.hypot(out.aimX - 200, out.aimY - 200) < 14, 'a bot with a foe in sight sends a crosshair point at the target distance');
  step(s, { a: out });
  ok(a.pt && Math.abs(a.pt.x - out.aimX) < 1e-9, 'and the sim stores it');
}

// ---- kills and standing (Session 17) ----
// A killer `a` and a victim `b` (one head at 210, 200 with `hp`), in the middle of a big empty map.
function duelState(hp = 5) {
  const { s, d: a } = setup(['plate', 'core'], 'a');          // a core, so skills work
  const b = addDragon(s, 'b', 'Bee', '#0f0');
  b.body = [{ x: 210, y: 200, px: 210, py: 200, hp, max: 150, type: 'head' }];
  b.angle = b.target = 0;
  a.name = 'Ann';
  return { s, a, b };
}
const killEv = (s) => s.events.find((e) => e.t === 'kill');
{
  let { s, a, b } = duelState();
  shootAt(s, 'a', b.body[0], 'basic', 10);
  const e = killEv(s);
  ok(!b.alive && e && e.k === 'Ann' && e.kid === 'a' && e.v === 'Bee' && e.vid === 'b' && e.kc === '#f00' && e.vc === '#0f0', 'a shot that kills raises a `kill` event with both names, ids and colors');
  ok(s.score.a.kills === 1 && s.score.a.deaths === 0 && s.score.b.deaths === 1 && !s.score.b.kills, 'score: +1 kill for the shooter, +1 death for the victim');
  ok(s.events.filter((x) => x.t === 'death').length === 1, 'the old `death` event still fires once');

  const again = addDragon(s, 'b', 'Bee', '#0f0');
  ok(s.score.b.deaths === 1 && again.by === null && again.byAge === 0, 'a respawn (same id) keeps the score and starts with no killer');

  ({ s, a, b } = duelState(0));
  step(s);
  ok(killEv(s) && killEv(s).k === undefined && killEv(s).v === 'Bee' && !s.score.a, 'a death with nobody to blame (wall, border) is a plain death: no killer, nobody scores a kill');

  for (const [age, credited] of [[KILL_CREDIT, true], [KILL_CREDIT + 1, false]]) {
    ({ s, a, b } = duelState(0));
    b.by = 'a';
    b.byAge = age;
    step(s);
    ok(!!killEv(s).k === credited && (s.score.a?.kills ?? 0) === (credited ? 1 : 0), `damage ${age} ticks ago ${credited ? 'still' : 'no longer'} counts for the kill (window ${KILL_CREDIT} ticks = 5 s)`);
  }

  ({ s, a, b } = duelState(10));
  s.mines.push({ x: 210, y: 200, owner: 'a', color: '#f00', dmg: 30, ttl: 50 });
  step(s);
  ok(!b.alive && killEv(s).k === 'Ann', 'a mine kill goes to the mine owner');

  ({ s, a, b } = duelState(0.1));
  b.burn = 20;
  b.burnBy = 'a';
  step(s);                                                                // the burn tick takes the last HP...
  ok(b.alive || !killEv(s), 'burn: the head is still on its last tick');
  step(s);                                                                // ...and the death is decided next tick
  ok(!b.alive && killEv(s)?.k === 'Ann', 'a burn kill goes to whoever set it on fire');

  ({ s, a, b } = duelState(0.1));
  a.body[0].x = a.body[0].px = 210.4;                                    // the two heads overlap
  step(s);
  ok(!b.alive && killEv(s)?.k === 'Ann' && a.alive, 'a bump kill goes to the dragon you were grinding against');

  ({ s, a, b } = duelState(5));
  a.equip = 'breath';
  a.aim = a.aimWant = 0;
  b.body[0].x = b.body[0].px = 203;
  for (let i = 0; i < 16 && b.alive; i++) step(s, { a: { skill: true } });
  ok(!b.alive && s.score.a?.kills === 1, 'a Fire Breath kill goes to the dragon that breathed');

  ({ s, a, b } = duelState(5));
  s.bullets.push({ x: 209.7, px: 209.1, y: 200, py: 200, vx: 0.6, vy: 0, r: 0.2, owner: 'a', kind: 'missile', ttl: 50, life: 50, dmg: 10 });
  step(s);
  ok(!b.alive && s.score.a.kills === 1, 'a missile kill goes to its owner');

  ({ s, a, b } = duelState(5));
  b.body[0].hp = 0;
  a.body[0].hp = 0;
  b.by = 'a'; a.by = 'b'; b.byAge = a.byAge = 0;
  step(s);
  ok(s.score.a.kills === 1 && s.score.b.kills === 1 && s.score.a.deaths === 1 && s.score.b.deaths === 1, 'both heads at 0 in the same tick: each gets the kill of the other, and one death');
}
{
  // a bot game: kills are counted for bots too, and the score table has an entry per id that has fought
  const s = createState(60, 45, []);
  const a = addDragon(s, 'bot0', 'Cog', '#4da3ff'), b = addDragon(s, 'bot1', 'Rivet', '#7be26b');
  a.bot = b.bot = 'hard';
  const ba = newBot('hard'), bb = newBot('hard');
  const kills = [];
  for (let t = 0; t < 2400 && a.alive && b.alive; t++) {
    step(s, { bot0: botInput(s, 'bot0', ba), bot1: botInput(s, 'bot1', bb) });
    kills.push(...s.events.filter((e) => e.t === 'kill'));
  }
  const total = (s.score.bot0?.kills ?? 0) + (s.score.bot1?.kills ?? 0);
  ok(kills.length === (a.alive && b.alive ? 0 : 1) && (kills.length === 0 || (kills[0].k && total === 1)), `a Hard duel ends with ${kills.length} kill event(s) and the kill is credited (${total})`);
}

// ---- bots still beat each other in order Hard > Medium > Easy ----
function duel(l1, l2, n = 60) {
  let w1 = 0, w2 = 0;
  for (let g = 0; g < n; g++) {
    const s = createState(60, 45, []);
    const a = addDragon(s, 'a', 'A', '#f00'), b = addDragon(s, 'b', 'B', '#0f0');
    if (!a || !b) { g--; continue; }
    const ba = newBot(l1), bb = newBot(l2);
    for (let t = 0; t < 2400 && a.alive && b.alive; t++) {
      step(s, { a: botInput(s, 'a', ba), b: botInput(s, 'b', bb) });
    }
    if (a.alive && !b.alive) w1++;
    else if (b.alive && !a.alive) w2++;
  }
  return [w1, w2];
}
{
  const hm = duel('hard', 'medium'), me = duel('medium', 'easy'), he = duel('hard', 'easy');
  console.log('duels (wins, 60 each): hard-medium', hm.join('-'), ' medium-easy', me.join('-'), ' hard-easy', he.join('-'));
  ok(hm[0] > hm[1], 'Hard beats Medium');
  ok(me[0] > me[1], 'Medium beats Easy');
  ok(he[0] > he[1], 'Hard beats Easy');
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);

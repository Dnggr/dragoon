// Pass A + B tests (typed blocks, head shield, stats from blocks, real loot, core, body as armor, short = nimble, shooting depth,
// bots, Wing Boost on E, dragons grinding each other instead of dying). Run from the repo root: node tools/test-modules.mjs
// No dependencies. Exits with code 1 if anything fails.
import { createState, addDragon, step, statsOf, barrelsOf, hasCore, powered, hitDragon, hitK, nimbleOf, spread, SHIELD_DELAY, MAX_GUNS, PLATE_HP, SEG_HP, HEAD_HP, CORE_HP, BOOST_TICKS, BOOST_CD, BOOST_MULT, BUMP_DPS, SPEED, TICK_MS, AIM_TURN, SPREAD, NIMBLE_LEN } from '../public/shared/sim.js';
import { newBot, botInput } from '../public/shared/bot.js';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

// A dragon in the middle of a big empty map, flying right, with the given block types behind the head.
function setup(types = [], id = 'a') {
  const s = createState(400, 400, []);
  const d = addDragon(s, id, id, '#f00');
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

// ---- caps: a capped orb is only a plate ----
{
  const { s, d } = setup(['plate', 'core']);
  for (let i = 0; i < 6; i++) eat(s, d, 'gun');
  ok(statsOf(d).guns === MAX_GUNS && d.body.filter((b) => b.type === 'gun').length === 4, 'gun blocks stop at 4 (5 barrels with the head)');
  ok(d.body.length === 1 + 2 + 6 && d.body.slice(-2).every((b) => b.type === 'plate'), 'orbs past the cap still grow the body, as plates');
  for (let i = 0; i < 5; i++) eat(s, d, 'shield');
  ok(statsOf(d).shieldMax === 120 && d.body.filter((b) => b.type === 'shield').length === 3, 'shield blocks stop at 3 (120)');
  for (let i = 0; i < 7; i++) eat(s, d, 'rapid');
  ok(statsOf(d).rapid === 5, 'rapid stops at 5');
  for (let i = 0; i < 4; i++) eat(s, d, 'missile');
  ok(statsOf(d).missiles === 3, 'missiles stop at 3 per cast');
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

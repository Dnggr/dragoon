// Pass A tests (typed blocks, head shield, stats from blocks, real loot). Run from the repo root: node tools/test-modules.mjs
// No dependencies. Exits with code 1 if anything fails.
import { createState, addDragon, step, statsOf, barrelsOf, SHIELD_DELAY, MAX_GUNS, PLATE_HP, SEG_HP, HEAD_HP } from '../public/shared/sim.js';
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
    const hp = type === 'head' ? HEAD_HP : type === 'plate' ? PLATE_HP : SEG_HP;
    const x = 200 - 0.8 * i;
    return { x, y: 200, px: x, py: 200, hp, max: hp, type };
  });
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
  ok(types(d).join() === 'head,plate,plate,plate,plate', 'starter body is a head and 4 plates');
  ok(d.body[0].hp === HEAD_HP && d.body.slice(1).every((b) => b.hp === PLATE_HP && b.max === PLATE_HP), 'head 150 HP, plates 70 HP');
  ok(PLATE_HP > SEG_HP, 'a plate is tougher than a module');
  const st = statsOf(d);
  ok(st.guns === 1 && st.rapid === 0 && st.missiles === 1 && st.shieldMax === 0, 'base kit: 1 barrel, 1 missile, no rapid, no shield');
  ok(d.look.skin === 'tiger' && !('guns' in d) && !('rapid' in d) && !('missiles' in d), 'look stored, loose counters gone');
}

// ---- an orb becomes a block of its own type ----
{
  const { s, d } = setup(['plate', 'plate']);
  for (const t of ['gun', 'rapid', 'missile', 'shield']) eat(s, d, t);
  ok(types(d).join() === 'head,plate,plate,gun,rapid,missile,shield', 'each orb adds a block of its own type at the tail');
  ok(d.body.slice(3).every((b) => b.hp === SEG_HP), 'module blocks have 50 HP');
  const st = statsOf(d);
  ok(st.guns === 2 && st.rapid === 1 && st.missiles === 2 && st.shieldMax === 40, 'stats count the blocks (guns 2, rapid 1, missiles 2, shield 40)');
  ok(near(d.shield, 40), 'a fresh shield block comes charged (+40)');
  ok(barrelsOf(d).length === 2 && barrelsOf(d)[0] === d.body[0] && barrelsOf(d)[1] === d.body[3], 'barrels sit on the head and on the gun block');
}

// ---- caps: a capped orb is only a plate ----
{
  const { s, d } = setup(['plate']);
  for (let i = 0; i < 6; i++) eat(s, d, 'gun');
  ok(statsOf(d).guns === MAX_GUNS && d.body.filter((b) => b.type === 'gun').length === 4, 'gun blocks stop at 4 (5 barrels with the head)');
  ok(d.body.length === 1 + 1 + 6 && d.body.slice(-2).every((b) => b.type === 'plate'), 'orbs past the cap still grow the body, as plates');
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
  const { s, d } = setup(['plate', 'shield']);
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

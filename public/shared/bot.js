// Dragoon bots. Pure functions, no DOM, no timers: a bot reads the state and returns the same input object a player
// sends ({ angle, aim, fire, cast }), so solo mode now and the Phase 3 server later can both run them.
// Difficulty is only these numbers (PROPOSED, tune in playtests, see docs/GAME_DESIGN.md):
//   count   bots on the map          think  ticks between decisions (20 ticks = 1 s)    err    aim error in radians
//   look    how far ahead it checks for walls          sight  sees a dragon this close
//   grab    grabs a pickup this close                  burst  chance per decision that it holds fire
//   lead    aims where the target will be              avoid  also steers around other dragons' blocks
//   smart   checks line of sight before firing, flees at low HP, fires missiles, hunts when idle
import { WEAPONS, BULLET_R, TICK_MS, HEAD_WALL_R, HEAD_R, SEG_R, hitsWall, scaleOf } from './sim.js';

export const LEVELS = {
  easy:   { count: 3, think: 10, err: 0.5,  look: 3, sight: 14, grab: 12, burst: 0.5, lead: false, avoid: false, smart: false },
  medium: { count: 4, think: 4,  err: 0.2,  look: 5, sight: 20, grab: 20, burst: 0.8, lead: false, avoid: true,  smart: true },
  hard:   { count: 5, think: 1,  err: 0.05, look: 8, sight: 28, grab: 30, burst: 1,   lead: true,  avoid: true,  smart: true },
};
const DT = TICK_MS / 1000;
const KEEP = WEAPONS.basic.range * 0.6;      // the distance a bot likes to circle its target at
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function newBot(level) {
  return { cfg: LEVELS[level], t: 0, wander: rand(0, 6.28), side: Math.random() < 0.5 ? 1 : -1, hold: true, out: {} };
}

// Is the straight path along heading `a` free of walls (and other dragons' blocks) for `look` units?
function open(s, d, a, cfg) {
  const h = d.body[0], k = scaleOf(d);
  for (let r = 1.5; r <= cfg.look; r += 1.5) {
    const x = h.x + Math.cos(a) * r, y = h.y + Math.sin(a) * r;
    if (hitsWall(s, x, y, HEAD_WALL_R * k + 0.4)) return false;
    if (!cfg.avoid) continue;
    const near = (HEAD_R + SEG_R) * k + 0.8;
    for (const o of Object.values(s.dragons)) {
      if (o !== d && o.alive && o.body.some((seg) => dist(x, y, seg.x, seg.y) < near)) return false;
    }
  }
  return true;
}

// The wanted heading, or the closest free one: 0.35 rad steps to the left and right (nothing free = keep going).
function freeHeading(s, d, want, cfg) {
  for (let i = 0; i <= 9; i++) {
    for (const sign of i ? [1, -1] : [1]) {
      const a = want + sign * i * 0.35;
      if (open(s, d, a, cfg)) return a;
    }
  }
  return want;
}

// Can a shot fly from head h to the target without a wall in between?
function lineClear(s, h, t) {
  const n = Math.ceil(dist(h.x, h.y, t.x, t.y));
  for (let i = 1; i < n; i++) {
    if (hitsWall(s, h.x + ((t.x - h.x) * i) / n, h.y + ((t.y - h.y) * i) / n, BULLET_R)) return false;
  }
  return true;
}

// Nearest other living dragon head (any distance); `max` limits how far it looks.
function nearestFoe(s, id, h, max = Infinity) {
  let best, bd = max;
  for (const [oid, o] of Object.entries(s.dragons)) {
    if (!o.alive || oid === id) continue;
    const dd = dist(h.x, h.y, o.body[0].x, o.body[0].y);
    if (dd < bd) { bd = dd; best = o.body[0]; }
  }
  return best && { head: best, dd: bd };
}

// Orbs count as 6 units closer than shards, so a bot detours for them.
function nearestPickup(s, h, max) {
  let best, bd = Infinity;
  for (const p of s.pickups) {
    const dd = dist(h.x, h.y, p.x, p.y);
    const score = dd - (p.type === 'frag' ? 0 : 6);
    if (dd < max && score < bd) { bd = score; best = p; }
  }
  return best;
}

// Called every tick. It decides every cfg.think ticks and repeats its last input in between (slow bots react late).
export function botInput(s, id, bot) {
  const d = s.dragons[id], cfg = bot.cfg;
  if (!d?.alive || ++bot.t % cfg.think) return bot.out;
  const h = d.body[0];
  const foe = nearestFoe(s, id, h, cfg.sight);
  let want, aim = d.aim, fire = false, cast = false;
  if (foe) {
    const { head: f, dd } = foe;
    let tx = f.x, ty = f.y;
    if (cfg.lead) {                                           // aim where the target will be when the shot arrives
      const secs = dd / WEAPONS.basic.speed;
      tx += ((f.x - f.px) / DT) * secs;
      ty += ((f.y - f.py) / DT) * secs;
    }
    aim = Math.atan2(ty - h.y, tx - h.x) + rand(-cfg.err, cfg.err);
    const toFoe = Math.atan2(f.y - h.y, f.x - h.x);
    want = dd > KEEP ? toFoe : toFoe + bot.side * 1.4;       // far: close in. near: circle around it
    if (cfg.smart && h.hp < h.max * 0.3) want = toFoe + Math.PI;   // hurt: run away
    bot.hold = Math.random() < cfg.burst;
    const sees = !cfg.smart || lineClear(s, h, f);
    fire = bot.hold && sees && dd < WEAPONS.basic.range * 0.95;
    cast = cfg.smart && sees && dd < WEAPONS.missile.range * 0.9;
  } else {
    const p = nearestPickup(s, h, cfg.grab);
    const far = cfg.smart && nearestFoe(s, id, h);
    if (p) want = Math.atan2(p.y - h.y, p.x - h.x);
    else if (far) want = Math.atan2(far.head.y - h.y, far.head.x - h.x);   // nothing to grab: go hunting
    else { bot.wander += rand(-0.4, 0.4); want = bot.wander; }
  }
  const angle = freeHeading(s, d, want, cfg);
  bot.wander = angle;
  bot.out = { angle, aim, fire, cast };
  return bot.out;
}

// Dragoon bots. Pure functions, no DOM, no timers: a bot reads the state and returns the same input object a player
// sends ({ angle, aim, aimX, aimY, fire, cast, skill }), so solo mode now and the Phase 3 server later can both run them.
// Skills: every bot has ONE skill (botSkill picks it from `skills`, the ones that level knows) and presses E by simple rules (wantsSkill).
//   skills  the skills a bot of this level can carry         repairAt  head HP fraction under which it repairs
// Difficulty is only these numbers (PROPOSED, tune in playtests, see docs/GAME_DESIGN.md):
//   think   ticks between decisions (20 ticks = 1 s)        err    aim error in radians (how many bots of each level play is the menu's choice, main.js)
//   look    how far ahead it checks for walls          sight  sees a dragon this close
//   grab    grabs a pickup this close                  burst  chance per decision that it holds fire
//   lead    aims where the target will be              avoid  also steers around other dragons' blocks
//   goal    goes for the control point (s.point) when nobody is in sight (Easy ignores it). Every level runs from the storm (toSafety)
//   smart   checks line of sight before firing (and that the turret points at the target), flees at low HP, fires missiles, hunts when idle
//   parts   shoots the foe's gun blocks and core first (the frontmost one that is not hidden behind other blocks), not the head
//   armor   head HP fraction under which the bot coils up (0 = never), armorRange = how close the target must be: it turns in
//           a tight circle in place, keeps firing, and the circling body covers the head. Measured: even with no coil in
//           duels (37-34 in 150), wide versions lost, so keep it narrow (see docs/AI_ACTIVITY.md, Session 14)
import { WEAPONS, BULLET_R, TICK_MS, SPEED, HEAD_WALL_R, HEAD_R, SEG_R, BREATH_RANGE, EMP_RADIUS, hitsWall, scaleOf, inZone, inNext } from './sim.js';

export const LEVELS = {
  easy:   { goal: false, think: 10, err: 0.5,  look: 3, sight: 14, grab: 12, burst: 0.5, lead: false, avoid: false, smart: false, parts: false, armor: 0, armorRange: 0, skills: ['boost', 'repair'], repairAt: 0.4 },
  medium: { goal: true,  think: 4,  err: 0.2,  look: 5, sight: 20, grab: 20, burst: 0.8, lead: false, avoid: true,  smart: true,  parts: true,  armor: 0, armorRange: 0, skills: ['boost', 'repair', 'breath', 'mines'], repairAt: 0.5 },
  hard:   { goal: true,  think: 1,  err: 0.05, look: 8, sight: 28, grab: 30, burst: 1,   lead: true,  avoid: true,  smart: true,  parts: true,  armor: 0.6, armorRange: 5, skills: ['boost', 'repair', 'breath', 'emp', 'mines'], repairAt: 0.6 },
};
const DT = TICK_MS / 1000;
const KEEP = WEAPONS.basic.range * 0.6;      // the distance a bot likes to circle its target at
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));       // an angle difference as the shortest signed angle

// The skill a new bot of this level carries (random among the ones its level knows).
export const botSkill = (level) => LEVELS[level].skills[Math.floor(Math.random() * LEVELS[level].skills.length)];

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

// Nearest other living dragon (by its head, any distance); `max` limits how far it looks.
function nearestFoe(s, id, h, max = Infinity) {
  let best, bd = max;
  for (const [oid, o] of Object.entries(s.dragons)) {
    if (!o.alive || oid === id) continue;
    const dd = dist(h.x, h.y, o.body[0].x, o.body[0].y);
    if (dd < bd) { bd = dd; best = o; }
  }
  return best && { o: best, head: best.body[0], dd: bd };
}

// Is something else in the way of a shot from h to block t? (another block of the same dragon closer than a hit radius to the line)
function covered(h, t, o) {
  const dx = t.x - h.x, dy = t.y - h.y, len2 = dx * dx + dy * dy, r = SEG_R * scaleOf(o) + BULLET_R;
  return o.body.some((b) => {
    if (b === t) return false;
    const u = len2 ? Math.min(1, Math.max(0, ((b.x - h.x) * dx + (b.y - h.y) * dy) / len2)) : 0;
    return dist(b.x, b.y, h.x + dx * u, h.y + dy * u) < r;
  });
}

// The block to shoot at. Easy: the head. Medium and Hard: the frontmost gun block or core that nothing covers (a cut there
// also takes everything behind it); none exposed = the head, and a shot at it hits whatever block is in the way first.
// The choice sticks (bot.tb) while that block is still a valid target: a target that flips every tick would keep the
// turret, which turns at a limited speed, from ever lining up.
function targetBlock(h, o, cfg, bot) {
  if (cfg.parts) {
    const ok = (b) => b && o.body.includes(b) && (b.type === 'gun' || b.type === 'core') && !covered(h, b, o);
    if (!ok(bot.tb)) bot.tb = o.body.find((b, i) => i && ok(b));
    if (bot.tb) return bot.tb;
  }
  return o.body[0];
}

// Orbs count as 6 units closer than shards, so a bot detours for them.
function nearestPickup(s, h, max) {
  let best, bd = Infinity;
  for (const p of s.pickups) {
    if (!inNext(s, p.x, p.y)) continue;                      // loot in the storm (or about to be) is a trap
    const dd = dist(h.x, h.y, p.x, p.y);
    const score = dd - (p.type === 'frag' ? 0 : 6);
    if (dd < max && score < bd) { bd = score; best = p; }
  }
  return best;
}

// Zone: the heading to the middle of the next safe circle when the bot is outside the current circle, or outside the next one and about to be left
// there (the edge is closing, or the wait is shorter than the walk there plus a margin). undefined = the zone is no concern right now.
function toSafety(s, h) {
  const z = s.zone;
  if (!z) return;
  const out = dist(h.x, h.y, z.nx, z.ny) - z.nr;           // units outside the next circle (negative = inside it)
  if (out < -3) return;                                     // well inside: stay
  const closing = z.stage === 'shrink' || (z.stage === 'wait' && z.t * DT < (out / SPEED) * 1.5 + 4);
  if (closing || dist(h.x, h.y, z.x, z.y) > z.r - 2) return Math.atan2(z.ny - h.y, z.nx - h.x);
}

// Objective: fly to the control point; once near its middle circle around it instead of leaving (it only counts while a HEAD is inside).
function toPoint(h, pt, bot) {
  const a = Math.atan2(pt.y - h.y, pt.x - h.x);
  return dist(h.x, h.y, pt.x, pt.y) > pt.r * 0.5 ? a : a + bot.side * 1.4;
}

// Does the bot press E? One rule per skill, only the equipped one counts (the sim ignores E while it cools down or has no core).
// n = the foe it fights { o, dd, td, toFoe, aimed, fleeing } or undefined when nobody is in sight.
//   boost: pressed into a wall or another dragon (d.grind), running away from a fight, or caught in the storm
//   repair: head HP under cfg.repairAt          breath: the target block is inside the flame range and the turret points at it
//   emp: a shielded foe is inside the pulse     mines: a foe is close and beside or behind us (chased)
function wantsSkill(s, d, cfg, n) {
  const h = d.body[0];
  switch (d.equip) {
    case 'boost': return d.grind || !!n?.fleeing || !inZone(s, h.x, h.y);
    case 'repair': return h.hp < h.max * cfg.repairAt;
    case 'breath': return !!n && n.aimed && n.td < BREATH_RANGE * 0.9;
    case 'emp': return !!n && n.o.shield > 0 && !n.o.emp && n.dd < EMP_RADIUS * 0.9;
    case 'mines': return !!n && n.dd < 12 && Math.abs(wrap(d.angle - n.toFoe)) > 1.2;
    default: return false;
  }
}

// Called every tick. It decides every cfg.think ticks and repeats its last input in between (slow bots react late).
export function botInput(s, id, bot) {
  const d = s.dragons[id], cfg = bot.cfg;
  if (!d?.alive || ++bot.t % cfg.think) return bot.out;
  const h = d.body[0];
  const foe = nearestFoe(s, id, h, cfg.sight);
  let want, aim = d.aimWant, aimX, aimY, fire = false, cast = false, near;
  const pt = cfg.goal && s.point?.wait === 0 ? s.point : null;                // an active control point (Medium and Hard go for it)
  if (foe) {
    const { o, head: f, dd } = foe;
    const tb = targetBlock(h, o, cfg, bot), td = dist(h.x, h.y, tb.x, tb.y);   // the block we shoot at and how far it is
    let tx = tb.x, ty = tb.y;
    if (cfg.lead) {                                           // aim where the target will be when the shot arrives
      const secs = td / WEAPONS.basic.speed;
      tx += ((tb.x - tb.px) / DT) * secs;
      ty += ((tb.y - tb.py) / DT) * secs;
    }
    aim = Math.atan2(ty - h.y, tx - h.x) + rand(-cfg.err, cfg.err);
    aimX = h.x + Math.cos(aim) * td;                          // the crosshair point: the same angle error, at the target's distance, so every barrel converges there like a player's
    aimY = h.y + Math.sin(aim) * td;
    const toFoe = Math.atan2(f.y - h.y, f.x - h.x);
    const keep = d.equip === 'breath' ? BREATH_RANGE * 0.8 : d.equip === 'emp' ? EMP_RADIUS * 0.8 : KEEP;   // flame and EMP bots close in first
    want = dd > keep ? toFoe : toFoe + bot.side * 1.4;       // far: close in. near: circle around it
    if (pt && dist(f.x, f.y, pt.x, pt.y) > pt.r + 6) want = toPoint(h, pt, bot);   // a foe away from the point is not worth chasing: the fight is at the point (shots still go at the foe)
    if (cfg.armor && td < cfg.armorRange && h.hp < h.max * cfg.armor) want = d.angle + bot.side * 1;   // wounded and the target close: coil (tight circle in place, keep firing), the body covers the head
    const fleeing = cfg.smart && h.hp < h.max * 0.3;
    if (fleeing) want = toFoe + Math.PI;   // hurt: run away
    bot.hold = Math.random() < cfg.burst;
    const aimed = Math.abs(wrap(d.aim - aim)) < 0.3;
    const sees = !cfg.smart || (lineClear(s, h, tb) && aimed);   // wall free, and the turret (limited turn rate) already points there
    near = { o, dd, td, toFoe, aimed, fleeing };
    fire = bot.hold && sees && td < WEAPONS.basic.range * 0.95;
    cast = cfg.smart && sees && td < WEAPONS.missile.range * 0.9;
  } else {
    const p = nearestPickup(s, h, cfg.grab);
    const far = cfg.smart && nearestFoe(s, id, h);
    if (pt && !(p && p.type !== 'frag' && dist(h.x, h.y, p.x, p.y) < 8)) want = toPoint(h, pt, bot);   // the point beats shards, an orb within 8 units beats the point
    else if (p) want = Math.atan2(p.y - h.y, p.x - h.x);
    else if (far) want = Math.atan2(far.head.y - h.y, far.head.x - h.x);   // nothing to grab: go hunting
    else { bot.wander += rand(-0.4, 0.4); want = bot.wander; }
  }
  const angle = freeHeading(s, d, toSafety(s, h) ?? want, cfg);               // the storm overrides every other goal (aim and fire are decided above)
  bot.wander = angle;
  bot.out = { angle, aim, aimX, aimY, fire, cast, skill: wantsSkill(s, d, cfg, near) };
  return bot.out;
}

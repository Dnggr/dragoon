import { WEAPONS, BULLET_R, TICK_MS, SPEED, HEAD_WALL_R, HEAD_R, SEG_R, BREATH_RANGE, EMP_RADIUS, hitsWall, scaleOf, inZone, inNext, truce, locked, hidden, ventPhase } from './sim.js';
import { mapOf } from './map.js';

export const LEVELS = {
  easy:   { goal: false, think: 10, err: 0.5,  look: 3, sight: 14, grab: 12, burst: 0.5, lead: false, avoid: false, smart: false, parts: false, armor: 0, armorRange: 0, repairAt: 0.4 },
  medium: { goal: true,  think: 4,  err: 0.2,  look: 5, sight: 20, grab: 20, burst: 0.8, lead: false, avoid: true,  smart: true,  parts: true,  armor: 0, armorRange: 0, repairAt: 0.5 },
  hard:   { goal: true,  think: 1,  err: 0.05, look: 8, sight: 28, grab: 30, burst: 1,   lead: true,  avoid: true,  smart: true,  parts: true,  armor: 0.6, armorRange: 5, repairAt: 0.6 },
};
const DT = TICK_MS / 1000;
const KEEP = WEAPONS.basic.range * 0.6;
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const BOT_NAMES = ['Cog', 'Rivet', 'Gear', 'Piston', 'Bolt', 'Cam', 'Axle', 'Valve', 'Shaft', 'Lever', 'Pulley', 'Spring'];
export const BOT_COLORS = ['#4da3ff', '#7be26b', '#ffb33d', '#c57bff', '#ff6bd0', '#5af0e0', '#e0e05a', '#9a8cff', '#f0a0c8', '#8affc0', '#c0c0c0', '#d0a060'];

export function newBot(level) {
  return { cfg: LEVELS[level], t: 0, wander: rand(0, 6.28), side: Math.random() < 0.5 ? 1 : -1, hold: true, out: {} };
}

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

function freeHeading(s, d, want, cfg) {
  for (let i = 0; i <= 9; i++) {
    for (const sign of i ? [1, -1] : [1]) {
      const a = want + sign * i * 0.35;
      if (open(s, d, a, cfg)) return a;
    }
  }
  return want;
}

function lineClear(s, h, t) {
  const n = Math.ceil(dist(h.x, h.y, t.x, t.y));
  for (let i = 1; i < n; i++) {
    if (hitsWall(s, h.x + ((t.x - h.x) * i) / n, h.y + ((t.y - h.y) * i) / n, BULLET_R)) return false;
  }
  return true;
}

function nearestFoe(s, id, h, max = Infinity) {
  let best, bd = max;
  for (const [oid, o] of Object.entries(s.dragons)) {
    if (!o.alive || oid === id || truce(s, o, s.dragons[id]) || hidden(s, o, h.x, h.y)) continue;
    const dd = dist(h.x, h.y, o.body[0].x, o.body[0].y);
    if (dd < bd) { bd = dd; best = o; }
  }
  return best && { o: best, head: best.body[0], dd: bd };
}

const brave = (s, d, cfg) => locked(s, d) || cfg.armor > 0 || d.level >= 4 || d.body.length >= 12;

function pickFoe(s, id, d, h, cfg) {
  if (!cfg.smart) return nearestFoe(s, id, h, cfg.sight);
  const mine = d.body.length, hunt = cfg.lead ? 45 : 30;
  let best, bs = Infinity;
  for (const [oid, o] of Object.entries(s.dragons)) {
    if (!o.alive || oid === id || truce(s, o, d) || (o.boss && !brave(s, d, cfg)) || hidden(s, o, h.x, h.y)) continue;
    const oh = o.body[0], dd = dist(h.x, h.y, oh.x, oh.y), wanted = s.bounty === oid;
    if (dd > (wanted ? hunt : o.boss ? 130 : cfg.sight)) continue;
    const weak = o.boss ? 0 : 1 - oh.hp / oh.max, small = o.boss ? 0 : Math.max(0, mine - o.body.length) / Math.max(mine, 1);
    const score = dd - weak * 8 - small * 6 - (wanted ? 12 : 0) - (o.boss ? 60 : 0);
    if (score < bs) { bs = score; best = { o, head: oh, dd }; }
  }
  return best;
}

function covered(h, t, o) {
  const dx = t.x - h.x, dy = t.y - h.y, len2 = dx * dx + dy * dy, r = SEG_R * scaleOf(o) + BULLET_R;
  return o.body.some((b) => {
    if (b === t) return false;
    const u = len2 ? Math.min(1, Math.max(0, ((b.x - h.x) * dx + (b.y - h.y) * dy) / len2)) : 0;
    return dist(b.x, b.y, h.x + dx * u, h.y + dy * u) < r;
  });
}

function targetBlock(h, o, cfg, bot) {
  if (cfg.parts) {
    const ok = (b) => b && o.body.includes(b) && (b.type === 'gun' || b.type === 'core') && !covered(h, b, o);
    if (!ok(bot.tb)) bot.tb = o.body.find((b, i) => i && ok(b));
    if (bot.tb) return bot.tb;
  }
  return o.body[0];
}

function nearestPickup(s, h, max) {
  let best, bd = Infinity;
  for (const p of s.pickups) {
    if (!inNext(s, p.x, p.y)) continue;
    const dd = dist(h.x, h.y, p.x, p.y);
    const score = dd - (p.type === 'frag' ? 0 : p.type === 'crate' ? 25 : 6);
    if (dd < max && score < bd) { bd = score; best = p; }
  }
  return best;
}

function toSafety(s, h) {
  const z = s.zone;
  if (!z) return;
  const out = dist(h.x, h.y, z.nx, z.ny) - z.nr;
  if (out < -3) return;
  const closing = z.stage === 'shrink' || (z.stage === 'wait' && z.t * DT < (out / SPEED) * 1.5 + 4);
  if (closing || dist(h.x, h.y, z.x, z.y) > z.r - 2) return Math.atan2(z.ny - h.y, z.nx - h.x);
}

function toPoint(h, pt, bot) {
  const a = Math.atan2(pt.y - h.y, pt.x - h.x);
  return dist(h.x, h.y, pt.x, pt.y) > pt.r * 0.5 ? a : a + bot.side * 1.4;
}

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

export function botInput(s, id, bot) {
  const d = s.dragons[id], cfg = bot.cfg;
  if (!d?.alive || ++bot.t % cfg.think) return bot.out;
  const h = d.body[0];
  const foe = pickFoe(s, id, d, h, cfg);
  let want, aim = d.aimWant, aimX, aimY, fire = false, cast = false, near;
  const pt = cfg.goal && s.point?.wait === 0 ? s.point : null;
  if (foe) {
    const { o, head: f, dd } = foe;
    const tb = targetBlock(h, o, cfg, bot), td = dist(h.x, h.y, tb.x, tb.y);
    let tx = tb.x, ty = tb.y;
    if (cfg.lead) {
      const secs = td / WEAPONS.basic.speed;
      tx += ((tb.x - tb.px) / DT) * secs;
      ty += ((tb.y - tb.py) / DT) * secs;
    }
    aim = Math.atan2(ty - h.y, tx - h.x) + rand(-cfg.err, cfg.err);
    aimX = h.x + Math.cos(aim) * td;
    aimY = h.y + Math.sin(aim) * td;
    const toFoe = Math.atan2(f.y - h.y, f.x - h.x);
    const keep = d.equip === 'breath' ? BREATH_RANGE * 0.8 : d.equip === 'emp' ? EMP_RADIUS * 0.8 : KEEP;
    want = dd > keep ? toFoe : toFoe + bot.side * 1.4;
    const shut = locked(s, d);
    if (!shut && pt && dist(f.x, f.y, pt.x, pt.y) > pt.r + 6) want = toPoint(h, pt, bot);
    if (cfg.armor && td < cfg.armorRange && h.hp < h.max * cfg.armor) want = d.angle + bot.side * 1;
    const fleeing = cfg.smart && h.hp < h.max * (d.equip === 'repair' && d.scd <= 0 ? 0.2 : 0.3);
    if (fleeing) {
      const z = s.zone, away = toFoe + Math.PI;
      want = z ? Math.atan2(Math.sin(away) + Math.sin(Math.atan2(z.ny - h.y, z.nx - h.x)) * 0.6, Math.cos(away) + Math.cos(Math.atan2(z.ny - h.y, z.nx - h.x)) * 0.6) : away;
    }
    const dr = cfg.goal && s.drop;
    if (!shut && !fleeing && dr && dist(h.x, h.y, dr.x, dr.y) < 30 && dd > keep) want = Math.atan2(dr.y - h.y, dr.x - h.x);
    bot.hold = Math.random() < cfg.burst;
    const aimed = Math.abs(wrap(d.aim - aim)) < 0.3;
    const sees = !cfg.smart || (lineClear(s, h, tb) && aimed);
    near = { o, dd, td, toFoe, aimed, fleeing };
    fire = bot.hold && sees && td < WEAPONS.basic.range * 0.95;
    cast = cfg.smart && sees && td < WEAPONS.missile.range * 0.9;
  } else {
    const p = nearestPickup(s, h, cfg.grab);
    const far = cfg.smart && nearestFoe(s, id, h);
    const dr = cfg.goal && s.drop && dist(h.x, h.y, s.drop.x, s.drop.y) < 45 ? s.drop : null;
    const lair = cfg.goal && s.boss && brave(s, d, cfg) && dist(h.x, h.y, s.boss.x, s.boss.y) < 130 ? s.boss : null;
    if (p?.type === 'crate') want = Math.atan2(p.y - h.y, p.x - h.x);
    else if (lair) want = Math.atan2(lair.y - h.y, lair.x - h.x);
    else if (dr) want = Math.atan2(dr.y - h.y, dr.x - h.x);
    else if (pt && !(p && p.type !== 'frag' && dist(h.x, h.y, p.x, p.y) < 8)) want = toPoint(h, pt, bot);
    else if (p) want = Math.atan2(p.y - h.y, p.x - h.x);
    else if (far) want = Math.atan2(far.head.y - h.y, far.head.x - h.x);
    else { bot.wander += rand(-0.4, 0.4); want = bot.wander; }
  }
  const b = s.boss, shy = b?.live && !brave(s, d, cfg) && dist(h.x, h.y, b.x, b.y) < b.r + 6;
  if (shy) want = Math.atan2(h.y - b.y, h.x - b.x);
  const vent = s.map && mapOf(s.map).vents.find((v, i) => ventPhase(s.tick + 10, i) > 0 && dist(h.x, h.y, v.x, v.y) < v.r + 3);
  if (vent) want = Math.atan2(h.y - vent.y, h.x - vent.x);
  const angle = freeHeading(s, d, locked(s, d) ? want : toSafety(s, h) ?? want, cfg);
  bot.wander = angle;
  bot.out = { angle, aim, aimX, aimY, fire, cast, skill: wantsSkill(s, d, cfg, near) };
  return bot.out;
}

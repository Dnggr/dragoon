import { scaleOf } from './shared/sim.js';
import { sfx } from './sound.js';
const MAX = 700;
const rand = (a, b) => a + Math.random() * (b - a);
const parts = [];
const img = {};
for (const [name, file] of Object.entries({
  burst: 'burst.png', smoke: 'greyCloud1.png', fire: 'orangeCloud1.png', boom: 'regularExplosion04.png', flash: 'shotOrange.png',
})) {
  const i = new Image();
  i.onload = () => { img[name] = i; };
  i.src = `assets/sprites/fx/${file}`;
}

const sheets = {};
for (const name of ['hit-spark', 'parry', 'jetpack']) {
  fetch(`assets/pixelfx/${name}.json`).then((r) => r.json()).then((j) => {
    const im = new Image();
    im.onload = () => { sheets[name] = { im, ...j.meta.pixelfx }; };
    im.src = `assets/pixelfx/${name}.png`;
  }).catch(() => {});
}
function drawSheet(ctx, sh, t, x, y, rot, k) {
  const f = Math.floor(t * sh.fps), n = sh.loop ? f % sh.frames : Math.min(f, sh.frames - 1);
  const [w, h] = sh.frameSize, [px, py] = sh.pivot;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sh.im, (n % sh.columns) * w, Math.floor(n / sh.columns) * h, w, h, -px * k, -py * k, w * k, h * k);
  ctx.restore();
}
function playSheet(name, x, y, rot, k) {
  const sh = sheets[name];
  if (sh) add({ kind: 'sheet', sheet: name, x, y, rot, s0: k, s1: k, life: sh.frames / sh.fps });
}

const focus = { id: null, x: 0, y: 0 };
let trauma = 0;
const flashes = [];
export function setFocus(id, x, y) { focus.id = id; focus.x = x; focus.y = y; }
const near = (x, y, r) => Math.max(0, 1 - Math.hypot(x - focus.x, y - focus.y) / r);
const kick = (v) => { trauma = Math.min(1, trauma + v); };
export function shakeOffset(now) {
  const m = trauma * trauma * 14;
  return m < 0.2 ? [0, 0] : [Math.sin(now * 0.091) * m, Math.cos(now * 0.077) * m];
}
export function flashAt(id, x, y) {
  let f = 0;
  for (const h of flashes) if (h.id === id && Math.abs(h.x - x) < 0.8 && Math.abs(h.y - y) < 0.8) f = Math.max(f, 1 - h.t / 0.12);
  return f;
}
const popup = (x, y, text, color, size = 0.55, life = 0.75, vy = -2.2) =>
  add({ kind: 'text', x: x + rand(-0.25, 0.25), y, vy, life, s0: size, s1: size * 0.85, a: 1, color, text });
const glow = (x, y, s0, s1, life, color, a = 0.9) => add({ kind: 'glow', x, y, life, s0, s1, a, color, add: true });

let fxQuality = 2;
export const setFxQuality = (q) => { fxQuality = q; };
const OPTIONAL = new Set(['spark', 'ember', 'img', 'glow', 'chunk']);
function add(p) {
  if (fxQuality < 2 && OPTIONAL.has(p.kind) && Math.random() < (fxQuality === 0 ? 0.6 : 0.35)) return;
  if (parts.length >= (fxQuality === 0 ? 250 : MAX)) parts.shift();
  parts.push({ vx: 0, vy: 0, rot: 0, vr: 0, s0: 0.3, s1: 0.3, a: 1, add: false, under: false, color: '#fff', ...p, t: 0 });
}

function spray(n, x, y, a, spread, v0, v1, life, color, kind = 'spark', size = 0.1) {
  for (let i = 0; i < n; i++) {
    const ang = a + rand(-spread, spread), v = rand(v0, v1);
    add({ kind, x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: rand(life * 0.6, life), s0: size, s1: size * 0.4, color, add: kind === 'spark', rot: ang, vr: rand(-8, 8) });
  }
}
const puff = (name, x, y, s0, s1, life, a, v = 0.6) =>
  add({ kind: 'img', img: name, x, y, vx: rand(-v, v), vy: rand(-v, v), life, s0, s1, a, rot: rand(0, 6.3), vr: rand(-1, 1) });

function hurtFx(e) {
  flashes.push({ id: e.id, x: e.x, y: e.y, t: 0 });
  const mine = e.by === focus.id, me = e.id === focus.id;
  if (me) kick(Math.min(0.35, 0.06 + e.dmg / 120));
  if (mine || me) popup(e.x, e.y - 0.4, String(Math.max(1, Math.round(e.dmg))), me ? '#ff5a4a' : '#ffe27a', mine ? 0.6 : 0.5);
  if (mine) add({ kind: 'mark', x: e.x, y: e.y, life: 0.16, s0: 0.5, s1: 0.75, a: 1, color: '#fff' });
}

const HANDLERS = {
  capture(e) {
    kick(0.25 * near(e.x, e.y, 30));
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.7, s0: 1, s1: 9, a: 1, color: '#ffd24d', add: true });
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.9, s0: 0.5, s1: 6, a: 0.8, color: e.c, add: true });
    glow(e.x, e.y, 2, 9, 0.6, '#ffd24d');
    spray(30, e.x, e.y, 0, Math.PI, 3, 10, 1.1, '#ffd24d', 'ember', 0.1);
    popup(e.x, e.y - 1.5, 'CAPTURED', '#ffd24d', 0.9, 1.4, -1.2);
  },
  kill(e) {
    if (e.kid === focus.id) kick(e.multi >= 2 || e.bounty || e.shut ? 0.55 : 0.3);
  },
  boss(e) {
    kick(0.9);
    glow(e.x, e.y, 4, 16, 1, '#b078ff');
    add({ kind: 'ring', x: e.x, y: e.y, life: 1, s0: 2, s1: 18, a: 1, color: '#b078ff', add: true });
    for (let i = 0; i < 8; i++) puff('smoke', e.x, e.y, 3, 8, 1.4, 0.7, 2);
  },
  nova(e) {
    kick(0.25 * near(e.x, e.y, 30));
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.5, s0: 1, s1: 8, a: 0.9, color: '#c58cff', add: true });
  },
  bossdown(e) {
    kick(1);
    glow(e.x, e.y, 5, 20, 1.2, '#ffd24a');
    add({ kind: 'ring', x: e.x, y: e.y, life: 1.2, s0: 2, s1: 22, a: 1, color: '#ffd24a', add: true });
    spray(60, e.x, e.y, 0, Math.PI, 4, 16, 1.6, '#c58cff', 'ember', 0.12);
    popup(e.x, e.y - 3, 'SLAIN', '#ffd24a', 1.4, 2, -1.2);
  },
  crown(e) {
    glow(e.x, e.y, 3, 12, 0.8, '#ffd24a');
    add({ kind: 'ring', x: e.x, y: e.y, life: 1, s0: 1, s1: 12, a: 1, color: '#ffd24a', add: true });
    spray(40, e.x, e.y, 0, Math.PI, 3, 12, 1.4, '#ffd24a', 'ember', 0.1);
    popup(e.x, e.y - 2, 'CROWN', '#ffd24a', 1.1, 1.8, -1.2);
  },
  land(e) {
    kick(0.5 * near(e.x, e.y, 35));
    glow(e.x, e.y, 2, 10, 0.6, '#ffd24a');
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.7, s0: 1, s1: 10, a: 1, color: '#ffd24a', add: true });
    for (let i = 0; i < 5; i++) puff('smoke', e.x, e.y, 1.5, 4, 1.2, 0.6, 1.6);
    spray(26, e.x, e.y, 0, Math.PI, 3, 12, 0.9, '#ffd24a', 'spark', 0.1);
    popup(e.x, e.y - 1.5, 'SUPPLY DROP', '#ffd24a', 0.9, 1.4, -1.2);
  },
  crate(e) {
    kick(0.3 * near(e.x, e.y, 30));
    glow(e.x, e.y, 2, 8, 0.6, '#ffd24a');
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.8, s0: 0.5, s1: 8, a: 1, color: e.c, add: true });
    spray(30, e.x, e.y, 0, Math.PI, 3, 10, 1.1, '#ffd24a', 'ember', 0.1);
  },

  muzzle(e) {
    glow(e.x, e.y, 0.5, e.big ? 2 : 1.2, 0.09, '#ffcf7a', 0.7);
    add({ kind: 'img', img: 'flash', x: e.x, y: e.y, life: 0.08, s0: e.small ? 0.4 : e.big ? 1.3 : 0.8, s1: e.small ? 0.6 : e.big ? 1.8 : 1.1, a: 1, add: true, rot: e.a + Math.PI / 2, off: -0.35 });
    spray(e.small ? 1 : e.big ? 6 : 2, e.x, e.y, e.a, 0.35, 4, 9, 0.18, '#ffd27a', 'spark', 0.07);
  },
  erupt(e) {
    kick(0.3 * near(e.x, e.y, 25));
    glow(e.x, e.y, e.r * 0.6, e.r * 1.6, 0.8, '#ff7a1a');
    spray(26, e.x, e.y, 0, Math.PI, 3, 10, 1.2, '#ffb35e', 'ember', 0.12);
    for (let i = 0; i < 3; i++) puff('smoke', e.x, e.y, 1.5, 4, 1.4, 0.5, 1.6);
  },
  wallbreak(e) {
    kick(0.45 * near(e.x, e.y, 30));
    for (let i = 0; i < 6; i++) puff('smoke', e.x + rand(-e.w / 2, e.w / 2), e.y + rand(-e.h / 2, e.h / 2), 1, 3, 1.2, 0.6, 1.6);
    spray(30, e.x, e.y, 0, Math.PI, 3, 12, 1.2, '#b9a27a', 'chunk', 0.35);
    popup(e.x, e.y - 1.5, 'WALL DOWN', '#e8b04a', 0.8, 1.3, -1.2);
  },
  chill(e) {
    spray(10, e.x, e.y, 0, Math.PI, 1, 5, 0.6, '#bfeaff', 'spark', 0.08);
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.4, s0: 0.3, s1: 2, a: 0.8, color: '#9fe0ff', add: true });
  },
  wall(e) {
    const back = e.a + Math.PI, c = e.edge ? '#ff6b5e' : '#ffd27a';
    add({ kind: 'img', img: 'burst', x: e.x, y: e.y, life: 0.14, s0: 0.3, s1: 1.0, a: 0.9, add: true, rot: rand(0, 6.3) });
    spray(8, e.x, e.y, back, 1.0, 3, 8, 0.4, c, 'spark', 0.08);
    puff('smoke', e.x, e.y, 0.4, 1.1, 0.5, 0.3);
    add({ kind: 'scorch', x: e.x, y: e.y, life: 4, s0: 0.22, s1: 0.22, a: 0.5, under: true, color: '#000' });
    add({ kind: 'scorch', x: e.x, y: e.y, life: 0.8, s0: 0.3, s1: 0.1, a: 0.9, under: true, color: c, add: true });
  },
  fizzle(e) {
    puff('smoke', e.x, e.y, 0.2, 0.7, 0.35, 0.25);
    spray(3, e.x, e.y, 0, Math.PI, 0.5, 2, 0.3, e.c || '#ffd27a', 'spark', 0.06);
  },
  boom(e) {
    kick(0.45 * near(e.x, e.y, 30));
    glow(e.x, e.y, 2, 7, 0.3, '#ffd59a');
    if (e.dmg) hurtFx(e);
    add({ kind: 'img', img: 'boom', x: e.x, y: e.y, life: 0.5, s0: 1.2, s1: 4.2, a: 1, rot: rand(0, 6.3) });
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.35, s0: 0.5, s1: 3.2, a: 0.8, color: '#ffb35e', add: true });
    puff('fire', e.x, e.y, 1, 2.8, 0.45, 0.9);
    for (let i = 0; i < 3; i++) puff('smoke', e.x, e.y, 1, 3, 0.9, 0.5, 1.2);
    spray(16, e.x, e.y, 0, Math.PI, 3, 11, 0.55, '#ffcf6a', 'spark', 0.1);
    add({ kind: 'scorch', x: e.x, y: e.y, life: 6, s0: 0.9, s1: 0.9, a: 0.45, under: true, color: '#000' });
  },
  death(e) {
    const k = e.k || 1;
    kick(0.7 * near(e.x, e.y, 40));
    glow(e.x, e.y, 3 * k, 11 * k, 0.45, '#fff2d6');
    glow(e.x, e.y, 2 * k, 8 * k, 0.7, e.c, 0.8);
    spray(14, e.x, e.y, 0, Math.PI, 4, 14, 1.4, e.c, 'chunk', 0.45 * k);
    spray(24, e.x, e.y, 0, Math.PI, 1, 5, 2.2, '#ffb35e', 'ember', 0.09);
    add({ kind: 'img', img: 'boom', x: e.x, y: e.y, life: 0.6, s0: 2 * k, s1: 7 * k, a: 1, rot: rand(0, 6.3) });
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.5, s0: 0.8 * k, s1: 6 * k, a: 0.9, color: e.c, add: true });
    puff('fire', e.x, e.y, 1.5 * k, 4 * k, 0.5, 0.9);
    for (let i = 0; i < 4; i++) puff('smoke', e.x, e.y, 1.5, 4, 1.1, 0.5, 1.5);
    spray(22, e.x, e.y, 0, Math.PI, 2, 9, 1, e.c, 'debris', 0.28 * k);
  },
  pickup(e) {
    if (!e.orb) { spray(3, e.x, e.y, 0, Math.PI, 1, 3, 0.25, e.c, 'spark', 0.06); return; }
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.3, s0: 0.4, s1: 1.8, a: 0.9, color: e.c, add: true });
    spray(7, e.x, e.y, 0, Math.PI, 2, 5, 0.35, e.c, 'spark', 0.08);
  },
  level(e) {
    glow(e.x, e.y, 1, 6, 0.5, '#ffe27a');
    spray(16, e.x, e.y, -Math.PI / 2, 1.2, 2, 6, 0.9, '#ffe27a', 'ember', 0.1);
    popup(e.x, e.y - 1.2, 'LEVEL UP', '#ffe27a', 0.7, 1.2, -1.4);
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.6, s0: 0.6, s1: 4, a: 1, color: '#ffe27a', add: true });
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.8, s0: 0.3, s1: 5.5, a: 0.7, color: e.c, add: true });
    add({ kind: 'img', img: 'burst', x: e.x, y: e.y, life: 0.35, s0: 0.8, s1: 3, a: 1, add: true });
  },
  scrape(e) {
    spray(2, e.x, e.y, rand(0, 6.3), Math.PI, 1, 3.5, 0.25, '#ffe9b0', 'spark', 0.05);
  },
  hit(e) {
    if (e.dmg) hurtFx(e);
    playSheet('hit-spark', e.x, e.y, e.a + Math.PI, 0.018);
    add({ kind: 'img', img: 'burst', x: e.x, y: e.y, life: 0.12, s0: 0.25, s1: 0.8, a: 0.9, add: true, rot: rand(0, 6.3) });
    spray(5, e.x, e.y, e.a + Math.PI, 0.9, 3, 7, 0.3, e.shield ? '#6fd8ff' : '#ffe9b0', 'spark', 0.07);
    if (e.shield) add({ kind: 'ring', x: e.x, y: e.y, life: 0.25, s0: 0.3, s1: 1.2, a: 0.9, color: '#6fd8ff', add: true });
  },
  grind(e) {
    spray(4, e.x, e.y, e.a + Math.PI, 0.7, 3, 8, 0.3, '#ffcf6b', 'spark', 0.07);
    if (Math.random() < 0.3) puff('smoke', e.x, e.y, 0.3, 0.9, 0.4, 0.25);
  },
  bump(e) {
    if (clashT <= 0) { clashT = 0.3; playSheet('parry', e.x, e.y, 0, 0.017); }
    spray(3, e.x, e.y, e.a, Math.PI, 2, 6, 0.25, e.c, 'spark', 0.07);
    spray(3, e.x, e.y, e.a, Math.PI, 2, 6, 0.25, e.c2, 'spark', 0.07);
  },
  boost(e) {
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.35, s0: 0.5, s1: 3, a: 0.9, color: e.c, add: true });
    add({ kind: 'img', img: 'burst', x: e.x, y: e.y, life: 0.2, s0: 0.6, s1: 2, a: 1, add: true });
  },
  flame(e) {
    for (let i = 0; i < 3; i++) {
      const a = e.a + rand(-0.4, 0.4), v = rand(4, 8);
      add({ kind: 'img', img: 'fire', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35, s0: 0.4, s1: 1.4, a: 0.8, add: true, rot: rand(0, 6.3), vr: rand(-3, 3) });
    }
    spray(3, e.x, e.y, e.a, 0.45, 4, 9, 0.35, '#ffb35e', 'spark', 0.08);
  },
  emp(e) {
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.45, s0: 0.5, s1: e.r, a: 0.9, color: '#6fd8ff', add: true });
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.3, s0: 0.3, s1: e.r * 0.6, a: 0.7, color: '#d6f6ff', add: true });
    spray(14, e.x, e.y, 0, Math.PI, 3, 9, 0.4, '#9fe8ff', 'spark', 0.08);
  },
  repair(e) {
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.5, s0: 0.5, s1: 2.4, a: 0.9, color: '#7dffb2', add: true });
  },
  mine(e) {
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.3, s0: 0.2, s1: 1.1, a: 0.8, color: e.c, add: true });
    spray(4, e.x, e.y, 0, Math.PI, 1, 3, 0.25, e.c, 'spark', 0.06);
  },
  cut(e) {
    const k = e.k || 1;
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.35, s0: 0.4 * k, s1: 2.6 * k, a: 0.9, color: e.c, add: true });
    puff('fire', e.x, e.y, 0.8 * k, 2 * k, 0.35, 0.8);
    spray(10, e.x, e.y, 0, Math.PI, 2, 7, 0.7, e.c, 'debris', 0.2 * k);
  },
};

const SFX = {
  muzzle: (e) => sfx('shot', near(e.x, e.y, 25) * (e.small ? 0.5 : 1)),
  hit: (e) => (e.by === focus.id ? sfx('mark') : e.id === focus.id ? sfx('hurt') : sfx('hit', near(e.x, e.y, 20))),
  wall: (e) => sfx('ping', near(e.x, e.y, 15)),
  boom: (e) => { sfx('boom', near(e.x, e.y, 40)); if (e.id === focus.id) sfx('hurt'); },
  death: (e) => sfx('death', near(e.x, e.y, 55)),
  land: (e) => sfx('boom', Math.max(0.4, near(e.x, e.y, 60))),
  nova: (e) => sfx('boom', near(e.x, e.y, 30) * 0.6),
  erupt: (e) => sfx('boom', near(e.x, e.y, 25) * 0.5),
  wallbreak: (e) => sfx('boom', near(e.x, e.y, 40)),
  bossdown: () => sfx('death'),
  pickup: (e) => sfx(e.orb ? 'orb' : 'pickup', near(e.x, e.y, 6)),
  level: (e) => sfx('level', near(e.x, e.y, 3)),
  capture: (e) => sfx('capture', e.id === focus.id ? 1 : 0.35),
  kill: (e) => { if (e.kid === focus.id) sfx('kill'); },
  boost: (e) => sfx('skill', near(e.x, e.y, 20)),
  emp: (e) => sfx('skill', near(e.x, e.y, 25)),
  repair: (e) => sfx('skill', near(e.x, e.y, 15) * 0.6),
  grind: (e) => sfx('scrape', near(e.x, e.y, 10)),
};

export function addEvents(events) {
  for (const e of events) { HANDLERS[e.t]?.(e); SFX[e.t]?.(e); }
}

const ribbons = new Map();
const TRAIL_LIFE = 0.55;
function trails(state, alpha, dt) {
  for (const r of ribbons.values()) r.live = false;
  for (const b of state.bullets) {
    if (b.kind !== 'missile') continue;
    const key = b.id ?? b, x = b.px + (b.x - b.px) * alpha, y = b.py + (b.y - b.py) * alpha;
    const r = ribbons.get(key) ?? { pts: [] };
    ribbons.set(key, r);
    r.live = true;
    const tail = r.pts[r.pts.length - 1];
    if (!tail || Math.hypot(tail.x - x, tail.y - y) > 0.12) r.pts.push({ x, y, t: 0 });
    if (Math.random() < dt * 14) puff('smoke', x, y, 0.3, 1.1, 0.8, 0.18, 0.25);
  }
  for (const [key, r] of ribbons) {
    for (const p of r.pts) p.t += dt;
    while (r.pts.length && r.pts[0].t > TRAIL_LIFE) r.pts.shift();
    if (!r.live && !r.pts.length) ribbons.delete(key);
  }
}

function drawRibbons(ctx, sx, sy, size) {
  ctx.lineCap = 'round';
  for (const r of ribbons.values()) {
    const p = r.pts;
    for (let i = 1; i < p.length; i++) {
      const u = p[i].t / TRAIL_LIFE;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.28 * (1 - u);
      ctx.strokeStyle = '#c9ccd6';
      ctx.lineWidth = size * (0.18 + u * 0.5);
      ctx.beginPath(); ctx.moveTo(sx(p[i - 1].x), sy(p[i - 1].y)); ctx.lineTo(sx(p[i].x), sy(p[i].y)); ctx.stroke();
      if (u > 0.3) continue;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1 - u / 0.3;
      ctx.strokeStyle = u < 0.12 ? '#fff1b0' : '#ff9a3c';
      ctx.lineWidth = size * 0.14 * (1 - u / 0.3) + 1;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'butt';
}

function auras(state, alpha, dt) {
  for (const d of Object.values(state.dragons)) {
    if (!d.alive || !d.body.length) continue;
    const at = (b) => ({ x: b.px + (b.x - b.px) * alpha, y: b.py + (b.y - b.py) * alpha }), h = at(d.body[0]);
    if (d.burn > 0 && Math.random() < dt * 25) { const b = at(d.body[Math.floor(Math.random() * d.body.length)]); puff('fire', b.x, b.y, 0.4, 0.9, 0.35, 0.8, 0.4); }
    if (d.emp > 0 && Math.random() < dt * 30) spray(1, h.x + rand(-0.5, 0.5), h.y + rand(-0.5, 0.5), 0, Math.PI, 1, 3, 0.25, '#9fe8ff', 'spark', 0.07);
    if (d.heal > 0 && Math.random() < dt * 25) add({ kind: 'spark', x: h.x + rand(-0.5, 0.5), y: h.y + rand(-0.3, 0.3), vx: 0, vy: -rand(1.5, 3), life: 0.5, s0: 0.1, s1: 0.04, color: '#7dffb2', add: true, rot: -Math.PI / 2 });
  }
}

export function clearFx() { parts.length = 0; jets.length = 0; flashes.length = 0; trauma = 0; ribbons.clear(); }

const jets = [];
let clockS = 0, clashT = 0;
function makeJets(state, alpha) {
  jets.length = 0;
  for (const d of Object.values(state.dragons)) {
    const n = d.body.length;
    if (!d.alive || !(d.boost > 0) || !n) continue;
    const at = (b) => ({ x: b.px + (b.x - b.px) * alpha, y: b.py + (b.y - b.py) * alpha });
    const tail = at(d.body[n - 1]), prev = n > 1 ? at(d.body[n - 2]) : null;
    const back = prev ? Math.atan2(tail.y - prev.y, tail.x - prev.x) : d.angle + Math.PI;
    jets.push({ ...tail, rot: back - Math.PI / 2, k: 0.025 * scaleOf(d) });
  }
}

let last = 0;
export function updateFx(state, alpha, now) {
  const dt = Math.min((now - last) / 1000 || 0, 0.05);
  last = now;
  clockS = now / 1000;
  clashT -= dt;
  trauma = Math.max(0, trauma - dt * 1.6);
  for (let i = flashes.length - 1; i >= 0; i--) if ((flashes[i].t += dt) > 0.12) flashes.splice(i, 1);
  makeJets(state, alpha);
  trails(state, alpha, dt);
  auras(state, alpha, dt);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.t += dt;
    if (p.t >= p.life) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.kind === 'spark' || p.kind === 'debris' || p.kind === 'chunk' || p.kind === 'ember') { p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt; }
    if (p.kind === 'text') p.vy *= 1 - 3 * dt;
  }
}

export function drawFx(ctx, sx, sy, size, layer) {
  const under = layer === 'under';
  if (under) drawRibbons(ctx, sx, sy, size);
  if (under && sheets.jetpack) for (const j of jets) drawSheet(ctx, sheets.jetpack, clockS, sx(j.x), sy(j.y), j.rot, j.k * size);
  for (const p of parts) {
    if (p.under !== under) continue;
    const u = p.t / p.life, fade = p.kind === 'sheet' ? 1 : p.a * (1 - u * u), s = (p.s0 + (p.s1 - p.s0) * u) * size;
    const x = sx(p.x), y = sy(p.y);
    ctx.globalAlpha = Math.max(0, fade);
    ctx.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
    if (p.kind === 'sheet') {
      if (sheets[p.sheet]) drawSheet(ctx, sheets[p.sheet], p.t, x, y, p.rot, s);
    } else if (p.kind === 'img') {
      const im = img[p.img];
      if (!im) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      const h = s * im.height / im.width;
      ctx.drawImage(im, -s / 2, -h / 2 + (p.off || 0) * size, s, h);
      ctx.restore();
    } else if (p.kind === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, s * 0.5);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - p.vx * 0.04 * size, y - p.vy * 0.04 * size);
      ctx.stroke();
    } else if (p.kind === 'debris') {
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(2, size * 0.1 * (1 - u));
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'chunk') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-s / 2, -s / 2, s, s * 0.3);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    } else if (p.kind === 'ember') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1, s), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'glow') {
      const g = ctx.createRadialGradient(x, y, 0, x, y, s);
      g.addColorStop(0, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - s, y - s, s * 2, s * 2);
    } else if (p.kind === 'text') {
      ctx.font = `800 ${Math.max(12, s)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(p.text, x, y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, x, y);
    } else if (p.kind === 'mark') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ctx.moveTo(x + dx * s * 0.4, y + dy * s * 0.4); ctx.lineTo(x + dx * s, y + dy * s); }
      ctx.stroke();
    } else if (p.kind === 'scorch') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

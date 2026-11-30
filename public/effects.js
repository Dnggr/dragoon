// Visual effects only. main.js feeds it the sim's per-tick `state.events`, render.js calls drawFx() every frame.
// Particles live in world units and never touch the sim state. Sprites are Kenney CC0 (public/assets/sprites/fx); the
// animated pixel effects (bullet hit, dragon clash, boost jets) are pixelfx sprite sheets, MIT (public/assets/pixelfx). The skill
// effects (flame, EMP, repair, mine, burning) are particles made in code.
import { scaleOf } from './shared/sim.js';
const MAX = 700;                       // hard cap so a long firefight cannot pile up particles
const rand = (a, b) => a + Math.random() * (b - a);
const parts = [];
const img = {};
for (const [name, file] of Object.entries({
  burst: 'burst.png', smoke: 'greyCloud1.png', fire: 'orangeCloud1.png', boom: 'regularExplosion04.png', flash: 'shotOrange.png',
})) {
  const i = new Image();
  i.onload = () => { img[name] = i; };
  i.src = `assets/sprites/fx/${file}`;     // a missing sprite just means that particle draws as a dot
}

// pixelfx (https://github.com/patch-gg/pixelfx, MIT): sheets made with `node tools/render.mjs <id> --sheet`. The .json has
// meta.pixelfx = { fps, loop, frames, frameSize, pivot, columns }; the pivot is the effect's origin. A sheet that fails to
// load just means the old particles are all you see.
const sheets = {};
for (const name of ['hit-spark', 'parry', 'jetpack']) {
  fetch(`assets/pixelfx/${name}.json`).then((r) => r.json()).then((j) => {
    const im = new Image();
    im.onload = () => { sheets[name] = { im, ...j.meta.pixelfx }; };
    im.src = `assets/pixelfx/${name}.png`;
  }).catch(() => {});
}
// One frame of a sheet at time t (seconds), pivot at (x, y), rotated by rot, k = screen pixels per sheet pixel.
function drawSheet(ctx, sh, t, x, y, rot, k) {
  const f = Math.floor(t * sh.fps), n = sh.loop ? f % sh.frames : Math.min(f, sh.frames - 1);
  const [w, h] = sh.frameSize, [px, py] = sh.pivot;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.imageSmoothingEnabled = false;          // keep the pixels crisp
  ctx.drawImage(sh.im, (n % sh.columns) * w, Math.floor(n / sh.columns) * h, w, h, -px * k, -py * k, w * k, h * k);
  ctx.restore();
}
// Play a one-shot sheet once at (x, y). k = world units per sheet pixel.
function playSheet(name, x, y, rot, k) {
  const sh = sheets[name];
  if (sh) add({ kind: 'sheet', sheet: name, x, y, rot, s0: k, s1: k, life: sh.frames / sh.fps });
}

// kind: 'img' (sprite), 'sheet' (pixelfx animation), 'spark' (streak), 'debris' (spinning square), 'ring', 'scorch' (mark left on a wall)
function add(p) {
  if (parts.length >= MAX) parts.shift();
  parts.push({ vx: 0, vy: 0, rot: 0, vr: 0, s0: 0.3, s1: 0.3, a: 1, add: false, under: false, color: '#fff', ...p, t: 0 });
}

// n particles flying out around angle `a` (spread = half-width in radians), speed in units/s.
function spray(n, x, y, a, spread, v0, v1, life, color, kind = 'spark', size = 0.1) {
  for (let i = 0; i < n; i++) {
    const ang = a + rand(-spread, spread), v = rand(v0, v1);
    add({ kind, x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: rand(life * 0.6, life), s0: size, s1: size * 0.4, color, add: kind === 'spark', rot: ang, vr: rand(-8, 8) });
  }
}
const puff = (name, x, y, s0, s1, life, a, v = 0.6) =>
  add({ kind: 'img', img: name, x, y, vx: rand(-v, v), vy: rand(-v, v), life, s0, s1, a, rot: rand(0, 6.3), vr: rand(-1, 1) });

const HANDLERS = {
  // a flash at the barrel tip and a few sparks thrown forward
  muzzle(e) {
    add({ kind: 'img', img: 'flash', x: e.x, y: e.y, life: 0.08, s0: e.small ? 0.4 : e.big ? 1.3 : 0.8, s1: e.small ? 0.6 : e.big ? 1.8 : 1.1, a: 1, add: true, rot: e.a + Math.PI / 2, off: -0.35 });
    spray(e.small ? 1 : e.big ? 6 : 2, e.x, e.y, e.a, 0.35, 4, 9, 0.18, '#ffd27a', 'spark', 0.07);
  },
  // a bullet hit a wall: flash, sparks thrown back, dust, and a mark that stays for a few seconds
  wall(e) {
    const back = e.a + Math.PI, c = e.edge ? '#ff6b5e' : '#ffd27a';
    add({ kind: 'img', img: 'burst', x: e.x, y: e.y, life: 0.14, s0: 0.3, s1: 1.0, a: 0.9, add: true, rot: rand(0, 6.3) });
    spray(8, e.x, e.y, back, 1.0, 3, 8, 0.4, c, 'spark', 0.08);
    puff('smoke', e.x, e.y, 0.4, 1.1, 0.5, 0.3);
    add({ kind: 'scorch', x: e.x, y: e.y, life: 4, s0: 0.22, s1: 0.22, a: 0.5, under: true, color: '#000' });
    add({ kind: 'scorch', x: e.x, y: e.y, life: 0.8, s0: 0.3, s1: 0.1, a: 0.9, under: true, color: c, add: true });
  },
  // a bullet ran out of range: it fizzles
  fizzle(e) {
    puff('smoke', e.x, e.y, 0.2, 0.7, 0.35, 0.25);
    spray(3, e.x, e.y, 0, Math.PI, 0.5, 2, 0.3, e.c || '#ffd27a', 'spark', 0.06);
  },
  // missile exploded (wall, range end, or barrel inside a wall)
  boom(e) {
    add({ kind: 'img', img: 'boom', x: e.x, y: e.y, life: 0.5, s0: 1.2, s1: 4.2, a: 1, rot: rand(0, 6.3) });
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.35, s0: 0.5, s1: 3.2, a: 0.8, color: '#ffb35e', add: true });
    puff('fire', e.x, e.y, 1, 2.8, 0.45, 0.9);
    for (let i = 0; i < 3; i++) puff('smoke', e.x, e.y, 1, 3, 0.9, 0.5, 1.2);
    spray(16, e.x, e.y, 0, Math.PI, 3, 11, 0.55, '#ffcf6a', 'spark', 0.1);
    add({ kind: 'scorch', x: e.x, y: e.y, life: 6, s0: 0.9, s1: 0.9, a: 0.45, under: true, color: '#000' });
  },
  // a dragon died: big explosion, shockwave, pieces of it in its own color
  death(e) {
    const k = e.k || 1;
    add({ kind: 'img', img: 'boom', x: e.x, y: e.y, life: 0.6, s0: 2 * k, s1: 7 * k, a: 1, rot: rand(0, 6.3) });
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.5, s0: 0.8 * k, s1: 6 * k, a: 0.9, color: e.c, add: true });
    puff('fire', e.x, e.y, 1.5 * k, 4 * k, 0.5, 0.9);
    for (let i = 0; i < 4; i++) puff('smoke', e.x, e.y, 1.5, 4, 1.1, 0.5, 1.5);
    spray(22, e.x, e.y, 0, Math.PI, 2, 9, 1, e.c, 'debris', 0.28 * k);
  },
  // orb or shard picked up
  pickup(e) {
    if (!e.orb) { spray(3, e.x, e.y, 0, Math.PI, 1, 3, 0.25, e.c, 'spark', 0.06); return; }
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.3, s0: 0.4, s1: 1.8, a: 0.9, color: e.c, add: true });
    spray(7, e.x, e.y, 0, Math.PI, 2, 5, 0.35, e.c, 'spark', 0.08);
  },
  level(e) {
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.6, s0: 0.6, s1: 4, a: 1, color: '#ffe27a', add: true });
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.8, s0: 0.3, s1: 5.5, a: 0.7, color: e.c, add: true });
    add({ kind: 'img', img: 'burst', x: e.x, y: e.y, life: 0.35, s0: 0.8, s1: 3, a: 1, add: true });
  },
  // a body block is sliding along a wall
  scrape(e) {
    spray(2, e.x, e.y, rand(0, 6.3), Math.PI, 1, 3.5, 0.25, '#ffe9b0', 'spark', 0.05);
  },
  // a shot hit a dragon: a white-hot flash and sparks (cyan ring and sparks when the shield took it)
  hit(e) {
    playSheet('hit-spark', e.x, e.y, e.a + Math.PI, 0.018);        // the ray points back at the shooter
    add({ kind: 'img', img: 'burst', x: e.x, y: e.y, life: 0.12, s0: 0.25, s1: 0.8, a: 0.9, add: true, rot: rand(0, 6.3) });
    spray(5, e.x, e.y, e.a + Math.PI, 0.9, 3, 7, 0.3, e.shield ? '#6fd8ff' : '#ffe9b0', 'spark', 0.07);
    if (e.shield) add({ kind: 'ring', x: e.x, y: e.y, life: 0.25, s0: 0.3, s1: 1.2, a: 0.9, color: '#6fd8ff', add: true });
  },
  // the head is grinding along a wall or the border: a fan of sparks thrown back, now and then some smoke
  grind(e) {
    spray(4, e.x, e.y, e.a + Math.PI, 0.7, 3, 8, 0.3, '#ffcf6b', 'spark', 0.07);
    if (Math.random() < 0.3) puff('smoke', e.x, e.y, 0.3, 0.9, 0.4, 0.25);
  },
  // two dragons are touching: a metal clash (pixelfx parry, at most one every 0.3 s) and sparks in both colors
  bump(e) {
    if (clashT <= 0) { clashT = 0.3; playSheet('parry', e.x, e.y, 0, 0.017); }
    spray(3, e.x, e.y, e.a, Math.PI, 2, 6, 0.25, e.c, 'spark', 0.07);
    spray(3, e.x, e.y, e.a, Math.PI, 2, 6, 0.25, e.c2, 'spark', 0.07);
  },
  // Wing Boost was cast: a ring in the dragon's color and a flash (the jets are drawn every frame while it lasts, see jets)
  boost(e) {
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.35, s0: 0.5, s1: 3, a: 0.9, color: e.c, add: true });
    add({ kind: 'img', img: 'burst', x: e.x, y: e.y, life: 0.2, s0: 0.6, s1: 2, a: 1, add: true });
  },
  // Fire Breath (one event per tick of flame): fire clouds and embers thrown along the cone
  flame(e) {
    for (let i = 0; i < 3; i++) {
      const a = e.a + rand(-0.4, 0.4), v = rand(4, 8);
      add({ kind: 'img', img: 'fire', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35, s0: 0.4, s1: 1.4, a: 0.8, add: true, rot: rand(0, 6.3), vr: rand(-3, 3) });
    }
    spray(3, e.x, e.y, e.a, 0.45, 4, 9, 0.35, '#ffb35e', 'spark', 0.08);
  },
  // EMP pulse: two cyan shock rings out to the pulse radius and a spray of sparks
  emp(e) {
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.45, s0: 0.5, s1: e.r, a: 0.9, color: '#6fd8ff', add: true });
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.3, s0: 0.3, s1: e.r * 0.6, a: 0.7, color: '#d6f6ff', add: true });
    spray(14, e.x, e.y, 0, Math.PI, 3, 9, 0.4, '#9fe8ff', 'spark', 0.08);
  },
  // Repair nanites started: a green ring (the green sparks around the head are drawn every frame while it heals, see auras)
  repair(e) {
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.5, s0: 0.5, s1: 2.4, a: 0.9, color: '#7dffb2', add: true });
  },
  // a mine was laid on the tail
  mine(e) {
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.3, s0: 0.2, s1: 1.1, a: 0.8, color: e.c, add: true });
    spray(4, e.x, e.y, 0, Math.PI, 1, 3, 0.25, e.c, 'spark', 0.06);
  },
  // the chain was cut: a burst and debris in the dragon's color where it broke
  cut(e) {
    const k = e.k || 1;
    add({ kind: 'ring', x: e.x, y: e.y, life: 0.35, s0: 0.4 * k, s1: 2.6 * k, a: 0.9, color: e.c, add: true });
    puff('fire', e.x, e.y, 0.8 * k, 2 * k, 0.35, 0.8);
    spray(10, e.x, e.y, 0, Math.PI, 2, 7, 0.7, e.c, 'debris', 0.2 * k);
  },
};

export function addEvents(events) {
  for (const e of events) HANDLERS[e.t]?.(e);
}

// Missiles leave a fire + smoke trail. Called once per frame, so the amount depends on dt.
function trails(state, alpha, dt) {
  for (const b of state.bullets) {
    if (b.kind !== 'missile') continue;
    const x = b.px + (b.x - b.px) * alpha, y = b.py + (b.y - b.py) * alpha;
    if (Math.random() < dt * 60) puff('fire', x, y, 0.35, 0.1, 0.2, 0.9, 0.2);
    if (Math.random() < dt * 30) puff('smoke', x, y, 0.3, 0.9, 0.6, 0.35, 0.3);
  }
}

// Statuses and the repair, shown while they last (rebuilt every frame from the dragons): burning = fire clouds rising off a block,
// EMP = cyan sparks around the head, repairing = green sparks rising from the head.
function auras(state, alpha, dt) {
  for (const d of Object.values(state.dragons)) {
    if (!d.alive || !d.body.length) continue;
    const at = (b) => ({ x: b.px + (b.x - b.px) * alpha, y: b.py + (b.y - b.py) * alpha }), h = at(d.body[0]);
    if (d.burn > 0 && Math.random() < dt * 25) { const b = at(d.body[Math.floor(Math.random() * d.body.length)]); puff('fire', b.x, b.y, 0.4, 0.9, 0.35, 0.8, 0.4); }
    if (d.emp > 0 && Math.random() < dt * 30) spray(1, h.x + rand(-0.5, 0.5), h.y + rand(-0.5, 0.5), 0, Math.PI, 1, 3, 0.25, '#9fe8ff', 'spark', 0.07);
    if (d.heal > 0 && Math.random() < dt * 25) add({ kind: 'spark', x: h.x + rand(-0.5, 0.5), y: h.y + rand(-0.3, 0.3), vx: 0, vy: -rand(1.5, 3), life: 0.5, s0: 0.1, s1: 0.04, color: '#7dffb2', add: true, rot: -Math.PI / 2 });
  }
}

export function clearFx() { parts.length = 0; jets.length = 0; }

// Wing Boost jets (pixelfx jetpack, looping): twin thrusters on the tail block, flames streaming straight back. Rebuilt every
// frame from the dragons that are boosting, so they follow the tail and stop by themselves.
const jets = [];
let clockS = 0, clashT = 0;
function makeJets(state, alpha) {
  jets.length = 0;
  for (const d of Object.values(state.dragons)) {
    const n = d.body.length;
    if (!d.alive || !(d.boost > 0) || !n) continue;
    const at = (b) => ({ x: b.px + (b.x - b.px) * alpha, y: b.py + (b.y - b.py) * alpha });
    const tail = at(d.body[n - 1]), prev = n > 1 ? at(d.body[n - 2]) : null;
    const back = prev ? Math.atan2(tail.y - prev.y, tail.x - prev.x) : d.angle + Math.PI;   // away from the chain
    jets.push({ ...tail, rot: back - Math.PI / 2, k: 0.025 * scaleOf(d) });                // the sprite's flames point down
  }
}

// layer 'under' = marks on the floor/walls (drawn before dragons), 'over' = everything else.
// sx/sy turn world units into screen pixels, size = pixels per world unit.
let last = 0;
export function updateFx(state, alpha, now) {
  const dt = Math.min((now - last) / 1000 || 0, 0.05);   // seconds since the previous frame, capped (background tab)
  last = now;
  clockS = now / 1000;
  clashT -= dt;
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
    if (p.kind === 'spark' || p.kind === 'debris') { p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt; }
  }
}

export function drawFx(ctx, sx, sy, size, layer) {
  const under = layer === 'under';
  if (under && sheets.jetpack) for (const j of jets) drawSheet(ctx, sheets.jetpack, clockS, sx(j.x), sy(j.y), j.rot, j.k * size);
  for (const p of parts) {
    if (p.under !== under) continue;
    const u = p.t / p.life, fade = p.kind === 'sheet' ? 1 : p.a * (1 - u * u), s = (p.s0 + (p.s1 - p.s0) * u) * size;   // a sheet fades by itself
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
      ctx.drawImage(im, -s / 2, -h / 2 + (p.off || 0) * size, s, h);   // off: shift along the sprite's "up" (negative = forward)
      ctx.restore();
    } else if (p.kind === 'spark') {                       // a short streak along its velocity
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

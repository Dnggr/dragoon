import { ZONES } from './shared/map.js';
import { hidden, wyrmOf, mates, TEAMS } from './shared/sim.js';
import { TOUCH } from './touch.js';

const PX = 2;
const MARGIN = 14;
const RANGE = 110;
const SWEEP_MS = 4000;
let layer, layerKey;

function buildLayer(state) {
  const c = document.createElement('canvas');
  c.width = state.w * PX;
  c.height = state.h * PX;
  const g = c.getContext('2d');
  g.fillStyle = '#0d1322';
  g.fillRect(0, 0, c.width, c.height);
  for (const z of ZONES) {
    const grad = g.createRadialGradient(z.x * PX, z.y * PX, 0, z.x * PX, z.y * PX, z.r * PX);
    grad.addColorStop(0, z.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.3;
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.globalAlpha = 1;
  g.fillStyle = '#a9b8d8';
  for (const w of state.walls) g.fillRect(w.x * PX, w.y * PX, Math.max(w.w * PX, 3), Math.max(w.h * PX, 3));
  return c;
}

function rim(ctx, cx, cy, R, a, color) {
  ctx.save();
  ctx.translate(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8));
  ctx.rotate(a);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, 5);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-4, -5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function backdrop(ctx, cx, cy, R) {
  ctx.fillStyle = '#03050a';
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let i = -R; i < R; i += 6) {
    ctx.beginPath();
    ctx.moveTo(cx + i, cy - R);
    ctx.lineTo(cx + i + R * 2, cy + R);
    ctx.stroke();
  }
  ctx.restore();
}

function overlay(ctx, cx, cy, R, now) {
  ctx.strokeStyle = 'rgba(140,190,255,0.12)';
  ctx.lineWidth = 1;
  for (const f of [1 / 3, 2 / 3]) {
    ctx.beginPath();
    ctx.arc(cx, cy, R * f, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy);
  ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R);
  ctx.stroke();
  if (ctx.createConicGradient) {
    const a = ((now % SWEEP_MS) / SWEEP_MS) * Math.PI * 2;
    const g = ctx.createConicGradient(a - Math.PI / 2, cx, cy);
    g.addColorStop(0, 'rgba(120,200,255,0)');
    g.addColorStop(0.85, 'rgba(120,200,255,0)');
    g.addColorStop(1, 'rgba(120,200,255,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  }
  const shade = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
}

function frame(ctx, cx, cy, R) {
  ctx.save();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(8,10,16,0.85)';
  ctx.beginPath();
  ctx.arc(cx, cy, R + 2.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#e8453c';
  ctx.shadowColor = '#e8453c';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (R + 1), cy + Math.sin(a) * (R + 1));
    ctx.lineTo(cx + Math.cos(a) * (R + 6), cy + Math.sin(a) * (R + 6));
    ctx.stroke();
  }
  ctx.restore();
}

let cache, frameNo = 0;
export function drawMinimap(ctx, W, H, state, me, quality, head, view) {
  if (quality === 2) return paint(ctx, W, H, state, me, head, view);
  const dpr = ctx.getTransform().a, { R, cx, cy } = geom(W, H), x0 = cx - R - 10, y0 = cy - R - 10, side = R * 2 + 20;
  const px = Math.round(side * dpr);
  if (!cache || cache.width !== px) {
    cache = document.createElement('canvas');
    cache.width = cache.height = px;
    frameNo = 0;
  }
  if (frameNo++ % (quality === 0 ? 3 : 2) === 0) {
    const g = cache.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, px, px);
    g.setTransform(dpr, 0, 0, dpr, -x0 * dpr, -y0 * dpr);
    paint(g, W, H, state, me, head, view);
  }
  ctx.drawImage(cache, x0, y0, side, side);
}

function geom(W, H) {
  if (TOUCH) {
    const R = Math.min(56, Math.max(44, Math.min(W, H) * 0.12));
    return { R, cx: W - R - 12, cy: 46 + R };
  }
  const R = Math.min(220, Math.max(140, W * 0.15)) / 2;
  return { R, cx: W - R - MARGIN, cy: H - R - MARGIN };
}

function paint(ctx, W, H, state, me, head, view) {
  const lk = `${state.w}x${state.h}${state.map}${state.walls.length}`;
  if (layerKey !== lk) { layer = buildLayer(state); layerKey = lk; }
  const { R, cx, cy } = geom(W, H);
  const c = me?.alive ? head : { x: view.x + view.w / 2, y: view.y + view.h / 2 }, k = R / RANGE;
  const mx = (wx) => cx + (wx - c.x) * k, my = (wy) => cy + (wy - c.y) * k;
  const toward = (x, y) => Math.atan2(y - c.y, x - c.x);
  const off = (x, y, r = 0) => Math.hypot(x - c.x, y - c.y) - r > RANGE;
  const now = performance.now();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  backdrop(ctx, cx, cy, R);
  ctx.drawImage(layer, mx(0), my(0), state.w * k, state.h * k);
  ctx.strokeStyle = 'rgba(232,69,60,0.8)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mx(0), my(0), state.w * k, state.h * k);
  const z = state.zone, pt = state.point;
  if (z) {
    ctx.fillStyle = 'rgba(255,40,70,0.28)';
    ctx.beginPath();
    ctx.rect(cx - R, cy - R, R * 2, R * 2);
    ctx.arc(mx(z.x), my(z.y), z.r * k, 0, Math.PI * 2);
    ctx.fill('evenodd');
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#6fd8ff';
    ctx.beginPath();
    ctx.arc(mx(z.x), my(z.y), z.r * k, 0, Math.PI * 2);
    ctx.stroke();
    if (z.stage !== 'hold') {
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(mx(z.nx), my(z.ny), z.nr * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  const ptColor = pt && (pt.n > 1 ? '#ff9a2e' : '#ffd24d');
  if (pt && pt.wait === 0 && !off(pt.x, pt.y)) {
    const r = Math.max(4, pt.r * k);
    ctx.fillStyle = ptColor;
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(now / 250);
    ctx.beginPath();
    ctx.arc(mx(pt.x), my(pt.y), r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2;
    ctx.strokeStyle = ptColor;
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.strokeRect(mx(view.x), my(view.y), view.w * k, view.h * k);
  for (const d of Object.values(state.dragons)) {
    if (d === me || d.boss || !d.alive || !d.body.length || (me?.alive && !mates(state, d, me) && hidden(state, d, me.body[0].x, me.body[0].y))) continue;
    const h = d.body[0];
    if (off(h.x, h.y)) continue;
    ctx.fillStyle = d.team !== undefined ? TEAMS[d.team].color : d.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx(h.x), my(h.y), 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const lair = state.boss;
  if (lair && !off(lair.x, lair.y, lair.r)) {
    ctx.fillStyle = `rgba(${wyrmOf(lair.v).rgb},0.3)`;
    ctx.strokeStyle = wyrmOf(lair.v).color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx(lair.x), my(lair.y), Math.max(4, lair.r * k), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const wyrm = state.dragons.boss;
  if (wyrm?.alive && wyrm.body.length && !off(wyrm.body[0].x, wyrm.body[0].y)) {
    ctx.fillStyle = wyrmOf(lair?.v).color;
    ctx.beginPath();
    ctx.arc(mx(wyrm.body[0].x), my(wyrm.body[0].y), 5 + Math.sin(now / 150), 0, Math.PI * 2);
    ctx.fill();
  }
  const drops = [state.drop, ...state.pickups.filter((q) => q.type === 'crate')].filter(Boolean);
  for (const q of drops) {
    if (off(q.x, q.y)) continue;
    const s = 3.5 + Math.sin(now / 150);
    ctx.fillStyle = '#ffd24a';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.fillRect(mx(q.x) - s, my(q.y) - s, s * 2, s * 2);
    ctx.strokeRect(mx(q.x) - s, my(q.y) - s, s * 2, s * 2);
  }
  const wanted = state.bounty && state.dragons[state.bounty];
  const bh = wanted && wanted !== me && wanted.alive && wanted.body[0];
  if (bh && !off(bh.x, bh.y)) {
    ctx.strokeStyle = '#ffd24a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx(bh.x), my(bh.y), 5 + 1.5 * Math.sin(now / 150), 0, Math.PI * 2);
    ctx.stroke();
  }
  overlay(ctx, cx, cy, R, now);
  if (bh && off(bh.x, bh.y)) rim(ctx, cx, cy, R, toward(bh.x, bh.y), '#ffd24a');
  if (lair && off(lair.x, lair.y, lair.r)) rim(ctx, cx, cy, R, toward(lair.x, lair.y), wyrmOf(lair.v).color);
  for (const q of drops) if (off(q.x, q.y)) rim(ctx, cx, cy, R, toward(q.x, q.y), '#ffe9a8');
  if (z && z.stage !== 'hold' && z.stage !== 'over' && off(z.nx, z.ny, z.nr)) rim(ctx, cx, cy, R, toward(z.nx, z.ny), '#fff');
  if (pt && pt.wait === 0 && off(pt.x, pt.y)) rim(ctx, cx, cy, R, toward(pt.x, pt.y), ptColor);
  if (me?.alive) {
    ctx.translate(cx, cy);
    ctx.rotate(me.angle);
    ctx.fillStyle = me.color;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = me.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, 5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  frame(ctx, cx, cy, R);
}

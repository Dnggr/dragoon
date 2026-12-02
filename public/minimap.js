import { ZONES } from './shared/map.js';
import { TOUCH } from './touch.js';

const PX = 2;
const MARGIN = 12;
let layer, layerKey;

function buildLayer(state) {
  const c = document.createElement('canvas');
  c.width = state.w * PX;
  c.height = state.h * PX;
  const g = c.getContext('2d');
  g.fillStyle = '#0b0d13';
  g.fillRect(0, 0, c.width, c.height);
  for (const z of ZONES) {
    const grad = g.createRadialGradient(z.x * PX, z.y * PX, 0, z.x * PX, z.y * PX, z.r * PX);
    grad.addColorStop(0, z.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.45;
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.globalAlpha = 1;
  g.fillStyle = '#9aa6c4';
  for (const w of state.walls) g.fillRect(w.x * PX, w.y * PX, w.w * PX, w.h * PX);
  return c;
}

const RANGE = 110;

function rim(ctx, cx, cy, R, a, color) {
  ctx.save();
  ctx.translate(cx + Math.cos(a) * (R - 7), cy + Math.sin(a) * (R - 7));
  ctx.rotate(a);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(5, 0);
  ctx.lineTo(-4, 4);
  ctx.lineTo(-4, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawMinimap(ctx, W, H, state, me, head, view) {
  if (layerKey !== `${state.w}x${state.h}`) { layer = buildLayer(state); layerKey = `${state.w}x${state.h}`; }
  const R = (TOUCH ? Math.min(130, Math.max(84, W * 0.13)) : Math.min(220, Math.max(130, W * 0.15))) / 2;
  const cx = TOUCH ? W / 2 : W - R - MARGIN, cy = H - R - (TOUCH && H > W ? 150 : MARGIN);
  const c = me?.alive ? head : { x: view.x + view.w / 2, y: view.y + view.h / 2 }, k = R / RANGE;
  const mx = (wx) => cx + (wx - c.x) * k, my = (wy) => cy + (wy - c.y) * k;
  const toward = (x, y) => Math.atan2(y - c.y, x - c.x);
  const off = (x, y, r = 0) => Math.hypot(x - c.x, y - c.y) - r > RANGE;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#05060a';
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.globalAlpha = 0.9;
  ctx.drawImage(layer, mx(0), my(0), state.w * k, state.h * k);
  ctx.globalAlpha = 1;
  const z = state.zone, pt = state.point;
  if (z) {
    ctx.fillStyle = 'rgba(255,40,70,0.35)';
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
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.arc(mx(z.nx), my(z.ny), z.nr * k, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const ptColor = pt && (pt.n > 1 ? '#ff9a2e' : '#ffd24d');
  if (pt && pt.wait === 0 && !off(pt.x, pt.y)) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = ptColor;
    ctx.beginPath();
    ctx.arc(mx(pt.x), my(pt.y), Math.max(3, pt.r * k), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.strokeRect(mx(view.x), my(view.y), view.w * k, view.h * k);
  if (z && z.stage !== 'hold' && z.stage !== 'over' && off(z.nx, z.ny, z.nr)) rim(ctx, cx, cy, R, toward(z.nx, z.ny), '#fff');
  if (pt && pt.wait === 0 && off(pt.x, pt.y)) rim(ctx, cx, cy, R, toward(pt.x, pt.y), ptColor);
  if (me?.alive) {
    ctx.translate(cx, cy);
    ctx.rotate(me.angle);
    ctx.fillStyle = me.color;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, 4);
    ctx.lineTo(-4, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e8453c';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
}

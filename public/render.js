import { HEAD_SIDE, SEG_SIDE, PICKUP_SIDE, FRAG_SIDE, GUN_LEN, BULLET_R, VOLLEY_TICKS, WALL_LIP, MAX_SHIELD, MINE_R, WEAPONS, scaleOf, bulkOf, barrelsOf, autosOf, barrelAngle, POINT_TICKS, DROP_WARN, TICK_MS, CROWN_TICKS, ventPhase, hidden, inGrass, WALL_HP, wyrmOf, mates, TEAMS } from './shared/sim.js';
import { DEFAULT_LOOK, fileOf } from './looks.js';
import { updateFx, drawFx, setFocus, shakeOffset, flashAt, setFxQuality } from './effects.js';
import { ZONES, EMBLEM, mapOf } from './shared/map.js';
import { drawMinimap } from './minimap.js';
import { TOUCH } from './touch.js';

const VIEW_W = 32;
const ZOOM_PER_SIZE = 0.8;
const MAX_VIEW = 96;
const VIEW_ASPECT = 0.75;
const LETTER = { gun: 'G', rapid: 'R', shield: 'S', missile: 'M' };
const PAN = 0.4;
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const mod = (v, m) => ((v % m) + m) % m;
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
let cam = { x: 40, y: 30 };
let zoomW = VIEW_W;
let lastBulk = 1;
const pan = { x: 0, y: 0 };
const lastView = { camX: 0, camY: 0, size: 40 };

let follow = null;
export const setFollow = (id) => { follow = id; };
export const EMOTE_TEXT = ['GG', 'Help!', 'Boss!', 'LOL'];
const EMOTE_MS = 2500;
const bubbles = new Map();
export function emoteEvents(events) {
  for (const e of events) if (e.t === 'emote') bubbles.set(e.id, { i: e.i, at: performance.now() });
}

function drawBubbles(ctx, state, pos, sx, sy, size, now) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.max(13, size * 0.55)}px sans-serif`;
  for (const [id, b] of bubbles) {
    const age = now - b.at, d = state.dragons[id];
    if (age > EMOTE_MS || !d?.alive) { if (age > EMOTE_MS) bubbles.delete(id); continue; }
    const h = pos(d.body[0]), x = sx(h.x), y = sy(h.y) - size * (1.9 + scaleOf(d)) - Math.min(1, age / 150) * size * 0.3;
    const text = EMOTE_TEXT[b.i] ?? '', w = ctx.measureText(text).width + size * 0.6, hh = Math.max(20, size * 0.9);
    ctx.globalAlpha = age > EMOTE_MS - 400 ? (EMOTE_MS - age) / 400 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - hh / 2, w, hh, hh / 2);
    ctx.moveTo(x - size * 0.2, y + hh / 2 - 1); ctx.lineTo(x, y + hh / 2 + size * 0.3); ctx.lineTo(x + size * 0.2, y + hh / 2 - 1);
    ctx.fill();
    ctx.fillStyle = d.color;
    ctx.fillText(text, x, y + 1);
  }
  ctx.globalAlpha = 1;
}

const icons = {};
for (const name of ['gun', 'rapid', 'shield', 'missile', 'core', 'bot', 'dragon']) {
  const img = new Image();
  img.onload = () => {
    const px = name === 'dragon' ? 512 : 64;
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, px, px);
    if (name === 'dragon') {
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#b9a8ff';
      g.fillRect(0, 0, px, px);
    }
    icons[name] = c;
  };
  img.src = `assets/icons/${name}.svg`;
}

const imgs = new Map();
let onLoad = () => {};
export const onSpriteLoad = (fn) => { onLoad = fn; };
function img(path) {
  if (!imgs.has(path)) {
    const i = new Image();
    imgs.set(path, null);
    i.onload = () => { imgs.set(path, i); onLoad(); };
    i.src = `assets/sprites/${path}`;
  }
  return imgs.get(path);
}

const tinted = new Map();
function tint(path, color) {
  const i = img(path);
  if (!i) return null;
  const key = `${path}|${color}`;
  if (!tinted.has(key)) {
    const k = path.endsWith('.svg') ? 2 : 1;
    const c = document.createElement('canvas');
    c.width = i.width * k;
    c.height = i.height * k;
    const g = c.getContext('2d');
    g.drawImage(i, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(i, 0, 0, c.width, c.height);
    tinted.set(key, c);
  }
  return tinted.get(key);
}

const THEMES = {
  classic: { base: '#10131a', top: '#4a5266', lip: '#1b1f2b', lipHi: '#2a3040', edge: 'rgba(190,205,255,0.35)', border: '#e8453c', pools: null, dim: 0 },
  volcano: { base: '#150d0b', top: '#3a2a24', lip: '#0e0807', lipHi: '#3a1608', edge: 'rgba(255,110,50,0.45)', border: '#ff5a1f', pools: ['#ff3a00', '#ff7a1a', '#801000'], dim: 0.55 },
  ice: { base: '#0f1c27', top: '#a9d4ee', lip: '#3d6b8a', lipHi: '#78b4d8', edge: 'rgba(235,250,255,0.7)', border: '#7fe0ff', pools: ['#bfefff', '#3aa0ff', '#ffffff'], dim: 0.5 },
  ruins: { base: '#1a1710', top: '#8c7c5c', lip: '#2e281c', lipHi: '#4d4330', edge: 'rgba(255,235,190,0.35)', border: '#e8b04a', pools: ['#d9a441', '#4b7a3a', '#000000'], dim: 0.5 },
  jungle: { base: '#0c160a', top: '#4c5a3a', lip: '#15200f', lipHi: '#2c4a1a', edge: 'rgba(170,255,140,0.3)', border: '#7cdc4a', pools: ['#2f9a2a', '#c7e84a', '#000000'], dim: 0.45 },
};
const FLOOR_TILE = 22;
const WALL_TILE = 8;
const PILLAR_K = 1.75;
const themeOf = (state) => THEMES[state.map] ?? THEMES.classic;
const mapArt = (t, name) => (THEMES[t] && t !== 'classic' ? img(`../maps/${t}_${name}.${name === 'floor' || name === 'wall' ? 'jpg' : 'png'}`) : null);
const tiles = new Map();
function bakedTile(t, name, under, over) {
  const key = `${t}_${name}`;
  if (!tiles.has(key)) {
    const i = mapArt(t, name);
    if (!i) return null;
    const c = document.createElement('canvas');
    c.width = i.width;
    c.height = i.height;
    const g = c.getContext('2d');
    g.fillStyle = under;
    g.fillRect(0, 0, c.width, c.height);
    g.globalAlpha = over;
    g.drawImage(i, 0, 0);
    tiles.set(key, c);
  }
  return tiles.get(key);
}

function tileRect(ctx, tile, unit, x, y, w, h, size) {
  const k = tile.width / unit;
  for (let u = 0; u < w; u += unit) {
    for (let v = 0; v < h; v += unit) {
      const cw = Math.min(unit, w - u), ch = Math.min(unit, h - v);
      ctx.drawImage(tile, 0, 0, cw * k, ch * k, Math.floor(x + u * size), Math.floor(y + v * size), Math.ceil(cw * size) + 1, Math.ceil(ch * size) + 1);
    }
  }
}

const FLOOR_PX = 4;
let floor, floorKey;

function buildFloor(w, h, theme) {
  const c = document.createElement('canvas');
  c.width = w * FLOOR_PX;
  c.height = h * FLOOR_PX;
  const g = c.getContext('2d');
  if (!theme.pools) { g.fillStyle = theme.base; g.fillRect(0, 0, c.width, c.height); }
  const pool = (x, y, r, color, alpha) => {
    const grad = g.createRadialGradient(x * FLOOR_PX, y * FLOOR_PX, 0, x * FLOOR_PX, y * FLOOR_PX, r * FLOOR_PX);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color.length === 7 ? `${color}00` : 'rgba(0,0,0,0)');
    g.globalAlpha = alpha;
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
  };
  for (let i = 0; i < 220; i++) {
    const dark = i % 2 === 0;
    pool(hash(i * 3 + 1) * w, hash(i * 3 + 2) * h, 4 + hash(i * 3 + 3) * 12, dark ? '#000000' : '#ffffff', dark ? 0.16 : 0.035);
  }
  ZONES.forEach((z, i) => pool(z.x, z.y, z.r, theme.pools ? theme.pools[i % theme.pools.length] : z.color, theme.pools ? 0.12 : 0.2));
  g.globalAlpha = 1;
  return c;
}

function square(ctx, x, y, side, angle, outline = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillRect(-side / 2, -side / 2, side, side);
  if (outline) ctx.strokeRect(-side / 2, -side / 2, side, side);
  ctx.restore();
}

function sprite(ctx, im, x, y, w, h, angle, ay = 0.5) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(im, -w / 2, -h * ay, w, h);
  ctx.restore();
}

function eyes(ctx, hx, hy, angle, u) {
  const fx = Math.cos(angle), fy = Math.sin(angle);
  for (const side of [-1, 1]) {
    const ex = hx + fx * u * 0.22 - fy * side * u * 0.22;
    const ey = hy + fy * u * 0.22 + fx * side * u * 0.22;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ex, ey, u * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(ex + fx * u * 0.04, ey + fy * u * 0.04, u * 0.06, 0, Math.PI * 2); ctx.fill();
  }
}

const SKIN_BODY = 1.12;
const HEAD_AY = 37 / 64;
function block(ctx, look, color, x, y, side, angle, head) {
  const path = fileOf('skin', look.skin, head ? 'head' : 'body'), im = tint(path, color);
  if (!im) square(ctx, x, y, side, angle);
  else if (look.skin === 'classic') sprite(ctx, im, x, y, side * 76 / 72, side, angle + Math.PI / 2);
  else if (head) sprite(ctx, im, x, y, side, side, angle + Math.PI / 2, HEAD_AY);
  else sprite(ctx, im, x, y, side * SKIN_BODY, side * SKIN_BODY, angle + Math.PI / 2);
}

const MODULE = { gun: '#ff6b5e', rapid: '#ffd27a', missile: '#ff9a3c', shield: '#6fd8ff', core: '#7dffb2' };
function moduleMark(ctx, type, x, y, side, angle, size, glow, now) {
  if (!MODULE[type]) return;
  if (type === 'core') {
    const r = side * (glow ? 1.6 : 0.9), g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(125,255,178,${0.55 + 0.25 * Math.sin(now / 280)})`);
    g.addColorStop(1, 'rgba(125,255,178,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = MODULE[type];
  ctx.lineWidth = Math.max(1.5, size * 0.07);
  ctx.strokeRect(-side / 2, -side / 2, side, side);
  ctx.restore();
  if (type !== 'gun' && icons[type]) ctx.drawImage(icons[type], x - side * 0.3, y - side * 0.3, side * 0.6, side * 0.6);
}

function bolt(ctx, x, y, len, w, color) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const streak = ctx.createLinearGradient(x - len, y, x, y);
  streak.addColorStop(0, 'rgba(0,0,0,0)');
  streak.addColorStop(1, color);
  ctx.strokeStyle = streak;
  ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x - len, y); ctx.lineTo(x, y); ctx.stroke();
  const g = ctx.createRadialGradient(x, y, 0, x, y, w * 1.6);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.3, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - w * 1.6, y - w * 1.6, w * 3.2, w * 3.2);
  ctx.restore();
}

export function drawLookPreview(canvas, look, color) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, u = H * 0.62;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  const y = H / 2, gap = u * SEG_SIDE * 1.15;
  for (let i = 3; i >= 0; i--) block(ctx, look, color, W * 0.1 + gap * (3 - i) * 1.0 + (i === 0 ? u * 0.15 : 0), y, (i ? SEG_SIDE : HEAD_SIDE) * u, 0, i === 0);
  const hx = W * 0.1 + gap * 3 + u * 0.15;
  eyes(ctx, hx, y, 0, u);
  const gun = img(fileOf('gun', look.gun)) || img('cannon.svg');
  if (gun) {
    const len = GUN_LEN * u, w = (len * gun.width) / gun.height;
    ctx.save(); ctx.translate(hx, y); ctx.rotate(Math.PI / 2); ctx.drawImage(gun, -w / 2, -len, w, len); ctx.restore();
  }
  const b = tint(fileOf('bullet', look.bullet), color), m = img(fileOf('missile', look.missile));
  if (look.bullet === 'classic') bolt(ctx, W * 0.84, y - H * 0.2, u * 0.7, u * 0.14, color);
  else if (b) sprite(ctx, b, W * 0.8, y - H * 0.2, 0.21 * u, 0.56 * u, Math.PI / 2);
  if (m) sprite(ctx, m, W * 0.9, y + H * 0.2, 0.28 * u, 0.98 * u, Math.PI / 2);
}

export function drawThumb(canvas, kind, id, color) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, y = H / 2, look = { ...DEFAULT_LOOK, [kind]: id };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  if (kind === 'skin') {
    const u = H * 0.62, gap = u * SEG_SIDE * 1.12, x0 = W / 2 - gap * 1.1;
    for (let i = 2; i >= 0; i--) block(ctx, look, color, x0 + gap * (2 - i) + (i === 0 ? u * 0.15 : 0), y, (i ? SEG_SIDE : HEAD_SIDE) * u, 0, i === 0);
    eyes(ctx, x0 + gap * 2 + u * 0.15, y, 0, u);
  } else if (kind === 'gun') {
    const gun = img(fileOf('gun', id));
    if (!gun) return;
    const len = W * 0.78, w = (len * gun.width) / gun.height;
    ctx.save(); ctx.translate(W * 0.1, y); ctx.rotate(Math.PI / 2); ctx.drawImage(gun, -w / 2, -len, w, len); ctx.restore();
  } else if (kind === 'bullet' && id === 'classic') {
    bolt(ctx, W * 0.72, y, W * 0.5, H * 0.16, color);
  } else {
    const im = kind === 'bullet' ? tint(fileOf('bullet', id), color) : img(fileOf('missile', id));
    if (!im) return;
    const len = W * (kind === 'bullet' ? 0.55 : 0.7), w = (len * im.width) / im.height;
    sprite(ctx, im, W / 2, y, Math.min(w, H * 0.8), len, Math.PI / 2);
  }
}

export function toWorld(px, py) {
  return { x: lastView.camX + px / lastView.size, y: lastView.camY + py / lastView.size };
}

const DPR_BY_QUALITY = [1, 1.5, 2];
let quality = TOUCH ? 1 : 2;
export const getQuality = () => quality;
let ultra = false;
export const setUltra = (on) => { ultra = on; };
setFxQuality(quality);
export function setQuality(canvas, q) {
  if (q === quality) return;
  quality = q;
  setFxQuality(q);
  resize(canvas);
}
export function resize(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, quality < 2 ? DPR_BY_QUALITY[quality] : ultra ? 3 : TOUCH ? DPR_BY_QUALITY[2] : 4);
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
}

function wallShadow(ctx, x, y, w, h, lip) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x + lip * 0.5, y + lip * 0.6, w + lip * 1.6, h + lip * 2.2);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(x + lip * 0.4, y + lip * 0.4, w + lip * 0.8, h + lip * 1.4);
}

function wallBlock(ctx, wall, x, y, w, h, size, lip, th, tex, dmg = 0) {
  ctx.fillStyle = th.lip;
  ctx.fillRect(x, y + h, w, lip);
  ctx.fillStyle = th.lipHi;
  ctx.fillRect(x, y + h, w, lip * 0.35);
  if (tex) tileRect(ctx, tex, WALL_TILE, x, y, wall.w, wall.h, size);
  else {
    ctx.fillStyle = th.top;
    ctx.fillRect(x, y, w, h);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (wall.w >= wall.h) for (let u = 3; u < wall.w; u += 3) { ctx.moveTo(x + u * size, y); ctx.lineTo(x + u * size, y + h); }
  else for (let u = 3; u < wall.h; u += 3) { ctx.moveTo(x, y + u * size); ctx.lineTo(x + w, y + u * size); }
  ctx.stroke();
  ctx.lineWidth = Math.max(1.5, size * 0.07);
  ctx.strokeStyle = th.edge;
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.stroke();
  if (dmg > 0) {
    ctx.strokeStyle = `rgba(0,0,0,${0.35 + dmg * 0.45})`;
    ctx.lineWidth = Math.max(1, size * 0.06);
    ctx.beginPath();
    const n = Math.ceil(dmg * 6), long = wall.w >= wall.h, len = long ? wall.w : wall.h;
    for (let j = 0; j < n; j++) {
      const u = hash(wall.i * 13 + j) * len, cx = long ? x + u * size : x + w / 2, cy = long ? y + h / 2 : y + u * size;
      ctx.moveTo(cx - size * 0.5, cy - size * 0.6); ctx.lineTo(cx + size * 0.1, cy); ctx.lineTo(cx - size * 0.2, cy + size * 0.5); ctx.lineTo(cx + size * 0.4, cy + size * 0.9);
    }
    ctx.stroke();
  }
}

const grassArt = new Map();
function grassSprite(t) {
  if (!grassArt.has(t)) {
    const c = document.createElement('canvas'), N = 256, g = c.getContext('2d');
    c.width = c.height = N;
    const grad = g.createRadialGradient(N / 2, N / 2, N * 0.3, N / 2, N / 2, N / 2);
    grad.addColorStop(0, 'rgba(20,60,15,0.85)');
    grad.addColorStop(1, 'rgba(20,60,15,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, N, N);
    for (let i = 0; i < 700; i++) {
      const a = hash(i * 3 + 1) * Math.PI * 2, r = Math.sqrt(hash(i * 3 + 2)) * N * 0.46, x = N / 2 + Math.cos(a) * r, y = N / 2 + Math.sin(a) * r, l = 6 + hash(i * 3 + 3) * 14, tilt = (hash(i * 7) - 0.5) * 1.2;
      g.strokeStyle = `hsl(${95 + hash(i * 5) * 35}, ${45 + hash(i * 11) * 25}%, ${18 + hash(i * 13) * 22}%)`;
      g.lineWidth = 2 + hash(i * 17) * 2;
      g.beginPath(); g.moveTo(x, y + l / 2); g.quadraticCurveTo(x + tilt * l * 0.3, y, x + tilt * l, y - l / 2); g.stroke();
    }
    grassArt.set(t, c);
  }
  return grassArt.get(t);
}

function drawHazards(ctx, state, sx, sy, size, now, seen) {
  if (!state.map) return;
  const m = mapOf(state.map);
  for (const p of m.ice) {
    if (!seen(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2)) continue;
    const x = sx(p.x), y = sy(p.y), r = p.r * size, g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, 'rgba(235,250,255,0.42)');
    g.addColorStop(1, 'rgba(170,220,255,0.14)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    for (let j = -1; j <= 1; j++) { ctx.moveTo(x - r * 0.4 + j * r * 0.25, y + r * 0.2 + j * r * 0.1); ctx.lineTo(x + r * 0.1 + j * r * 0.25, y - r * 0.3 + j * r * 0.1); }
    ctx.stroke();
  }
  m.vents.forEach((v, i) => {
    if (!seen(v.x - v.r, v.y - v.r, v.r * 2, v.r * 2)) return;
    const x = sx(v.x), y = sy(v.y), r = v.r * size, ph = ventPhase(state.tick, i);
    ctx.fillStyle = 'rgba(15,6,3,0.75)';
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    if (ph === 2) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,240,150,0.95)');
      g.addColorStop(0.5, 'rgba(255,120,20,0.8)');
      g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r * (1 + 0.06 * Math.sin(now / 40)), 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    } else {
      ctx.strokeStyle = ph === 1 ? `rgba(255,110,30,${0.55 + 0.45 * Math.sin(now / 70)})` : 'rgba(255,90,20,0.35)';
      ctx.lineWidth = ph === 1 ? 4 : 2;
      ctx.setLineDash(ph === 1 ? [] : [size * 0.4, size * 0.3]);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      if (ph === 1) { ctx.fillStyle = 'rgba(255,90,0,0.18)'; ctx.fill(); }
    }
  });
  for (const p of m.grass) {
    if (!seen(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2)) continue;
    const r = p.r * size * 1.12;
    ctx.drawImage(grassSprite('g'), sx(p.x) - r, sy(p.y) - r, r * 2, r * 2);
  }
}

function embers(ctx, W, H, size, camX, camY, now) {
  for (const [f, count, r, alpha] of [[1.3, 30, 0.07, 0.22], [1.8, 14, 0.14, 0.14]]) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffb870';
    for (let i = 0; i < count; i++) {
      const x = mod(hash(i * 7 + f * 100) * W - camX * f * size, W);
      const y = mod(hash(i * 11 + f * 50) * H - camY * f * size - now * 0.012 * f, H);
      ctx.beginPath();
      ctx.arc(x, y, r * size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawZone(ctx, state, sx, sy, size, W, H, now) {
  const z = state.zone;
  if (!z) return;
  ctx.save();
  ctx.fillStyle = 'rgba(255,40,70,0.2)';
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.arc(sx(z.x), sy(z.y), z.r * size, 0, Math.PI * 2);
  ctx.fill('evenodd');
  if (quality === 2) {
    ctx.shadowColor = '#6fd8ff';
    ctx.shadowBlur = 18;
  } else {
    ctx.strokeStyle = 'rgba(111,216,255,0.18)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(sx(z.x), sy(z.y), z.r * size, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = `rgba(111,216,255,${0.7 + 0.3 * Math.sin(now / 300)})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sx(z.x), sy(z.y), z.r * size, 0, Math.PI * 2);
  ctx.stroke();
  if (z.stage !== 'hold') {
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx(z.nx), sy(z.ny), z.nr * size, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLair(ctx, b, sx, sy, size, now, meId) {
  if (!b) return;
  const x = sx(b.x), y = sy(b.y), r = b.r * size, shut = b.live && b.in?.includes(meId), w = wyrmOf(b.v);
  ctx.save();
  for (const f of b.fires ?? []) {
    const fx = sx(f.x), fy = sy(f.y), fr = size * 2.2 * Math.min(1, f.t / 20), g = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
    g.addColorStop(0, `rgba(255,200,80,${0.75 * Math.min(1, f.t / 30)})`);
    g.addColorStop(0.6, `rgba(255,80,10,${0.5 * Math.min(1, f.t / 30)})`);
    g.addColorStop(1, 'rgba(255,40,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - fr, fy - fr, fr * 2, fr * 2);
  }
  ctx.fillStyle = `rgba(${w.rgb},${b.live ? 0.08 : 0.05 + 0.04 * Math.sin(now / 150)})`;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = shut ? `rgba(255,70,90,${0.75 + 0.25 * Math.sin(now / 120)})` : `rgba(${w.rgb},0.85)`;
  ctx.lineWidth = shut ? 6 : 3;
  ctx.setLineDash(shut ? [] : [size * 0.6, size * 0.4]);
  ctx.lineDashOffset = now / 60;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = shut ? 'rgba(255,140,150,0.95)' : `rgba(${w.rgb},0.95)`;
  ctx.font = `bold ${Math.max(12, size * 0.5)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shut ? 'LOCKED IN  ·  SLAY THE WYRM OR DIE' : b.live ? 'LAIR  ·  ENTER = LOCKED IN UNTIL THE WYRM FALLS  ·  NO FRIENDLY FIRE' : `${w.name} LANDS IN ${Math.ceil((b.t * TICK_MS) / 1000)}`, x, y - r - size * 0.6);
  ctx.restore();
}

function drawDrop(ctx, dr, sx, sy, size, now) {
  if (!dr) return;
  const x = sx(dr.x), y = sy(dr.y), secs = dr.t * TICK_MS / 1000, r = size * 1.6;
  ctx.strokeStyle = '#ffd24a';
  ctx.fillStyle = `rgba(255,210,74,${0.12 + 0.08 * Math.sin(now / 150)})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([size * 0.3, size * 0.2]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(x, y, r * 0.35, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (secs / (DROP_WARN * TICK_MS / 1000))); ctx.stroke();
  ctx.fillStyle = '#ffd24a';
  ctx.font = `bold ${Math.max(12, size * 0.45)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.ceil(secs)}`, x, y);
  if (secs < 1.5) {
    const u = secs / 1.5, crate = tint('pickups/crate.png', '#ffd24a'), s = PICKUP_SIDE * size * 1.6 * (1 + u * 1.5);
    ctx.globalAlpha = 1 - u * 0.5;
    if (crate) sprite(ctx, crate, x, y - u * size * 6, s, s, 0);
    ctx.globalAlpha = 1;
  }
}

function crownIcon(ctx, x, y, w, color) {
  const h = w * 0.7;
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = Math.max(1.5, w * 0.06);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y + h / 2);
  ctx.lineTo(x - w / 2, y - h / 4);
  ctx.lineTo(x - w / 4, y + h / 8);
  ctx.lineTo(x, y - h / 2);
  ctx.lineTo(x + w / 4, y + h / 8);
  ctx.lineTo(x + w / 2, y - h / 4);
  ctx.lineTo(x + w / 2, y + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawCrown(ctx, state, sx, sy, size, now) {
  const pt = state.point, x = sx(pt.x), y = sy(pt.y), r = pt.r * size, owner = state.dragons[pt.owner];
  const col = pt.n > 1 ? '#ff9a2e' : '#ffd24a', pulse = 0.5 + 0.5 * Math.sin(now / 200);
  ctx.save();
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.25);
  g.addColorStop(0, 'rgba(255,210,74,0.28)');
  g.addColorStop(1, 'rgba(255,210,74,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.7 + 0.3 * pulse;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
  if (owner) {
    ctx.lineWidth = 8;
    ctx.strokeStyle = owner.color;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.82, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * (pt.ct?.[owner.id] ?? 0)) / CROWN_TICKS);
    ctx.stroke();
  }
  if (!owner) crownIcon(ctx, x, y - size * 0.2 * pulse, size * 2.2, col);
  ctx.restore();
}

function drawPoint(ctx, state, sx, sy, size, now) {
  const pt = state.point;
  if (pt?.crown) return drawCrown(ctx, state, sx, sy, size, now);
  if (!pt || pt.wait > 0) return;
  const x = sx(pt.x), y = sy(pt.y), r = pt.r * size, owner = state.dragons[pt.owner], col = pt.n > 1 ? '#ff9a2e' : owner?.color ?? '#ffd24d';
  ctx.save();
  ctx.globalAlpha = 0.16 + 0.06 * Math.sin(now / 250);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.setLineDash([r * 0.25, r * 0.15]);
  ctx.lineDashOffset = -now / 40;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  if (pt.p > 0) {
    ctx.setLineDash([]);
    ctx.lineWidth = 7;
    ctx.strokeStyle = owner?.color ?? '#ffd24d';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.8, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * pt.p) / POINT_TICKS);
    ctx.stroke();
  }
  ctx.restore();
}

export function draw(ctx, canvas, state, meId, alpha, glowOn, mouse) {
  const glow = glowOn && quality === 2;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  const dpr = canvas.width / W;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const now = performance.now();

  const pos = (seg) => ({ x: seg.px + (seg.x - seg.px) * alpha, y: seg.py + (seg.y - seg.py) * alpha });
  const me = state.dragons[meId];
  const killer = !me?.alive && follow ? state.dragons[follow] : null;
  if (me?.alive) {
    cam = pos(me.body[0]);
    lastBulk = bulkOf(me);
  } else if (killer?.alive) cam = pos(killer.body[0]);
  zoomW += (Math.min(MAX_VIEW, VIEW_W * (1 + ZOOM_PER_SIZE * (lastBulk - 1))) - zoomW) * 0.1;
  const size = Math.sqrt(W * H) / (zoomW * VIEW_ASPECT);
  const viewW = W / size, viewH = H / size;
  if (me?.alive && mouse) {
    pan.x += (((mouse.x - W / 2) / size) * PAN - pan.x) * 0.15;
    pan.y += (((mouse.y - H / 2) / size) * PAN - pan.y) * 0.15;
  }
  const camX = clamp(cam.x + pan.x - viewW / 2, 0, Math.max(0, state.w - viewW));
  const camY = clamp(cam.y + pan.y - viewH / 2, 0, Math.max(0, state.h - viewH));
  lastView.camX = camX;
  lastView.camY = camY;
  lastView.size = size;
  const sx = (x) => (x - camX) * size;
  const sy = (y) => (y - camY) * size;
  const onScreen = (x, y, w, h) => sx(x + w) > 0 && sy(y + h) > 0 && sx(x) < W && sy(y) < H;
  setFocus(meId, cam.x, cam.y);
  const [shx, shy] = shakeOffset(now);
  ctx.setTransform(dpr, 0, 0, dpr, shx * dpr, shy * dpr);

  ctx.fillStyle = '#05060a';
  ctx.fillRect(-20, -20, W + 40, H + 40);

  const th = themeOf(state), tname = state.map ?? 'classic';
  if (floorKey !== `${state.w}x${state.h}${tname}`) { floor = buildFloor(state.w, state.h, th); floorKey = `${state.w}x${state.h}${tname}`; }
  const vw = Math.min(viewW, state.w - camX), vh = Math.min(viewH, state.h - camY);
  if (th.pools) {
    const ft = quality > 0 && bakedTile(tname, 'floor', '#000', 1 - th.dim);
    if (ft) {
      const tx = Math.floor(camX / FLOOR_TILE) * FLOOR_TILE, ty = Math.floor(camY / FLOOR_TILE) * FLOOR_TILE;
      tileRect(ctx, ft, FLOOR_TILE, sx(tx), sy(ty), Math.min(state.w, camX + vw) - tx, Math.min(state.h, camY + vh) - ty, size);
    } else {
      ctx.fillStyle = th.base;
      ctx.fillRect(sx(camX), sy(camY), vw * size, vh * size);
    }
  }
  ctx.drawImage(floor, camX * FLOOR_PX, camY * FLOOR_PX, vw * FLOOR_PX, vh * FLOOR_PX, sx(camX), sy(camY), vw * size, vh * size);

  if (th.pools && quality > 0) {
    for (const p of mapOf(tname).props) {
      if (!onScreen(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2)) continue;
      const art = mapArt(tname, `decal${p.k}`);
      if (art) sprite(ctx, art, sx(p.x), sy(p.y), p.s * size, p.s * size, p.a);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  if (quality > 0 && !th.pools) for (let gx = Math.floor(camX / 8) * 8; gx < camX + viewW; gx += 8) {
    for (let gy = Math.floor(camY / 8) * 8; gy < camY + viewH; gy += 8) {
      if (gx >= 0 && gy >= 0 && gx < state.w && gy < state.h && ((gx + gy) / 8) % 2 === 0) ctx.fillRect(sx(gx), sy(gy), 8 * size, 8 * size);
    }
  }
  ctx.strokeStyle = th.pools ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.max(0, Math.ceil(camX / 4) * 4); x <= Math.min(state.w, camX + viewW); x += 4) {
    ctx.moveTo(sx(x), sy(0)); ctx.lineTo(sx(x), sy(state.h));
  }
  for (let y = Math.max(0, Math.ceil(camY / 4) * 4); y <= Math.min(state.h, camY + viewH); y += 4) {
    ctx.moveTo(sx(0), sy(y)); ctx.lineTo(sx(state.w), sy(y));
  }
  ctx.stroke();

  if (!th.pools && icons.dragon && onScreen(EMBLEM.x - EMBLEM.size / 2, EMBLEM.y - EMBLEM.size / 2, EMBLEM.size, EMBLEM.size)) {
    ctx.globalAlpha = 0.14;
    ctx.drawImage(icons.dragon, sx(EMBLEM.x - EMBLEM.size / 2), sy(EMBLEM.y - EMBLEM.size / 2), EMBLEM.size * size, EMBLEM.size * size);
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(sx(0), sy(0), state.w * size, state.h * size);
  ctx.clip();
  ctx.strokeStyle = th.border;
  for (const [width, a] of [[10, 0.05], [5, 0.07], [2, 0.12]]) {
    ctx.globalAlpha = a;
    ctx.lineWidth = width * size;
    ctx.strokeRect(sx(0), sy(0), state.w * size, state.h * size);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = glow ? size * 0.8 : 0;
  ctx.shadowColor = th.border;
  ctx.lineWidth = 3;
  ctx.strokeRect(sx(0), sy(0), state.w * size, state.h * size);
  ctx.shadowBlur = 0;

  const lip = WALL_LIP * size;
  const seen = state.walls.filter((w) => onScreen(w.x, w.y, w.w + 2, w.h + 3));
  for (const w of seen) if (!th.pools || w.w !== w.h) wallShadow(ctx, sx(w.x), sy(w.y), w.w * size, w.h * size, lip);
  const wt = quality > 0 && bakedTile(tname, 'wall', th.top, 0.55), pil = th.pools && mapArt(tname, 'pillar');
  for (const w of seen) {
    if (pil && w.w === w.h) sprite(ctx, pil, sx(w.x + w.w / 2), sy(w.y + w.h / 2), w.w * PILLAR_K * size, w.w * PILLAR_K * size, 0);
    else wallBlock(ctx, w, sx(w.x), sy(w.y), w.w * size, w.h * size, size, lip, th, wt, w.b && state.wallHp?.[w.i] !== undefined ? 1 - state.wallHp[w.i] / WALL_HP : 0);
  }
  updateFx(state, alpha, now);
  drawFx(ctx, sx, sy, size, 'under');
  drawZone(ctx, state, sx, sy, size, W, H, now);
  drawPoint(ctx, state, sx, sy, size, now);
  drawDrop(ctx, state.drop, sx, sy, size, now);
  drawLair(ctx, state.boss, sx, sy, size, now, meId);
  drawHazards(ctx, state, sx, sy, size, now, onScreen);
  const eye = me?.alive ? me.body[0] : cam, unseen = (d) => d !== me && !mates(state, d, me) && hidden(state, d, eye.x, eye.y);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2;
  for (const pk of state.pickups) {
    const cx = sx(pk.x), cy = sy(pk.y);
    if (cx < -size || cy < -size || cx > W + size || cy > H + size) continue;
    if (pk.type === 'frag') {
      const gem = tint('pickups/gem.png', pk.color), spin = now / 600 + pk.x;
      ctx.shadowBlur = glow ? size * 0.8 : 0;
      ctx.shadowColor = pk.color;
      ctx.fillStyle = pk.color;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      if (gem) sprite(ctx, gem, cx, cy, FRAG_SIDE * size * 1.9 * (0.85 + 0.15 * Math.cos(spin)), FRAG_SIDE * size * 1.9, Math.sin(spin * 0.5) * 0.4);
      else square(ctx, cx, cy, FRAG_SIDE * size, Math.PI / 4);
      ctx.shadowBlur = 0;
      continue;
    }
    if (pk.type === 'crate') {
      const r = size * (1.8 + 0.2 * Math.sin(now / 200)), g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(255,210,74,0.5)');
      g.addColorStop(1, 'rgba(255,210,74,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over';
      const big = tint('pickups/crate.png', '#ffd24a'), s = PICKUP_SIDE * size * 1.7;
      if (big) sprite(ctx, big, cx, cy, s, s, Math.sin(now / 500) * 0.1);
      else { ctx.fillStyle = '#ffd24a'; square(ctx, cx, cy, s, 0); }
      continue;
    }
    const bob = Math.sin(now / 450 + pk.x * 3 + pk.y) * 0.08 * size, crate = tint('pickups/crate.png', pk.color);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    square(ctx, cx + size * 0.12, cy + size * 0.22, PICKUP_SIDE * size * 0.9, 0, false);
    ctx.shadowBlur = glow ? size * 0.8 : 0;
    ctx.shadowColor = pk.color;
    ctx.fillStyle = pk.color;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    if (crate) sprite(ctx, crate, cx, cy + bob, PICKUP_SIDE * size * 1.15, PICKUP_SIDE * size * 1.15, 0);
    else square(ctx, cx, cy + bob, PICKUP_SIDE * size, 0);
    ctx.shadowBlur = 0;
    if (icons[pk.type]) {
      const s = PICKUP_SIDE * size * 0.82;
      ctx.drawImage(icons[pk.type], cx - s / 2, cy + bob - s / 2, s, s);
    } else {
      ctx.fillStyle = '#000';
      ctx.font = `bold ${size * 0.4}px sans-serif`;
      ctx.fillText(LETTER[pk.type], cx, cy + bob + 1);
    }
  }
  ctx.shadowBlur = 0;

  for (const m of state.mines) {
    const cx = sx(m.x), cy = sy(m.y), r = MINE_R * size;
    if (cx < -size || cy < -size || cx > W + size || cy > H + size) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(cx + size * 0.08, cy + size * 0.14, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a93a6';
    ctx.lineWidth = Math.max(1.5, size * 0.06);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(i * Math.PI / 4) * r * 1.5, cy + Math.sin(i * Math.PI / 4) * r * 1.5); }
    ctx.stroke();
    ctx.fillStyle = '#20242f';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(now / 160 + m.x * 5));
    ctx.fillStyle = m.color;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.lineWidth = 2;
  const wyrm = Object.values(state.dragons).find((d) => d.boss && d.alive && d.body.length);
  if (wyrm) {
    const p = pos(wyrm.body[0]), x = sx(p.x), y = sy(p.y), r = size * (5 + 0.4 * Math.sin(now / 220));
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const rgb = wyrmOf(state.boss?.v).rgb;
    g.addColorStop(0, `rgba(${rgb},0.45)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  const wanted = state.bounty && state.dragons[state.bounty];
  if (wanted?.alive && wanted.body.length) {
    const p = pos(wanted.body[0]), x = sx(p.x), y = sy(p.y), r = size * (2.2 + 0.25 * Math.sin(now / 160)) * scaleOf(wanted);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,210,74,0.55)');
    g.addColorStop(1, 'rgba(255,210,74,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = `rgba(255,210,74,${0.6 + 0.4 * Math.sin(now / 160)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, size * 1.15 * scaleOf(wanted), 0, Math.PI * 2); ctx.stroke();
  }
  for (const d of Object.values(state.dragons)) {
    if (unseen(d)) continue;
    const k = scaleOf(d);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    d.body.forEach((seg, i) => {
      const p = pos(seg);
      square(ctx, sx(p.x) + size * 0.3 * k, sy(p.y) + size * 0.42 * k, (i === 0 ? HEAD_SIDE : SEG_SIDE) * k * size, 0, false);
    });
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  for (const d of Object.values(state.dragons)) {
    if (unseen(d)) continue;
    const k = scaleOf(d);
    ctx.globalAlpha = d === me && me.alive && inGrass(state, me.body[0].x, me.body[0].y) ? 0.6 : 1;
    const pts = d.body.map(pos);
    const look = d.look || DEFAULT_LOOK;
    for (let i = pts.length - 1; i >= 0; i--) {
      const angle = i === 0 ? d.angle : Math.atan2(pts[i - 1].y - pts[i].y, pts[i - 1].x - pts[i].x);
      const side = (i === 0 ? HEAD_SIDE : SEG_SIDE) * k * size;
      ctx.shadowBlur = glow && i === 0 ? size * 0.7 : 0;
      ctx.shadowColor = d.color;
      ctx.fillStyle = d.color;
      block(ctx, look, d.color, sx(pts[i].x), sy(pts[i].y), side, angle, i === 0);
      ctx.shadowBlur = 0;
      if (i) moduleMark(ctx, d.body[i].type, sx(pts[i].x), sy(pts[i].y), side, angle, size, glow, now);
      const fl = flashAt(d.id, d.body[i].x, d.body[i].y);
      if (fl > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fl * 0.8;
        ctx.fillStyle = '#fff';
        square(ctx, sx(pts[i].x), sy(pts[i].y), side * 1.05, angle, false);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.shadowBlur = 0;
    if (!pts.length) continue;

    const hx = sx(pts[0].x), hy = sy(pts[0].y);
    eyes(ctx, hx, hy, d.angle, size * k);

    const kick = Math.max(0, d.reload - (VOLLEY_TICKS - 3)) / 3;
    const gunImg = img(fileOf('gun', look.gun)) || img('cannon.svg');
    const barrels = barrelsOf(d);
    barrels.forEach((seg, j) => {
      const p = pos(seg), len = GUN_LEN * k * size;
      const w = gunImg ? (len * gunImg.width) / gunImg.height : len * 0.4;
      ctx.save();
      ctx.translate(sx(p.x), sy(p.y));
      ctx.rotate(barrelAngle(d, seg, j, barrels.length) + Math.PI / 2);
      ctx.translate(0, kick * 0.14 * size * k);
      if (gunImg) ctx.drawImage(gunImg, -w / 2, -len, w, len);
      else { ctx.fillStyle = '#c8b88c'; ctx.fillRect(-w / 2, -len, w, len); }
      ctx.restore();
      ctx.fillStyle = '#2a2d36';
      ctx.strokeStyle = d.color;
      ctx.lineWidth = Math.max(1.5, size * 0.05);
      ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), size * 0.17 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });

    autosOf(d).forEach((seg) => {
      const p = pos(seg), len = GUN_LEN * 0.6 * k * size, w = gunImg ? (len * gunImg.width) / gunImg.height : len * 0.4;
      ctx.save();
      ctx.translate(sx(p.x), sy(p.y));
      ctx.rotate((seg.ta ?? d.angle + Math.PI) + Math.PI / 2);
      if (gunImg) ctx.drawImage(gunImg, -w / 2, -len, w, len);
      else { ctx.fillStyle = '#c8b88c'; ctx.fillRect(-w / 2, -len, w, len); }
      ctx.restore();
      ctx.fillStyle = '#2a2d36';
      ctx.strokeStyle = d.color;
      ctx.lineWidth = Math.max(1.5, size * 0.05);
      ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), size * 0.1 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });

    if (d.shield > 0 && !d.emp) {
      ctx.strokeStyle = '#6fd8ff';
      ctx.shadowBlur = glow ? size * 0.6 : 0;
      ctx.shadowColor = '#6fd8ff';
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(now / 250);
      ctx.lineWidth = size * (0.06 + 0.1 * d.shield / 120);
      ctx.beginPath(); ctx.arc(hx, hy, size * 0.95 * k, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }

    if (d.team !== undefined) {
      ctx.strokeStyle = TEAMS[d.team].color;
      ctx.lineWidth = Math.max(2, size * 0.08);
      ctx.beginPath(); ctx.arc(hx, hy, size * 1.05 * k, 0, Math.PI * 2); ctx.stroke();
    }
    if (d.chill > 0) {
      ctx.strokeStyle = `rgba(160,225,255,${0.5 + 0.3 * Math.sin(now / 90)})`;
      ctx.lineWidth = size * 0.12;
      ctx.beginPath(); ctx.arc(hx, hy, size * 0.85 * k, 0, Math.PI * 2); ctx.stroke();
    }

    if (d === me && me.alive) {
      const r = WEAPONS.basic.range, ex = pts[0].x + Math.cos(d.aim) * r, ey = pts[0].y + Math.sin(d.aim) * r;
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([size * 0.25, size * 0.35]);
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(sx(ex), sy(ey)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(sx(ex), sy(ey), size * 0.35, 0, Math.PI * 2); ctx.stroke();
    }

    const head = d.body[0], top = hy - size * 0.62 * k, bw = size * 1.5 * k, bh = Math.max(3, size * 0.1), frac = Math.max(0, head.hp / head.max);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(hx - bw / 2 - 1, top - bh - 1, bw + 2, bh + (d.shield > 0 ? bh * 0.6 : 0) + 2);
    ctx.fillStyle = frac > 0.5 ? '#5be08a' : frac > 0.25 ? '#ffd24a' : '#ff5a4a';
    ctx.fillRect(hx - bw / 2, top - bh, bw * frac, bh);
    if (d.shield > 0) { ctx.fillStyle = '#6fd8ff'; ctx.fillRect(hx - bw / 2, top, bw * Math.min(1, d.shield / MAX_SHIELD), bh * 0.6); }
    ctx.fillStyle = d.team !== undefined ? TEAMS[d.team].color : '#fff';
    ctx.font = `${Math.max(11, size * 0.35)}px sans-serif`;
    const ny = top - bh - Math.max(8, size * 0.28);
    ctx.fillText(d.name, hx, ny);
    let above = ny - Math.max(13, size * 0.38);
    if (d.id === state.bounty) {
      ctx.fillStyle = '#ffd24a';
      ctx.font = `bold ${Math.max(10, size * 0.3)}px sans-serif`;
      ctx.fillText('★ BOUNTY ★', hx, above);
      above -= Math.max(13, size * 0.38);
    }
    if (state.point?.crown && state.point.owner === d.id) crownIcon(ctx, hx, above - size * 0.2 + Math.sin(now / 200) * size * 0.08, size * 1.1, '#ffd24a');
    if (d.bot && icons.bot) {
      const is = Math.max(14, size * 0.42);
      ctx.drawImage(icons.bot, hx - ctx.measureText(d.name).width / 2 - is - 3, ny - is / 2, is, is);
    }
  }
  ctx.globalAlpha = 1;

  for (const b of state.bullets) {
    const x = sx(b.px + (b.x - b.px) * alpha), y = sy(b.py + (b.y - b.py) * alpha);
    if (x < -size || y < -size || x > W + size || y > H + size) continue;
    const owner = state.dragons[b.owner], color = owner?.color ?? '#ffd27a', look = owner?.look || DEFAULT_LOOK;
    const ang = Math.atan2(b.vy, b.vx) + Math.PI / 2;
    ctx.globalAlpha = Math.min(1, b.ttl / 5);
    const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp;
    if (b.kind === 'missile') {
      const ex = x - ux * 0.62 * size, ey = y - uy * 0.62 * size, flick = 0.8 + 0.2 * Math.sin(now / 30 + x);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, size * 0.6 * flick);
      g.addColorStop(0, 'rgba(255,240,180,0.95)');
      g.addColorStop(0.35, 'rgba(255,150,60,0.6)');
      g.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = g;
      ctx.fillRect(ex - size, ey - size, size * 2, size * 2);
      ctx.globalCompositeOperation = 'source-over';
      const mis = img(fileOf('missile', look.missile));
      if (mis) sprite(ctx, mis, x, y, 0.4 * size, 1.4 * size, ang);
      else { ctx.fillStyle = '#ff9a3c'; ctx.beginPath(); ctx.arc(x, y, 0.25 * size, 0, Math.PI * 2); ctx.fill(); }
      continue;
    }
    const bk = b.kind === 'auto' ? 0.6 : 1, len = 1.1 * bk * size, tx = x - ux * len, ty = y - uy * len;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const streak = ctx.createLinearGradient(tx, ty, x, y);
    streak.addColorStop(0, 'rgba(0,0,0,0)');
    streak.addColorStop(1, color);
    ctx.strokeStyle = streak;
    ctx.lineWidth = 0.2 * bk * size;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 0.07 * bk * size;
    ctx.beginPath(); ctx.moveTo(x - ux * len * 0.45, y - uy * len * 0.45); ctx.lineTo(x, y); ctx.stroke();
    ctx.lineCap = 'butt';
    if (quality === 0) {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x, y, BULLET_R * bk * size, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      continue;
    }
    if (look.bullet === 'classic' || !img(fileOf('bullet', look.bullet))) {
      const r = BULLET_R * 1.6 * bk * size, g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.3, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
      ctx.globalCompositeOperation = 'source-over';
      continue;
    }
    ctx.globalCompositeOperation = 'source-over';
    const shot = tint(fileOf('bullet', look.bullet), color);
    ctx.shadowBlur = glow ? size * 0.6 : 0;
    ctx.shadowColor = color;
    if (shot) sprite(ctx, shot, x, y, 0.26 * size * bk, 0.62 * size * bk, ang);
    ctx.shadowBlur = 0;
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  drawFx(ctx, sx, sy, size, 'over');

  if (quality > 1) embers(ctx, W, H, size, camX, camY, now);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBubbles(ctx, state, pos, sx, sy, size, now);
  drawMinimap(ctx, W, H, state, me, quality, cam, { x: camX, y: camY, w: viewW, h: viewH });
}

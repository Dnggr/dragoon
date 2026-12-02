// Draws a state snapshot. Never changes the state. Dragons are squares (see docs/sketch.png).
// Depth comes from: tinted floor pools, raised walls with a front lip and cast shadow, drop shadows
// under dragons and orbs, two layers of drifting embers that move faster than the floor, and a vignette.
// Dragon blocks, barrels, bullets and missiles are sprites (public/assets/sprites): the Kenney hull and bullets plus our own
// bundle. Each dragon carries a cosmetic `look` (skin, gun, bullet, missile ids, see looks.js) that picks its images.
import { HEAD_SIDE, SEG_SIDE, PICKUP_SIDE, FRAG_SIDE, GUN_LEN, BULLET_R, VOLLEY_TICKS, WALL_LIP, MAX_SHIELD, MINE_R, WEAPONS, scaleOf, bulkOf, barrelsOf, autosOf, barrelAngle, POINT_TICKS } from './shared/sim.js';
import { DEFAULT_LOOK, fileOf } from './looks.js';
import { updateFx, drawFx } from './effects.js';
import { ZONES, EMBLEM } from './shared/map.js';
import { drawMinimap } from './minimap.js';
import { TOUCH } from './touch.js';

const VIEW_W = 32;                 // world units visible across the screen for a small dragon
const ZOOM_PER_SIZE = 0.8;         // view width grows by 0.8 per +1.0 of dragon "bulk" (shard size AND length, see bulkOf in sim.js)
const MAX_VIEW = 96;               // widest view in world units, so a huge dragon does not shrink the game to dots
const LETTER = { gun: 'G', rapid: 'R', shield: 'S', missile: 'M' };   // fallback if an icon fails to load
const PAN = 0.4;                   // the camera drifts this fraction of the way from your head toward the cursor
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const mod = (v, m) => ((v % m) + m) % m;
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };   // stable "random" 0..1
let cam = { x: 40, y: 30 };        // last camera center (kept when the dragon is dead)
let zoomW = VIEW_W;                // current visible width, eases toward the target
let lastBulk = 1;
const pan = { x: 0, y: 0 };        // current camera offset toward the cursor, in world units (eases toward its target)
const lastView = { camX: 0, camY: 0, size: 40 };   // camera of the last drawn frame, for toWorld

// ---- icons (own SVGs for orbs, HUD and bots; the floor emblem is game-icons.net CC BY 3.0, see public/assets/CREDITS.md) ----
// Each SVG is drawn once into a small canvas so drawing it every frame stays cheap.
const icons = {};
for (const name of ['gun', 'rapid', 'shield', 'missile', 'core', 'bot', 'dragon']) {
  const img = new Image();
  img.onload = () => {
    const px = name === 'dragon' ? 512 : 64;
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, px, px);
    if (name === 'dragon') {                    // floor emblem: recolor the black icon to a soft light violet
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#b9a8ff';
      g.fillRect(0, 0, px, px);
    }
    icons[name] = c;
  };
  img.src = `assets/icons/${name}.svg`;       // if it fails to load, orbs keep their letter
}

// ---- sprites (see public/assets/CREDITS.md) ----
// All point "up" in the image. Images load on first use; until one is ready (or if it fails) the old squares / circle are drawn.
const imgs = new Map();            // path (relative to assets/sprites/) -> Image, or null while it loads or after it failed
let onLoad = () => {};
export const onSpriteLoad = (fn) => { onLoad = fn; };   // main.js redraws the settings preview when a new image arrives
function img(path) {
  if (!imgs.has(path)) {
    const i = new Image();
    imgs.set(path, null);
    i.onload = () => { imgs.set(path, i); onLoad(); };
    i.src = `assets/sprites/${path}`;
  }
  return imgs.get(path);
}

// A copy of a sprite multiplied by a color (a pale hull becomes the dragon's color, dark parts stay dark).
// Cached per image + color, so it is built once per dragon. SVGs are rasterized at 2x so they stay sharp when zoomed in.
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
    g.globalCompositeOperation = 'destination-in';   // multiply also paints the transparent corners: cut them off again
    g.drawImage(i, 0, 0, c.width, c.height);
    tinted.set(key, c);
  }
  return tinted.get(key);
}

// ---- floor: soft color pools and cloud blotches, painted once at low resolution ----
const FLOOR_PX = 4;                // pixels per world unit in the pre-rendered floor
let floor, floorKey;

function buildFloor(w, h) {
  const c = document.createElement('canvas');
  c.width = w * FLOOR_PX;
  c.height = h * FLOOR_PX;
  const g = c.getContext('2d');
  g.fillStyle = '#10131a';
  g.fillRect(0, 0, c.width, c.height);
  const pool = (x, y, r, color, alpha) => {
    const grad = g.createRadialGradient(x * FLOOR_PX, y * FLOOR_PX, 0, x * FLOOR_PX, y * FLOOR_PX, r * FLOOR_PX);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color.length === 7 ? `${color}00` : 'rgba(0,0,0,0)');
    g.globalAlpha = alpha;
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
  };
  for (let i = 0; i < 220; i++) {              // light and dark clouds so the floor is not one flat color
    const dark = i % 2 === 0;
    pool(hash(i * 3 + 1) * w, hash(i * 3 + 2) * h, 4 + hash(i * 3 + 3) * 12, dark ? '#000000' : '#ffffff', dark ? 0.16 : 0.035);
  }
  for (const z of ZONES) pool(z.x, z.y, z.r, z.color, 0.2);
  g.globalAlpha = 1;
  return c;
}

// A square of the given side centered at (x, y), turned by angle.
function square(ctx, x, y, side, angle, outline = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillRect(-side / 2, -side / 2, side, side);
  if (outline) ctx.strokeRect(-side / 2, -side / 2, side, side);
  ctx.restore();
}

// An image of w x h centered at (x, y) and turned by angle (its "up" ends up pointing at angle + 90 degrees).
// ay = which fraction of the image height sits on (x, y), 0.5 = the middle.
function sprite(ctx, im, x, y, w, h, angle, ay = 0.5) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(im, -w / 2, -h * ay, w, h);
  ctx.restore();
}

// The two eyes at the front of a head at (hx, hy) looking along angle; u = pixels per world unit x dragon size.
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

// One block of a dragon: skin image tinted by the color (squares if it is not loaded), and the head's skin is drawn a
// bit differently from the body's. Our own skins are 64x64 with the shape inside: the head image is drawn at the head
// size (its eye sockets sit where eyes() draws the eyes, its crown sticks out in front) and the body image is scaled up
// so the block fills its square. The Kenney hull is 76 x 72.
const SKIN_BODY = 1.12;
const HEAD_AY = 37 / 64;           // where the head shape's center sits in the head image
function block(ctx, look, color, x, y, side, angle, head) {
  const path = fileOf('skin', look.skin, head ? 'head' : 'body'), im = tint(path, color);
  if (!im) square(ctx, x, y, side, angle);
  else if (look.skin === 'classic') sprite(ctx, im, x, y, side * 76 / 72, side, angle + Math.PI / 2);
  else if (head) sprite(ctx, im, x, y, side, side, angle + Math.PI / 2, HEAD_AY);
  else sprite(ctx, im, x, y, side * SKIN_BODY, side * SKIN_BODY, angle + Math.PI / 2);
}

// Module blocks get a rim in the color of their HUD slot and a small icon, so you can read what each block is. The core
// also pulses with a soft green glow (a smaller halo when the Glow setting is off), so you can see where it sits.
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
  if (type !== 'gun' && icons[type]) ctx.drawImage(icons[type], x - side * 0.3, y - side * 0.3, side * 0.6, side * 0.6);   // the gun block shows its barrel instead
}

// Settings preview: a short chain (3 blocks and the head), the gun on the head, one bullet and one missile, all pointing right.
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
  if (b) sprite(ctx, b, W * 0.8, y - H * 0.2, 0.21 * u, 0.56 * u, Math.PI / 2);
  if (m) sprite(ctx, m, W * 0.9, y + H * 0.2, 0.28 * u, 0.98 * u, Math.PI / 2);
}

// Screen pixel (CSS px, relative to the canvas) -> world position, using the camera of the last drawn frame.
export function toWorld(px, py) {
  return { x: lastView.camX + px / lastView.size, y: lastView.camY + py / lastView.size };
}

const MAX_DPR_TOUCH = 2;           // phones report 3x: that is 2.25x the pixels for little gain, so the canvas is capped
export function resize(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, TOUCH ? MAX_DPR_TOUCH : 4);
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
}

// Stone block with a front lip, lit from the top left. Shadows are drawn first for ALL walls (see draw).
function wallShadow(ctx, x, y, w, h, lip) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x + lip * 0.5, y + lip * 0.6, w + lip * 1.6, h + lip * 2.2);   // wide soft part
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(x + lip * 0.4, y + lip * 0.4, w + lip * 0.8, h + lip * 1.4);   // dark core
}

function wallBlock(ctx, wall, x, y, w, h, size, lip) {
  ctx.fillStyle = '#1b1f2b';                                  // front lip, darker than the top
  ctx.fillRect(x, y + h, w, lip);
  ctx.fillStyle = '#2a3040';
  ctx.fillRect(x, y + h, w, lip * 0.35);
  ctx.fillStyle = '#4a5266';                                  // top face
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';                       // stone seams, every 3 units along the long side
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (wall.w >= wall.h) for (let u = 3; u < wall.w; u += 3) { ctx.moveTo(x + u * size, y); ctx.lineTo(x + u * size, y + h); }
  else for (let u = 3; u < wall.h; u += 3) { ctx.moveTo(x, y + u * size); ctx.lineTo(x + w, y + u * size); }
  ctx.stroke();
  ctx.lineWidth = Math.max(1.5, size * 0.07);                 // bevel: light on top/left, dark on bottom/right
  ctx.strokeStyle = 'rgba(190,205,255,0.35)';
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.stroke();
}

// Two layers of faint embers drifting on screen. They shift faster than the world when the camera moves,
// which reads as floating above the floor.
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

// alpha = how far we are into the current tick (0..1), used to slide between ticks.
// mouse = cursor in CSS px (or null): the camera drifts toward it while you are alive.
// The storm: everything outside the safe circle is tinted red (an even-odd fill, a rectangle with the circle cut out) and the edge glows blue.
// While the zone waits or closes, a thin white ring marks the NEXT circle, the one to run to.
function drawZone(ctx, state, sx, sy, size, W, H, now) {
  const z = state.zone;
  if (!z) return;
  ctx.save();
  ctx.fillStyle = 'rgba(255,40,70,0.2)';
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.arc(sx(z.x), sy(z.y), z.r * size, 0, Math.PI * 2);
  ctx.fill('evenodd');
  ctx.shadowColor = '#6fd8ff';
  ctx.shadowBlur = 18;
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

// The control point: a ring on the floor with a bar that fills in the holder's color (orange ring = contested). Hidden while it rests after a capture.
function drawPoint(ctx, state, sx, sy, size, now) {
  const pt = state.point;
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

export function draw(ctx, canvas, state, meId, alpha, glow, mouse) {
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  const dpr = canvas.width / W;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const now = performance.now();

  const pos = (seg) => ({ x: seg.px + (seg.x - seg.px) * alpha, y: seg.py + (seg.y - seg.py) * alpha });
  const me = state.dragons[meId];
  if (me?.alive) {
    cam = pos(me.body[0]);
    lastBulk = bulkOf(me);
  }
  zoomW += (Math.min(MAX_VIEW, VIEW_W * (1 + ZOOM_PER_SIZE * (lastBulk - 1))) - zoomW) * 0.1;   // bigger dragon = wider view
  const size = W / zoomW;
  const viewH = H / size;
  if (me?.alive && mouse) {                                   // camera pan: look toward the cursor, ease so it does not jerk
    pan.x += (((mouse.x - W / 2) / size) * PAN - pan.x) * 0.15;
    pan.y += (((mouse.y - H / 2) / size) * PAN - pan.y) * 0.15;
  }
  const camX = clamp(cam.x + pan.x - zoomW / 2, 0, Math.max(0, state.w - zoomW));
  const camY = clamp(cam.y + pan.y - viewH / 2, 0, Math.max(0, state.h - viewH));
  lastView.camX = camX;
  lastView.camY = camY;
  lastView.size = size;
  const sx = (x) => (x - camX) * size;
  const sy = (y) => (y - camY) * size;
  const onScreen = (x, y, w, h) => sx(x + w) > 0 && sy(y + h) > 0 && sx(x) < W && sy(y) < H;

  ctx.fillStyle = '#05060a';                                  // void outside the map
  ctx.fillRect(0, 0, W, H);

  // floor: only the visible part of the pre-rendered image
  if (floorKey !== `${state.w}x${state.h}`) { floor = buildFloor(state.w, state.h); floorKey = `${state.w}x${state.h}`; }
  const vw = Math.min(zoomW, state.w - camX), vh = Math.min(viewH, state.h - camY);
  ctx.drawImage(floor, camX * FLOOR_PX, camY * FLOOR_PX, vw * FLOOR_PX, vh * FLOOR_PX, sx(camX), sy(camY), vw * size, vh * size);

  ctx.fillStyle = 'rgba(255,255,255,0.02)';                   // big checker panels, 8 units
  for (let gx = Math.floor(camX / 8) * 8; gx < camX + zoomW; gx += 8) {
    for (let gy = Math.floor(camY / 8) * 8; gy < camY + viewH; gy += 8) {
      if (gx >= 0 && gy >= 0 && gx < state.w && gy < state.h && ((gx + gy) / 8) % 2 === 0) ctx.fillRect(sx(gx), sy(gy), 8 * size, 8 * size);
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';                // faint grid so movement is visible
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.max(0, Math.ceil(camX / 4) * 4); x <= Math.min(state.w, camX + zoomW); x += 4) {
    ctx.moveTo(sx(x), sy(0)); ctx.lineTo(sx(x), sy(state.h));
  }
  for (let y = Math.max(0, Math.ceil(camY / 4) * 4); y <= Math.min(state.h, camY + viewH); y += 4) {
    ctx.moveTo(sx(0), sy(y)); ctx.lineTo(sx(state.w), sy(y));
  }
  ctx.stroke();

  if (icons.dragon && onScreen(EMBLEM.x - EMBLEM.size / 2, EMBLEM.y - EMBLEM.size / 2, EMBLEM.size, EMBLEM.size)) {
    ctx.globalAlpha = 0.14;
    ctx.drawImage(icons.dragon, sx(EMBLEM.x - EMBLEM.size / 2), sy(EMBLEM.y - EMBLEM.size / 2), EMBLEM.size * size, EMBLEM.size * size);
    ctx.globalAlpha = 1;
  }

  // border: red haze fading inward (clipped to the map), then the glowing line
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx(0), sy(0), state.w * size, state.h * size);
  ctx.clip();
  ctx.strokeStyle = '#e8453c';
  for (const [width, a] of [[10, 0.05], [5, 0.07], [2, 0.12]]) {
    ctx.globalAlpha = a;
    ctx.lineWidth = width * size;
    ctx.strokeRect(sx(0), sy(0), state.w * size, state.h * size);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = glow ? size * 0.8 : 0;
  ctx.shadowColor = '#e8453c';
  ctx.lineWidth = 3;
  ctx.strokeRect(sx(0), sy(0), state.w * size, state.h * size);
  ctx.shadowBlur = 0;

  const lip = WALL_LIP * size;
  const seen = state.walls.filter((w) => onScreen(w.x, w.y, w.w + 2, w.h + 3));
  for (const w of seen) wallShadow(ctx, sx(w.x), sy(w.y), w.w * size, w.h * size, lip);
  for (const w of seen) wallBlock(ctx, w, sx(w.x), sy(w.y), w.w * size, w.h * size, size, lip);
  updateFx(state, alpha, now);
  drawFx(ctx, sx, sy, size, 'under');                          // scorch marks on the walls
  drawZone(ctx, state, sx, sy, size, W, H, now);
  drawPoint(ctx, state, sx, sy, size, now);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2;
  for (const pk of state.pickups) {
    const cx = sx(pk.x), cy = sy(pk.y);
    if (cx < -size || cy < -size || cx > W + size || cy > H + size) continue;
    if (pk.type === 'frag') {                          // shard: small glowing diamond, no label
      ctx.shadowBlur = glow ? size * 0.8 : 0;
      ctx.shadowColor = pk.color;
      ctx.fillStyle = pk.color;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      square(ctx, cx, cy, FRAG_SIDE * size, Math.PI / 4);
      continue;
    }
    const bob = Math.sin(now / 450 + pk.x * 3 + pk.y) * 0.08 * size;   // orbs float: shadow stays, card bobs
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    square(ctx, cx + size * 0.12, cy + size * 0.22, PICKUP_SIDE * size * 0.9, 0, false);
    ctx.shadowBlur = glow ? size * 0.8 : 0;
    ctx.shadowColor = pk.color;
    ctx.fillStyle = pk.color;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    square(ctx, cx, cy + bob, PICKUP_SIDE * size, 0);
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

  for (const m of state.mines) {                        // tail mines: a dark spiked disc with a blinking light in the owner's color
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
  for (const d of Object.values(state.dragons)) {       // drop shadows first, so the dragon hovers
    const k = scaleOf(d);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    d.body.forEach((seg, i) => {
      const p = pos(seg);
      square(ctx, sx(p.x) + size * 0.3 * k, sy(p.y) + size * 0.42 * k, (i === 0 ? HEAD_SIDE : SEG_SIDE) * k * size, 0, false);
    });
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  for (const d of Object.values(state.dragons)) {
    const k = scaleOf(d);
    const pts = d.body.map(pos);
    const look = d.look || DEFAULT_LOOK;
    for (let i = pts.length - 1; i >= 0; i--) {         // tail first so the head ends up on top
      const angle = i === 0 ? d.angle : Math.atan2(pts[i - 1].y - pts[i].y, pts[i - 1].x - pts[i].x);
      const side = (i === 0 ? HEAD_SIDE : SEG_SIDE) * k * size;
      ctx.shadowBlur = glow && i === 0 ? size * 0.7 : 0;
      ctx.shadowColor = d.color;
      ctx.fillStyle = d.color;
      block(ctx, look, d.color, sx(pts[i].x), sy(pts[i].y), side, angle, i === 0);
      ctx.shadowBlur = 0;
      if (i) moduleMark(ctx, d.body[i].type, sx(pts[i].x), sy(pts[i].y), side, angle, size, glow, now);
    }
    ctx.shadowBlur = 0;
    if (!pts.length) continue;

    const hx = sx(pts[0].x), hy = sy(pts[0].y);
    eyes(ctx, hx, hy, d.angle, size * k);

    const kick = Math.max(0, d.reload - (VOLLEY_TICKS - 3)) / 3;   // recoil for about 3 ticks after a volley
    const gunImg = img(fileOf('gun', look.gun)) || img('cannon.svg');
    const barrels = barrelsOf(d);
    barrels.forEach((seg, j) => {                       // a barrel on the head and on every gun block, pointing where it shoots (barrelAngle: at the crosshair point, fanned by `spread`), over the eyes
      const p = pos(seg), len = GUN_LEN * k * size;
      const w = gunImg ? (len * gunImg.width) / gunImg.height : len * 0.4;
      ctx.save();
      ctx.translate(sx(p.x), sy(p.y));
      ctx.rotate(barrelAngle(d, seg, j, barrels.length) + Math.PI / 2);
      ctx.translate(0, kick * 0.14 * size * k);
      if (gunImg) ctx.drawImage(gunImg, -w / 2, -len, w, len);
      else { ctx.fillStyle = '#c8b88c'; ctx.fillRect(-w / 2, -len, w, len); }
      ctx.restore();
      ctx.fillStyle = '#2a2d36';                       // round turret cap where the barrel meets the block
      ctx.strokeStyle = d.color;
      ctx.lineWidth = Math.max(1.5, size * 0.05);
      ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), size * 0.17 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });

    autosOf(d).forEach((seg) => {                       // tail guns: a smaller barrel that turns toward its own target (seg.ta)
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

    if (d.shield > 0 && !d.emp) {                       // shield: a pulsing ring, thicker with more shield HP (gone while an EMP is on it)
      ctx.strokeStyle = '#6fd8ff';
      ctx.shadowBlur = glow ? size * 0.6 : 0;
      ctx.shadowColor = '#6fd8ff';
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(now / 250);
      ctx.lineWidth = size * (0.06 + 0.1 * d.shield / 120);
      ctx.beginPath(); ctx.arc(hx, hy, size * 0.95 * k, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }

    if (d === me && me.alive) {                         // range marker: where a basic shot dies (faint dashes + ring)
      const r = WEAPONS.basic.range, ex = pts[0].x + Math.cos(d.aim) * r, ey = pts[0].y + Math.sin(d.aim) * r;
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([size * 0.25, size * 0.35]);
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(sx(ex), sy(ey)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(sx(ex), sy(ey), size * 0.35, 0, Math.PI * 2); ctx.stroke();
    }

    // above the head: HP bar (shield bar under it), then the name (bots get a small robot icon)
    const head = d.body[0], top = hy - size * 0.62 * k, bw = size * 1.5 * k, bh = Math.max(3, size * 0.1), frac = Math.max(0, head.hp / head.max);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(hx - bw / 2 - 1, top - bh - 1, bw + 2, bh + (d.shield > 0 ? bh * 0.6 : 0) + 2);
    ctx.fillStyle = frac > 0.5 ? '#5be08a' : frac > 0.25 ? '#ffd24a' : '#ff5a4a';
    ctx.fillRect(hx - bw / 2, top - bh, bw * frac, bh);
    if (d.shield > 0) { ctx.fillStyle = '#6fd8ff'; ctx.fillRect(hx - bw / 2, top, bw * Math.min(1, d.shield / MAX_SHIELD), bh * 0.6); }
    ctx.fillStyle = '#fff';
    ctx.font = `${Math.max(11, size * 0.35)}px sans-serif`;
    const ny = top - bh - Math.max(8, size * 0.28);
    ctx.fillText(d.name, hx, ny);
    if (d.bot && icons.bot) {
      const is = Math.max(14, size * 0.42);
      ctx.drawImage(icons.bot, hx - ctx.measureText(d.name).width / 2 - is - 3, ny - is / 2, is, is);
    }
  }

  for (const b of state.bullets) {                      // bullets draw above dragons, slid between ticks like the blocks
    const x = sx(b.px + (b.x - b.px) * alpha), y = sy(b.py + (b.y - b.py) * alpha);
    if (x < -size || y < -size || x > W + size || y > H + size) continue;
    const owner = state.dragons[b.owner], color = owner?.color ?? '#ffd27a', look = owner?.look || DEFAULT_LOOK;
    const ang = Math.atan2(b.vy, b.vx) + Math.PI / 2;
    ctx.globalAlpha = Math.min(1, b.ttl / 5);           // shots fade out over their last ticks (end of range)
    if (b.kind === 'missile') {
      ctx.shadowBlur = glow ? size * 0.9 : 0;
      ctx.shadowColor = '#ff9a3c';
      const mis = img(fileOf('missile', look.missile));
      if (mis) sprite(ctx, mis, x, y, 0.4 * size, 1.4 * size, ang);
      else { ctx.fillStyle = '#ff9a3c'; ctx.beginPath(); ctx.arc(x, y, 0.25 * size, 0, Math.PI * 2); ctx.fill(); }
      continue;
    }
    const shot = tint(fileOf('bullet', look.bullet), color);
    ctx.shadowBlur = glow ? size * 0.6 : 0;
    ctx.shadowColor = color;
    const bk = b.kind === 'auto' ? 0.6 : 1;               // tail gun shots are smaller
    if (shot) sprite(ctx, shot, x, y, 0.3 * size * bk, 0.8 * size * bk, ang);
    else { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, BULLET_R * size * bk, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  drawFx(ctx, sx, sy, size, 'over');                    // sparks, flashes, smoke, explosions

  embers(ctx, W, H, size, camX, camY, now);

  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  drawMinimap(ctx, W, H, state, me, cam, { x: camX, y: camY, w: zoomW, h: viewH });   // last, so the vignette does not dim it
}

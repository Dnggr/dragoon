const S = 2;
const W = 200;
const H = 150;
const LIP = 4 * (S - 1);

const touches = (a, b, gap) =>
  a[0] - gap < b[0] + b[2] && a[0] + a[2] + gap > b[0] && a[1] - gap < b[1] + b[3] && a[1] + a[3] + gap > b[1];
const grow = ([x, y, w, h]) =>
  w > h ? [x * S, y * S, w * S, h] : w < h ? [x * S, y * S - LIP, w, h * S + LIP] : [x * S, y * S, w, h];
const mirror = ([x, y, w, h]) => {
  const mw = W * S - x - w, mh = H * S - y - h;
  return [[x, y, w, h], [mw, y, w, h], [x, mh, w, h], [mw, mh, w, h]];
};
const unique = (list) => [...new Map(list.map((r) => [r.join(), r])).values()];
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const spots = (list) => unique(list.map(([x, y, r]) => [x * S, y * S, r]).flatMap(([x, y, r]) => [[x, y, r], [W * S - x, y, r], [x, H * S - y, r], [W * S - x, H * S - y, r]])).map(([x, y, r]) => ({ x, y, r }));

function build(id, name, big, gx, gy, decals, hz = {}, breakable = false) {
  const pillars = [];
  for (const x of gx) for (const y of gy) {
    const p = [x, y, 3, 3];
    if (!big.some((b) => touches(p, b, 6))) pillars.push(p);
  }
  const walls = unique([...big, ...pillars].map(grow).flatMap(mirror)).map(([x, y, w, h], i) => ({ x, y, w, h, i, ...(breakable && w !== h ? { b: true } : {}) }));
  const props = [];
  for (let i = 0; props.length < decals && i < decals * 10; i++) {
    const x = 4 + hash(i * 3 + id.length) * (W * S - 8), y = 4 + hash(i * 3 + 1 + id.length) * (H * S - 8), s = 3 + hash(i * 3 + 2) * 5;
    if (walls.some((w) => x > w.x - s && x < w.x + w.w + s && y > w.y - s && y < w.y + w.h + s + LIP)) continue;
    props.push({ x, y, s, k: i % 2, a: hash(i + 7) * Math.PI * 2 });
  }
  return { id, name, w: W * S, h: H * S, walls, props, vents: spots(hz.vents ?? []), ice: spots(hz.ice ?? []), grass: spots(hz.grass ?? []) };
}

export const MAPS = [
  build('classic', 'Classic Arena', [
    [76, 55, 19, 4], [76, 59, 4, 11], [85, 64, 3, 3], [22, 22, 24, 4], [22, 26, 4, 20],
    [58, 34, 30, 4], [40, 56, 4, 38], [90, 16, 20, 4], [16, 65, 4, 20],
  ], [20, 40, 60, 80], [15, 35, 55], 0),
  build('volcano', 'Volcano Caldera', [
    [84, 52, 10, 4], [76, 58, 4, 12], [20, 20, 30, 4], [50, 24, 4, 16], [14, 48, 24, 4],
    [62, 6, 4, 14], [36, 60, 4, 14], [66, 36, 14, 4],
  ], [12, 30, 48, 70, 88], [12, 34, 66], 70, { vents: [[50, 46, 5], [26, 62, 5], [72, 22, 5], [92, 62, 5]] }),
  build('ice', 'Frozen Lake', [
    [30, 30, 36, 4], [12, 54, 4, 14], [78, 14, 22, 4],
  ], [14, 30, 46, 62, 78, 92], [14, 44, 62], 70, { ice: [[44, 54, 16], [22, 24, 12], [86, 40, 13]] }),
  build('ruins', 'Sunken Temple', [
    [70, 50, 18, 4], [70, 54, 4, 10], [20, 20, 24, 4], [20, 24, 4, 20], [44, 40, 24, 4],
    [8, 62, 20, 4], [56, 10, 4, 16], [88, 10, 4, 18],
  ], [30, 38, 46, 60, 76], [32, 56, 66], 70, {}, true),
  build('jungle', 'Overgrown Jungle', [
    [18, 30, 18, 4], [36, 16, 4, 18], [52, 40, 20, 4], [60, 58, 4, 14], [84, 24, 4, 14], [8, 58, 22, 4],
  ], [12, 26, 44, 66, 78, 94], [10, 22, 48, 68], 90, { grass: [[30, 44, 11], [58, 26, 10], [86, 56, 10], [16, 14, 8], [74, 72, 9]] }),
];

export const mapOf = (id) => MAPS.find((m) => m.id === id) ?? MAPS[0];
export const pickMap = (not) => { const list = MAPS.filter((m) => m.id !== not); return list[Math.floor(Math.random() * list.length)]; };
export const MAP = MAPS[0];

export const ZONES = [
  { x: 100, y: 75, r: 55, color: '#7a5cff' },
  { x: 30, y: 25, r: 65, color: '#e8453c' },
  { x: 170, y: 25, r: 65, color: '#2fb8ff' },
  { x: 30, y: 125, r: 65, color: '#34d27b' },
  { x: 170, y: 125, r: 65, color: '#ffb02e' },
].map((z) => ({ ...z, x: z.x * S, y: z.y * S, r: z.r * S }));

export const EMBLEM = { x: 100 * S, y: 75 * S, size: 22 * S };

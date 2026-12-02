const S = 2;
const W = 200;
const H = 150;

const mirror = (x, y, w, h) => [
  [x, y, w, h], [W - x - w, y, w, h], [x, H - y - h, w, h], [W - x - w, H - y - h, w, h],
];
const touches = (a, b, gap) =>
  a[0] - gap < b[0] + b[2] && a[0] + a[2] + gap > b[0] && a[1] - gap < b[1] + b[3] && a[1] + a[3] + gap > b[1];

const big = [
  ...mirror(76, 55, 19, 4),
  ...mirror(76, 59, 4, 11),
  ...mirror(85, 64, 3, 3),
  ...mirror(22, 22, 24, 4),
  ...mirror(22, 26, 4, 20),
  ...mirror(58, 34, 30, 4),
  ...mirror(40, 56, 4, 38),
  ...mirror(90, 16, 20, 4),
  ...mirror(16, 65, 4, 20),
];

const pillars = [];
for (const gx of [20, 40, 60, 80]) {
  for (const gy of [15, 35, 55]) {
    const p = [gx, gy, 3, 3];
    if (!big.some((b) => touches(p, b, 6))) pillars.push(...mirror(...p));
  }
}

const unique = (list) => [...new Map(list.map((r) => [r.join(), r])).values()];
const walls = unique([...big, ...pillars]).map(([x, y, w, h]) => ({ x: x * S, y: y * S, w: w * S, h: h * S }));

export const MAP = { w: W * S, h: H * S, walls };

export const ZONES = [
  { x: 100, y: 75, r: 55, color: '#7a5cff' },
  { x: 30, y: 25, r: 65, color: '#e8453c' },
  { x: 170, y: 25, r: 65, color: '#2fb8ff' },
  { x: 30, y: 125, r: 65, color: '#34d27b' },
  { x: 170, y: 125, r: 65, color: '#ffb02e' },
].map((z) => ({ ...z, x: z.x * S, y: z.y * S, r: z.r * S }));

export const EMBLEM = { x: 100 * S, y: 75 * S, size: 22 * S };

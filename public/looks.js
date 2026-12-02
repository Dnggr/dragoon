export const DEFAULT_LOOK = { skin: 'classic', gun: 'cannon', bullet: 'classic', missile: 'classic' };
const KINDS = { skin: 'skins', gun: 'guns', bullet: 'bullets', missile: 'missiles' };
let manifest = null;

export const loadLooks = () => fetch('assets/sprites/manifest.json').then((r) => r.json()).then((m) => { manifest = m; }, () => {});

export const itemsOf = (kind) => manifest?.[KINDS[kind]]?.items ?? [];
const find = (kind, id) => itemsOf(kind).find((i) => i.id === id);

export function fileOf(kind, id, part = 'file') {
  const item = find(kind, id) ?? find(kind, DEFAULT_LOOK[kind]);
  return item?.[kind === 'skin' ? part : 'file'] ?? ({ skin: 'tankBody_sand.png', gun: 'cannon.svg', bullet: 'bulletSand1.png', missile: 'bulletSand3.png' })[kind];
}

export const cleanLook = (l = {}) => Object.fromEntries(Object.keys(KINDS).map((k) => [k, find(k, l[k]) ? l[k] : DEFAULT_LOOK[k]]));

export const randomLook = () => Object.fromEntries(Object.keys(KINDS).map((k) => {
  const items = itemsOf(k);
  return [k, items.length ? items[Math.floor(Math.random() * items.length)].id : DEFAULT_LOOK[k]];
}));

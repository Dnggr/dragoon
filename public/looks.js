// Cosmetic looks: ids of a dragon skin, gun, bullet and missile, resolved to image files through the sprite manifest.
// Looks never touch the sim (step() ignores them), so the server can just relay the four ids in Phase 3.
export const DEFAULT_LOOK = { skin: 'classic', gun: 'cannon', bullet: 'classic', missile: 'classic' };
const KINDS = { skin: 'skins', gun: 'guns', bullet: 'bullets', missile: 'missiles' };
let manifest = null;

// Fetch the manifest once. If it fails, only the defaults exist and everything keeps the classic look.
export const loadLooks = () => fetch('assets/sprites/manifest.json').then((r) => r.json()).then((m) => { manifest = m; }, () => {});

export const itemsOf = (kind) => manifest?.[KINDS[kind]]?.items ?? [];
const find = (kind, id) => itemsOf(kind).find((i) => i.id === id);

// Image path (relative to assets/sprites/) for one part of a look; unknown ids fall back to the default.
export function fileOf(kind, id, part = 'file') {
  const item = find(kind, id) ?? find(kind, DEFAULT_LOOK[kind]);
  return item?.[kind === 'skin' ? part : 'file'] ?? ({ skin: 'tankBody_sand.png', gun: 'cannon.svg', bullet: 'bulletSand1.png', missile: 'bulletSand3.png' })[kind];
}

// A valid look from anything (a saved setting, a missing field): unknown or missing ids become the default.
export const cleanLook = (l = {}) => Object.fromEntries(Object.keys(KINDS).map((k) => [k, find(k, l[k]) ? l[k] : DEFAULT_LOOK[k]]));

// Random look for a bot.
export const randomLook = () => Object.fromEntries(Object.keys(KINDS).map((k) => {
  const items = itemsOf(k);
  return [k, items.length ? items[Math.floor(Math.random() * items.length)].id : DEFAULT_LOOK[k]];
}));

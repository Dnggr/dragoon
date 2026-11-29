// Generates the Dragoon sprite bundle (all CC0, own work) into public/assets/sprites/{skins,guns,bullets,missiles} + manifest.json.
// Run from the repo root: node tools/gen-sprites.mjs   (no dependencies, output is deterministic)
// Conventions (same as the game's existing sprites): every image points UP (front / muzzle / nose at the top).
//  - skins: 64x64 head + body block, pale on purpose so render.js can multiply them by the dragon's color (like tankBody_sand.png)
//  - guns: 30x60, muzzle up, base at the bottom (drawn from the block center), NOT tinted
//  - bullets: 12x32, pale, tinted by the owner's color; missiles: 16x56, fixed colors, NOT tinted
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = 'public/assets/sprites';
const INK = '#14171f', D = '#2b2e38';
for (const d of ['skins', 'guns', 'bullets', 'missiles']) mkdirSync(`${OUT}/${d}`, { recursive: true });
const write = (path, svg) => writeFileSync(`${OUT}/${path}`, svg.trim() + '\n');

function rng(seed) {                       // mulberry32, so the camo / circuit / facets never change between runs
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f = (n) => +n.toFixed(2);

// ---------------- skins ----------------
// A pattern fills the box { x0, y0, x1, y1 } (body: the whole block, head: its lower half). Dark marks only, plus white highlights, so the tint stays readable.
const P = {
  scale: ({ x0, y0, x1, y1 }) => { let s = ''; for (let r = 0, y = y0 + 4; y < y1 + 9; r++, y += 8) for (let x = x0 - 4 + (r % 2) * 5; x < x1 + 5; x += 10) s += `<path d="M${x} ${y}a5 5 0 0 0 10 0" fill="#000" fill-opacity=".07" stroke="${D}" stroke-opacity=".8" stroke-width="1.3"/>`; return s; },
  plate: ({ x0, y0, x1, y1 }) => { const h = (y1 - y0) / 3; let s = ''; for (let i = 0; i < 3; i++) { const y = y0 + i * h; s += `<rect x="${x0 + 2}" y="${f(y + 1.5)}" width="${x1 - x0 - 4}" height="${f(h - 3)}" rx="2" fill="#000" fill-opacity="${[.04, .12, .06][i]}" stroke="${D}" stroke-opacity=".75" stroke-width="1.2"/><circle cx="${x0 + 6}" cy="${f(y + h / 2)}" r="1.5" fill="${D}"/><circle cx="${x1 - 6}" cy="${f(y + h / 2)}" r="1.5" fill="${D}"/>`; } return s; },
  bone: ({ x0, y0, x1, y1 }) => { let s = `<path d="M32 ${y0}V${y1}" stroke="${D}" stroke-width="3" opacity=".8"/>`; for (let y = y0 + 6; y < y1; y += 9) s += `<path d="M32 ${y}Q20 ${y - 5} ${x0 + 3} ${y + 3}M32 ${y}Q44 ${y - 5} ${x1 - 3} ${y + 3}" fill="none" stroke="${D}" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round"/>`; return s; },
  ember: ({ x0, y0, x1, y1 }) => { let s = ''; for (let y = y0 + 6; y < y1; y += 9) s += `<path d="M${x0 - 2} ${y}q7 -7 14 0t14 0t14 0t14 0" fill="none" stroke="${D}" stroke-opacity=".75" stroke-width="2"/>`; return s + `<ellipse cx="32" cy="${f((y0 + y1) / 2)}" rx="3.2" ry="${f((y1 - y0) / 3.2)}" fill="#fff" stroke="${D}" stroke-width="1.2"/>`; },
  frost: ({ x0, y0, x1, y1 }) => { let s = ''; for (let k = -64; k < 128; k += 14) s += `<path d="M${k} ${y1 + 4}L${k + 70} ${y0 - 66}M${k} ${y0 - 4}L${k + 70} ${y1 + 66}" stroke="${D}" stroke-opacity=".5" stroke-width="1.2"/>`; for (const [x, y] of [[20, 20], [44, 38], [30, 48], [46, 14]]) if (y > y0 && y < y1) s += `<path d="M${x} ${y - 4}l3 4l-3 4l-3 -4z" fill="#fff" stroke="${D}" stroke-opacity=".6" stroke-width=".8"/>`; return s; },
  toxic: ({ x0, y0, x1, y1 }) => { let s = ''; const r = 7; for (let j = 0, y = y0 - 2; y < y1 + 8; j++, y += 10.5) for (let x = x0 - 6 + (j % 2) * 6.06; x < x1 + 8; x += 12.12) { const pts = [0, 1, 2, 3, 4, 5].map((i) => `${f(x + r * Math.cos(Math.PI / 3 * i + Math.PI / 6))},${f(y + r * Math.sin(Math.PI / 3 * i + Math.PI / 6))}`).join(' '); s += `<polygon points="${pts}" fill="#000" fill-opacity="${(j + Math.round(x)) % 3 ? .05 : .16}" stroke="${D}" stroke-opacity=".65" stroke-width="1"/>`; } return s; },
  circuit: ({ x0, y0, x1, y1 }) => { const R = rng(7); let s = ''; for (let i = 0; i < 7; i++) { let x = x0 + 4 + Math.floor(R() * ((x1 - x0) / 6)) * 6, y = y0 + 4 + Math.floor(R() * ((y1 - y0) / 6)) * 6, d = `M${x} ${y}`; for (let k = 0; k < 3; k++) { if (k % 2 === 0) x += (R() < .5 ? -1 : 1) * 6 * (1 + Math.floor(R() * 3)); else y += (R() < .5 ? -1 : 1) * 6 * (1 + Math.floor(R() * 3)); x = Math.min(x1 - 3, Math.max(x0 + 3, x)); y = Math.min(y1 - 3, Math.max(y0 + 3, y)); d += `L${x} ${y}`; } s += `<path d="${d}" fill="none" stroke="${D}" stroke-opacity=".8" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="2" fill="#fff" stroke="${D}" stroke-width="1.1"/>`; } return s; },
  obsidian: ({ x0, y0, x1, y1 }) => { const cx = 32, cy = (y0 + y1) / 2, pts = [[x0, y0], [32, y0 - 2], [x1, y0], [x1 + 2, cy], [x1, y1], [32, y1 + 2], [x0, y1], [x0 - 2, cy]]; let s = ''; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; s += `<polygon points="${cx},${cy} ${p} ${q}" fill="#000" fill-opacity="${[.02, .18, .08, .24][i % 4]}" stroke="${D}" stroke-opacity=".7" stroke-width="1.1"/>`; }); return s + `<circle cx="${cx}" cy="${cy}" r="3" fill="#fff" fill-opacity=".8"/>`; },
  stripe: ({ x0, y0, x1, y1 }) => { let s = ''; for (let x = x0 - 10; x < x1 + 6; x += 14) s += `<path d="M${x} ${y0 - 2}h7l${f(-(y1 - y0) / 3)} ${y1 - y0 + 4}h-5z" fill="${D}" fill-opacity=".8"/>`; return s; },
  mech: ({ x0, y0, x1, y1 }) => { const cx = 32, cy = (y0 + y1) / 2, r = Math.min(13, (y1 - y0) / 2 - 3); let s = `<path d="M${x0} ${cy}H${x1}M${cx} ${y0}V${y1}" stroke="${D}" stroke-opacity=".5" stroke-width="1.2"/>`; for (let i = 0; i < 8; i++) s += `<rect x="${cx - 2}" y="${f(cy - r - 3.5)}" width="4" height="5" fill="${D}" transform="rotate(${i * 45} ${cx} ${cy})"/>`; s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".55" stroke="${D}" stroke-width="1.6"/><circle cx="${cx}" cy="${cy}" r="${f(r / 3)}" fill="${D}"/>`; for (const [x, y] of [[x0 + 5, y0 + 5], [x1 - 5, y0 + 5], [x0 + 5, y1 - 5], [x1 - 5, y1 - 5]]) s += `<circle cx="${x}" cy="${y}" r="1.7" fill="${D}"/>`; return s; },
  royal: ({ x0, y0, x1, y1 }) => { const cx = 32, cy = (y0 + y1) / 2, h = Math.min(11, (y1 - y0) / 2 - 3); return `<rect x="${x0 + 4}" y="${y0 + 4}" width="${x1 - x0 - 8}" height="${y1 - y0 - 8}" rx="3" fill="none" stroke="${D}" stroke-opacity=".8" stroke-width="1.4"/><path d="M${cx} ${cy - h}L${cx + h} ${cy}L${cx} ${cy + h}L${cx - h} ${cy}Z" fill="#000" fill-opacity=".12" stroke="${D}" stroke-width="1.5"/><path d="M${cx} ${cy - h / 2}L${cx + h / 2} ${cy}L${cx} ${cy + h / 2}L${cx - h / 2} ${cy}Z" fill="#fff" stroke="${D}" stroke-width="1"/>` + [[x0 + 4, y0 + 4], [x1 - 4, y0 + 4], [x0 + 4, y1 - 4], [x1 - 4, y1 - 4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#fff" stroke="${D}" stroke-width="1"/>`).join(''); },
  camo: ({ x0, y0, x1, y1 }) => { const R = rng(21); let s = ''; for (let i = 0; i < 11; i++) s += `<ellipse cx="${f(x0 + R() * (x1 - x0))}" cy="${f(y0 + R() * (y1 - y0))}" rx="${f(5 + R() * 7)}" ry="${f(3 + R() * 6)}" transform="rotate(${Math.floor(R() * 180)} ${32} ${32})" fill="${D}" fill-opacity="${i % 2 ? .38 : .2}"/>`; return s; },
  leaf: ({ x0, y0, x1, y1 }) => { let s = `<path d="M32 ${y0}V${y1}" stroke="${D}" stroke-width="2" opacity=".8"/>`; for (let y = y0 + 8; y < y1 + 4; y += 11) s += `<path d="M32 ${y}q12 -1 17 -10q-13 0 -17 10zM32 ${y}q-12 -1 -17 -10q13 0 17 10z" fill="#000" fill-opacity=".1" stroke="${D}" stroke-opacity=".75" stroke-width="1.2"/>`; return s; },
  wave: ({ y1 }) => { let s = ''; for (let r = 8; r < 80; r += 8) s += `<circle cx="32" cy="${y1 + 6}" r="${r}" fill="none" stroke="${D}" stroke-opacity="${f(.85 - r / 130)}" stroke-width="1.8"/>`; return s; },
  carbon: ({ x0, y0, x1, y1 }) => { let s = ''; for (let k = -70; k < 140; k += 6) s += `<path d="M${k} ${y1 + 8}L${k + 80} ${y0 - 72}" stroke="${D}" stroke-opacity=".45" stroke-width="2"/><path d="M${k} ${y0 - 8}L${k + 80} ${y1 + 72}" stroke="${D}" stroke-opacity=".3" stroke-width="2"/>`; return s; },
  void: ({ x0, y0, x1, y1 }) => { const cx = 32, cy = (y0 + y1) / 2; let s = ''; for (let i = 0; i < 4; i++) { const w = (x1 - x0) / 2 - 3 - i * 6, h = (y1 - y0) / 2 - 3 - i * 6; if (h < 3) break; s += `<rect x="${cx - w}" y="${cy - h}" width="${2 * w}" height="${2 * h}" rx="3" fill="#000" fill-opacity="${[.04, .12, .22, .36][i]}" stroke="${D}" stroke-opacity=".7" stroke-width="1.2"/>`; } return s + `<ellipse cx="${cx}" cy="${cy}" rx="2.6" ry="5.5" fill="${D}"/><path d="M${cx} ${cy - 4}v8" stroke="#fff" stroke-width="1"/>`; },
};

const TONES = { cream: ['#ffffff', '#cbc6b5'], cool: ['#ffffff', '#bcc5d6'], warm: ['#fffaf0', '#d6bf9e'] };
const defs = (tone) => `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${TONES[tone][0]}"/><stop offset="1" stop-color="${TONES[tone][1]}"/></linearGradient></defs>`;
const svg64 = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${inner}</svg>`;
const hi = (d) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/>`;

const SHAPES = {   // head base outlines; all start at y 12 so the crown has room above, all cover the eye zones
  round: { d: 'M6 28Q6 12 22 12H42Q58 12 58 28V50Q58 62 46 62H18Q6 62 6 50Z', hi: 'M10 30Q10 17 22 16H36' },
  square: { d: 'M6 17Q6 12 11 12H53Q58 12 58 17V57Q58 62 53 62H11Q6 62 6 57Z', hi: 'M10 19Q10 16 13 16H36' },
  chamfer: { d: 'M6 20L14 12H50L58 20V62H6Z', hi: 'M10 22L16 16H36' },
  shield: { d: 'M6 20Q6 12 14 12H50Q58 12 58 20L51 62H13Z', hi: 'M10 21Q10 16 15 16H36' },
};
const CROWNS = {   // [behind the head, over the head]
  horns: [`<path d="M12 22Q-1 15 3 1Q13 7 19 14zM52 22Q65 15 61 1Q51 7 45 14z" fill="url(#g)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`, ''],
  spike: [`<path d="M26 14L32 0L38 14z" fill="url(#g)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`, `<path d="M32 3V13" stroke="#fff" stroke-opacity=".7" stroke-width="1.4"/>`],
  crest: [`<path d="M22 15Q26 1 32 0Q38 1 42 15z" fill="url(#g)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`, `<path d="M28 13Q30 6 32 4M36 13Q34 6 32 4" fill="none" stroke="${D}" stroke-opacity=".6" stroke-width="1.2"/>`],
  fangs: [`<path d="M23 15L26 2L31 14zM33 14L38 2L41 15z" fill="#fff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`, ''],
  antennae: [`<path d="M28 14Q27 4 17 1M36 14Q37 4 47 1" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="2" r="2.6" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle cx="48" cy="2" r="2.6" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`, ''],
  visor: [`<rect x="13" y="4" width="38" height="11" rx="4" fill="url(#g)" stroke="${INK}" stroke-width="2"/>`, `<rect x="19" y="8" width="26" height="3" rx="1.5" fill="${D}"/>`],
  ram: [`<circle cx="7" cy="15" r="7" fill="url(#g)" stroke="${INK}" stroke-width="2"/><circle cx="57" cy="15" r="7" fill="url(#g)" stroke="${INK}" stroke-width="2"/>`, `<path d="M7 11a4 4 0 1 1 -3 4M57 11a4 4 0 1 0 3 4" fill="none" stroke="${D}" stroke-opacity=".7" stroke-width="1.4"/>`],
  plume: [`<g fill="url(#g)" stroke="${INK}" stroke-width="1.8"><ellipse cx="32" cy="8" rx="3.4" ry="9" transform="rotate(-28 32 14)"/><ellipse cx="32" cy="8" rx="3.4" ry="9" transform="rotate(28 32 14)"/><ellipse cx="32" cy="7" rx="3.6" ry="10"/></g>`, ''],
};

const SKINS = [   // id, name, pattern, head shape, crown, tone
  ['scale', 'Scale', 'scale', 'round', 'horns', 'cream'], ['plate', 'Plate', 'plate', 'square', 'visor', 'cool'],
  ['bone', 'Bone', 'bone', 'shield', 'ram', 'warm'], ['ember', 'Ember', 'ember', 'chamfer', 'crest', 'warm'],
  ['frost', 'Frost', 'frost', 'chamfer', 'spike', 'cool'], ['toxic', 'Toxic', 'toxic', 'round', 'fangs', 'cream'],
  ['circuit', 'Circuit', 'circuit', 'square', 'antennae', 'cool'], ['obsidian', 'Obsidian', 'obsidian', 'shield', 'horns', 'cool'],
  ['tiger', 'Tiger', 'stripe', 'round', 'fangs', 'warm'], ['mech', 'Mech', 'mech', 'square', 'crest', 'cool'],
  ['royal', 'Royal', 'royal', 'shield', 'plume', 'warm'], ['camo', 'Camo', 'camo', 'chamfer', 'visor', 'cream'],
  ['leaf', 'Leaf', 'leaf', 'round', 'plume', 'cream'], ['wave', 'Wave', 'wave', 'round', 'crest', 'cool'],
  ['carbon', 'Carbon', 'carbon', 'chamfer', 'horns', 'cool'], ['void', 'Void', 'void', 'shield', 'spike', 'cream'],
];

const skinFiles = [];
for (const [id, name, pat, shape, crown, tone] of SKINS) {
  const body = { x0: 5, y0: 5, x1: 59, y1: 59 };
  write(`skins/${id}_body.svg`, svg64(`${defs(tone)}<clipPath id="c"><rect x="5" y="5" width="54" height="54" rx="9"/></clipPath>
<rect x="5" y="5" width="54" height="54" rx="9" fill="url(#g)"/><g clip-path="url(#c)">${P[pat](body)}</g>
<rect x="5" y="5" width="54" height="54" rx="9" fill="none" stroke="${INK}" stroke-width="2.4"/>${hi('M10 17Q10 10 17 10H34')}`));
  const S = SHAPES[shape], [behind, over] = CROWNS[crown];
  const sock = (x) => `<circle cx="${x}" cy="17.2" r="10.5" fill="${INK}" fill-opacity=".85"/>`;   // render.js draws the two eyes over these
  write(`skins/${id}_head.svg`, svg64(`${defs(tone)}<clipPath id="h"><path d="${S.d}"/></clipPath>${behind}
<path d="${S.d}" fill="url(#g)"/><g clip-path="url(#h)">${P[pat]({ x0: 6, y0: 30, x1: 58, y1: 62 })}${sock(17.2)}${sock(46.8)}</g>
<path d="${S.d}" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>${over}
<ellipse cx="29.5" cy="21" rx="1.5" ry="2.2" fill="${INK}"/><ellipse cx="34.5" cy="21" rx="1.5" ry="2.2" fill="${INK}"/>${hi(S.hi)}`));
  skinFiles.push({ id, name, head: `skins/${id}_head.svg`, body: `skins/${id}_body.svg` });
}

// ---------------- guns (30 x 60, muzzle up, base at the bottom) ----------------
const GM = `<linearGradient id="m" x1="0" x2="1"><stop offset="0" stop-color="#6a7389"/><stop offset=".35" stop-color="#eef1f8"/><stop offset=".7" stop-color="#aab3c8"/><stop offset="1" stop-color="#58617a"/></linearGradient>`;
const BR = `<linearGradient id="b" x1="0" x2="1"><stop offset="0" stop-color="#7a5a22"/><stop offset=".35" stop-color="#f6d98a"/><stop offset=".7" stop-color="#b98a35"/><stop offset="1" stop-color="#6a4a1a"/></linearGradient>`;
const IV = `<linearGradient id="i" x1="0" x2="1"><stop offset="0" stop-color="#bfb494"/><stop offset=".4" stop-color="#fbf5e3"/><stop offset="1" stop-color="#cfc4a4"/></linearGradient>`;
const BK = `<linearGradient id="k" x1="0" x2="1"><stop offset="0" stop-color="#14161d"/><stop offset=".4" stop-color="#4a5062"/><stop offset="1" stop-color="#14161d"/></linearGradient>`;
const mount = `<rect x="6" y="46" width="18" height="14" rx="3" fill="#3a4152" stroke="${INK}"/>`;
const svg30 = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="120" viewBox="0 0 30 60"><defs>${GM}${BR}${IV}${BK}</defs>${inner}</svg>`;
const st = `stroke="${INK}" stroke-width="1"`;
const GUNS = {
  twin: ['Twin', `${mount}<rect x="6" y="6" width="7.5" height="42" fill="url(#m)" ${st}/><rect x="16.5" y="6" width="7.5" height="42" fill="url(#m)" ${st}/><rect x="4" y="26" width="22" height="4" rx="1" fill="#4a5266" ${st}/><rect x="5" y="2" width="9" height="6" rx="1.5" fill="#4a5266" ${st}/><rect x="16" y="2" width="9" height="6" rx="1.5" fill="#4a5266" ${st}/><ellipse cx="9.7" cy="2.6" rx="2.6" ry="1" fill="${INK}"/><ellipse cx="20.3" cy="2.6" rx="2.6" ry="1" fill="${INK}"/>`],
  rail: ['Rail', `${mount}<rect x="9" y="8" width="12" height="40" fill="#3b4256" ${st}/><rect x="12" y="2" width="6" height="46" fill="url(#m)" ${st}/>${[10, 18, 26, 34].map((y) => `<rect x="7.5" y="${y}" width="15" height="3.2" rx="1" fill="#5be3ff" ${st}/>`).join('')}<circle cx="15" cy="2.5" r="2.8" fill="#d9fbff" stroke="#5be3ff" stroke-width="1.2"/>`],
  gatling: ['Gatling', `${mount}${[5.5, 12.25, 19].map((x) => `<rect x="${x}" y="6" width="5.5" height="40" fill="url(#m)" ${st}/><ellipse cx="${x + 2.75}" cy="6.4" rx="2" ry=".9" fill="${INK}"/>`).join('')}<rect x="3.5" y="16" width="23" height="3.5" rx="1" fill="#4a5266" ${st}/><rect x="3.5" y="34" width="23" height="3.5" rx="1" fill="#4a5266" ${st}/><rect x="3.5" y="3" width="23" height="4" rx="1.5" fill="#4a5266" ${st}/>`],
  shotgun: ['Shotgun', `${mount}<path d="M9.5 46V16L3 4Q3 1 6 1H24Q27 1 27 4L20.5 16V46Z" fill="url(#m)" ${st}/><ellipse cx="15" cy="2.4" rx="8.5" ry="1.6" fill="${INK}"/><rect x="7" y="26" width="16" height="7" rx="2" fill="#7a5a3a" ${st}/><path d="M9 29.5H21" stroke="${INK}" stroke-opacity=".5"/>`],
  plasma: ['Plasma', `${mount}<rect x="11" y="12" width="8" height="35" fill="url(#m)" ${st}/>${[18, 26, 34].map((y) => `<rect x="8.5" y="${y}" width="13" height="3" rx="1.2" fill="#c85cf0" ${st}/>`).join('')}<circle cx="15" cy="8" r="7" fill="#a02cc9" ${st}/><circle cx="15" cy="8" r="5" fill="#ff8af0"/><circle cx="13" cy="6" r="1.8" fill="#fff" fill-opacity=".9"/>`],
  flame: ['Flame', `${mount}<path d="M10.5 46L11.5 18L8 7H22L18.5 18L19.5 46Z" fill="url(#m)" ${st}/><rect x="8" y="26" width="14" height="4" rx="1" fill="#6b3a22" ${st}/><rect x="8" y="36" width="14" height="4" rx="1" fill="#6b3a22" ${st}/><path d="M8 7Q8 2 15 1Q22 2 22 7Z" fill="#ff9a3c" ${st}/><ellipse cx="15" cy="3.4" rx="4" ry="1.7" fill="#ffe28a"/>`],
  tesla: ['Tesla', `${mount}<rect x="13" y="8" width="4" height="40" fill="#8892ad" ${st}/>${[[40, 10], [30, 8.5], [20, 7], [11, 5.5]].map(([y, rx]) => `<ellipse cx="15" cy="${y}" rx="${rx}" ry="3" fill="#cfe9ff" ${st}/><ellipse cx="15" cy="${y}" rx="${rx * .5}" ry="1.3" fill="#5ab0ff"/>`).join('')}<path d="M15 6V1M12 5L9 1M18 5L21 1" stroke="#9fe0ff" stroke-width="1.6" stroke-linecap="round"/><circle cx="15" cy="1.5" r="1.6" fill="#fff"/>`],
  bone: ['Bone', `${mount}<rect x="9" y="8" width="12" height="40" rx="3" fill="url(#i)" ${st}/>${[14, 24, 34].map((y) => `<path d="M9 ${y}L4 ${y - 5}L9 ${y - 3}zM21 ${y}L26 ${y - 5}L21 ${y - 3}z" fill="url(#i)" ${st} stroke-linejoin="round"/>`).join('')}<path d="M9 8L15 0L21 8Z" fill="url(#i)" ${st} stroke-linejoin="round"/><path d="M11 20h8M11 30h8M11 40h8" stroke="#9a8d6a" stroke-width="1"/>`],
  mortar: ['Mortar', `<rect x="6" y="50" width="18" height="10" rx="3" fill="#3a4152" ${st}/><rect x="4" y="16" width="22" height="34" rx="3" fill="url(#m)" ${st}/><ellipse cx="15" cy="17" rx="11" ry="5" fill="#4a5266" ${st}/><ellipse cx="15" cy="17" rx="8" ry="3.4" fill="${INK}"/><rect x="3" y="30" width="24" height="4" rx="1" fill="#4a5266" ${st}/><circle cx="7" cy="44" r="1.3" fill="${INK}"/><circle cx="23" cy="44" r="1.3" fill="${INK}"/>`],
  needle: ['Needle', `<rect x="9" y="42" width="12" height="18" rx="3" fill="#3a4152" ${st}/><rect x="11" y="34" width="8" height="10" fill="url(#m)" ${st}/><rect x="13.4" y="3" width="3.2" height="32" fill="url(#m)" ${st}/>${[10, 18, 26].map((y) => `<rect x="12" y="${y}" width="6" height="1.8" fill="#4a5266" stroke="${INK}" stroke-width=".7"/>`).join('')}<path d="M13.4 3L15 0L16.6 3Z" fill="#eef1f8" ${st}/>`],
  laser: ['Laser', `${mount}<path d="M10 46L11.5 14L15 3L18.5 14L20 46Z" fill="url(#k)" ${st}/><path d="M15 6V44" stroke="#ff3b3b" stroke-opacity=".8" stroke-width="1"/><circle cx="15" cy="9" r="3.6" fill="#ff3b3b" stroke="${INK}"/><circle cx="14" cy="8" r="1.2" fill="#fff"/><rect x="8" y="30" width="14" height="3" rx="1" fill="#2a2e3b" ${st}/>`],
  brass: ['Brass', `<circle cx="15" cy="56" r="4" fill="url(#b)" ${st}/>${mount.replace('#3a4152', '#5a4420')}<path d="M10 46L11 16L6 5Q6 1 10 1H20Q24 1 24 5L19 16L20 46Z" fill="url(#b)" ${st}/><ellipse cx="15" cy="2" rx="6" ry="1.4" fill="${INK}"/><rect x="8.5" y="20" width="13" height="3.2" rx="1" fill="#8a6a2a" ${st}/><rect x="8.5" y="32" width="13" height="3.2" rx="1" fill="#8a6a2a" ${st}/><rect x="8" y="9" width="14" height="2.4" rx="1" fill="#8a6a2a" ${st}/>`],
  hydra: ['Hydra', `${mount}<rect x="12" y="2" width="6" height="46" fill="url(#m)" ${st}/><path d="M12 40L6 12L4 6L9 5L11 12L14 36zM18 40L24 12L26 6L21 5L19 12L16 36z" fill="url(#m)" ${st} stroke-linejoin="round"/><circle cx="15" cy="2.8" r="1.6" fill="${INK}"/><circle cx="6.5" cy="5.6" r="1.4" fill="${INK}"/><circle cx="23.5" cy="5.6" r="1.4" fill="${INK}"/><rect x="9" y="30" width="12" height="3.5" rx="1" fill="#4a5266" ${st}/>`],
};
const gunFiles = [{ id: 'cannon', name: 'Cannon (default)', file: 'cannon.svg' }];
for (const [id, [name, inner]] of Object.entries(GUNS)) { write(`guns/${id}.svg`, svg30(inner)); gunFiles.push({ id, name, file: `guns/${id}.svg` }); }

// ---------------- bullets (12 x 32, pale so the owner's color multiplies in) ----------------
const bsvg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="64" viewBox="0 0 12 32"><defs><linearGradient id="w" x1="0" x2="1"><stop offset="0" stop-color="#c9c4b4"/><stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#cfcab9"/></linearGradient></defs>${inner}</svg>`;
const bs = `fill="url(#w)" stroke="${D}" stroke-width=".8" stroke-linejoin="round"`;
const BULLETS = {
  round: ['Round', `<path d="M6 1C10 6 10 14 9.5 28H2.5C2 14 2 6 6 1Z" ${bs}/><path d="M3 28h6" stroke="${D}" stroke-width="1.2"/>`],
  tracer: ['Tracer', `<path d="M6 1L9 10L7.6 31H4.4L3 10Z" ${bs}/><path d="M6 4V26" stroke="#fff" stroke-width=".9"/>`],
  plasma: ['Plasma', `<path d="M2.6 12Q6 31 9.4 12Z" ${bs} fill-opacity=".75"/><circle cx="6" cy="9" r="5" ${bs}/><circle cx="4.6" cy="7.4" r="1.5" fill="#fff"/>`],
  spike: ['Spike', `<path d="M6 0L11 14L6 32L1 14Z" ${bs}/><path d="M6 3V29" stroke="${D}" stroke-opacity=".5" stroke-width=".8"/>`],
  arrow: ['Arrow', `<path d="M6 0L11 10H7.2V27L9.4 31H2.6L4.8 27V10H1Z" ${bs}/>`],
  crescent: ['Crescent', `<path d="M1 31Q0.5 9 6 0Q11.5 9 11 31Q6 19 1 31Z" ${bs}/><path d="M3.6 22Q6 9 8.4 22" fill="none" stroke="${D}" stroke-opacity=".5" stroke-width=".8"/>`],
  flame: ['Flame', `<path d="M6 1C9 8 11 12 9 20C8 26 4 26 3 20C1 13 4 10 6 1Z" ${bs}/><path d="M6 12C7.5 15 7.5 19 6 21C4.5 19 4.5 15 6 12Z" fill="${D}" fill-opacity=".35"/><path d="M4.5 24Q6 31 7.5 24" fill="none" stroke="${D}" stroke-width=".9"/>`],
  shard: ['Shard', `<path d="M6 0L9 9L7 12L10 22L6 32L2 22L5 12L3 9Z" ${bs}/><path d="M6 3L5.4 12L6 29" fill="none" stroke="${D}" stroke-opacity=".5" stroke-width=".7"/>`],
  bolt: ['Bolt', `<path d="M8 0L2 15H6L3 32L10 12H6.5L10 0Z" ${bs}/>`],
  beads: ['Beads', `<circle cx="6" cy="5" r="3" ${bs}/><circle cx="6" cy="14.5" r="2.7" ${bs}/><circle cx="6" cy="23" r="2.3" ${bs}/><circle cx="6" cy="29.5" r="1.5" ${bs}/>`],
  needle: ['Needle', `<path d="M6 0L7.4 3H4.6Z" ${bs}/><rect x="5" y="3" width="2" height="27" ${bs}/><path d="M4 30L6 32L8 30Z" ${bs}/>`],
  comet: ['Comet', `<path d="M2.4 10L6 32L9.6 10Z" ${bs} fill-opacity=".7"/><circle cx="6" cy="7.5" r="5.5" ${bs}/><circle cx="4.4" cy="5.8" r="1.7" fill="#fff"/>`],
};
const bulletFiles = [{ id: 'classic', name: 'Classic (default)', file: 'bulletSand1.png' }];
for (const [id, [name, inner]] of Object.entries(BULLETS)) { write(`bullets/${id}.svg`, bsvg(inner)); bulletFiles.push({ id, name, file: `bullets/${id}.svg` }); }

// ---------------- missiles (16 x 56, fixed colors, nose up) ----------------
const msvg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="112" viewBox="0 0 16 56"><defs><linearGradient id="a" x1="0" x2="1"><stop offset="0" stop-color="#7d869b"/><stop offset=".4" stop-color="#eef1f8"/><stop offset="1" stop-color="#6a7389"/></linearGradient><linearGradient id="t" x1="0" x2="1"><stop offset="0" stop-color="#0e6f7a"/><stop offset=".4" stop-color="#5fe3ee"/><stop offset="1" stop-color="#0e6f7a"/></linearGradient></defs>${inner}</svg>`;
const ms = `stroke="${INK}" stroke-width="1" stroke-linejoin="round"`;
const MISSILES = {
  rocket: ['Rocket', `<path d="M4 40L0 52L5 48ZM12 40L16 52L11 48Z" fill="#e04b3a" ${ms}/><rect x="4" y="14" width="8" height="32" fill="url(#a)" ${ms}/><path d="M4 14Q4 4 8 0Q12 4 12 14Z" fill="#e04b3a" ${ms}/><rect x="4" y="24" width="8" height="3" fill="#2b2e38" ${ms}/><rect x="5.5" y="46" width="5" height="4" fill="#4a5266" ${ms}/>`],
  torpedo: ['Torpedo', `<path d="M8 0Q14 6 13.5 20V46H2.5V20Q2 6 8 0Z" fill="url(#t)" ${ms}/><path d="M2.5 40L0 48H3zM13.5 40L16 48H13zM8 46V54M4 51H12" fill="none" ${ms}/><circle cx="8" cy="12" r="2" fill="#fff" ${ms}/><rect x="2.5" y="28" width="11" height="2.5" fill="#0b3f47" ${ms}/>`],
  drone: ['Drone', `<path d="M3 14L13 42M13 14L3 42" stroke="${INK}" stroke-width="2.4"/><ellipse cx="8" cy="28" rx="4" ry="11" fill="url(#a)" ${ms}/><path d="M8 18L6.6 23H9.4Z" fill="#ff5a4a"/>${[[3, 14], [13, 14], [3, 42], [13, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#9ee7ff" fill-opacity=".55" ${ms}/>`).join('')}`],
  firework: ['Firework', `<rect x="7" y="22" width="2" height="34" fill="#a4793e" ${ms}/><rect x="4" y="12" width="8" height="14" rx="1.5" fill="#e04b3a" ${ms}/><rect x="4" y="17" width="8" height="3" fill="#ffd24a" ${ms}/><path d="M8 0L9.4 4L13 3L10.6 6L12 9.5L8 8L4 9.5L5.4 6L3 3L6.6 4Z" fill="#ffd24a" ${ms}/>`],
  spear: ['Spear', `<path d="M8 0L12.5 10L8 16L3.5 10Z" fill="url(#a)" ${ms}/><path d="M8 3V14" stroke="${INK}" stroke-opacity=".5"/><rect x="7" y="16" width="2" height="30" fill="#e9dfc4" ${ms}/><path d="M7 38L2 46L7 44ZM9 38L14 46L9 44ZM7 46L4 55L8 50L12 55L9 46Z" fill="#fbf5e3" ${ms}/>`],
  comet: ['Comet', `<path d="M3 12L8 55L13 12Z" fill="#ff9a3c" fill-opacity=".55" ${ms}/><circle cx="8" cy="11" r="7" fill="#ffb347" ${ms}/><circle cx="8" cy="11" r="4.5" fill="#fff0b0"/><circle cx="6" cy="9" r="1.6" fill="#fff"/>`],
  cluster: ['Cluster', `${[[4.3, 8], [11.7, 8], [8, 2]].map(([x, y], i) => `<rect x="${x - 2.4}" y="${y + 4}" width="4.8" height="${i === 2 ? 36 : 32}" rx="2" fill="url(#a)" ${ms}/><path d="M${x - 2.4} ${y + 6}Q${x - 2.4} ${y} ${x} ${y - 1}Q${x + 2.4} ${y} ${x + 2.4} ${y + 6}Z" fill="#e0b13a" ${ms}/>`).join('')}<rect x="1" y="24" width="14" height="4" rx="1.5" fill="#2b2e38" ${ms}/>`],
  thorn: ['Thorn', `<path d="M8 0L10.5 8L8 14L5.5 8Z" fill="#9be05a" ${ms}/><path d="M8 12Q15 18 13 32Q11 44 8 50Q5 44 3 32Q1 18 8 12Z" fill="#5fae3a" ${ms}/>${[[4, 20, 0], [12, 20, 1], [3.5, 31, 0], [12.5, 31, 1], [4.5, 41, 0], [11.5, 41, 1]].map(([x, y, r]) => `<path d="M${x} ${y}L${r ? x + 4 : x - 4} ${y - 3}L${r ? x + 0.5 : x - 0.5} ${y + 3}Z" fill="#d9f5a8" ${ms}/>`).join('')}<path d="M8 22V46" stroke="${INK}" stroke-opacity=".45"/>`],
};
const missileFiles = [{ id: 'classic', name: 'Classic (default)', file: 'bulletSand3.png' }];
for (const [id, [name, inner]] of Object.entries(MISSILES)) { write(`missiles/${id}.svg`, msvg(inner)); missileFiles.push({ id, name, file: `missiles/${id}.svg` }); }

const manifest = {
  note: 'Generated by tools/gen-sprites.mjs. All images point up. tint = multiply by the owner color at load time (like tankBody_sand.png).',
  skins: { tint: true, items: [{ id: 'classic', name: 'Classic (default)', head: 'tankBody_sand.png', body: 'tankBody_sand.png' }, ...skinFiles] },
  guns: { tint: false, items: gunFiles },
  bullets: { tint: true, items: bulletFiles },
  missiles: { tint: false, items: missileFiles },
};
writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 1) + '\n');
console.log(`skins ${skinFiles.length} (${skinFiles.length * 2} files), guns ${gunFiles.length - 1}, bullets ${bulletFiles.length - 1}, missiles ${missileFiles.length - 1}`);

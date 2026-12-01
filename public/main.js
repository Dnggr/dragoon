// Boot, screen switching and the practice game loop.
import { createState, addDragon, spawnPickup, step, startZone, startObjective, inZone, inNext, zoneFrac, capOf, ZONE_PHASES, POINT_TICKS, scaleOf, damageMult, statsOf, hasCore, SKILLS, SKILL_CD, MAX_GUNS, MAX_MISSILES, MAX_RAPID, MAX_MINES, MISSILE_CD, BOOST_TICKS, BOOST_MULT, REPAIR_HP, REPAIR_TICKS, BREATH_TICKS, BREATH_RANGE, BREATH_DPS, BURN_DPS, BURN_TICKS, EMP_RADIUS, EMP_TICKS, MINE_DMG, TICK_MS, WEAPONS } from './shared/sim.js';
import { newBot, botInput, botSkill } from './shared/bot.js';
import { MAP } from './shared/map.js';
import { loadSettings, saveSettings } from './settings.js';
import { createInput } from './input.js';
import { draw, resize, toWorld, drawLookPreview, onSpriteLoad } from './render.js';
import { loadLooks, itemsOf, cleanLook, randomLook } from './looks.js';
import { addEvents, clearFx } from './effects.js';

const ME = 'me';
// Shards keep the density of the old 80 x 60 map (120 there), scaled to the map area. Orbs are a QUARTER of that density (Session 17 option A: with
// 188 orbs every module cap was full within a minute, now modules come mostly from kills and the control point). With a zone both quotas shrink with
// the next safe circle (zoneFrac).
const PRACTICE_ORBS = Math.round(MAP.w * MAP.h / 640);
const PRACTICE_SHARDS = Math.round(MAP.w * MAP.h / 40);
const LEVEL_IDS = ['easy', 'medium', 'hard'];
const MAX_PER_LEVEL = 8, MAX_BOTS = 12;
const BOT_NAMES = ['Cog', 'Rivet', 'Gear', 'Piston', 'Bolt', 'Cam', 'Axle', 'Valve', 'Shaft', 'Lever', 'Pulley', 'Spring'];
const BOT_COLORS = ['#4da3ff', '#7be26b', '#ffb33d', '#c57bff', '#ff6bd0', '#5af0e0', '#e0e05a', '#9a8cff', '#f0a0c8', '#8affc0', '#c0c0c0', '#d0a060'];
const BOT_RESPAWN = 100;       // ticks (5 s) a dead bot waits before it comes back
const $ = (id) => document.getElementById(id);
// The skill on E: name, HUD color and tooltip. Every number comes from sim.js, so a retune shows up here by itself.
const sec = (ticks) => +(ticks * TICK_MS / 1000).toFixed(1);
const SKILL_UI = {
  boost:  { name: 'Wing Boost',     color: '#b98cff', tip: `${sec(BOOST_TICKS)} s of x${BOOST_MULT} speed, a dash and a way out of a wall (ignores the wall slow)` },
  repair: { name: 'Repair Nanites', color: '#7dffb2', tip: `heals the head ${REPAIR_HP} HP over ${sec(REPAIR_TICKS)} s (nothing else heals)` },
  breath: { name: 'Fire Breath',    color: '#ff9a3c', tip: `a ${sec(BREATH_TICKS)} s flame cone along your aim, range ${BREATH_RANGE}, ${BREATH_DPS} damage/s to the first block it touches, and it sets the target on fire (${BURN_DPS} damage/s for ${sec(BURN_TICKS)} s)` },
  emp:    { name: 'EMP Pulse',      color: '#6fd8ff', tip: `enemies within ${EMP_RADIUS} units lose their head shield and their skills for about ${sec(EMP_TICKS)} s` },
  mines:  { name: 'Tail Mines',     color: '#ff5a4a', tip: `drops a mine on your tail: ${MINE_DMG} damage to the first enemy block that touches it (up to ${MAX_MINES} mines, you are immune)` },
};
const screens = { menu: $('menu'), settings: $('settings'), game: $('game') };
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const settings = loadSettings();
const input = createInput(() => !screens.game.hidden);

let state, dead, last, acc, raf;
let bots = [];                 // { id, ai, level, wait } for each bot of the current practice game

function show(name) {
  for (const [key, el] of Object.entries(screens)) el.hidden = key !== name;
}

// ---- settings screen ----
const LOOK_KINDS = ['skin', 'gun', 'bullet', 'missile'];
const mySkill = () => (SKILLS.includes(settings.skill) ? settings.skill : 'boost');   // an unknown saved id becomes Wing Boost
const myLook = () => cleanLook(settings);        // unknown saved ids (or a manifest that did not load) become the defaults
const preview = () => { if (!screens.settings.hidden) drawLookPreview($('look-preview'), myLook(), settings.color); };
onSpriteLoad(preview);                            // images load on first use: redraw when one arrives

function openSettings() {
  $('set-name').value = settings.name;
  $('set-color').value = settings.color;
  $('set-glow').checked = settings.glow;
  const look = myLook();
  for (const kind of LOOK_KINDS) {               // fill each picker from the manifest
    const el = $(`set-${kind}`);
    el.replaceChildren(...itemsOf(kind).map((i) => new Option(i.name, i.id)));
    el.value = look[kind];
  }
  const sk = $('set-skill');                     // the one skill on E (takes effect when you spawn)
  sk.replaceChildren(...SKILLS.map((id) => new Option(SKILL_UI[id].name, id)));
  sk.value = mySkill();
  show('settings');
  preview();
}
$('set-skill').addEventListener('change', (e) => { settings.skill = e.target.value; saveSettings(settings); });
for (const kind of LOOK_KINDS) {
  $(`set-${kind}`).addEventListener('change', (e) => { settings[kind] = e.target.value; saveSettings(settings); preview(); });
}
$('set-name').addEventListener('input', (e) => {
  settings.name = e.target.value.trim().slice(0, 12) || 'Player';
  saveSettings(settings);
});
$('set-color').addEventListener('input', (e) => { settings.color = e.target.value; saveSettings(settings); preview(); });
$('set-glow').addEventListener('change', (e) => { settings.glow = e.target.checked; saveSettings(settings); });
$('btn-settings').addEventListener('click', openSettings);
$('btn-back').addEventListener('click', () => show('menu'));

// ---- bots menu: how many bots of each level (0 to 8 each, 12 in all), saved with the other settings ----
// Whatever is saved or typed becomes whole numbers inside those limits. The level you just edited keeps its number, the others are trimmed in order.
function cleanBots(b, first) {
  const out = {};
  let left = MAX_BOTS;
  for (const l of new Set([first, ...LEVEL_IDS])) {
    if (!l) continue;
    out[l] = Math.max(0, Math.min(MAX_PER_LEVEL, left, Math.floor(Number(b?.[l])) || 0));
    left -= out[l];
  }
  return out;
}
function showBots() {
  const n = cleanBots(settings.bots);
  for (const l of LEVEL_IDS) $(`bots-${l}`).value = n[l];
  $('bots-total').textContent = `${LEVEL_IDS.reduce((a, l) => a + n[l], 0)} / ${MAX_BOTS} bots`;
}
for (const l of LEVEL_IDS) {
  $(`bots-${l}`).addEventListener('change', () => {
    settings.bots = cleanBots(Object.fromEntries(LEVEL_IDS.map((k) => [k, $(`bots-${k}`).value])), l);
    saveSettings(settings);
    showBots();
  });
}
$('set-battle').checked = settings.battle;
$('set-battle').addEventListener('change', (e) => { settings.battle = e.target.checked; saveSettings(settings); });
showBots();

// ---- practice game ----
function spawnMe() {
  addDragon(state, ME, settings.name, settings.color, myLook(), mySkill());
  input.reset();                 // go straight until a key is pressed
  dead = false;
  $('dead').hidden = true;
}

function spawnBot(b, i) {
  b.look ??= randomLook();       // each bot keeps its random look for the whole game
  b.skill ??= botSkill(b.level);   // and one random skill of its level, kept across respawns
  const d = addDragon(state, b.id, BOT_NAMES[i], BOT_COLORS[i], b.look, b.skill);
  if (!d) return;                // no free spot right now: tick() tries again
  d.bot = b.level;
  b.wait = 0;
}

// The bots come from the menu (any mix of levels, all zeros = solo). With `battle` on, the zone starts first (spawns need it) and then the
// control point is placed inside the next safe circle.
function startPractice() {
  state = createState(MAP.w, MAP.h, MAP.walls);
  if (settings.battle) { startZone(state); startObjective(state); }
  const counts = cleanBots(settings.bots);
  bots = LEVEL_IDS.flatMap((level) => Array(counts[level]).fill(level)).map((level, i) => ({ id: `bot${i}`, ai: newBot(level), level, wait: 0 }));
  clearFx();
  $('feed').replaceChildren();
  standingKey = '';
  show('game');
  resize(canvas);
  spawnMe();
  bots.forEach(spawnBot);
  last = performance.now();
  acc = 0;
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
}

function leave() {
  input.reset();
  cancelAnimationFrame(raf);
  show('menu');
}

// The cursor as the sim wants it: the world point (every barrel shoots at it from its own block) and the angle from your head to it.
// Nothing (keep the last aim) until the mouse has moved; no angle while the cursor sits on the head, where it is meaningless.
function aimInput(me) {
  const m = input.mouse();
  if (!m) return {};
  const w = toWorld(m.x, m.y), head = me.body[0];
  return { aimX: w.x, aimY: w.y, aim: Math.hypot(w.x - head.x, w.y - head.y) < 0.2 ? undefined : Math.atan2(w.y - head.y, w.x - head.x) };
}

function tick() {
  const f = zoneFrac(state), live = state.pickups.filter((p) => inNext(state, p.x, p.y));   // with a zone only the loot inside the next safe circle counts
  const shards = live.filter((p) => p.type === 'frag').length;
  for (let i = Math.round(PRACTICE_SHARDS * f) - shards; i > 0; i--) spawnPickup(state, 'frag');
  for (let i = Math.round(PRACTICE_ORBS * f) - (live.length - shards); i > 0; i--) spawnPickup(state);
  const inputs = { [ME]: { angle: input.angle(), ...aimInput(state.dragons[ME]), fire: input.firing(), cast: input.casting(), skill: input.skilling() } };
  bots.forEach((b, i) => {       // a dead bot comes back after BOT_RESPAWN ticks
    const d = state.dragons[b.id];
    if (!d || (!d.alive && ++b.wait > BOT_RESPAWN)) spawnBot(b, i);
    if (state.dragons[b.id]?.alive) inputs[b.id] = botInput(state, b.id, b.ai);
  });
  step(state, inputs);
  addEvents(state.events);
  state.events.forEach(feedEvent);
  if (!state.dragons[ME].alive) {
    dead = true;
    $('dead').hidden = false;
  }
}

// Banner lines at the top: "Cog killed Rivet" in the dragons' colors (no killer = "Rivet died"), "Rivet captured the point", and notes about the
// zone and the point. Each fades after 5 s (CSS, the line removes itself). A line you are part of gets a frame. Names go in as text, never as HTML.
const FEED_MAX = 5;
function feedLine(parts, cls) {
  const feed = $('feed'), line = document.createElement('div');
  line.append(...parts);
  line.className = cls;
  line.addEventListener('animationend', () => line.remove());
  feed.append(line);
  while (feed.children.length > FEED_MAX) feed.firstChild.remove();
}
const name = (text, color) => Object.assign(document.createElement('b'), { textContent: text, style: `color:${color}` });
function feedEvent(e) {
  if (e.t === 'kill') feedLine(e.k ? [name(e.k, e.kc), ' killed ', name(e.v, e.vc)] : [name(e.v, e.vc), ' died'], e.kid === ME || e.vid === ME ? 'kill mine' : 'kill');
  else if (e.t === 'capture') feedLine([name(e.k, e.c), ' captured the point'], e.id === ME ? 'kill mine' : 'kill');
  else if (e.t === 'zone') feedLine([e.reset ? 'New round: the zone is back' : 'The zone is closing'], 'kill note');
  else if (e.t === 'point') feedLine(['The control point moved'], 'kill note');
}

// Standing: every dragon in the game ranked by kills (then fewer deaths, then more shards), you highlighted. Rebuilt only when
// the text changes. Hidden while you play alone. s.score keeps the numbers when a bot respawns.
let standingKey = '';
const STANDING_ROWS = 8;
function standing() {
  const rows = Object.entries(state.dragons).map(([id, d]) => ({ id, d, ...{ kills: 0, deaths: 0 }, ...state.score[id] }))
    .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || b.d.frags - a.d.frags);
  const key = JSON.stringify(rows.map((r) => [r.id, r.kills, r.deaths, r.d.alive]));
  if (key === standingKey) return;
  standingKey = key;
  const el = $('standing'), top = rows.slice(0, STANDING_ROWS), mine = rows.find((r) => r.id === ME);   // with many bots only the top rows show, you are always in
  el.hidden = rows.length < 2;
  el.replaceChildren(...(!mine || top.includes(mine) ? top : [...top.slice(0, STANDING_ROWS - 1), mine]).map((r) => {
    const row = document.createElement('div');
    const label = Object.assign(document.createElement('span'), { textContent: `${rows.indexOf(r) + 1}. ${r.d.name}`, style: `color:${r.d.color}` });
    const kd = Object.assign(document.createElement('span'), { textContent: `${r.kills} / ${r.deaths}` });
    row.className = `${r.id === ME ? 'me ' : ''}${r.d.alive ? '' : 'out'}`;
    row.append(label, kd);
    return row;
  }));
}

// Weapon slots under the HUD: icon tile, a value and a small line under it (with the weapon's range).
// All numbers are counted from the dragon's blocks (statsOf). Gun = barrels, Rapid = fire rate, Shield = head shield HP
// (refills after a quiet moment), Missile = count + cooldown, Core = online or missing, the skill on E = ready / running / cooldown
// (it is one slot: the icon, color and tooltip follow the equipped skill).
function weaponBar(me) {
  const set = (id, value, sub, fill) => {
    const el = $(`w-${id}`);
    el.querySelector('b').textContent = value;
    el.querySelector('small').textContent = sub;
    el.style.setProperty('--fill', `${Math.round(fill * 100)}%`);
  };
  const st = statsOf(me), secs = (ticks) => (ticks * TICK_MS / 1000).toFixed(1);
  set('gun', `${st.guns}/${MAX_GUNS}`, `barrels, range ${WEAPONS.basic.range}${st.autos ? `, +${st.autos} auto tail` : ''}`, st.guns / MAX_GUNS);
  set('rapid', `+${st.rapid * 10}%`, 'fire rate', st.rapid / MAX_RAPID);
  const regen = st.shieldMax > 0 && me.shield < st.shieldMax;
  set('shield', `${Math.ceil(me.shield)}/${st.shieldMax}`, !st.shieldMax ? 'no shield block' : me.sdelay > 0 && regen ? `head, refills in ${secs(me.sdelay)} s` : regen ? 'head, refilling' : 'head shield', st.shieldMax ? me.shield / st.shieldMax : 0);
  const core = hasCore(me);
  set('core', core ? 'online' : 'no core', core ? 'powers shield refill + skill' : 'no skill, no refill: next orb grows one', core ? 1 : 0);
  const ui = SKILL_UI[me.equip], slot = $('w-skill'), idle = me.scd <= 0;
  if (slot.dataset.skill !== me.equip) {         // the equipped skill changed (a respawn): new icon, color and tooltip
    slot.dataset.skill = me.equip;
    slot.title = `${ui.name} (E): ${ui.tip}. ${sec(SKILL_CD[me.equip])} s cooldown. Needs a core`;
    slot.querySelector('img').src = `assets/icons/${me.equip}.svg`;
    slot.style.setProperty('--c', ui.color);
  }
  const run = me.boost > 0 ? ['boosting', me.boost] : me.breath > 0 ? ['breathing', me.breath] : me.heal > 0 ? ['repairing', me.heal] : null;
  const out = me.equip === 'mines' ? `, ${state.mines.filter((m) => m.owner === ME).length}/${MAX_MINES} out` : '';
  set('skill', `${ui.name} (E)`, !core ? 'needs a core' : me.emp > 0 ? `EMP ${secs(me.emp)} s` : run ? `${run[0]} ${secs(run[1])} s` : idle ? `ready${out}` : `cooldown ${secs(me.scd)} s${out}`, !core || me.emp > 0 ? 0 : idle ? 1 : 1 - me.scd / SKILL_CD[me.equip]);
  const ready = me.mcd <= 0;
  set('missile', `x${st.missiles}/${MAX_MISSILES}`, ready ? `ready, range ${WEAPONS.missile.range}` : `${secs(me.mcd)} s`, ready ? 1 : 1 - me.mcd / MISSILE_CD);
}

// The pill at the top: the zone (phase, time to the next step, storm damage) and the control point (who holds it, how full, contested).
// The game gets a red pulse (.in-storm) while your head is outside the safe circle.
const mmss = (ticks) => { const s = Math.ceil(ticks * TICK_MS / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function zoneBar(me) {
  const z = state.zone, pt = state.point, parts = [];
  if (z) {
    const n = `${Math.min(z.phase + 1, ZONE_PHASES.length)}/${ZONE_PHASES.length}`;
    parts.push(z.stage === 'wait' ? `Zone ${n}: closes in ${mmss(z.t)}` : z.stage === 'shrink' ? `Zone ${n}: CLOSING ${mmss(z.t)}, storm ${z.dps}/s` : `Last zone, new round in ${mmss(z.t)}`);
  }
  if (pt) parts.push(pt.wait > 0 ? 'Point: captured, moving soon' : `Point: ${pt.owner ? `${state.dragons[pt.owner]?.name ?? '?'} ${Math.round((100 * pt.p) / POINT_TICKS)}%` : 'free'}${pt.n > 1 ? ' (contested)' : ''}`);
  $('zone').hidden = !parts.length;
  $('zone').textContent = parts.join('   |   ');
  $('game').classList.toggle('in-storm', me.alive && !inZone(state, me.body[0].x, me.body[0].y) && !!z?.dps);
}

function frame(now) {
  acc += Math.min(now - last, 250);   // cap so a background tab does not fast-forward
  last = now;
  while (acc >= TICK_MS && !dead) { tick(); acc -= TICK_MS; }
  if (dead) acc = 0;
  draw(ctx, canvas, state, ME, acc / TICK_MS, settings.glow, input.mouse());
  const me = state.dragons[ME];
  const hpFrac = me.alive ? Math.max(0, me.body[0].hp / me.body[0].max) : 0;
  $('hud').style.setProperty('--hp', `${Math.round(hpFrac * 100)}%`);
  $('hud').style.setProperty('--hpc', hpFrac > 0.5 ? '#5be08a' : hpFrac > 0.25 ? '#ffd24a' : '#ff5a4a');
  const storm = me.alive && state.zone?.dps && !inZone(state, me.body[0].x, me.body[0].y);
  const flags = me.alive ? [me.burn > 0 && 'BURNING', me.emp > 0 && 'EMP', storm && `STORM -${state.zone.dps}/s`].filter(Boolean).join(' ') : '';
  $('hud').textContent = me.alive
    ? `HP ${Math.ceil(me.body[0].hp)}/${me.body[0].max}   Level ${me.level}   Shards ${me.frags}\nDamage x${damageMult(me).toFixed(2)}   Size x${scaleOf(me).toFixed(2)}   Length ${me.body.length}${flags ? `   ${flags}` : ''}\nModule cap at level ${me.level}: gun ${capOf('gun', me.level)}  rapid ${capOf('rapid', me.level)}  pod ${capOf('missile', me.level)}  shield ${capOf('shield', me.level)}`
    : 'Dead';
  weaponBar(me);
  zoneBar(me);
  standing();
  raf = requestAnimationFrame(frame);
}

$('btn-practice').addEventListener('click', startPractice);
$('btn-respawn').addEventListener('click', spawnMe);
$('btn-menu').addEventListener('click', leave);
$('btn-leave').addEventListener('click', leave);
window.addEventListener('resize', () => resize(canvas));
loadLooks();                     // fetch the sprite manifest; the pickers fill when Settings opens

// Boot, screen switching and the practice game loop.
import { createState, addDragon, spawnPickup, step, scaleOf, damageMult, statsOf, hasCore, MAX_GUNS, MAX_MISSILES, MAX_RAPID, MISSILE_CD, BOOST_CD, TICK_MS, WEAPONS } from './shared/sim.js';
import { LEVELS, newBot, botInput } from './shared/bot.js';
import { MAP } from './shared/map.js';
import { loadSettings, saveSettings } from './settings.js';
import { createInput } from './input.js';
import { draw, resize, toWorld, drawLookPreview, onSpriteLoad } from './render.js';
import { loadLooks, itemsOf, cleanLook, randomLook } from './looks.js';
import { addEvents, clearFx } from './effects.js';

const ME = 'me';
// Same pickup density as the old 80 x 60 map (30 orbs and 120 shards there), scaled to the map area.
const PRACTICE_ORBS = Math.round(MAP.w * MAP.h / 160);
const PRACTICE_SHARDS = Math.round(MAP.w * MAP.h / 40);
const BOT_NAMES = ['Cog', 'Rivet', 'Gear', 'Piston', 'Bolt'];
const BOT_COLORS = ['#4da3ff', '#7be26b', '#ffb33d', '#c57bff', '#ff6bd0'];
const BOT_RESPAWN = 100;       // ticks (5 s) a dead bot waits before it comes back
const $ = (id) => document.getElementById(id);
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
  show('settings');
  preview();
}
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

// ---- practice game ----
function spawnMe() {
  addDragon(state, ME, settings.name, settings.color, myLook());
  input.reset();                 // go straight until a key is pressed
  dead = false;
  $('dead').hidden = true;
}

function spawnBot(b, i) {
  b.look ??= randomLook();       // each bot keeps its random look for the whole game
  const d = addDragon(state, b.id, BOT_NAMES[i], BOT_COLORS[i], b.look);
  if (!d) return;                // no free spot right now: tick() tries again
  d.bot = b.level;
  b.wait = 0;
}

// level = 'easy' | 'medium' | 'hard' for a game with bots, nothing for solo practice.
function startPractice(level) {
  state = createState(MAP.w, MAP.h, MAP.walls);
  bots = level ? Array.from({ length: LEVELS[level].count }, (_, i) => ({ id: `bot${i}`, ai: newBot(level), level, wait: 0 })) : [];
  clearFx();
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

// World angle from your head to the cursor. undefined (keep the last aim) until the mouse has moved,
// or while the cursor sits on the head, where the angle is meaningless.
function aimAngle(me) {
  const m = input.mouse();
  if (!m) return undefined;
  const w = toWorld(m.x, m.y), head = me.body[0];
  return Math.hypot(w.x - head.x, w.y - head.y) < 0.2 ? undefined : Math.atan2(w.y - head.y, w.x - head.x);
}

function tick() {
  const shards = state.pickups.filter((p) => p.type === 'frag').length;
  for (let i = PRACTICE_SHARDS - shards; i > 0; i--) spawnPickup(state, 'frag');
  for (let i = PRACTICE_ORBS - (state.pickups.length - shards); i > 0; i--) spawnPickup(state);
  const inputs = { [ME]: { angle: input.angle(), aim: aimAngle(state.dragons[ME]), fire: input.firing(), cast: input.casting(), skill: input.skilling() } };
  bots.forEach((b, i) => {       // a dead bot comes back after BOT_RESPAWN ticks
    const d = state.dragons[b.id];
    if (!d || (!d.alive && ++b.wait > BOT_RESPAWN)) spawnBot(b, i);
    if (state.dragons[b.id]?.alive) inputs[b.id] = botInput(state, b.id, b.ai);
  });
  step(state, inputs);
  addEvents(state.events);
  if (!state.dragons[ME].alive) {
    dead = true;
    $('dead').hidden = false;
  }
}

// Weapon slots under the HUD: icon tile, a value and a small line under it (with the weapon's range).
// All numbers are counted from the dragon's blocks (statsOf). Gun = barrels, Rapid = fire rate, Shield = head shield HP
// (refills after a quiet moment), Missile = count + cooldown, Core = online or missing, Wing Boost (E) = ready / boosting / cooldown.
function weaponBar(me) {
  const set = (id, value, sub, fill) => {
    const el = $(`w-${id}`);
    el.querySelector('b').textContent = value;
    el.querySelector('small').textContent = sub;
    el.style.setProperty('--fill', `${Math.round(fill * 100)}%`);
  };
  const st = statsOf(me), secs = (ticks) => (ticks * TICK_MS / 1000).toFixed(1);
  set('gun', `${st.guns}/${MAX_GUNS}`, `barrels, range ${WEAPONS.basic.range}`, st.guns / MAX_GUNS);
  set('rapid', `+${st.rapid * 10}%`, 'fire rate', st.rapid / MAX_RAPID);
  const regen = st.shieldMax > 0 && me.shield < st.shieldMax;
  set('shield', `${Math.ceil(me.shield)}/${st.shieldMax}`, !st.shieldMax ? 'no shield block' : me.sdelay > 0 && regen ? `head, refills in ${secs(me.sdelay)} s` : regen ? 'head, refilling' : 'head shield', st.shieldMax ? me.shield / st.shieldMax : 0);
  const core = hasCore(me);
  set('core', core ? 'online' : 'no core', core ? 'powers shield refill + skill' : 'no skill, no refill: next orb grows one', core ? 1 : 0);
  const idle = me.scd <= 0;
  set('boost', 'Wing Boost (E)', !core ? 'needs a core' : me.boost > 0 ? `boosting ${secs(me.boost)} s` : idle ? 'ready' : `cooldown ${secs(me.scd)} s`, !core ? 0 : idle ? 1 : 1 - me.scd / BOOST_CD);
  const ready = me.mcd <= 0;
  set('missile', `x${st.missiles}/${MAX_MISSILES}`, ready ? `ready, range ${WEAPONS.missile.range}` : `${secs(me.mcd)} s`, ready ? 1 : 1 - me.mcd / MISSILE_CD);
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
  $('hud').textContent = me.alive
    ? `HP ${Math.ceil(me.body[0].hp)}/${me.body[0].max}   Level ${me.level}   Shards ${me.frags}\nDamage x${damageMult(me).toFixed(2)}   Size x${scaleOf(me).toFixed(2)}   Length ${me.body.length}`
    : 'Dead';
  weaponBar(me);
  raf = requestAnimationFrame(frame);
}

$('btn-practice').addEventListener('click', () => startPractice());
document.querySelectorAll('.btn-bots').forEach((el) => el.addEventListener('click', () => startPractice(el.dataset.level)));
$('btn-respawn').addEventListener('click', spawnMe);
$('btn-menu').addEventListener('click', leave);
$('btn-leave').addEventListener('click', leave);
window.addEventListener('resize', () => resize(canvas));
loadLooks();                     // fetch the sprite manifest; the pickers fill when Settings opens

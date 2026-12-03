import { createState, addDragon, step, startZone, startObjective, inZone, capOf, ranking, ROUND_PAUSE, ZONE_PHASES, FRAGS_PER_LEVEL, MAX_FRAGS, POINT_TICKS, scaleOf, damageMult, statsOf, hasCore, SKILL_CD, MAX_GUNS, MAX_MISSILES, MAX_RAPID, MAX_MINES, MISSILE_CD, BOOST_TICKS, BOOST_MULT, REPAIR_HP, REPAIR_TICKS, BREATH_TICKS, BREATH_RANGE, BREATH_DPS, BURN_DPS, BURN_TICKS, EMP_RADIUS, EMP_TICKS, MINE_DMG, TICK_MS, WEAPONS, CROWN_TICKS, safeInLair, wyrmOf, setTeams, TEAMS, teamKills, TEAM_GOAL } from './shared/sim.js';
import { newBot, botInput, BOT_NAMES, BOT_COLORS } from './shared/bot.js';
import { pickMap, mapOf } from './shared/map.js';
import { topUp } from './shared/loot.js';
import { loadSettings, saveSettings } from './settings.js';
import { createInput } from './input.js';
import { draw, resize, setFollow, emoteEvents, toWorld, drawLookPreview, drawThumb, onSpriteLoad, getQuality, setQuality, setUltra } from './render.js';
import { loadLooks, itemsOf, cleanLook, randomLook } from './looks.js';
import { addEvents, clearFx } from './effects.js';
import { connect, createBuffer, serverUrl } from './net.js';
import { TOUCH, attachTouch, applyControls, editControls } from './touch.js';
import { initSound, setMuted } from './sound.js';
import { startMusic, stopMusic, setIntensity } from './music.js';
import { track, onProgress, levelInfo, dailies, isUnlocked, unlockLevel, keepOwned, roundXp, resetRoundXp } from './progress.js';
import { initHype, hypeEvents, shout, clearHype } from './hype.js';
import { predict, noteInput, notePing, resetPredict } from './predict.js';

let ME = 'me';
const LEVEL_IDS = ['easy', 'medium', 'hard'];
const BOTS_PER_LEVEL = 4;
const BOT_RESPAWN = 100;
const $ = (id) => document.getElementById(id);
const put = (el, key, v) => {
  if (el[`_${key}`] === v) return;
  el[`_${key}`] = v;
  if (key === 'text') el.textContent = v;
  else if (key.startsWith('--')) el.style.setProperty(key, v);
  else el.style[key] = v;
};
const sec = (ticks) => +(ticks * TICK_MS / 1000).toFixed(1);
const SKILL_UI = {
  boost:  { name: 'Wing Boost',     color: '#b98cff', tip: `${sec(BOOST_TICKS)} s of x${BOOST_MULT} speed, a dash and a way out of a wall (ignores the wall slow)` },
  repair: { name: 'Repair Nanites', color: '#7dffb2', tip: `heals the head ${REPAIR_HP} HP over ${sec(REPAIR_TICKS)} s (nothing else heals)` },
  breath: { name: 'Fire Breath',    color: '#ff9a3c', tip: `a ${sec(BREATH_TICKS)} s flame cone along your aim, range ${BREATH_RANGE}, ${BREATH_DPS} damage/s to the first block it touches, and it sets the target on fire (${BURN_DPS} damage/s for ${sec(BURN_TICKS)} s)` },
  emp:    { name: 'EMP Pulse',      color: '#6fd8ff', tip: `enemies within ${EMP_RADIUS} units lose their head shield and their skills for about ${sec(EMP_TICKS)} s` },
  mines:  { name: 'Tail Mines',     color: '#ff5a4a', tip: `drops a mine on your tail: ${MINE_DMG} damage to the first enemy block that touches it (up to ${MAX_MINES} mines, you are immune)` },
};
const screens = { menu: $('menu'), lobby: $('lobby'), game: $('game') };
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const settings = loadSettings();
const input = createInput(() => !screens.game.hidden);

let state, last, acc, raf;
let killCam = null, pendingEmote = null, spec = null, pinger = 0;
const PING_MS = 2000;
const KILLCAM_MS = 2800;
const CAUSE = { basic: 'guns', missile: 'missiles', auto: 'tail guns', breath: 'fire breath', burn: 'burns', mine: 'a mine', bump: 'a body slam' };
const camOn = (now) => !!killCam && now < killCam.until;
let bots = [];

function show(name) {
  for (const [key, el] of Object.entries(screens)) el.hidden = key !== name;
}

keepOwned(settings);
const myLook = () => Object.fromEntries(Object.entries(cleanLook(settings)).map(([k, id]) => [k, isUnlocked(k, id) ? id : cleanLook({})[k]]));
let lookTab = 'skin';
const preview = () => drawLookPreview($('look-preview'), myLook(), settings.color);
const drawTiles = () => { for (const c of $('look-grid').querySelectorAll('canvas')) drawThumb(c, lookTab, c.dataset.id, settings.color); };
onSpriteLoad(() => { preview(); drawTiles(); });

function lookGrid() {
  const look = myLook(), dpr = Math.min(devicePixelRatio || 1, 2);
  for (const t of $('look-tabs').children) t.setAttribute('aria-selected', t.dataset.kind === lookTab);
  $('look-grid').replaceChildren(...itemsOf(lookTab).map((item) => {
    const open = isUnlocked(lookTab, item.id), lv = unlockLevel(lookTab, item.id);
    const tile = Object.assign(document.createElement('button'), { className: open ? 'tile' : 'tile locked', title: open ? item.name : `${item.name}: unlocks at account level ${lv}` });
    const c = Object.assign(document.createElement('canvas'), { width: 108 * dpr, height: 60 * dpr });
    c.dataset.id = item.id;
    tile.setAttribute('aria-pressed', item.id === look[lookTab]);
    tile.append(c, Object.assign(document.createElement('span'), { textContent: item.name.replace(' (default)', '') }));
    if (!open) tile.append(Object.assign(document.createElement('em'), { textContent: `Lv ${lv}` }));
    tile.addEventListener('click', () => {
      if (!isUnlocked(lookTab, item.id)) return;
      settings[lookTab] = item.id;
      saveSettings(settings);
      for (const t of $('look-grid').children) t.setAttribute('aria-pressed', t === tile);
      preview();
    });
    return tile;
  }));
  drawTiles();
}
for (const t of $('look-tabs').children) t.addEventListener('click', () => { lookTab = t.dataset.kind; lookGrid(); });
$('set-name').value = settings.name;
$('set-color').value = settings.color;
$('set-glow').checked = settings.glow;
$('set-predict').checked = settings.predict;
$('set-name').addEventListener('input', (e) => {
  settings.name = e.target.value.trim().slice(0, 12) || 'Player';
  saveSettings(settings);
});
$('set-color').addEventListener('input', (e) => { settings.color = e.target.value; saveSettings(settings); preview(); drawTiles(); });
$('set-glow').addEventListener('change', (e) => { settings.glow = e.target.checked; saveSettings(settings); });
$('set-predict').addEventListener('change', (e) => { settings.predict = e.target.checked; saveSettings(settings); });
$('set-gfx').value = settings.gfx;
$('set-gfx').addEventListener('change', (e) => { settings.gfx = e.target.value; saveSettings(settings); });
const ctlLabels = () => {
  $('set-ctl-op').value = Math.round(settings.ctlOpacity * 100);
  $('out-ctl-op').textContent = `${Math.round(settings.ctlOpacity * 100)}%`;
  $('set-ctl-size').value = Math.round(settings.ctlSize * 100);
  $('out-ctl-size').textContent = `${Math.round(settings.ctlSize * 100)}%`;
};
ctlLabels();
$('set-ctl-op').addEventListener('input', (e) => { settings.ctlOpacity = Number(e.target.value) / 100; saveSettings(settings); ctlLabels(); applyControls(settings); });
$('set-ctl-size').addEventListener('input', (e) => { settings.ctlSize = Number(e.target.value) / 100; saveSettings(settings); ctlLabels(); applyControls(settings); });
$('btn-layout').addEventListener('click', () => {
  show('game');
  editControls(true, (key, pos) => { settings.ctlPos = { ...settings.ctlPos, [key]: pos }; saveSettings(settings); applyControls(settings); });
});
$('lay-reset').addEventListener('click', () => { settings.ctlPos = {}; saveSettings(settings); applyControls(settings); });
$('lay-done').addEventListener('click', () => { editControls(false); show('menu'); });

const GFX = { low: 0, medium: 1, high: 2, ultra: 2 };
function applyGfx() {
  setUltra(settings.gfx === 'ultra');
  if (settings.gfx in GFX) setQuality(canvas, GFX[settings.gfx]);
  else qMax = 2;
  resize(canvas);
}

function profileCard() {
  const { level, into, need } = levelInfo();
  $('prof-lvl').textContent = level;
  $('prof-fill').style.width = `${Math.round((100 * into) / need)}%`;
  $('prof-xp').textContent = `${into} / ${need} XP`;
  $('prof-daily').replaceChildren(...dailies().map((d) => {
    const li = document.createElement('li');
    li.className = d.done ? 'done' : '';
    li.append(Object.assign(document.createElement('span'), { textContent: d.text }), Object.assign(document.createElement('b'), { textContent: d.done ? 'done' : `${d.n}/${d.goal}` }));
    return li;
  }));
}

let xpSum = 0, xpTimer = 0;
onProgress((m) => {
  if (screens.game.hidden) return;
  if (m.t === 'xp') {
    xpSum += m.n;
    const el = $('xp-toast');
    el.textContent = `+${xpSum} XP`;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    clearTimeout(xpTimer);
    xpTimer = setTimeout(() => { xpSum = 0; }, 1200);
  } else if (m.t === 'level') shout(`ACCOUNT LEVEL ${m.level}`, m.unlocks.length ? `Unlocked: ${m.unlocks.join(', ')}` : 'keep going', 'blue', 'unlock');
  else if (m.t === 'daily') shout('CHALLENGE DONE', `${m.text}: +300 XP`, 'gold', 'unlock');
});
initHype($('callouts'));
const feedNote = (text, color) => feedLine([name(text, color)], 'kill note');
function onEvents(events) {
  track(events, ME);
  addEvents(events);
  emoteEvents(events);
  events.forEach(feedEvent);
  hypeEvents(events, ME, feedNote);
}

function spawnMe() {
  addDragon(state, ME, settings.name, settings.color, myLook());
  input.reset();
  killCam = null;
  $('killcam').hidden = true;
  $('dead').hidden = true;
}

function spawnBot(b, i) {
  b.look ??= randomLook();
  const d = addDragon(state, b.id, BOT_NAMES[i], BOT_COLORS[i], b.look);
  if (!d) return;
  d.bot = b.level;
  b.wait = 0;
}

function startPractice() {
  ME = 'me';
  const want = new URLSearchParams(location.search).get('map'), m = want ? mapOf(want) : pickMap();
  state = createState(m.w, m.h, m.walls, m.id);
  const wy = new URLSearchParams(location.search).get('wyrm');
  if (wy !== null) state.wyrm = Number(wy);
  const teams = $('practice-mode').value === 'teams';
  if (teams) setTeams(state);
  startZone(state);
  startObjective(state);
  resetRoundXp();
  clearHype();
  bots = LEVEL_IDS.flatMap((level) => Array(BOTS_PER_LEVEL).fill(level)).slice(teams ? 1 : 0).map((level, i) => ({ id: `bot${i}`, ai: newBot(level), level, wait: 0 }));
  clearFx();
  hideRound();
  $('feed').replaceChildren();
  standingKey = '';
  show('game');
  applyGfx();
  spawnMe();
  bots.forEach(spawnBot);
  if (settings.music) startMusic();
  last = performance.now();
  acc = 0;
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
}

function leave() {
  hideRound();
  clearHype();
  profileCard();
  stopMusic();
  if (conn) return closeRoom();
  input.reset();
  cancelAnimationFrame(raf);
  show('menu');
}

const TOUCH_REACH = 10;
function aimInput(me) {
  if (TOUCH) {
    const t = input.touchAim(), head = me.body[0];
    if (!t) return { aim: me.angle };
    const a = t.x === undefined ? me.angle : Math.atan2(t.y, t.x);
    return { aimX: head.x + Math.cos(a) * TOUCH_REACH, aimY: head.y + Math.sin(a) * TOUCH_REACH, aim: a };
  }
  const m = input.mouse();
  if (!m) return {};
  const w = toWorld(m.x, m.y), head = me.body[0];
  return { aimX: w.x, aimY: w.y, aim: Math.hypot(w.x - head.x, w.y - head.y) < 0.2 ? undefined : Math.atan2(w.y - head.y, w.x - head.x) };
}

function tick() {
  if (!state.dragons[ME]) { spawnMe(); if (!state.dragons[ME]) return; }
  topUp(state);
  const inputs = state.dragons[ME]?.alive ? { [ME]: { angle: input.angle(), ...aimInput(state.dragons[ME]), fire: input.firing(), cast: input.casting(), skill: input.skilling(), emote: pendingEmote } } : {};
  pendingEmote = null;
  bots.forEach((b, i) => {
    const d = state.dragons[b.id];
    if (!d || (!d.alive && ++b.wait > BOT_RESPAWN)) spawnBot(b, i);
    if (state.dragons[b.id]?.alive) inputs[b.id] = botInput(state, b.id, b.ai);
  });
  step(state, inputs);
  onEvents(state.events);
}

const FEED_MAX = 5;
function feedLine(parts, cls) {
  const feed = $('feed'), line = document.createElement('div');
  line.append(...parts);
  line.className = cls;
  line.addEventListener('animationend', () => line.remove());
  feed.append(line);
  while (feed.children.length > FEED_MAX) feed.firstChild.remove();
}
const feedIcon = (n) => Object.assign(document.createElement('img'), { src: `assets/icons/${n}.svg`, alt: '', className: 'feed-icon' });
const name = (text, color) => Object.assign(document.createElement('b'), { textContent: text, style: `color:${color}` });
function feedEvent(e) {
  if (e.t === 'kill' && e.vid === ME) startKillCam(e);
  if (e.t === 'kill') feedLine(e.k ? [name(e.k, e.kc), feedIcon('gun'), name(e.v, e.vc)] : [feedIcon('core'), name(e.v, e.vc), ' crashed'], e.kid === ME || e.vid === ME ? 'kill mine' : 'kill');
  else if (e.t === 'capture') feedLine([name(e.k, e.c), ` captured the point${e.skill ? ` and got ${SKILL_UI[e.skill].name}` : ''}`], e.id === ME ? 'kill mine' : 'kill');
  else if (e.t === 'round') showRound(e);
  else if (e.t === 'zone') { if (e.reset) { hideRound(); resetRoundXp(); } feedLine([e.reset ? 'New round: the zone is back' : 'The zone is closing'], 'kill note'); }
  else if (e.t === 'point') feedLine(['The control point moved'], 'kill note');
}

function startKillCam(e) {
  killCam = { until: performance.now() + KILLCAM_MS };
  setFollow(e.kid ?? null);
  const how = CAUSE[e.w];
  const top = e.k ? ['Killed by ', name(e.k, e.kc)] : [e.w === 'storm' ? 'The storm got you' : e.w === 'wall' ? 'You crashed into a wall' : 'You died'];
  const el = $('killcam'), sub = document.createElement('small');
  el.replaceChildren(...top, sub);
  sub.textContent = e.k ? [how && `with ${how}`, e.kl && `length ${e.kl}`, Number.isFinite(e.kv) && `level ${e.kv}`].filter(Boolean).join('  ·  ') : 'watch the storm ring and the walls';
  el.hidden = false;
}

const watchable = () => ranking(state).map((r) => r.d).filter((d) => d.alive && d.id !== ME && d.body.length);
function spectate(me, now) {
  if (me.alive || camOn(now)) { if (spec) { spec = null; setFollow(null); } return; }
  const list = watchable();
  if (!list.some((d) => d.id === spec)) spec = list[0]?.id ?? null;
  setFollow(spec);
  const d = spec && state.dragons[spec];
  put($('spec-name'), 'text', d ? d.name : 'nobody');
  put($('spec-name'), 'color', d ? d.color : '');
}
function nextSpec() {
  const list = watchable();
  if (!list.length) return;
  spec = list[(list.findIndex((d) => d.id === spec) + 1) % list.length].id;
}

function sendEmote(i) {
  if (conn) conn.send({ t: 'emote', i });
  else pendingEmote = i;
}

let roundTimer = 0;
function hideRound() { clearTimeout(roundTimer); $('round').hidden = true; }
function showRound(e) {
  const mine = e.win === ME, top = e.board[0];
  $('round-title').textContent = `Round ${e.n} over`;
  const myTeam = e.wins?.includes(ME);
  $('round-win').textContent = e.team !== undefined ? `${TEAMS[e.team].name} TEAM WINS ${e.tk[e.team]} - ${e.tk[1 - e.team]}${myTeam ? ': your team!' : ''}` : !top ? 'Nobody was left' : e.crown ? (mine ? 'You took the crown!' : `${top.n} took the crown`) : mine ? 'You win!' : `${top.n} wins`;
  $('round-board').replaceChildren(...e.board.map((r, i) => {
    const li = document.createElement('li'), who = Object.assign(document.createElement('span'), { textContent: `${i + 1}. ${r.n}`, style: `color:${r.c}` });
    li.className = r.id === ME ? 'me' : '';
    li.append(who, Object.assign(document.createElement('span'), { textContent: `${r.cr ? `crown ${r.cr} s  ·  ` : ''}${r.k} / ${r.d}` }));
    return li;
  }));
  const place = e.board.findIndex((r) => r.id === ME);
  $('round-me').textContent = place < 0 ? '' : `Your place: #${place + 1}`;
  const st = e.st?.[ME];
  $('round-stats').textContent = st ? `Damage ${st[0]}  ·  Longest ${st[1]}  ·  Blocks cut ${st[2]}${st[3] ? `  ·  Boss damage ${st[3]}` : ''}${st[4] ? `  ·  Crown ${st[4]} s` : ''}` : '';
  $('round-awards').replaceChildren(...(e.aw ?? []).map((a) => {
    const li = document.createElement('li');
    li.className = a.id === ME ? 'me' : '';
    li.append(`${a.a}: `, name(a.n, a.c), ` ${a.v}`);
    return li;
  }));
  const lv = levelInfo();
  $('round-xp').textContent = `+${roundXp()} XP this round  ·  Account level ${lv.level} (${lv.into}/${lv.need})`;
  $('round-next').textContent = `Next round in ${Math.round((ROUND_PAUSE * TICK_MS) / 1000)} s: everybody starts again at level 0`;
  $('round').hidden = false;
  clearTimeout(roundTimer);
  roundTimer = setTimeout(hideRound, ROUND_PAUSE * TICK_MS + 1500);
}

let standingKey = '';
const STANDING_ROWS = TOUCH ? 3 : 8;
function standing() {
  const rows = ranking(state).map((r) => ({ id: r.d.id, d: r.d, kills: r.kills, deaths: r.deaths }));
  const key = JSON.stringify(rows.map((r) => [r.id, r.kills, r.deaths, r.d.alive, r.d.team]));
  if (key === standingKey) return;
  standingKey = key;
  const el = $('standing'), top = rows.slice(0, STANDING_ROWS), mine = rows.find((r) => r.id === ME);
  el.hidden = rows.length < 2;
  const tk = state.teams && teamKills(state), head = tk ? [Object.assign(document.createElement('div'), { className: 'teams' })] : [];
  if (tk) head[0].append(...TEAMS.map((t, i) => Object.assign(document.createElement('span'), { textContent: `${t.name} ${tk[i]}/${TEAM_GOAL}`, style: `color:${t.color}` })));
  el.replaceChildren(...head, ...(!mine || top.includes(mine) ? top : [...top.slice(0, STANDING_ROWS - 1), mine]).map((r) => {
    const row = document.createElement('div');
    const label = Object.assign(document.createElement('span'), { textContent: `${rows.indexOf(r) + 1}. ${r.d.name}`, style: `color:${r.d.team !== undefined ? TEAMS[r.d.team].color : r.d.color}` });
    const kd = Object.assign(document.createElement('span'), { textContent: `${r.kills} / ${r.deaths}` });
    row.className = `${r.id === ME ? 'me ' : ''}${r.d.alive ? '' : 'out'}`;
    row.append(label, kd);
    return row;
  }));
}

function weaponBar(me) {
  const set = (id, value, sub, fill) => {
    const el = $(`w-${id}`);
    put(el.querySelector('b'), 'text', value);
    put(el.querySelector('small'), 'text', sub);
    put(el, '--fill', `${Math.round(fill * 100)}%`);
  };
  const st = statsOf(me), secs = (ticks) => (ticks * TICK_MS / 1000).toFixed(1);
  set('gun', `${st.guns}/${MAX_GUNS}`, `barrels, range ${WEAPONS.basic.range}${st.autos ? `, +${st.autos} auto tail` : ''}`, st.guns / MAX_GUNS);
  set('rapid', `+${st.rapid * 10}%`, 'fire rate', st.rapid / MAX_RAPID);
  const regen = st.shieldMax > 0 && me.shield < st.shieldMax;
  set('shield', `${Math.ceil(me.shield)}/${st.shieldMax}`, !st.shieldMax ? 'no shield block' : me.sdelay > 0 && regen ? `head, refills in ${secs(me.sdelay)} s` : regen ? 'head, refilling' : 'head shield', st.shieldMax ? me.shield / st.shieldMax : 0);
  const core = hasCore(me);
  set('core', core ? 'online' : 'no core', core ? 'powers shield refill + skill' : 'no skill, no refill: next orb grows one', core ? 1 : 0);
  const ui = SKILL_UI[me.equip], slot = $('w-skill'), idle = me.scd <= 0, key = me.equip ?? '';
  if (slot.dataset.skill !== key) {
    slot.dataset.skill = key;
    slot.title = ui ? `${ui.name} (E): ${ui.tip}. ${sec(SKILL_CD[me.equip])} s cooldown. Needs a core. Capture the point again for a different one` : 'No skill yet: capture the control point to get a random skill (E)';
    slot.querySelector('img').src = `assets/icons/${me.equip ?? 'core'}.svg`;
    slot.style.setProperty('--c', ui ? ui.color : '#6b7388');
  }
  const run = me.boost > 0 ? ['boosting', me.boost] : me.breath > 0 ? ['breathing', me.breath] : me.heal > 0 ? ['repairing', me.heal] : null;
  const out = me.equip === 'mines' ? `, ${state.mines.filter((m) => m.owner === ME).length}/${MAX_MINES} out` : '';
  if (!ui) set('skill', 'No skill', 'capture the point for one', 0);
  else set('skill', `${ui.name} (E)`, !core ? 'needs a core' : me.emp > 0 ? `EMP ${secs(me.emp)} s` : run ? `${run[0]} ${secs(run[1])} s` : idle ? `ready${out}` : `cooldown ${secs(me.scd)} s${out}`, !core || me.emp > 0 ? 0 : idle ? 1 : 1 - me.scd / SKILL_CD[me.equip]);
  const ready = me.mcd <= 0;
  set('missile', `x${st.missiles}/${MAX_MISSILES}`, ready ? `ready, range ${WEAPONS.missile.range}` : `${secs(me.mcd)} s`, ready ? 1 : 1 - me.mcd / MISSILE_CD);
}

const mmss = (ticks) => { const s = Math.ceil(ticks * TICK_MS / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function zoneBar(me) {
  const z = state.zone, pt = state.point, parts = [];
  if (z) {
    const n = `${Math.min(z.phase + 1, ZONE_PHASES.length)}/${ZONE_PHASES.length}`;
    parts.push(z.stage === 'wait' ? `Zone ${n}: closes in ${mmss(z.t)}` : z.stage === 'shrink' ? `Zone ${n}: CLOSING ${mmss(z.t)}, storm ${z.dps}/s` : z.stage === 'hold' ? `Final circle, ends in ${mmss(z.t)}` : `Round over, next round in ${mmss(z.t)}`);
  }
  const crownSec = (id) => Math.floor(((pt?.ct?.[id] ?? 0) * TICK_MS) / 1000), crownMax = Math.round((CROWN_TICKS * TICK_MS) / 1000);
  if (pt?.crown) {
    const lead = Object.keys(pt.ct ?? {}).filter((id) => state.dragons[id]).sort((a, b) => pt.ct[b] - pt.ct[a])[0];
    parts.push(`CROWN: ${pt.owner ? `${pt.owner === ME ? 'you are' : `${state.dragons[pt.owner]?.name ?? '?'}`} holding${pt.n > 1 ? ' (under attack)' : ''}` : 'free'}  ·  you ${crownSec(ME)}/${crownMax} s${lead && lead !== ME ? `  ·  ${state.dragons[lead].name} ${crownSec(lead)}/${crownMax} s` : ''}`);
  } else if (pt) parts.push(pt.wait > 0 ? 'Point: captured, moving soon' : `Point: ${pt.owner ? `${state.dragons[pt.owner]?.name ?? '?'} ${Math.round((100 * pt.p) / POINT_TICKS)}%` : 'free'}${pt.n > 1 ? ' (contested)' : ''}`);
  $('zone').hidden = !parts.length;
  put($('zone'), 'text', parts.join('   |   '));
  const storm = me.alive && !inZone(state, me.body[0].x, me.body[0].y) && !safeInLair(state, me.body[0].x, me.body[0].y) && !!z?.dps;
  $('game').classList.toggle('in-storm', storm);
  setIntensity(!z || z.stage === 'over' ? 1 : z.phase === 0 && z.stage === 'wait' ? 0 : storm || z.phase >= 3 || state.boss?.live ? 2 : 1);
  const b = state.boss, bar = $('boss-bar');
  if (bar.hidden !== !b?.live) bar.hidden = !b?.live;
  if (b?.live) { put($('boss-fill'), 'width', `${Math.round((100 * b.hp) / b.max)}%`); $('boss-name').textContent = wyrmOf(b.v).name; put($('boss-fill'), 'background', wyrmOf(b.v).color); }
}

let ftAvg = 16.7, lastFrame = 0, qClock = 0, qMax = TOUCH ? 2 : 2;
function adaptQuality(now) {
  if (settings.gfx !== 'auto') return;
  const dt = now - lastFrame;
  lastFrame = now;
  if (dt <= 0 || dt > 250) return;
  ftAvg += (dt - ftAvg) * 0.05;
  qClock += dt;
  const q = getQuality();
  if (qClock > 2000 && ftAvg > 21 && q > 0) { qMax = q - 1; setQuality(canvas, q - 1); qClock = 0; ftAvg = 16.7; }
  else if (qClock > 8000 && ftAvg < 17.5 && q < qMax) { setQuality(canvas, q + 1); qClock = 0; }
  else if (qClock > 8000) qClock = 0;
}

let lastDrawn = 0;
function frame(now) {
  if (TOUCH && settings.gfx !== 'ultra' && now - lastDrawn < 14) { raf = requestAnimationFrame(frame); return; }
  lastDrawn = now;
  adaptQuality(now);
  let alpha;
  if (conn) {
    const f = buf.frame(now);
    noteInput(now, input.angle());
    if (f) { state = f.state; alpha = f.alpha; if (settings.predict) predict(state, ME, f.last, f.now, now); }
  } else {
    acc += Math.min(now - last, 250);
    last = now;
    while (acc >= TICK_MS) { tick(); acc -= TICK_MS; }
    alpha = acc / TICK_MS;
  }
  const me = state?.dragons[ME];
  if (!me) { $('hud-stats').textContent = 'Joining...'; raf = requestAnimationFrame(frame); return; }
  draw(ctx, canvas, state, ME, alpha, settings.glow, input.mouse());
  if (me.alive) track([], ME, me.level);
  if (conn) sendInput(false, now);
  $('dead').hidden = me.alive || camOn(now);
  if (killCam && !camOn(now)) { killCam = null; $('killcam').hidden = true; }
  spectate(me, now);
  hud(me);
  weaponBar(me);
  zoneBar(me);
  standing();
  raf = requestAnimationFrame(frame);
}

function hud(me) {
  const bar = (id, frac, color) => { const el = $(id); put(el, 'width', `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`); if (color) put(el, 'background', color); };
  const head = me.alive ? me.body[0] : null, st = me.alive ? statsOf(me) : null, hp = head ? Math.max(0, head.hp) : 0;
  const hpFrac = head ? hp / head.max : 0;
  put($('hud-lvl'), 'text', String(me.level ?? 0));
  bar('hud-hp-fill', hpFrac, hpFrac > 0.5 ? '#5be08a' : hpFrac > 0.25 ? '#ffd24a' : '#ff5a4a');
  put($('hud-hp'), 'text', head ? `${Math.ceil(hp)} / ${head.max}` : 'DOWN');
  $('hud-sh-bar').hidden = !st?.shieldMax;
  if (st?.shieldMax) { bar('hud-sh-fill', me.shield / st.shieldMax); put($('hud-sh'), 'text', `${Math.ceil(me.shield)} / ${st.shieldMax}`); }
  const frags = me.frags ?? 0;
  bar('hud-xp-fill', frags >= MAX_FRAGS ? 1 : (frags % FRAGS_PER_LEVEL) / FRAGS_PER_LEVEL);
  const storm = me.alive && state.zone?.dps && !inZone(state, head.x, head.y) && !safeInLair(state, head.x, head.y);
  const flags = me.alive ? [me.burn > 0 && 'BURNING', me.emp > 0 && 'EMP', storm && `STORM -${state.zone.dps}/s`].filter(Boolean) : [];
  put($('hud-stats'), 'text', TOUCH ? flags.join(' · ') : me.alive
    ? [`DMG x${damageMult(me).toFixed(2)}`, `SIZE x${scaleOf(me).toFixed(2)}`, `LEN ${me.body.length}`, TOUCH ? '' : `CAP ${capOf('gun', me.level)}/${capOf('rapid', me.level)}/${capOf('missile', me.level)}/${capOf('shield', me.level)}`, ...flags].filter(Boolean).join('  ·  ')
    : 'Dead');
  $('hud').classList.toggle('alert', flags.length > 0);
}

let conn = null;
let sender = 0;
const WS_URL = serverUrl();
const buf = createBuffer(onEvents);
const netMsg = (text) => { $('net-msg').textContent = text; };
const profile = () => ({ name: settings.name, color: settings.color, look: myLook() });

function openRoom(first) {
  if (conn) return;
  netMsg('Connecting... a free server can need up to a minute to wake up');
  conn = connect(WS_URL, {
    open() { netMsg(''); conn.send(first); },
    waiting(n) { netMsg(`Waking the server... (try ${n + 1})`); },
    message: onNet,
    close(wasOpen) { closeRoom(wasOpen ? 'Lost the connection to the server. Press Play Online to join again.' : `Could not reach the server at ${WS_URL}. Check SERVER_URL in public/config.js against your Render address.`); },
  });
}

function closeRoom(msg = '') {
  hideRound();
  clearHype();
  profileCard();
  stopMusic();
  conn?.close();
  conn = null;
  clearInterval(sender);
  clearInterval(pinger);
  cancelAnimationFrame(raf);
  input.reset();
  show('menu');
  netMsg(msg);
}

function onNet(m) {
  if (m.t === 'joined') ME = m.id;
  else if (m.t === 'lobby') { buf.setRoster(m.players); lobbyScreen(m); }
  else if (m.t === 'start') startOnline(m);
  else if (m.t === 's') buf.push(m);
  else if (m.t === 'pong') notePing(m.at, performance.now());
  else if (m.t === 'error') closeRoom(m.msg);
}

function lobbyScreen(m) {
  if (m.started) return;
  const link = `${location.origin}${location.pathname}?room=${m.room}`, host = m.host === ME;
  $('lobby-code').textContent = m.room;
  $('lobby-link').value = link;
  $('lobby-players').replaceChildren(...m.players.map((p) => {
    const li = document.createElement('li'), dot = document.createElement('i'), who = document.createElement('span');
    dot.style.background = p.color;
    who.textContent = p.name + (p.id === m.host ? '  (host)' : '') + (p.id === ME ? '  (you)' : '');
    li.append(dot, who);
    return li;
  }));
  $('btn-start').hidden = !host;
  $('lobby-mode-row').hidden = !host;
  $('lobby-note').textContent = host ? (m.players.length < 2 ? 'Send the link to your friends, then press Start.' : 'Everybody in? Press Start.') : 'Waiting for the host to start...';
  show('lobby');
}

function startOnline(m) {
  buf.reset(m.pa);
  resetRoundXp();
  clearHype();
  state = undefined;
  standingKey = '';
  clearFx();
  hideRound();
  $('feed').replaceChildren();
  $('dead').hidden = true;
  show('game');
  applyGfx();
  input.reset();
  clearInterval(sender);
  sender = setInterval(sendInput, TICK_MS);
  clearInterval(pinger);
  resetPredict();
  pinger = setInterval(() => conn?.send({ t: 'ping', at: performance.now() }), PING_MS);
  conn?.send({ t: 'ping', at: performance.now() });
  if (settings.music) startMusic();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
}

const r2 = (n) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : undefined);
let lastSent = '', lastSentAt = 0;
function sendInput(force = true, now = performance.now()) {
  const me = state?.dragons[ME], a = me?.alive && me.body.length ? aimInput(me) : {};
  const msg = JSON.stringify({ t: 'input', angle: r2(input.angle()), aim: r2(a.aim), aimX: r2(a.aimX), aimY: r2(a.aimY), fire: input.firing(), cast: input.casting(), skill: input.skilling() });
  if (!force && (msg === lastSent || now - lastSentAt < 16)) return;
  lastSent = msg;
  lastSentAt = now;
  conn?.sendRaw(msg);
}

const code = () => $('join-code').value.trim().toUpperCase();
const joinReady = () => { $('btn-join').disabled = !WS_URL || code().length !== 6; };
$('btn-hotpot').disabled = $('btn-tdm').disabled = $('btn-create').disabled = $('join-code').disabled = !WS_URL;
$('btn-hotpot').title = $('btn-create').title = $('btn-join').title = WS_URL ? '' : 'No server address: set SERVER_URL in public/config.js';
$('join-code').addEventListener('input', () => { $('join-code').value = code(); joinReady(); });
$('join-code').value = (new URLSearchParams(location.search).get('room') ?? '').slice(0, 6).toUpperCase();
joinReady();
$('btn-hotpot').addEventListener('click', () => openRoom({ t: 'hotpot', ...profile() }));
$('btn-tdm').addEventListener('click', () => openRoom({ t: 'hotpot', mode: 'teams', ...profile() }));
$('btn-create').addEventListener('click', () => openRoom({ t: 'create', ...profile() }));
$('btn-join').addEventListener('click', () => openRoom({ t: 'join', room: code(), ...profile() }));
$('btn-start').addEventListener('click', () => conn?.send({ t: 'start', mode: $('lobby-mode').value }));
$('btn-lobby-leave').addEventListener('click', () => closeRoom());
const btnCopyLabel = TOUCH && navigator.share ? 'Share link' : 'Copy link';
$('btn-copy').textContent = btnCopyLabel;
$('btn-copy').addEventListener('click', async () => {
  try {
    if (TOUCH && navigator.share) await navigator.share({ title: 'Dragoon', text: 'Join my Dragoon room', url: $('lobby-link').value });
    else { await navigator.clipboard.writeText($('lobby-link').value); $('btn-copy').textContent = 'Copied'; }
  } catch { $('lobby-link').select(); }
  setTimeout(() => { $('btn-copy').textContent = btnCopyLabel; }, 1500);
});
if (WS_URL) fetch(WS_URL.replace(/^ws/, 'http') + '/health', { mode: 'no-cors' }).catch(() => {});

function goFullscreen() {
  if (!TOUCH || document.fullscreenElement) return;
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}
attachTouch($('game'), input);
applyControls(settings);
for (const id of ['btn-practice', 'btn-hotpot', 'btn-tdm', 'btn-create', 'btn-join']) $(id).addEventListener('click', () => { goFullscreen(); initSound(settings.sound); });
const muteLabel = () => {
  $('btn-mute').textContent = 'SFX';
  $('btn-mute').classList.toggle('off', !settings.sound);
  $('btn-music').textContent = 'Music';
  $('btn-music').classList.toggle('off', !settings.music);
};
const toggleMusic = () => { settings.music = !settings.music; saveSettings(settings); initSound(settings.sound); if (settings.music && !screens.game.hidden) startMusic(); else stopMusic(); muteLabel(); };
$('btn-music').addEventListener('click', toggleMusic);
const toggleSound = () => { settings.sound = !settings.sound; saveSettings(settings); initSound(settings.sound); setMuted(!settings.sound); muteLabel(); };
$('btn-mute').addEventListener('click', toggleSound);
window.addEventListener('keydown', (e) => {
  if (screens.game.hidden || e.target.tagName === 'INPUT') return;
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'KeyN') toggleMusic();
  const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
  if (n >= 0) sendEmote(n);
});
muteLabel();
$('btn-practice').addEventListener('click', startPractice);
for (const b of document.querySelectorAll('#emotes button[data-e]')) b.addEventListener('click', (ev) => { ev.currentTarget.blur(); if (!document.body.classList.contains('edit-controls')) sendEmote(Number(b.dataset.e)); });
$('btn-spec').addEventListener('click', nextSpec);
$('btn-respawn').addEventListener('click', () => (conn ? conn.send({ t: 'respawn' }) : spawnMe()));
$('btn-menu').addEventListener('click', leave);
$('btn-leave').addEventListener('click', leave);
window.addEventListener('resize', () => resize(canvas));
loadLooks().then(() => { preview(); lookGrid(); });
profileCard();
preview();

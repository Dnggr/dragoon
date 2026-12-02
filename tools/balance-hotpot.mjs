import { createState, addDragon, startZone, startObjective, step, ranking } from '../public/shared/sim.js';
import { MAP } from '../public/shared/map.js';
import { topUp } from '../public/shared/loot.js';
import { newBot, botInput, botSkill, BOT_NAMES, BOT_COLORS } from '../public/shared/bot.js';

const HUMANS = Number(process.env.HUMANS) || 1;
const STAND_IN = process.env.LEVEL || 'hard';
const ROUNDS = Number(process.env.ROUNDS) || 10;
const POT = 8;
const BOT_LEVEL = ['easy', 'medium', 'hard'];
const RESPAWN = 100;

const stats = {};
const row = (k) => (stats[k] ??= { entries: 0, kills: 0, deaths: 0, wins: 0, captures: 0, lost: 0, top3: 0 });

function playRound() {
  const s = createState(MAP.w, MAP.h, MAP.walls);
  startZone(s);
  startObjective(s);
  topUp(s);
  const crew = [];
  for (let i = 0; i < HUMANS; i++) crew.push({ id: `h${i}`, name: `Human${i}`, color: '#ffffff', level: STAND_IN, kind: `human-${STAND_IN}`, skill: botSkill(STAND_IN), wait: 0 });
  const bots = Math.max(0, POT - HUMANS);
  for (let slot = 0; slot < bots; slot++) {
    const level = BOT_LEVEL[slot % 3];
    crew.push({ id: `bot${slot}`, name: BOT_NAMES[slot], color: BOT_COLORS[slot], level, kind: `bot-${level}`, skill: botSkill(level), wait: 0, bot: level });
  }
  for (const c of crew) {
    c.ai = newBot(c.level);
    const d = addDragon(s, c.id, c.name, c.color, undefined, c.skill);
    if (d && c.bot) d.bot = c.bot;
  }
  const captures = {};
  const lost = {};
  let board = null;
  for (let tick = 0; tick < 20000 && !board; tick++) {
    topUp(s);
    const inputs = {};
    for (const c of crew) {
      const d = s.dragons[c.id];
      if (!d || (!d.alive && ++c.wait > RESPAWN)) {
        const nd = addDragon(s, c.id, c.name, c.color, undefined, c.skill);
        if (nd) { if (c.bot) nd.bot = c.bot; c.wait = 0; }
      }
      if (s.dragons[c.id]?.alive) inputs[c.id] = botInput(s, c.id, c.ai);
    }
    step(s, inputs);
    for (const e of s.events) {
      if (e.t === 'capture') captures[e.id] = (captures[e.id] ?? 0) + 1;
      if (e.t === 'kill' && !e.k) lost[e.vid] = (lost[e.vid] ?? 0) + 1;
      if (e.t === 'round') board = e.board;
    }
  }
  if (!board) return false;
  const ranked = ranking(s);
  ranked.forEach((r, i) => {
    const c = crew.find((x) => x.id === r.d.id);
    if (!c) return;
    const k = row(c.kind);
    k.entries++;
    k.kills += r.kills;
    k.deaths += r.deaths;
    k.captures += captures[c.id] ?? 0;
    k.lost += lost[c.id] ?? 0;
    if (i === 0) k.wins++;
    if (i < 3) k.top3++;
  });
  return true;
}

const t0 = Date.now();
let played = 0;
for (let i = 0; i < ROUNDS; i++) {
  if (playRound()) played++;
  process.stderr.write(`round ${i + 1}/${ROUNDS} done (${((Date.now() - t0) / 1000).toFixed(0)} s)\n`);
}

console.log(`\n${played} full rounds, ${HUMANS} stand-in human(s) at ${STAND_IN} level + ${Math.max(0, POT - HUMANS)} bots (levels easy, medium, hard, easy, ...), pot of ${POT}. win% = share of rounds won by that kind`);
console.log('kind            seats  kills/seat  deaths/seat  wins  win%   top3%  captures/seat  no-killer deaths/seat');
for (const [kind, v] of Object.entries(stats).sort()) {
  const n = v.entries;
  console.log(`${kind.padEnd(15)} ${String(n).padStart(5)}  ${(v.kills / n).toFixed(1).padStart(10)}  ${(v.deaths / n).toFixed(1).padStart(11)}  ${String(v.wins).padStart(4)}  ${(100 * v.wins / played).toFixed(0).padStart(3)}%  ${(100 * v.top3 / n).toFixed(0).padStart(4)}%  ${(v.captures / n).toFixed(2).padStart(13)}  ${(v.lost / n).toFixed(1).padStart(21)}`);
}

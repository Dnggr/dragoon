import { sfx } from './sound.js';
import { wyrmOf } from './shared/sim.js';

const MULTI = ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'QUAD KILL', 'RAMPAGE'];
const STREAK = { 3: 'KILLING SPREE', 5: 'UNSTOPPABLE', 7: 'GODLIKE', 10: 'LEGENDARY' };
let box, queue = [], busy = 0;

export function initHype(el) { box = el; }
export function clearHype() { queue = []; clearTimeout(busy); busy = 0; box?.replaceChildren(); }

export function shout(title, sub = '', tone = 'gold', sound = 'streak') {
  if (!box) return;
  if (queue.length > 3) queue.shift();
  queue.push({ title, sub, tone, sound });
  if (!busy) next();
}

function next() {
  const c = queue.shift();
  if (!c) { busy = 0; return; }
  const el = document.createElement('div');
  el.className = `callout ${c.tone}`;
  el.append(Object.assign(document.createElement('b'), { textContent: c.title }));
  if (c.sub) el.append(Object.assign(document.createElement('small'), { textContent: c.sub }));
  box.replaceChildren(el);
  if (c.sound) sfx(c.sound);
  busy = setTimeout(() => { el.classList.add('out'); busy = setTimeout(next, 250); }, 1500);
}

function killCall(e) {
  if (e.bounty) return ['BOUNTY CLAIMED', `${e.v} was the most wanted`, 'gold', 'bounty'];
  if (e.shut) return ['SHUT DOWN', `ended ${e.v}'s ${e.lost}-kill streak`, 'red', 'streak'];
  if (e.multi >= 2) return [MULTI[Math.min(e.multi, 5)], e.streak >= 3 ? `${e.streak} kills in a row` : '', 'red', 'streak'];
  if (STREAK[e.streak]) return [STREAK[e.streak], `${e.streak} kills in a row`, 'gold', 'streak'];
  if (e.rev) return ['REVENGE', `you got ${e.v} back`, 'blue', 'streak'];
  return null;
}

export function hypeEvents(events, me, feed) {
  for (const e of events) {
    if (e.t === 'kill' && e.kid === me) {
      const c = killCall(e);
      if (c) shout(...c);
    } else if (e.t === 'kill' && e.kid) {
      if (e.bounty) feed(`${e.k} claimed the bounty on ${e.v}`, e.kc);
      else if (e.shut) feed(`${e.k} shut down ${e.v}`, e.kc);
      else if (e.streak >= 5 && STREAK[e.streak]) feed(`${e.k} is ${STREAK[e.streak]}`, e.kc);
    } else if (e.t === 'bounty') {
      if (e.id === me) shout('YOU HAVE A BOUNTY', 'everyone can see you on the map', 'gold', 'bounty');
      else feed(`Bounty on ${e.k} (${e.n} kills): kill them for a big drop`, e.c);
    } else if (e.t === 'bosswarn') {
      shout(`${wyrmOf(e.v).name} IS COMING`, `today's boss: ${wyrmOf(e.v).hint}. Lands in 10 s`, 'purple', 'drop');
    } else if (e.t === 'boss') {
      shout(`${wyrmOf(e.v).name} HAS AWOKEN`, 'enter the lair and you cannot leave: no friendly fire, super loot', 'purple', 'roar');
    } else if (e.t === 'bossdown') {
      if (e.kid === me) shout(`YOU SLEW ${wyrmOf(e.v).name}`, 'final blow! super loot dropped', 'gold', 'unlock');
      else shout(`${wyrmOf(e.v).name} IS SLAIN`, e.k ? `${e.k} landed the final blow: grab the loot` : 'grab the loot', 'purple', 'unlock');
    } else if (e.t === 'locked') {
      if (e.id === me) shout('LOCKED IN', 'no way out until the Wyrm falls or you do: bonus XP if you win', 'red', 'roar');
    } else if (e.t === 'bossleave') {
      feed('The Wyrm flew away', '#c58cff');
    } else if (e.t === 'crown') {
      shout('THE CROWN HAS APPEARED', 'hold it 20 s in total to win: knock the holder off', 'gold', 'bounty');
    } else if (e.t === 'crownwarn') {
      if (e.id === me) shout(e.s >= 15 ? 'ALMOST THERE' : 'HALFWAY', `${e.s}/20 s on the crown`, 'gold', 'streak');
      else if (e.s >= 15) shout(`STOP ${e.k.toUpperCase()}!`, `${e.s}/20 s on the crown`, 'red', 'bounty');
      else feed(`${e.k} holds the crown: ${e.s}/20 s`, e.c);
    } else if (e.t === 'drop') {
      shout('SUPPLY DROP', 'incoming: look for the gold marker', 'blue', 'drop');
    } else if (e.t === 'crate') {
      if (e.id === me) shout('SUPPLY DROP OPENED', 'skill, 3 modules, shield refilled', 'gold', 'level');
      else feed(`${e.k} opened the supply drop`, e.c);
    }
  }
}

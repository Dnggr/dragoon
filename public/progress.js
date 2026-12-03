import { itemsOf, DEFAULT_LOOK } from './looks.js';

const KEY = 'dragoon.profile';
const KINDS = ['skin', 'gun', 'bullet', 'missile'];
const FREE = 3;
const PER_LEVEL = 2;
export const XP = { boss: 300, bossBlow: 200, bossIn: 150, kill: 100, cut: 15, capture: 150, crate: 120, bounty: 250, level: 25, round: 60, top3: 120, win: 250, daily: 300 };
const POOL = [
  { id: 'kills', text: 'Get 5 kills', stat: 'kills', goal: 5 },
  { id: 'cuts', text: 'Cut 12 tail blocks', stat: 'cuts', goal: 12 },
  { id: 'capture', text: 'Capture the control point 2 times', stat: 'captures', goal: 2 },
  { id: 'crate', text: 'Open a supply drop', stat: 'crates', goal: 1 },
  { id: 'bounty', text: 'Claim a bounty', stat: 'bounties', goal: 1 },
  { id: 'spree', text: 'Get a 3-kill streak', stat: 'streak', goal: 3, max: true },
  { id: 'top3', text: 'Finish a round in the top 3', stat: 'top3', goal: 1 },
  { id: 'rounds', text: 'Play 3 full rounds', stat: 'rounds', goal: 3 },
  { id: 'boss', text: 'Help slay the world boss', stat: 'bosses', goal: 1 },
  { id: 'level', text: 'Reach level 8 in one life', stat: 'level', goal: 8, max: true },
];

const need = (lv) => 400 + 100 * lv;
const today = () => new Date().toISOString().slice(0, 10);
const hash = (str) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

let p = load(), round = 0, lifeLevel = 0;
const listeners = new Set();
export const onProgress = (fn) => listeners.add(fn);
const emit = (msg) => listeners.forEach((fn) => fn(msg));

function load() {
  try { return { xp: 0, owned: [], ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { xp: 0, owned: [] }; }
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} };

export function levelInfo(xp = p.xp) {
  let lv = 1, left = xp;
  while (left >= need(lv)) { left -= need(lv); lv++; }
  return { level: lv, into: left, need: need(lv) };
}

let order = null;
function unlockOrder() {
  if (order) return order;
  const lists = KINDS.map((k) => itemsOf(k).slice(FREE).map((i) => [k, i]));
  if (!lists.some((l) => l.length)) return [];
  order = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (l[i]) order.push(l[i]);
  return order;
}

export function unlockLevel(kind, id) {
  if (id === DEFAULT_LOOK[kind] || itemsOf(kind).slice(0, FREE).some((i) => i.id === id)) return 1;
  const i = unlockOrder().findIndex(([k, item]) => k === kind && item.id === id);
  return i < 0 ? 1 : 2 + Math.floor(i / PER_LEVEL);
}

export const isUnlocked = (kind, id) => p.owned.includes(`${kind}:${id}`) || levelInfo().level >= unlockLevel(kind, id);

export function keepOwned(settings) {
  if (p.seeded) return;
  for (const k of KINDS) if (settings[k] && settings[k] !== DEFAULT_LOOK[k]) p.owned.push(`${k}:${settings[k]}`);
  p.seeded = true;
  save();
}

function unlockedAt(level) {
  return unlockOrder().filter(([k, item]) => unlockLevel(k, item.id) === level).map(([k, item]) => `${item.name} (${k})`);
}

export function dailies() {
  const day = today();
  if (p.day !== day) {
    const pool = [...POOL], pickd = [];
    let h = hash(day);
    while (pickd.length < 3) { pickd.push(pool.splice(h % pool.length, 1)[0]); h = hash(`${h}`); }
    p.day = day;
    p.daily = pickd.map((c) => ({ id: c.id, n: 0, done: false }));
    save();
  }
  return p.daily.map((d) => ({ ...POOL.find((c) => c.id === d.id), ...d }));
}

export function addXp(n, why) {
  const before = levelInfo().level;
  p.xp += n;
  round += n;
  save();
  const after = levelInfo().level;
  emit({ t: 'xp', n, why });
  for (let lv = before + 1; lv <= after; lv++) emit({ t: 'level', level: lv, unlocks: unlockedAt(lv) });
}

export function count(stat, value = 1) {
  dailies();
  for (const d of p.daily) {
    const c = POOL.find((x) => x.id === d.id);
    if (d.done || c.stat !== stat) continue;
    d.n = c.max ? Math.max(d.n, value) : d.n + value;
    if (d.n >= c.goal) {
      d.n = c.goal;
      d.done = true;
      save();
      emit({ t: 'daily', text: c.text });
      addXp(XP.daily, 'daily');
    }
  }
  save();
}

export const roundXp = () => round;
export const resetRoundXp = () => { round = 0; };

export function track(events, me, myLevel) {
  for (const e of events) {
    if (e.t === 'kill' && e.kid === me) {
      addXp(XP.kill, 'kill');
      count('kills');
      count('streak', e.streak ?? 1);
      if (e.bounty) { addXp(XP.bounty, 'bounty'); count('bounties'); }
    } else if (e.t === 'cut' && e.by === me) {
      addXp(XP.cut * Math.min(e.n ?? 1, 4), 'cut');
      count('cuts', e.n ?? 1);
    } else if (e.t === 'capture' && e.id === me) {
      addXp(XP.capture, 'capture');
      count('captures');
    } else if (e.t === 'crate' && e.id === me) {
      addXp(XP.crate, 'crate');
      count('crates');
    } else if (e.t === 'bossdown' && (e.ids?.includes(me) || e.kid === me)) {
      addXp(XP.boss, 'boss');
      if (e.in?.includes(me)) addXp(XP.bossIn, 'boss');
      if (e.kid === me) addXp(XP.bossBlow, 'boss');
      count('bosses');
    } else if (e.t === 'round') {
      const place = e.board.findIndex((r) => r.id === me);
      addXp(XP.round, 'round');
      count('rounds');
      if (place === 0 || e.wins?.includes(me)) addXp(XP.win, 'win');
      else if (place > 0 && place < 3) addXp(XP.top3, 'top3');
      if (place >= 0 && place < 3) count('top3');
    }
  }
  if (myLevel === undefined || myLevel === lifeLevel) return;
  if (myLevel > lifeLevel) { addXp(XP.level * (myLevel - lifeLevel), 'level'); count('level', myLevel); }
  lifeLevel = myLevel;
}

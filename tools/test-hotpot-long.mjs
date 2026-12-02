import WebSocket from 'ws';
import { TICK_MS, ranking } from '../public/shared/sim.js';
import { newBot, botInput } from '../public/shared/bot.js';
import { createBuffer } from '../public/net.js';

const SPEED = Number(process.env.SPEED) || 4;
const ROUNDS = Number(process.env.ROUNDS) || 2;
const MAX_HUMANS = 12;

const real = { now: Date.now.bind(Date), perf: performance.now.bind(performance), setTimeout, setInterval };
const t0 = real.now();
const p0 = real.perf();
Date.now = () => t0 + (real.now() - t0) * SPEED;
performance.now = () => p0 + (real.perf() - p0) * SPEED;
globalThis.setTimeout = (fn, ms, ...a) => real.setTimeout(fn, ms / SPEED, ...a);
globalThis.setInterval = (fn, ms, ...a) => real.setInterval(fn, ms / SPEED, ...a);

const { startServer } = await import('../server/server.js');

let failed = 0;
const ok = (cond, name, extra = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${extra ? `  [${extra}]` : ''}`); if (!cond) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const gc = () => globalThis.gc?.();
const mb = (n) => (n / 1048576).toFixed(1);

let crashes = 0;
const logError = console.error;
console.error = (...a) => { if (/crashed/.test(String(a[0]))) crashes++; logError(...a); };

const srv = await startServer({ port: 0 });
const url = `ws://localhost:${srv.port}`;
const pot = () => srv.rooms.get('HOTPOT');

const LEVELS = ['hard', 'medium', 'easy'];
const humans = [];
let serial = 0;

function join() {
  const level = LEVELS[serial % 3];
  const h = { n: ++serial, name: `H${serial}`, level, ai: newBot(level), id: null, gone: false, hidden: false, deadFor: 0, bytes: 0, msgs: 0, biggest: 0, errors: [], rounds: new Map(), gaps: [], apart: 0 };
  h.buf = createBuffer((events) => { for (const e of events) if (e.t === 'round') h.rounds.set(e.n, e.win); });
  h.ws = new WebSocket(url);
  h.ws.on('open', () => h.ws.send(JSON.stringify({ t: 'hotpot', name: h.name, color: '#a0b0c0', skill: ['boost', 'repair', 'breath', 'emp', 'mines'][serial % 5] })));
  h.ws.on('message', (raw) => {
    h.msgs++;
    h.bytes += raw.length;
    h.biggest = Math.max(h.biggest, raw.length);
    const m = JSON.parse(raw);
    if (m.t === 'joined') h.id = m.id;
    else if (m.t === 'lobby') h.buf.setRoster(m.players);
    else if (m.t === 'start') h.buf.reset(m.pa);
    else if (m.t === 's') h.buf.push(m);
    else if (m.t === 'error') h.errors.push(m.msg);
  });
  h.ws.on('close', () => { h.gone = true; });
  h.timer = setInterval(() => think(h), TICK_MS);
  humans.push(h);
  return h;
}

function think(h) {
  if (h.gone || h.hidden || h.ws.readyState !== 1) return;
  const f = h.buf.frame(performance.now());
  if (!f) return;
  const me = f.state.dragons[h.id];
  if (!me) return;
  if (!me.alive) {
    if (++h.deadFor === 40) h.ws.send(JSON.stringify({ t: 'respawn' }));
    return;
  }
  h.deadFor = 0;
  h.ws.send(JSON.stringify({ t: 'input', ...botInput(f.state, h.id, h.ai) }));
}

function drop(h) {
  clearInterval(h.timer);
  h.ws.terminate();
}

const live = () => humans.filter((h) => !h.gone);

const kinds = {};
const kind = (d) => (d.bot ? `bot-${d.bot}` : `human-${humans.find((h) => h.id === d.id)?.level ?? '?'}`);
const rounds = [];
let sawRound = 1;

let serverApart = 0;
const serverGaps = [];

function sample() {
  const room = pot();
  if (!room) return;
  const s = room.state;
  const round = s.round ?? 1;
  if (s.zone.stage === 'over' && round === sawRound) {
    const board = ranking(s);
    rounds.push({ n: round, humans: room.clients.size, win: board[0]?.d.id, winKind: board[0] && kind(board[0].d), top: board.slice(0, 3).map((r) => `${r.d.name}(${kind(r.d)}) ${r.kills}/${r.deaths}`) });
    for (const r of board) {
      const k = (kinds[kind(r.d)] ??= { entries: 0, kills: 0, deaths: 0, wins: 0 });
      k.entries++;
      k.kills += r.kills;
      k.deaths += r.deaths;
      if (r === board[0]) k.wins++;
    }
    sawRound++;
  }
  const seen = [];
  for (const h of live()) {
    if (h.hidden || !h.id) continue;
    const f = h.buf.frame(performance.now());
    if (f) seen.push([h, f.state.pickups.length]);
  }
  if (seen.length < 2) return;
  const counts = seen.map(([, n]) => n).sort((a, b) => a - b);
  const median = counts[counts.length >> 1];
  for (const [h, n] of seen) {
    h.gaps.push(Math.abs(n - median));
    if (h.gaps.length > 8) h.gaps.shift();
    if (h.gaps.length === 8) h.apart = Math.max(h.apart, Math.min(...h.gaps));
  }
  serverGaps.push(Math.abs(median - room.known.size));
  if (serverGaps.length > 8) serverGaps.shift();
  if (serverGaps.length === 8) serverApart = Math.max(serverApart, Math.min(...serverGaps));
}

const started = real.now();
const cpu0 = process.cpuUsage();
gc();
const heap0 = process.memoryUsage().heapUsed;
const heapAtRound = [];

for (let i = 0; i < 3; i++) join();
await wait(3000);
ok(pot()?.clients.size === 3 && pot().bots.length === 5, 'start: 3 humans and 5 bots in the pot');

const plan = [[40, 'join4'], [80, 'hide'], [120, 'unhide'], [150, 'join3'], [200, 'full'], [230, 'rejoin']];
const done = new Set();
const t = () => (real.now() - started) * SPEED / 1000;
const sampler = setInterval(sample, 1000);
let lastRound = 1;
let fullMsg = null;

while (sawRound <= ROUNDS) {
  await wait(1000);
  const now = t();
  const roundNow = pot()?.state.round ?? 1;
  if (roundNow !== lastRound) { gc(); heapAtRound.push(process.memoryUsage().heapUsed); lastRound = roundNow; }
  for (const [at, what] of plan) {
    if (now < at || done.has(what)) continue;
    done.add(what);
    if (what === 'join4') for (let i = 0; i < 4; i++) join();
    if (what === 'hide') { const h = live()[1]; h.hidden = true; h.hiddenTick = pot().state.tick; }
    if (what === 'unhide') for (const h of humans) h.hidden = false;
    if (what === 'join3') for (let i = 0; i < 3; i++) join();
    if (what === 'full') {
      while (live().length < MAX_HUMANS) join();
      await wait(1500);
      const extra = join();
      await wait(1500);
      fullMsg = extra.errors.at(-1);
    }
    if (what === 'rejoin') { for (const h of live().slice(0, 6)) drop(h); await wait(800); for (let i = 0; i < 3; i++) join(); }
  }
  if (Math.floor(now) % 25 === 0 && live().length > 2 && live().length < MAX_HUMANS && Math.random() < 0.5) {
    if (Math.random() < 0.5) drop(live()[Math.floor(Math.random() * live().length)]);
    else join();
  }
  if (now > ROUNDS * 330 + 400) break;
}
await wait(2000);
clearInterval(sampler);

const elapsedVirtual = (real.now() - started) * SPEED / 1000;
const room = pot();
const cpu = process.cpuUsage(cpu0);
const ticks = room?.state.tick ?? 0;
gc();
const heap1 = process.memoryUsage().heapUsed;

console.log(`\nvirtual ${elapsedVirtual.toFixed(0)} s in ${((real.now() - started) / 1000).toFixed(0)} s real (speed x${SPEED}), rounds seen: ${sawRound - 1}, humans now ${live().length}, bots ${room?.bots.length}`);
console.log(`server ticks ${ticks}, expected ${(elapsedVirtual * 1000 / TICK_MS).toFixed(0)}, process cpu ${((cpu.user + cpu.system) / 1000 / ticks).toFixed(2)} ms per tick (server + all clients in one process)`);
console.log(`heap: start ${mb(heap0)} MB, after each round ${heapAtRound.map(mb).join(' / ')} MB, end ${mb(heap1)} MB`);

const biggest = Math.max(...humans.map((h) => h.biggest));
const rate = humans.filter((h) => h.msgs > 200).map((h) => h.bytes / 1024 / (h.msgs / 20));
console.log(`snapshot size: biggest single message ${biggest} bytes, per-client rate ${Math.min(...rate).toFixed(0)} to ${Math.max(...rate).toFixed(0)} KB/s`);

console.log('\nrounds:');
for (const r of rounds) console.log(`  round ${r.n}: ${r.humans} humans, winner ${r.winKind}, top ${r.top.join(' | ')}`);
console.log('\nper kind (dragon-rounds in the pot, kills / deaths per round, wins):');
for (const [k, v] of Object.entries(kinds).sort()) console.log(`  ${k.padEnd(14)} ${String(v.entries).padStart(3)}  K ${(v.kills / v.entries).toFixed(1)}  D ${(v.deaths / v.entries).toFixed(1)}  wins ${v.wins}`);
console.log('');

ok(crashes === 0, 'no room crashed during the whole run');
ok(sawRound - 1 >= ROUNDS, `${ROUNDS} full rounds were played with people coming and going`, `${sawRound - 1} seen`);
ok(ticks >= (elapsedVirtual * 1000 / TICK_MS) * 0.9, 'the server kept its 20 ticks per second (the harness itself did not starve it)', `${ticks} of ${(elapsedVirtual * 1000 / TICK_MS).toFixed(0)}`);
ok(/full/i.test(fullMsg ?? ''), 'the 13th human was told the pot is full', fullMsg);
const roundsByN = new Map();
for (const h of humans) for (const [n, win] of h.rounds) { if (!roundsByN.has(n)) roundsByN.set(n, new Set()); roundsByN.get(n).add(win); }
ok([...roundsByN.values()].every((set) => set.size === 1) && roundsByN.size >= 1, 'every client that saw a round end saw the same winner', `${roundsByN.size} rounds compared`);
ok(room && room.known.size === room.state.pickups.length, 'server pickup bookkeeping matches the world (nothing leaks)', `${room?.known.size} / ${room?.state.pickups.length}`);
ok(Math.max(...humans.map((h) => h.apart)) <= 5, 'every client sees the same pickups as the others, also the one whose tab was hidden', `worst persistent gap ${Math.max(...humans.map((h) => h.apart))}`);
ok(serverApart <= 30, 'the clients agree with the server about the pickups', `worst persistent gap ${serverApart}`);
ok(heapAtRound.length < 2 || heapAtRound.at(-1) - heapAtRound[0] < 40 * 1048576, 'heap does not grow round after round', heapAtRound.map(mb).join(' / '));
ok(biggest < 65536, 'no snapshot above 64 KB');
const bad = humans.flatMap((h) => h.errors).filter((e) => !/full/i.test(e));
ok(bad.length === 0, 'no unexpected error message reached a client', bad[0]);
ok(room?.bots.length === Math.max(0, 8 - room.clients.size), 'bots fill exactly the empty seats after all the churn', `${room?.bots.length} bots, ${room?.clients.size} humans`);
const stuck = room ? [...room.clients.values()].filter((c) => !room.state.dragons[c.id]) : [];
ok(stuck.length === 0, 'every connected human has a dragon in the world');

for (const h of humans) drop(h);
await wait(500);
ok(!pot(), 'everybody left: the pot is deleted');
await srv.close();
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);

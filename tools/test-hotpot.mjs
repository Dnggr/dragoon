import WebSocket from 'ws';
import { createState, addDragon, startZone, startObjective, step, newRound, ranking, ROUND_PAUSE, TICK_MS } from '../public/shared/sim.js';
import { MAP } from '../public/shared/map.js';
import { startServer } from '../server/server.js';

let failed = 0;
const ok = (cond, name) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}`); if (!cond) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

{
  const mk = (n = 2) => {
    const s = createState(MAP.w, MAP.h, MAP.walls);
    startZone(s); startObjective(s);
    for (let i = 0; i < n; i++) addDragon(s, `d${i}`, `D${i}`, '#ff0000').equip = 'repair';
    return s;
  };
  const s = mk(3);
  s.dragons.d2.bot = 'hard';
  s.score = { d0: { kills: 1, deaths: 2 }, d1: { kills: 3, deaths: 1 }, d2: { kills: 3, deaths: 4 } };
  s.dragons.d0.frags = 55;
  ok(ranking(s).map((r) => r.d.id).join() === 'd1,d2,d0', 'ranking: kills, then fewer deaths');
  const tie = mk(2); tie.dragons.d1.frags = 20;
  ok(ranking(tie)[0].d.id === 'd1', 'ranking: equal score, more shards wins');

  Object.assign(s.zone, { stage: 'hold', t: 1 });
  step(s, {});
  const ev = s.events.find((e) => e.t === 'round');
  ok(ev && ev.win === 'd1' && ev.n === 1 && ev.board.length === 3 && ev.board[0].k === 3 && ev.board[0].n === 'D1', 'the round ends when the hold ends: event with winner and board');
  ok(s.zone.stage === 'over' && s.zone.dps === 0 && s.zone.t === ROUND_PAUSE, 'results phase: zone stage over, storm off, ROUND_PAUSE ticks');
  ok(Object.keys(s.dragons).length === 3 && s.score.d1.kills === 3, 'nothing is wiped while the results show');

  s.dragons.d0.alive = false;
  s.dragons.d1.level = 4; s.dragons.d1.frags = 44;
  s.pickups.push({ x: 5, y: 5, type: 'gun', color: '#fff' });
  for (let i = 0; i < ROUND_PAUSE - 1; i++) step(s, {});
  ok(s.zone.stage === 'over', 'still showing results one tick before the end');
  step(s, {});
  ok(s.round === 2 && s.zone.phase === 0 && s.zone.stage === 'wait' && s.zone.r > 100, 'new round: round 2, the zone is back at full size');
  ok(Object.keys(s.score).length === 0 && s.pickups.length === 0 && s.bullets.length === 0 && s.mines.length === 0, 'new round: score, loot, bullets and mines are wiped');
  ok(['d0', 'd1', 'd2'].every((id) => s.dragons[id]?.alive && s.dragons[id].level === 0 && s.dragons[id].frags === 0 && s.dragons[id].body.length === 5), 'new round: every dragon (the dead one too) is back as a fresh level 0 dragon');
  ok(s.dragons.d2.bot === 'hard' && s.dragons.d1.name === 'D1' && s.dragons.d1.equip === null, 'new round: bot level and name kept, skills are gone (win them again at the point)');
  ok(s.events.some((e) => e.t === 'zone' && e.reset), 'new round: zone reset event');
  ok(s.point && s.point.owner === null, 'new round: the control point starts over');

  const solo = mk(1);
  Object.assign(solo.zone, { stage: 'hold', t: 1 });
  step(solo, {});
  ok(solo.events.find((e) => e.t === 'round')?.win === 'd0', 'solo: you are the winner');

  const free = createState(MAP.w, MAP.h, MAP.walls);
  addDragon(free, 'a', 'A', '#fff');
  let rounds = 0;
  for (let i = 0; i < 400; i++) { step(free, {}); rounds += free.events.filter((e) => e.t === 'round').length; }
  ok(rounds === 0 && free.round === undefined, 'no zone: no round ever ends');

  const crowd = mk(3);
  newRound(crowd);
  ok(Object.keys(crowd.dragons).length === 3, 'newRound alone respawns everybody');
}

const srv = await startServer({ port: 0 });
const url = `ws://localhost:${srv.port}`;
const open = (origin) => new Promise((res) => {
  const ws = new WebSocket(url, { headers: origin ? { origin } : {} }), msgs = [];
  ws.on('message', (d) => msgs.push(JSON.parse(d)));
  ws.on('open', () => res({ ws, msgs, send: (o) => ws.send(JSON.stringify(o)) }));
});
const last = (c, t) => c.msgs.findLast((m) => m.t === t);
const pot = () => srv.rooms.get('HOTPOT');

const A = await open();
A.send({ t: 'hotpot', name: 'Ann', color: '#ff00aa' });
await wait(500);
const joined = last(A, 'joined'), lobbyA = last(A, 'lobby');
ok(joined?.room === 'HOTPOT' && last(A, 'start'), 'Play Online: joined and started at once, no lobby, no host');
ok(lobbyA?.started === true && lobbyA.players.length === 8 && lobbyA.players.filter((p) => p.id.startsWith('bot')).length === 7, 'the roster is 1 human + 7 bots (8 in the pot)');
ok(lobbyA.players.every((p) => p.name && /^#[0-9a-f]{6}$/i.test(p.color) && p.look?.skin), 'bots have a name, a color and a look');
const snapA = last(A, 's');
ok(snapA && snapA.d.length === 8 && snapA.d.every((d) => d[1] === 1), 'the first snapshot already has all 8 dragons alive');
ok(snapA.z && snapA.p, 'the pot always runs the zone and the control point');

await wait(3000);
const bots = Object.values(pot().state.dragons).filter((d) => d.bot);
ok(bots.length === 7 && bots.every((d) => d.alive), 'bots are in the world, marked with their level');
ok(new Set(bots.map((d) => d.bot)).size === 3, 'bots come in all three levels');
const moved = bots.filter((d) => Math.hypot(d.body[0].x - d.body[0].px, d.body[0].y - d.body[0].py) > 0).length;
ok(moved === 7, 'bots move');

const B = await open();
B.send({ t: 'hotpot', name: 'Ben', color: '#00ffaa' });
await wait(400);
const lobbyB = last(B, 'lobby');
ok(pot().clients.size === 2 && lobbyB.players.length === 8 && lobbyB.players.filter((p) => p.id.startsWith('bot')).length === 6, 'a human arrives: one bot leaves, still 8 in the pot');
ok(last(B, 'start') && last(B, 's').d.length === 8, 'the late joiner gets the start and a snapshot with everybody');
ok(Object.keys(pot().state.dragons).length === 8, 'server world has 8 dragons');

const J = await open();
J.send({ t: 'join', room: 'HOTPOT', name: 'x', color: '#fff' });
await wait(200);
ok(last(J, 'error')?.msg === 'Room not found', 'the public arena cannot be joined with a typed code');
J.ws.close();

const leaver = pot().bots.at(-1).id;
pot().state.score = { [joined.id]: { kills: 4, deaths: 1 }, [leaver]: { kills: 9, deaths: 0 } };
await wait(150);
const L = await open();
L.send({ t: 'hotpot', name: 'Late', color: '#334455' });
await wait(300);
ok(L.msgs.some((m) => m.t === 's' && m.sc?.[joined.id]?.kills === 4), 'a late joiner gets the current score in its first snapshots, not only after the next kill');
ok(pot().state.score[leaver] === undefined, 'a bot that leaves takes its score with it');
L.ws.close();
await wait(300);
ok(pot().clients.size === 2 && pot().bots.length === 6 && pot().state.score[leaver] === undefined, 'the bot that sits down in its place starts at 0 / 0');

const crowd = [];
for (let i = 0; i < 10; i++) { const c = await open(); c.send({ t: 'hotpot', name: `P${i}`, color: '#abcdef' }); crowd.push(c); }
await wait(500);
ok(pot().clients.size === 12 && pot().bots.length === 0, '12 humans: no bots left');
const X = await open();
X.send({ t: 'hotpot', name: 'late', color: '#fff' });
await wait(300);
ok(/full/i.test(last(X, 'error')?.msg ?? ''), 'the 13th player is told the pot is full');
X.ws.close();
for (const c of crowd) c.ws.close();
await wait(400);
ok(pot().clients.size === 2 && pot().bots.length === 6, 'they leave: bots sit down again, 8 in the pot');

const victim = pot().state.dragons[pot().bots[0].id];
victim.body[0].hp = 0;
await wait(300);
ok(pot().state.dragons[victim.id].alive === false, 'a bot at 0 HP dies');
await wait(6200);
ok(pot().state.dragons[victim.id]?.alive === true, 'the dead bot respawns after about 5 s');

const z = pot().state.zone;
Object.assign(z, { stage: 'hold', t: 1 });
await wait(250);
const roundMsg = A.msgs.flatMap((m) => m.ev ?? []).find((e) => e.t === 'round');
ok(roundMsg && roundMsg.board.length >= 3 && roundMsg.n === 1, 'the round event reaches the clients with the board');
ok(last(A, 's').z.stage === 'over', 'snapshots show the zone in its results stage');
Object.assign(pot().state.zone, { t: 1 });
await wait(400);
const after = pot().state;
ok(after.round === 2 && last(A, 's').z.stage === 'wait', 'after the results a new round starts for everybody');
ok(after.dragons[joined.id]?.alive && after.dragons[joined.id].level === 0 && Object.keys(after.dragons).length === 8, 'your dragon is back, fresh, with all 8 in the pot');
ok(A.msgs.flatMap((m) => m.ev ?? []).some((e) => e.t === 'zone' && e.reset), 'the clients get the zone reset event (the overlay hides on it)');

A.ws.close(); B.ws.close();
await wait(400);
ok(!srv.rooms.has('HOTPOT'), 'the last human leaves: the pot is deleted (no empty room keeps ticking)');
const C = await open();
C.send({ t: 'hotpot', name: 'Cy', color: '#123456' });
await wait(400);
ok(pot()?.clients.size === 1 && pot().bots.length === 7 && last(C, 's'), 'the next visitor gets a fresh pot');

const quiet = console.error;
console.error = () => {};
const P = await open();
P.send({ t: 'create', name: 'Pat', color: '#ffffff' });
await wait(200);
const privCode = last(P, 'lobby').room;
P.send({ t: 'start', battle: true });
await wait(300);
const snapsBefore = C.msgs.filter((m) => m.t === 's').length, tickBefore = pot().state.tick;
srv.rooms.get(privCode).state.dragons = null;
await wait(400);
console.error = quiet;
ok(!srv.rooms.has(privCode) && last(P, 'error') && /server error/i.test(last(P, 'error').msg), 'a room whose tick throws is closed and its players are told');
ok(pot().state.tick > tickBefore + 5 && C.msgs.filter((m) => m.t === 's').length > snapsBefore + 5, 'the other room keeps ticking and sending (one bad room does not stop the server)');
const Q = await open();
Q.send({ t: 'create', name: 'Quinn', color: '#ffffff' });
await wait(200);
ok(last(Q, 'joined') && last(Q, 'lobby'), 'the server still takes new rooms afterwards');
Q.ws.close(); P.ws.close();
C.ws.close();

{
  const T1 = await open(), T2 = await open();
  T1.send({ t: 'hotpot', mode: 'teams', name: 'Tia', color: '#00ff00' });
  await wait(300);
  T2.send({ t: 'hotpot', mode: 'teams', name: 'Tom', color: '#ff00ff' });
  await wait(400);
  const r = srv.rooms.get('TEAMDM'), ds = Object.values(r.state.dragons), n = [0, 1].map((t) => ds.filter((d) => d.team === t).length);
  ok(last(T1, 'joined')?.room === 'TEAMDM' && r.state.teams && r !== pot(), 'Team Deathmatch is its own public room with teams on');
  ok(ds.length === 8 && n[0] === 4 && n[1] === 4, `Team Deathmatch keeps 8 dragons, 4 vs 4 (${n.join(' vs ')})`);
  ok(ds.every((d) => d.color === (d.team ? '#3d9bff' : '#ff4d4d')), 'every dragon in Team Deathmatch is red or blue');
  for (const c of [T1, T2]) c.ws.close();
  await wait(150);
}
await srv.close();
const guarded = await startServer({ port: 0, allowedOrigins: 'https://dragoon.vercel.app/, https://dragoon-*.vercel.app' });
const probe = (origin) => new Promise((res) => {
  const ws = new WebSocket(`ws://localhost:${guarded.port}`, { headers: origin ? { origin } : {} }), got = [];
  ws.on('message', (d) => got.push(JSON.parse(d)));
  ws.on('close', (code) => res({ code, err: got.find((m) => m.t === 'error')?.msg }));
  setTimeout(() => { ws.terminate(); res({ code: 'open' }); }, 400);
});
ok((await probe('https://dragoon.vercel.app')).code === 'open', 'origin: the exact site passes even if the env value has a trailing slash');
ok((await probe('HTTPS://Dragoon.Vercel.App')).code === 'open', 'origin: upper case does not matter');
ok((await probe('https://dragoon-git-main-ann.vercel.app')).code === 'open', 'origin: the wildcard covers preview deploys');
ok((await probe()).code === 'open', 'origin: no Origin header (not a browser) passes');
const evil = await probe('https://evil.example');
ok(evil.code === 1008 && /ALLOWED_ORIGINS/.test(evil.err ?? ''), 'origin: a stranger is refused WITH a message that names ALLOWED_ORIGINS');
ok((await probe('https://dragoon-x.vercel.app.evil.com')).code === 1008, 'origin: a look-alike host is refused');
await guarded.close();

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);

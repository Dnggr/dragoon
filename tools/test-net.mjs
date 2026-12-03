import WebSocket from 'ws';
import { createState, addDragon, startZone, startObjective, step } from '../public/shared/sim.js';
import { MAP } from '../public/shared/map.js';
import { topUp } from '../public/shared/loot.js';
import { decode } from '../public/shared/snap.js';
import { startServer, advance, snapshotOf } from '../server/server.js';
import { createBuffer } from '../public/net.js';
import { predict, resetPredict, notePing, noteInput } from '../public/predict.js';

let failed = 0;
const ok = (cond, name) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}`); if (!cond) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

{
  const s = createState(MAP.w, MAP.h, MAP.walls);
  startZone(s); startObjective(s); topUp(s);
  addDragon(s, 'a', 'A', '#ff0000'); addDragon(s, 'b', 'B', '#00ff00');
  const room = { state: s, known: new Map(), events: [], score: '', bid: 0, pid: 0 };
  for (let i = 0; i < 40; i++) advance(room, { a: { fire: true, cast: true, aimX: 60, aimY: 40, aim: 0.3 }, b: { angle: 1 } });
  const raw = JSON.parse(JSON.stringify(snapshotOf(room))), snap = decode(raw), da = s.dragons.a;
  ok(snap.k === s.tick, 'snapshot carries the tick');
  ok(snap.dragons.a.body.length === da.body.length && Math.abs(snap.dragons.a.body[0].x - da.body[0].x) < 0.006, 'blocks round trip to 2 decimals');
  ok(snap.dragons.a.body.every((b, i) => b.type === da.body[i].type), 'block types round trip');
  ok(snap.bullets.length === s.bullets.length && snap.bullets.every((b) => b.id > 0), 'bullets round trip and have ids');
  ok(snap.adds.length === s.pickups.length && snap.gone.length === 0, 'the first snapshot adds every pickup');
  ok(snap.zone && snap.point, 'zone and point are sent');
  ok(JSON.stringify(raw).length < 120000, `first snapshot ${JSON.stringify(raw).length} B`);
  da.body[0].hp = 0;
  advance(room, {});
  const s2 = decode(JSON.parse(JSON.stringify(snapshotOf(room))));
  ok(s2.dragons.a.alive === false && s2.score?.a?.deaths === 1, 'death: [id, 0] and the score is sent');
  ok(s2.events.some((e) => e.t === 'kill'), 'kill event travels');
}

const srv = await startServer({ port: 0 });
const url = `ws://localhost:${srv.port}`;
const open = () => new Promise((res) => { const ws = new WebSocket(url), msgs = []; ws.on('message', (d) => msgs.push(JSON.parse(d))); ws.on('open', () => res({ ws, msgs, send: (o) => ws.send(JSON.stringify(o)), last: (t) => msgs.findLast((m) => m.t === t) })); });
const A = await open(), B = await open();
A.send({ t: 'create', name: 'Ann<b>', color: '#ff0000' });
await wait(80);
const code = A.last('joined')?.room;
ok(/^[A-HJ-NP-Z2-9]{6}$/.test(code), `6 char code without look-alikes (${code})`);
ok(A.last('lobby').players[0].name === 'Ann' + 'b>'.slice(0, 0) + 'b' || A.last('lobby').players[0].name === 'Annb', 'angle brackets are stripped from names');
B.send({ t: 'join', room: 'ZZZZZZ', name: 'Bob' });
await wait(60);
ok(B.last('error')?.msg === 'Room not found', 'unknown room is an error');
B.send({ t: 'join', room: code.toLowerCase(), name: 'Bob', color: 'red;background:url(x)', look: { skin: '../../x' } });
await wait(80);
const bob = A.last('lobby').players.find((p) => p.name === 'Bob');
ok(bob && bob.color === '#e8453c' && bob.look.skin === 'classic', 'a hostile color and look id are replaced by defaults');
B.send({ t: 'start' });
await wait(60);
ok(!A.last('start'), 'only the host can start');
A.send({ t: 'start', battle: true });
await wait(1200);
const snaps = A.msgs.filter((m) => m.t === 's');
ok(snaps.length >= 18 && snaps.length <= 26, `about 20 snapshots a second (${snaps.length} in 1.2 s)`);
ok(snaps.every((m, i) => !i || m.k === snaps[i - 1].k + 1), 'ticks are consecutive');
ok(B.last('start') && B.msgs.filter((m) => m.t === 's').length > 15, 'the other player gets the start and the snapshots too');

const room = srv.rooms.get(code);
const mine = new Map();
for (const m of A.msgs.filter((m) => m.t === 's')) { for (const id of m.pr) mine.delete(id); for (const p of m.pa) mine.set(p[0], p); }
ok(mine.size === room.known.size && [...room.known.values()].every((id) => mine.has(id)), `pickup deltas rebuild the list (${mine.size})`);

const dragA = () => room.state.dragons[A.last('joined').id], h0 = { ...dragA().body[0] };
A.ws.send('not json'); A.ws.send('[]'); A.ws.send('{"t":"input","angle":{"x":1}}');
A.send({ t: 'input', angle: 0, fire: true, aimX: 1e99, aimY: 'x' });
await wait(500);
ok(dragA().body[0].x !== h0.x || dragA().body[0].y !== h0.y, 'input steers the dragon, junk messages are ignored');
ok(dragA().fire === true, 'fire is held');
await wait(2200);
ok(dragA().fire === false, 'a silent client gets its trigger released (idle input)');
const F = await open();
F.ws.send('x'.repeat(5000));
await wait(150);
ok(F.ws.readyState !== 1, 'an oversize message closes that socket');
ok((await fetch(`http://localhost:${srv.port}/health`)).status === 200, 'server alive after abuse, /health answers');

const B2 = B.last('joined').id;
B.send({ t: 'respawn' });
await wait(100);
ok(room.state.dragons[B2].alive, 'respawn while alive does nothing harmful');
room.state.dragons[B2].body[0].hp = 0;
await wait(120);
ok(room.state.dragons[B2].alive === false, 'a dragon at 0 HP dies');
B.send({ t: 'respawn' });
await wait(150);
ok(room.state.dragons[B2].alive, 'respawn brings it back');
const C = await open();
C.send({ t: 'join', room: code, name: 'Cy' });
await wait(300);
const full = C.last('start');
ok(full && full.pa.length === room.known.size - ((() => 0)()) || (full && Math.abs(full.pa.length - room.known.size) < 40), `late joiner gets the pickups (${full?.pa.length})`);
ok(room.state.dragons[C.last('joined').id]?.alive, 'late joiner is spawned');
const D = await open(), E = await open();
D.send({ t: 'join', room: code, name: 'Di' }); await wait(80);
E.send({ t: 'join', room: code, name: 'Ed' }); await wait(80);
ok(E.last('error')?.msg === 'Room is full', 'room holds 4');
A.ws.close();
await wait(150);
ok(room.host === B.last('joined').id, 'host passes to the next player when the host leaves');
for (const c of [B, C, D, E]) c.ws.close();
await wait(200);
ok(srv.rooms.size === 0, 'an empty room is deleted');
{
  const H = await open(), G = await open();
  H.send({ t: 'create', name: 'Host' });
  await wait(80);
  G.send({ t: 'join', room: H.last('joined').room, name: 'Guest' });
  await wait(80);
  H.send({ t: 'start', mode: 'coop' });
  await wait(400);
  const r = srv.rooms.get(H.last('joined').room), ds = Object.values(r.state.dragons);
  const humans = ds.filter((d) => !d.id.startsWith('bot')), bots = ds.filter((d) => d.id.startsWith('bot'));
  ok(r.state.teams && humans.length === 2 && humans.every((d) => d.team === 0) && bots.length === 5 && bots.every((d) => d.team === 1), `co-op room: 2 friends on Red vs 5 bots on Blue (${humans.length} vs ${bots.length})`);
  ok(decode(H.last('s')).teams, 'co-op snapshots say team mode is on');
  for (const c of [H, G]) c.ws.close();
}
await srv.close();

{
  const fired = [];
  const buf = createBuffer((e) => fired.push(...e));
  buf.setRoster([{ id: 'p1', name: 'Ann', color: '#ff0000', look: undefined }]);
  buf.reset([[7, 5, 5, 0, '#fff']]);
  const msg = (k, x, bx, extra = {}) => ({ t: 's', k, d: [['p1', 1, 0, 0, 0, null, null, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, [[x, 10, 150, 150, 0], [x - 0.8, 10, 70, 70, 1]]]],
    b: [[1, bx, 20, 0.6, 0, 0, 'p1', 20]], m: [], pa: [], pr: [], z: null, p: null, ev: [], ...extra });
  const t0 = performance.now();
  for (let k = 1; k <= 6; k++) buf.push(msg(k, k, k * 0.6, k === 6 ? { pr: [7], ev: [{ t: 'boom' }] } : {}));
  const f = buf.frame(performance.now() + 1);
  ok(f && f.state.dragons.p1.name === 'Ann' && f.state.dragons.p1.color === '#ff0000', 'roster joins name and color to the dragon');
  const h = f.state.dragons.p1.body[0], x = h.px + (h.x - h.px) * f.alpha;
  ok(x >= h.px - 1e-9 && x <= h.x + 1e-9 && h.x - h.px <= 1.0001, 'head is drawn between two snapshots');
  const bl = f.state.bullets[0];
  ok(bl && Math.abs((bl.x - bl.px) - 0.6) < 1e-9, 'a bullet slides to its place in the next snapshot');
  ok(f.state.pickups.length === 1, 'pickup delta waits until the picture reaches its tick');
  const f2 = buf.frame(performance.now() + 1000);
  ok(f2.state.pickups.length === 0 && fired.length === 1, 'then the pickup is gone and the event fires once');
  buf.push(msg(7, 100, 100));
  const f3 = buf.frame(performance.now() + 2000), h3 = f3.state.dragons.p1.body[0];
  ok(Math.abs(h3.x - h3.px) < 1.1, 'a big jump is not slid across the map');
  buf.reset();
  ok(buf.frame(1) === null, 'an empty buffer draws nothing');
}

{
  const fired = [];
  const buf = createBuffer((e) => fired.push(...e));
  buf.reset([]);
  const msg = (k, extra) => ({ t: 's', k, d: [], b: [], m: [], pa: [], pr: [], z: null, p: null, ev: [{ t: 'boom', k }], ...extra });
  for (let k = 1; k <= 3000; k++) buf.push(msg(k, k === 100 ? { sc: { a: { kills: 7, deaths: 0 } }, pr: [99] } : k % 2 ? { pa: [[k, 5, 5, 0, '#fff']] } : { pr: [k - 1] }));
  buf.push(msg(3001, { pa: [[3001, 6, 6, 0, '#fff']] }));
  const f = buf.frame(performance.now() + 1000);
  ok(f.state.pickups.length === 1 && f.state.pickups[0].id === 3001, 'hidden tab: the pickups come out right after 3000 unseen snapshots');
  ok(f.state.score.a?.kills === 7, 'hidden tab: a score that arrived while hidden is not lost');
  ok(fired.length <= 200, `hidden tab: the old effects are not replayed in one burst (${fired.length} of 3001)`);
}

{
  const s = createState(MAP.w, MAP.h, MAP.walls);
  const d = addDragon(s, 'a', 'A', '#f00');
  const snap = decode(JSON.parse(JSON.stringify(snapshotOf({ state: s, known: new Map(), events: [], score: '', bid: 0, pid: 0 }))));
  const view = () => ({ ...s, walls: MAP.walls, dragons: { a: { ...snap.dragons.a, body: snap.dragons.a.body.map((b) => ({ ...b })) } } });
  resetPredict();
  const v1 = view();
  predict(v1, 'a', snap, snap.k + 3.5, 1000);
  const h = v1.dragons.a.body[0];
  ok(Number.isFinite(h.x) && Number.isFinite(h.y) && Math.hypot(h.x - d.body[0].x, h.y - d.body[0].y) > 0.5, 'prediction before any steering input moves the head ahead on its heading');
  notePing(0, 200);
  noteInput(900, d.angle + Math.PI / 2);
  const v2 = view();
  predict(v2, 'a', snap, snap.k + 3.5, 1000);
  ok(Math.abs(v2.dragons.a.angle - d.angle) > 0.05, 'prediction turns the head toward the newest steering input');
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);

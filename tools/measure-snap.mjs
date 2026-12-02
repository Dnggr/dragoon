// How big are the snapshots? Runs real rooms (the server's own advance + snapshotOf) with Hard bots standing in for players and reports
// bytes per snapshot as plain JSON, deflated one by one, and deflated as one stream (what permessage-deflate does with context takeover).
// Usage: node tools/measure-snap.mjs [minutes=2]. Dev only, needs no network.
import zlib from 'node:zlib';
import { createState, addDragon, startZone, startObjective, TICK_MS } from '../public/shared/sim.js';
import { MAP } from '../public/shared/map.js';
import { topUp } from '../public/shared/loot.js';
import { newBot, botInput } from '../public/shared/bot.js';
import { advance, snapshotOf } from '../server/server.js';

const minutes = Number(process.argv[2]) || 2, TICKS = Math.round((minutes * 60 * 1000) / TICK_MS);
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const kb = (n) => (n / 1024).toFixed(1);

async function run(players, battle, stress = false) {
  const s = createState(MAP.w, MAP.h, MAP.walls);
  if (battle) { startZone(s); startObjective(s); }
  topUp(s);
  const room = { state: s, known: new Map(), events: [], score: '', bid: 0, pid: 0 };
  const bots = {};
  const spawn = (id) => {
    const d = addDragon(s, id, id, '#e8453c', undefined, 'boost');
    if (!d) return;
    bots[id] ??= newBot('hard');
    if (stress) {                                  // worst case: a 40 block dragon with 4 gun blocks and the triggers held down
      const tail = d.body.at(-1);
      for (let i = 0; d.body.length < 40; i++) d.body.push({ x: tail.x, y: tail.y, px: tail.px, py: tail.py, hp: 70, max: 70, type: i < 4 ? 'gun' : 'plate' });
    }
  };
  for (let i = 0; i < players; i++) spawn(`p${i}`);
  const stream = zlib.createDeflateRaw(); let streamBytes = 0;
  stream.on('data', (c) => { streamBytes += c.length; });
  const raw = [], each = [], flowing = [];
  let first = 0;
  for (let t = 0; t < TICKS; t++) {
    for (let i = 0; i < players; i++) if (!s.dragons[`p${i}`]?.alive) spawn(`p${i}`);      // a dead player respawns at once, like a player pressing the button
    advance(room, Object.fromEntries(Object.keys(bots).filter((id) => s.dragons[id]?.alive).map((id) => [id, stress ? { ...botInput(s, id, bots[id]), fire: true, cast: true } : botInput(s, id, bots[id])])));
    const data = JSON.stringify(snapshotOf(room));
    if (!t) { first = data.length; continue; }                      // the first one carries every pickup: counted apart
    raw.push(data.length);
    each.push(zlib.deflateRawSync(data).length);
    const before = streamBytes;
    stream.write(data);
    await new Promise((r) => stream.flush(zlib.constants.Z_SYNC_FLUSH, r));
    flowing.push(streamBytes - before);
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, perSec = 1000 / TICK_MS;
  console.log(`${players} players${stress ? ' STRESS (40 blocks, triggers held)' : ''}${battle ? ', zone' : ''}, ${minutes} min (${TICKS} snapshots), kills ${Object.values(s.score).reduce((n, v) => n + v.kills, 0)}`);
  console.log(`  first (all ${s.pickups.length} pickups): ${kb(first)} KB`);
  for (const [name, a] of [['plain JSON', raw], ['deflate each', each], ['deflate stream', flowing]]) {
    console.log(`  ${name.padEnd(15)} mean ${mean(a).toFixed(0)} B  p95 ${pct(a, 0.95)} B  max ${Math.max(...a)} B  =>  ${kb(mean(a) * perSec)} KB/s per client (p95 ${kb(pct(a, 0.95) * perSec)})`);
  }
}

for (const n of [2, 4]) await run(n, true);
await run(4, true, true);
process.exit(0);

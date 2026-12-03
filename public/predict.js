import { predictMove, TICK_MS } from './shared/sim.js';

const MAX_AHEAD = 15;
const KEEP_MS = 2000;

let log = [], rtt = 0;

export function resetPredict() {
  log = [];
  rtt = 0;
}

export function notePing(sentAt, now) {
  const ms = now - sentAt;
  rtt = rtt ? rtt + (ms - rtt) * 0.2 : ms;
}

export const pingMs = () => Math.round(rtt);

export function noteInput(now, angle) {
  log.push({ at: now, angle });
  while (log.length > 1 && now - log[1].at > KEEP_MS) log.shift();
}

function angleAt(t) {
  let a;
  for (const e of log) {
    if (e.at > t) break;
    if (Number.isFinite(e.angle)) a = e.angle;
  }
  return a;
}

const copy = (d) => ({ ...d, body: d.body.map((b) => ({ ...b })) });

export function predict(state, id, last, present, now) {
  const base = last?.dragons[id], shown = state.dragons[id];
  if (!base?.alive || !shown?.alive || !base.body.length) return;
  const target = present + rtt / 2 / TICK_MS, ahead = Math.min(MAX_AHEAD, Math.max(0, target - last.k));
  const steps = Math.floor(ahead), frac = ahead - steps, d = copy(base);
  d.target = d.angle;
  const world = { ...state, events: [] };
  const at = (tick) => now - (target - tick) * TICK_MS;
  for (let i = 0; i < steps; i++) predictMove(world, d, angleAt(at(last.k + i + 1)));
  const before = d.body.map((b) => ({ x: b.x, y: b.y }));
  predictMove(world, d, angleAt(at(last.k + steps + 1)));
  shown.angle = d.angle;
  shown.body = shown.body.map((b, i) => {
    const p = before[i], q = d.body[i];
    if (!p || !q) return b;
    const x = p.x + (q.x - p.x) * frac, y = p.y + (q.y - p.y) * frac;
    return { ...b, x, y, px: x, py: y };
  });
}

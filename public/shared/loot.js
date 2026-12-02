import { spawnPickup, inNext, zoneFrac } from './sim.js';

export function topUp(s) {
  const f = zoneFrac(s), live = s.pickups.filter((p) => inNext(s, p.x, p.y));
  const shards = live.filter((p) => p.type === 'frag').length;
  for (let i = Math.round((s.w * s.h / 40) * f) - shards; i > 0; i--) spawnPickup(s, 'frag');
  for (let i = Math.round((s.w * s.h / 640) * f) - (live.length - shards); i > 0; i--) spawnPickup(s);
}

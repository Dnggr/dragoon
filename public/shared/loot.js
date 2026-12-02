// Keeps the loot on the map topped up: shards (XP) and orbs, at a fixed density per map area, shrinking with the next safe circle when
// there is a zone. Shared by the practice loop (main.js) and the room server (server/server.js) so both play with the same loot.
// Shards keep the density of the old 80 x 60 map (120 there). Orbs are a QUARTER of that density (Session 17 option A: with 188 orbs every
// module cap was full within a minute, now modules come mostly from kills and the control point).
import { spawnPickup, inNext, zoneFrac } from './sim.js';

export function topUp(s) {
  const f = zoneFrac(s), live = s.pickups.filter((p) => inNext(s, p.x, p.y));   // with a zone only the loot inside the next safe circle counts
  const shards = live.filter((p) => p.type === 'frag').length;
  for (let i = Math.round((s.w * s.h / 40) * f) - shards; i > 0; i--) spawnPickup(s, 'frag');
  for (let i = Math.round((s.w * s.h / 640) * f) - (live.length - shards); i > 0; i--) spawnPickup(s);
}

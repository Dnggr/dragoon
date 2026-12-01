// Dragoon simulation. Slither.io-style movement, square dragons. Pure: no DOM, no network, no timers.
// Used by the browser (practice mode) now and by the server in Phase 3.
// Units: 1 unit is about one body-block width. Numbers are PROPOSED, tune in playtests
// (see docs/GAME_DESIGN.md).

export const TICK_MS = 50;      // 20 ticks per second
const DT = TICK_MS / 1000;
export const SPEED = 6;         // units per second, always moving forward
export const HEAD_HP = 150;
export const SEG_HP = 50;          // a module block (gun, rapid, missile pod, shield)
export const PLATE_HP = 70;        // a plate: the starter filler, tougher than a module (the body is armor)
export const CORE_HP = 60;         // the core: one per dragon, mid-body, a little tougher than a module (PROPOSED)
// Drawn square sizes (render.js) and the collision circles that sit between inscribed and circumscribed.
export const HEAD_SIDE = 0.95;
export const SEG_SIDE = 0.7;
export const PICKUP_SIDE = 0.7;
export const FRAG_SIDE = 0.3;
export const HEAD_R = 0.5;
export const SEG_R = 0.4;
// Guns: the head has 1 barrel, every gun block adds one (cap MAX_GUNS barrels in all). Each barrel sits on its own block and
// every barrel fires along d.aim (world radians toward the cursor). Rapid blocks raise the fire rate. All stats are read from
// the blocks (statsOf), so cutting a block takes its module away.
export const GUN_LEN = 0.85;          // drawn barrel length from the block center (render.js); bullets spawn at its tip
export const BULLET_R = 0.15;
export const MAX_GUNS = 5;
// Tail guns: the gun blocks past the 4th (barrelsOf stops at the head + 4 gun blocks) are automatic. They need no trigger and no
// aim: each one shoots the nearest enemy block in range by itself, for a fraction of the damage (WEAPONS.auto), one volley
// every AUTO_TICKS, all together. They are the rearmost gun blocks, so a cut that takes the tail takes them first.
export const MAX_AUTO = 4;
export const AUTO_TICKS = 12;     // 0.6 s between volleys
// Shooting depth: the turret (d.aim) turns toward the cursor (d.aimWant) at a limited speed, and every extra barrel fans
// out a little more, so 5 barrels are a close-range shotgun and one barrel stays a rifle. Numbers PROPOSED.
export const AIM_TURN = 5;               // rad/s the turret can turn (a 180 degree flick takes about 0.6 s)
export const SPREAD = 0.05;              // rad between two neighbouring barrels (5 barrels = a 0.2 rad fan)
export const spread = (j, n) => (j - (n - 1) / 2) * SPREAD;   // angle offset of barrel j of n, symmetric around the aim
// Crosshair aim (Session 17): the input can carry the cursor's WORLD point (aimX, aimY). Every barrel then turns toward that point
// from its own block, so the shots of a long body meet at the crosshair instead of flying parallel past it. The turret lag still
// counts: while d.aim is behind the wanted angle every barrel is behind by the same amount. Closer than AIM_MIN a barrel just
// follows the turret (the direction to a point on top of the barrel is meaningless).
const AIM_MIN = 1;
// Kills: the last dragon that damaged you (a shot, a missile, flame, burn, a mine, a bump) gets the kill if you die within KILL_CREDIT
// ticks of that damage. Wall grinding alone credits nobody (a plain "died").
export const KILL_CREDIT = 100;     // 5 s
// Every projectile type has its own speed (units/s), range (units) and damage (times damageMult(d)). Shots hurt any
// other dragon (shield first, then the block they touch). Walls are 3+ units thick, so a per-tick wall check cannot skip one.
// Ranges are short on purpose (a bit under half the starting screen for basic shots) so guns cannot snipe across the map.
export const WEAPONS = {
  basic:   { speed: 12, range: 15, dmg: 4,  r: BULLET_R },
  missile: { speed: 9,  range: 26, dmg: 10, r: 0.2, turn: 0.1, seek: 18 },   // turn = rad/tick, seek = homing radius
  auto:    { speed: 12, range: 10, dmg: 1,  r: 0.12 },                        // tail guns: a quarter of the damage, a shorter range
};
const ttlOf = (w) => Math.ceil(w.range / (w.speed * DT));
export const MAX_MISSILES = 3;        // missiles per cast (the starter missile counts, each Missile orb adds one)
export const MISSILE_CD = 120;        // ticks: 6 s between casts
export const MAX_SHIELD = 120;
const SHIELD_STEP = 40;               // shield HP per shield block (and the HP a fresh shield block gives at once)
// The shield belongs to the HEAD: only hits on the head and wall grinding drain it. Hits on body blocks bypass it.
// After SHIELD_DELAY ticks without any damage it refills by SHIELD_REGEN HP per second, up to 40 per shield block.
export const SHIELD_DELAY = 80;       // ticks: 4 s without damage before the refill starts (PROPOSED)
const SHIELD_REGEN = 5;               // HP per second (PROPOSED)
export const VOLLEY_TICKS = 1000 / TICK_MS / 2.5;   // base fire rate: 2.5 volleys per second
const RAPID_STEP = 0.1;               // +10% fire rate per Rapid orb
export const MAX_RAPID = 5;                  // +50%
// The core is a block (one per dragon, mid-body). It powers the head-shield refill and the skill (E). When a cut takes it
// away the dragon stays without both until it grows a new core: the next orb it eats becomes the core instead of its own
// type (see collect). No timer, no automatic rebuild.
// Skill (Pass B): one equipped skill per dragon, cast with E. Wing Boost = BOOST_MULT x speed for BOOST_TICKS, it ignores the
// grind slow, so it is a dash and a way out of a wall. The cooldown starts at the cast. Numbers from GAME_DESIGN.
export const BOOST_TICKS = 30;   // 1.5 s
export const BOOST_CD = 200;     // ticks: 10 s between casts
export const BOOST_MULT = 2;
// The other skills (GAME_DESIGN, numbers PROPOSED). A dragon equips ONE (`d.equip`, picked in Settings until the cards of Phase 7
// exist). All need a core, all start their cooldown at the cast, and an EMP stops a running one.
export const SKILLS = ['boost', 'repair', 'breath', 'emp', 'mines'];
export const SKILL_CD = { boost: BOOST_CD, repair: 400, breath: 180, emp: 280, mines: 160 };   // ticks: 10 s, 20 s, 9 s, 14 s, 8 s
// Repair nanites: REPAIR_HP of head HP, spread over REPAIR_TICKS (4 s). Nothing else heals, and grinding damage is permanent otherwise.
export const REPAIR_HP = 60;
export const REPAIR_TICKS = 80;
// Fire Breath: a cone along the turret (d.aim), BREATH_RANGE units long, BREATH_TICKS (2 s) long. It hurts the FIRST block of every
// other dragon inside the cone (BREATH_DPS per second, times damageMult, like a bullet: the body is armor) and sets it on fire.
export const BREATH_TICKS = 40;
export const BREATH_RANGE = 4;
export const BREATH_HALF = 0.45;      // rad: half the width of the cone
export const BREATH_DPS = 12;
// Burn: the head loses BURN_DPS for BURN_TICKS after every flame hit. It refreshes, it never stacks, and the head shield soaks it.
export const BURN_DPS = 3;
export const BURN_TICKS = 60;         // 3 s
// EMP pulse: every other dragon with a block within EMP_RADIUS of your head gets d.emp = EMP_TICKS (about 2 s): its head shield soaks
// and refills nothing, it can cast no skill and a running skill stops. The shield HP it had is back when the EMP ends.
export const EMP_RADIUS = 5;
export const EMP_TICKS = 40;
// Tail mines: a mine drops on the tail block. The first enemy block that comes within MINE_R of it (plus its own radius) takes MINE_DMG
// (times damageMult) and the mine is gone. The owner is immune. At most MAX_MINES per dragon (the oldest goes first), MINE_TTL ticks of life.
export const MINE_DMG = 30;
export const MINE_R = 0.4;
export const MINE_TTL = 600;          // 30 s
export const MAX_MINES = 3;
// Zone (the PUBG blue zone, Session 18): a safe circle that shrinks in ZONE_PHASES steps. Every phase first SHOWS the next circle (always inside the
// current one) for `wait` ticks, then the edge closes onto it over `shrink` ticks. A dragon whose HEAD is outside the circle takes `dps` damage per second
// (the head shield soaks it like grinding, nobody gets a kill for it). The storm tier is the one of the circle that is closing. After the last circle the
// zone holds ZONE_HOLD ticks, then a new round starts at full size. Off unless a game calls startZone. Numbers PROPOSED (seconds here, converted to ticks).
const secs = (n) => Math.round((n * 1000) / TICK_MS);
export const ZONE_PHASES = [
  { r: 85, wait: secs(45), shrink: secs(30), dps: 2 },
  { r: 55, wait: secs(35), shrink: secs(25), dps: 4 },
  { r: 32, wait: secs(30), shrink: secs(20), dps: 7 },
  { r: 18, wait: secs(25), shrink: secs(20), dps: 11 },
  { r: 9, wait: secs(20), shrink: secs(15), dps: 16 },
];
export const ZONE_HOLD = secs(30);
// Objective (Session 18): ONE control point at a time. A dragon whose HEAD is inside POINT_R and alone there fills the capture bar, two or more heads =
// contested (frozen), an empty point drains. Full = captured: the holder gets POINT_SHARDS shards (one level) and POINT_ORBS module orbs drop on the point,
// then it jumps to a new spot POINT_PAUSE ticks later (inside the NEXT zone circle when there is a zone). Off unless a game calls startObjective.
export const POINT_R = 5;
export const POINT_TICKS = 100;        // 5 s alone on the point (measured: 8 s gave 2 to 4 captures in 10 minutes with 12 bots, 5 s gives 3 to 6)
export const POINT_PAUSE = 100;        // 5 s between a capture and the next point
const POINT_SHARDS = 10;               // = FRAGS_PER_LEVEL: one level
const POINT_ORBS = 3;
// Dragons are solid to each other. Any two blocks that touch (head or body, either dragon) are pushed apart and each loses
// BUMP_DPS HP per second (a block is hurt once per tick however many blocks touch it; the head's shield soaks it first). Touching
// no longer kills: only head HP 0 does, so a cut (a body block at 0 HP) is how a long grind ends a tail.
export const BUMP_DPS = 15;
// Short = nimble: below NIMBLE_LEN blocks a dragon turns faster (up to +NIMBLE_TURN rad/s at length 1) and its collision
// circles shrink (up to -NIMBLE_HIT at length 1). Walls and drawing are unchanged. Softens the penalty of being cut.
export const NIMBLE_LEN = 10;
const NIMBLE_TURN = 1.0;
const NIMBLE_HIT = 0.2;
const SPACING = 0.8;            // distance between block centers
export const START_LEN = 5;
const TURN_MAX = 4.5;           // rad/s for a short dragon
const TURN_MIN = 1.5;           // rad/s floor for a very long dragon
const TURN_LOSS = 0.04;         // rad/s lost per block (longer = slower to turn)
// Walls are solid for the whole dragon (a mechanical dragon grinds, it does not shatter). The head is pushed out of the
// wall (circle radius 0.6 = about the corner of its square, so it never visibly sinks in), slides along it, slows down
// and takes chipping damage every tick it is pressed against a wall or the border. Body blocks are pushed out too, with
// no damage, so the tail cannot cut through a corner. A wall's collision box is the top face PLUS its front lip.
export const WALL_LIP = 0.7;
export const GRIND_DPS = 15;         // head HP lost per second while grinding (a 150 HP head lasts 10 s pinned to a wall)
const GRIND_SLOW = 0.6;              // speed factor while grinding
export const HEAD_WALL_R = 0.6;
const SEG_WALL_R = 0.45;
const BULK_PER_BLOCK = 0.03;    // camera "bigness" grows 3% per block beyond the start length (on top of the shard size)
const TOUCH = 0.82;             // two blocks touch when their distance < this * (sum of radii): a bit forgiving
const PICKUP_RANGE = 0.8;       // head to pickup distance that collects it (scaled with dragon size)
const SAFE_SPAWN = 6;           // spawn at least this far from other dragons
// Block types: 'head' (index 0), 'plate' (filler), 'core' (power, one per dragon, not an orb), and the four modules, which
// have the same names as the orbs they come from: 'gun' (+1 barrel), 'rapid' (+10% fire rate), 'missile' (a missile pod,
// +1 per cast), 'shield' (+40 shield cap).
// The head carries the base kit for free: 1 barrel and 1 missile per cast, so a cut can never leave a dragon unarmed.
const TYPES = ['gun', 'rapid', 'shield', 'missile'];
const MOD_CAP = { gun: MAX_GUNS - 1 + MAX_AUTO, rapid: MAX_RAPID, missile: MAX_MISSILES - 1, shield: MAX_SHIELD / SHIELD_STEP };   // blocks per type
const PLATE_ORB = 0.5;                // chance that a plate (or the head) drops a random orb when it scatters
const baseHp = (type) => (type === 'head' ? HEAD_HP : type === 'plate' ? PLATE_HP : type === 'core' ? CORE_HP : SEG_HP);

// Shards: small XP pickups with no name. More shards = higher level, more HP, more damage, bigger body.
const FRAGS_PER_LEVEL = 10;
const MAX_FRAGS = 100;          // effects stop growing here (nothing stacks forever)
const SCALE_PER_FRAG = 0.01;    // body size +1% per shard, x2 at MAX_FRAGS
const HP_PER_LEVEL = 0.10;      // +10% max HP per level
const DMG_PER_LEVEL = 0.08;     // +8% damage per level (used by attacks from Phase 5)

// Module caps grow with level (Session 18, option B of the "I hit the limit" question): a fresh dragon may hold 1 block of each module type, and the
// ceiling of every type (MOD_CAP) is reached at the top level (MAX_FRAGS / FRAGS_PER_LEVEL = 10). An orb past the cap for your level is a plate.
export const capOf = (type, level) => Math.max(1, Math.round((MOD_CAP[type] * level) / (MAX_FRAGS / FRAGS_PER_LEVEL)));

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomColor = () => `hsl(${Math.floor(rand(0, 360))} 85% 60%)`;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const inDisc = (cx, cy, r) => { const a = rand(0, 2 * Math.PI), k = Math.sqrt(Math.random()) * r; return [cx + Math.cos(a) * k, cy + Math.sin(a) * k]; };   // a uniform random point in a disc
// 0 at NIMBLE_LEN blocks or more, 1 for a lone head: how "short" a dragon is.
export const nimbleOf = (d) => Math.min(1, Math.max(0, (NIMBLE_LEN - d.body.length) / (NIMBLE_LEN - 1)));
const turnRate = (d) => Math.max(TURN_MIN, TURN_MAX - TURN_LOSS * d.body.length) + NIMBLE_TURN * nimbleOf(d);
// Size of the collision circles (shots, ramming): shard size, a bit smaller for a short dragon.
export const hitK = (d) => scaleOf(d) * (1 - NIMBLE_HIT * nimbleOf(d));
const hpMult = (level) => 1 + HP_PER_LEVEL * level;

// Everything a dragon's modules give, counted from its blocks. Nothing is stored, so a cut recomputes it by itself.
export function statsOf(d) {
  const n = { gun: 0, rapid: 0, missile: 0, shield: 0 };
  for (const b of d.body) if (b.type in n) n[b.type]++;
  return {
    guns: Math.min(MAX_GUNS, 1 + n.gun),                 // + the head's own barrel (manual barrels)
    autos: Math.min(MAX_AUTO, Math.max(0, n.gun - (MAX_GUNS - 1))),   // gun blocks past the 4th are automatic tail guns
    rapid: Math.min(MAX_RAPID, n.rapid),
    missiles: Math.min(MAX_MISSILES, 1 + n.missile),     // + the head's own launcher
    shieldMax: Math.min(MAX_SHIELD, n.shield * SHIELD_STEP),
  };
}
// The blocks that carry a barrel: the head and every gun block (at most MAX_GUNS).
export const barrelsOf = (d) => d.body.filter((b, i) => i === 0 || b.type === 'gun').slice(0, MAX_GUNS);
// The automatic tail guns: the gun blocks after the first four (the rearmost ones).
export const autosOf = (d) => d.body.filter((b) => b.type === 'gun').slice(MAX_GUNS - 1, MAX_GUNS - 1 + MAX_AUTO);
// World angle barrel `seg` (number j of n, see barrelsOf) shoots along: toward the crosshair point, fanned by `spread`. Without a
// point (an input that only sent `aim`) it is the turret angle, as before. Used by fire() and by render.js, so what you see is what flies.
export function barrelAngle(d, seg, j, n) {
  let a = d.aim;
  if (d.pt && Math.hypot(d.pt.x - seg.x, d.pt.y - seg.y) > AIM_MIN) a = Math.atan2(d.pt.y - seg.y, d.pt.x - seg.x) - angleDiff(d.aim, d.aimWant);
  return a + spread(j, n);
}
export const hasCore = (d) => d.body.some((b) => b.type === 'core');
// Is there a core? The head-shield refill and the skill need one.
export const powered = hasCore;

export const scaleOf = (d) => 1 + SCALE_PER_FRAG * Math.min(d.frags, MAX_FRAGS);
export const damageMult = (d) => 1 + DMG_PER_LEVEL * d.level;
// How big the dragon is overall (shards AND length). The camera zooms out with this.
export const bulkOf = (d) => scaleOf(d) * (1 + BULK_PER_BLOCK * Math.max(0, d.body.length - START_LEN));

// Shortest signed angle from a to b, in (-PI, PI].
function angleDiff(a, b) {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  else if (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}

// walls are rectangles { x, y, w, h }. The map border counts as a wall.
// The box of a wall is its top face plus the front lip below it.
export function hitsWall(s, x, y, r) {
  if (x < r || y < r || x > s.w - r || y > s.h - r) return true;
  return s.walls.some((w) =>
    dist(x, y, Math.min(Math.max(x, w.x), w.x + w.w), Math.min(Math.max(y, w.y), w.y + w.h + WALL_LIP)) < r);
}

// Is there no wall between two points? (checked every 0.5 units; used by the flame and the tail guns)
function clear(s, ax, ay, bx, by) {
  const n = Math.ceil(dist(ax, ay, bx, by) / 0.5);
  for (let i = 1; i < n; i++) if (hitsWall(s, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, 0.05)) return false;
  return true;
}

// Push a block out of walls and the border along the shortest way. Returns how far it moved.
function pushOut(s, seg, r) {
  const ox = seg.x, oy = seg.y;
  seg.x = Math.min(Math.max(seg.x, r), s.w - r);
  seg.y = Math.min(Math.max(seg.y, r), s.h - r);
  for (const w of s.walls) {
    const bottom = w.y + w.h + WALL_LIP;
    const cx = Math.min(Math.max(seg.x, w.x), w.x + w.w), cy = Math.min(Math.max(seg.y, w.y), bottom);
    const d = dist(seg.x, seg.y, cx, cy);
    if (d >= r) continue;
    if (d > 1e-6) { seg.x = cx + ((seg.x - cx) / d) * r; seg.y = cy + ((seg.y - cy) / d) * r; continue; }
    const gaps = [seg.x - w.x, w.x + w.w - seg.x, seg.y - w.y, bottom - seg.y];   // center is inside: leave by the nearest side
    const m = Math.min(...gaps);
    if (m === gaps[0]) seg.x = w.x - r;
    else if (m === gaps[1]) seg.x = w.x + w.w + r;
    else if (m === gaps[2]) seg.y = w.y - r;
    else seg.y = bottom + r;
  }
  return dist(ox, oy, seg.x, seg.y);
}

export function createState(w = 80, h = 60, walls = []) {
  return { tick: 0, w, h, walls, dragons: {}, pickups: [], bullets: [], mines: [], score: {}, zone: null, point: null, events: [] };   // score[id] = { kills, deaths }, kept when an id respawns
}

// body[0] is the head. px/py = position one tick ago, used by the renderer to interpolate.
// look = { skin, gun, bullet, missile }: cosmetic ids for render.js only, step() never reads them.
// equip = the one skill on E (one of SKILLS, anything else becomes Wing Boost).
// With a zone (Session 18) a dragon spawns inside the circle the zone is going to (never in the storm) and faces its middle. The open-ground check
// is only 6 units (walls grind, they no longer kill, and the 15 units rejected every spot of a small circle that sits among walls) and the
// crowding distance shrinks with the circle, so a respawn still works late in a round.
export function addDragon(s, id, name, color, look, equip) {
  const mx = Math.min(10, s.w / 3), my = Math.min(10, s.h / 3), z = s.zone, c = z && { x: z.nx, y: z.ny, r: z.nr };
  const ahead = c ? [3, 6] : [3, 6, 9, 12, 15], safe = c ? Math.min(SAFE_SPAWN, c.r * 0.4) : SAFE_SPAWN;
  for (let tries = 0; tries < 200; tries++) {
    const [x, y] = c ? inDisc(c.x, c.y, Math.max(0, c.r - 3)) : [rand(mx, s.w - mx), rand(my, s.h - my)];
    if (x < mx || y < my || x > s.w - mx || y > s.h - my) continue;
    const angle = Math.atan2((c ? c.y : s.h / 2) - y, (c ? c.x : s.w / 2) - x);   // face the middle of the map (or of the next safe circle)
    const body = Array.from({ length: START_LEN }, (_, i) => {
      const bx = x - Math.cos(angle) * SPACING * i, by = y - Math.sin(angle) * SPACING * i;
      const type = i === 0 ? 'head' : i === 2 ? 'core' : 'plate', hp = baseHp(type);   // starter body: head, plate, core, plate, plate
      return { x: bx, y: by, px: bx, py: by, hp, max: hp, type };
    });
    if (body.some((seg) => hitsWall(s, seg.x, seg.y, HEAD_R + 1))) continue;
    // open ground ahead too: every 3 units up to 15 in front of the head (about 2.5 s of flying)
    if (ahead.some((k) => hitsWall(s, x + Math.cos(angle) * k, y + Math.sin(angle) * k, HEAD_R + 1))) continue;
    const crowded = Object.values(s.dragons).some((o) =>
      o.alive && o.body.some((seg) => dist(x, y, seg.x, seg.y) < safe));
    if (crowded) continue;
    s.dragons[id] = { id, name, color, alive: true, grind: false, angle, target: angle, aim: angle, aimWant: angle, pt: null, by: null, byAge: 0, burnBy: null, fire: false, cast: false, reload: 0, mcd: 0, shield: 0, sdelay: 0, equip: SKILLS.includes(equip) ? equip : 'boost', use: false, scd: 0, boost: 0, breath: 0, heal: 0, burn: 0, emp: 0, acd: 0, frags: 0, level: 0, look, body };
    return s.dragons[id];
  }
}

// type 'frag' = small shard (XP). No type = random orb (gun, rapid, shield, missile). With a zone, pickups spawn inside the NEXT safe circle (loot in
// the storm would be a trap and never get collected).
export function spawnPickup(s, type) {
  const z = s.zone;
  for (let i = 0; i < 50; i++) {
    const [x, y] = z ? inDisc(z.nx, z.ny, Math.max(0, z.nr - 1)) : [rand(1, s.w - 1), rand(1, s.h - 1)];
    if (x > 1 && y > 1 && x < s.w - 1 && y < s.h - 1 && !hitsWall(s, x, y, 0.5)) {
      s.pickups.push({ x, y, type: type || pick(TYPES), color: randomColor() });
      return;
    }
  }
}

// inputs: { [dragonId]: { angle, aim, fire } }
//   angle = radians the dragon should turn toward (undefined = keep heading)
//   aim   = world radians from the head toward the cursor (undefined = keep the last aim). The turret follows it at AIM_TURN
//   aimX, aimY = the cursor's world point (optional). With it every barrel shoots at that point from its own block (barrelAngle) and the
//           turret keeps turning toward it as the head moves. Without it (an input with only `aim`) the barrels fire parallel, as before
//   fire  = true while the fire button is held (undefined = keep the last state)
//   cast  = true while the missile button (right click) is held (undefined = keep the last state)
//   skill = true while the skill key (E) is held: casts the equipped skill when it is ready and the core is up (undefined = keep)
// s.events is rebuilt every tick: things that just happened (muzzle, wall, fizzle, boom, hit, grind, bump, boost, repair, flame, emp, mine, cut, death, pickup, level, scrape)
// for the effects layer. The sim never reads it.
export function step(s, inputs = {}) {
  s.tick++;
  s.events = [];
  tickZone(s);
  const alive = Object.values(s.dragons).filter((d) => d.alive);
  Object.entries(s.dragons).forEach(([id, d]) => {
    if (!d.alive) return;
    const inp = inputs[id] || {};
    if (Number.isFinite(inp.angle)) d.target = inp.angle;   // ignores NaN, strings, undefined
    if (Number.isFinite(inp.aim)) d.aimWant = inp.aim;
    if (Number.isFinite(inp.aimX) && Number.isFinite(inp.aimY)) d.pt = { x: inp.aimX, y: inp.aimY };
    else if (Number.isFinite(inp.aim)) d.pt = null;          // an angle-only input drops the point
    if (d.pt && dist(d.pt.x, d.pt.y, d.body[0].x, d.body[0].y) > 0.2) d.aimWant = Math.atan2(d.pt.y - d.body[0].y, d.pt.x - d.body[0].x);   // follows the point while the head moves
    turnAim(d);
    if (typeof inp.fire === 'boolean') d.fire = inp.fire;
    if (typeof inp.cast === 'boolean') d.cast = inp.cast;
    if (typeof inp.skill === 'boolean') d.use = inp.skill;
    moveDragon(s, d);
  });
  bump(s, alive);
  moveBullets(s);
  tickMines(s);
  const dead = alive.filter(isDead);
  for (const d of dead) scatter(s, d);
  tickPoint(s);
  for (const [id, d] of Object.entries(s.dragons)) {
    if (!d.alive) continue;
    cutDead(s, d);
    collect(s, d);
    fire(s, id, d);
    autoFire(s, id, d);
    launch(s, id, d);
    useSkill(s, id, d);
    storm(s, d);
    status(d);
    regen(d);
  }
}

// Bullets fly straight and die on a dragon (damage), a wall, the border, or at the end of their range. Missiles also turn
// toward the nearest other dragon. px/py = position one tick ago, used by the renderer to interpolate.
function moveBullets(s) {
  s.bullets = s.bullets.filter((b) => {
    b.px = b.x;
    b.py = b.y;
    if (b.kind === 'missile') seek(s, b);
    b.x += b.vx;
    b.y += b.vy;
    const hit = hitDragon(s, b);                       // dragons first: a shot that touched a block this tick still lands
    if (hit) { strike(s, b, hit); return false; }
    if (hitsWall(s, b.x, b.y, b.r)) { impact(s, b); return false; }
    if (--b.ttl > 0) return true;
    s.events.push({ t: b.kind === 'missile' ? 'boom' : 'fizzle', x: b.x, y: b.y, c: s.dragons[b.owner]?.color });
    return false;
  });
}

// Turn a missile toward the nearest other living dragon inside its seek radius (no target = straight on).
function seek(s, b) {
  const w = WEAPONS.missile;
  let best, bd = w.seek;
  for (const [id, o] of Object.entries(s.dragons)) {
    if (!o.alive || id === b.owner) continue;
    const dd = dist(b.x, b.y, o.body[0].x, o.body[0].y);
    if (dd < bd) { bd = dd; best = o.body[0]; }
  }
  if (!best) return;
  const a = Math.atan2(b.vy, b.vx);
  const na = a + Math.max(-w.turn, Math.min(w.turn, angleDiff(a, Math.atan2(best.y - b.y, best.x - b.x))));
  b.vx = Math.cos(na) * w.speed * DT;
  b.vy = Math.sin(na) * w.speed * DT;
}

// Where along the bullet's last step (0..1) is the point (x, y) closest.
function along(b, x, y) {
  const dx = b.x - b.px, dy = b.y - b.py, len = dx * dx + dy * dy;
  return len ? Math.min(1, Math.max(0, ((x - b.px) * dx + (y - b.py) * dy) / len)) : 0;
}

// The first block of another dragon that the bullet's last step passed through (swept, so a fast shot cannot skip a
// block). A block counts at where it is now and where it was one tick ago. The owner is never hit.
export function hitDragon(s, b) {          // exported for tools/test-modules.mjs (the armor tests)
  let best;
  for (const [id, o] of Object.entries(s.dragons)) {
    if (!o.alive || id === b.owner) continue;
    const k = hitK(o);
    o.body.forEach((seg, i) => {
      for (const [x, y] of [[seg.x, seg.y], [seg.px, seg.py]]) {
        const t = along(b, x, y);
        if (dist(b.px + (b.x - b.px) * t, b.py + (b.y - b.py) * t, x, y) < b.r + (i ? SEG_R : HEAD_R) * k && (!best || t < best.t)) best = { o, seg, t };
      }
    });
  }
  return best;
}

// Apply a hit: damage, then the effect (a missile explodes, a bullet sparks).
function strike(s, b, { o, seg, t }) {
  const x = b.px + (b.x - b.px) * t, y = b.py + (b.y - b.py) * t, shielded = seg === o.body[0] && o.shield > 0 && !o.emp;
  hurt(o, seg, b.dmg, b.owner);
  const e = { t: b.kind === 'missile' ? 'boom' : 'hit', x, y, a: Math.atan2(b.vy, b.vx), c: o.color, shield: shielded };
  s.events.push(e);
}

// Damage one block. The shield only covers the head: it soaks head hits and grinding, body blocks take the full damage. An EMP'd
// dragon (d.emp) has no shield at all for a moment: the pool stays as it was and soaks nothing.
// Any damage restarts the shield refill timer. `by` = id of the dragon that did it (nothing for a wall): it is remembered for
// KILL_CREDIT ticks so a death can be credited. A block at 0 HP is dealt with later in the same tick (cut or death).
function hurt(d, seg, amount, by) {
  d.sdelay = SHIELD_DELAY;
  if (by) { d.by = by; d.byAge = 0; }
  if (seg === d.body[0] && !d.emp) {
    const soak = Math.min(d.shield, amount);
    d.shield -= soak;
    amount -= soak;
  }
  seg.hp -= amount;
}

// After SHIELD_DELAY quiet ticks the shield refills toward its cap (the shield blocks that are left), but only while the
// dragon has a core and no EMP on it.
function regen(d) {
  if (d.sdelay > 0) { d.sdelay--; return; }
  const cap = statsOf(d).shieldMax;
  if (powered(d) && !d.emp && d.shield < cap) d.shield = Math.min(cap, d.shield + SHIELD_REGEN * DT);
}

// The equipped skill (E). Needs a core, no EMP on it and a ready cooldown (d.scd = ticks until the next cast, counted from the cast).
// No core or an EMP stops a running skill. Wing Boost: BOOST_TICKS of BOOST_MULT x speed (moveDragon reads d.boost). Repair: d.heal
// ticks of healing. Fire Breath: d.breath ticks of flame. EMP and Tail Mines are instant.
function useSkill(s, id, d) {
  d.scd = Math.max(d.scd - 1, 0);
  if (!powered(d) || d.emp > 0) { d.boost = d.breath = d.heal = 0; return; }
  if (d.boost > 0) d.boost--;
  if (d.breath > 0) { d.breath--; flame(s, id, d); }
  if (d.heal > 0) { d.heal--; d.body[0].hp = Math.min(d.body[0].max, d.body[0].hp + REPAIR_HP / REPAIR_TICKS); }
  if (!d.use || d.scd > 0) return;
  d.scd = SKILL_CD[d.equip];
  const h = d.body[0];
  if (d.equip === 'boost') { d.boost = BOOST_TICKS; s.events.push({ t: 'boost', x: h.x, y: h.y, a: d.angle, c: d.color }); }
  else if (d.equip === 'repair') { d.heal = REPAIR_TICKS; s.events.push({ t: 'repair', x: h.x, y: h.y, c: d.color }); }
  else if (d.equip === 'breath') d.breath = BREATH_TICKS;
  else if (d.equip === 'emp') pulse(s, id, d);
  else layMine(s, id, d);
}

// One tick of flame: the first block of every other dragon that sits inside the cone (BREATH_RANGE long, BREATH_HALF either side of
// the turret, no wall in between) takes BREATH_DPS x DT, and that dragon burns.
function flame(s, id, d) {
  const h = d.body[0], dmg = BREATH_DPS * DT * damageMult(d);
  for (const o of Object.values(s.dragons)) {
    if (o === d || !o.alive) continue;
    let best, bd = BREATH_RANGE;
    for (const seg of o.body) {
      const dd = dist(h.x, h.y, seg.x, seg.y);
      if (dd < bd && Math.abs(angleDiff(d.aim, Math.atan2(seg.y - h.y, seg.x - h.x))) < BREATH_HALF && clear(s, h.x, h.y, seg.x, seg.y)) { bd = dd; best = seg; }
    }
    if (!best) continue;
    hurt(o, best, dmg, id);
    o.burn = BURN_TICKS;
    o.burnBy = id;
  }
  s.events.push({ t: 'flame', x: h.x + Math.cos(d.aim) * 0.6, y: h.y + Math.sin(d.aim) * 0.6, a: d.aim, c: d.color });
}

// EMP pulse: every other dragon with a block within EMP_RADIUS of the head is disabled for EMP_TICKS, a running skill of it stops.
function pulse(s, id, d) {
  const h = d.body[0];
  for (const [oid, o] of Object.entries(s.dragons)) {
    if (!o.alive || oid === id || !o.body.some((b) => dist(h.x, h.y, b.x, b.y) < EMP_RADIUS)) continue;
    o.emp = EMP_TICKS;
    o.boost = o.breath = o.heal = 0;
  }
  s.events.push({ t: 'emp', x: h.x, y: h.y, r: EMP_RADIUS, c: d.color });
}

// Drop a mine on the tail block. Over MAX_MINES the dragon's oldest mine goes.
function layMine(s, id, d) {
  const tail = d.body.at(-1), own = s.mines.filter((m) => m.owner === id);
  if (own.length >= MAX_MINES) s.mines.splice(s.mines.indexOf(own[0]), 1);
  s.mines.push({ x: tail.x, y: tail.y, owner: id, color: d.color, dmg: MINE_DMG * damageMult(d), ttl: MINE_TTL });
  s.events.push({ t: 'mine', x: tail.x, y: tail.y, c: d.color });
}

// Mines age, and the first block of another dragon that touches one sets it off: damage (the shield soaks a head hit) and a blast.
function tickMines(s) {
  s.mines = s.mines.filter((m) => {
    if (--m.ttl <= 0) return false;
    for (const [id, o] of Object.entries(s.dragons)) {
      if (!o.alive || id === m.owner) continue;
      const k = hitK(o), seg = o.body.find((b, i) => dist(b.x, b.y, m.x, m.y) < MINE_R + (i ? SEG_R : HEAD_R) * k);
      if (!seg) continue;
      hurt(o, seg, m.dmg, m.owner);
      s.events.push({ t: 'boom', x: m.x, y: m.y, c: o.color });
      return false;
    }
    return true;
  });
}

// ---- zone (see ZONE_PHASES) ----
// The circle everything is measured against: `inZone` = the current safe circle (outside it is the storm), `inNext` = the circle it is closing onto
// (where bots go, where loot and the point are placed), both true everywhere when there is no zone. `zoneFrac` = the next circle's share of the map, so
// pickup quotas shrink with it instead of piling up in a small circle.
export const inZone = (s, x, y) => !s.zone || dist(x, y, s.zone.x, s.zone.y) <= s.zone.r;
export const inNext = (s, x, y, margin = 0) => !s.zone || dist(x, y, s.zone.nx, s.zone.ny) <= s.zone.nr - margin;
export const zoneFrac = (s) => (s.zone ? Math.min(1, (Math.PI * s.zone.nr ** 2) / (s.w * s.h)) : 1);

// A new round: the zone starts as a circle that covers the whole map and shows the first smaller circle.
export function startZone(s) {
  const z = (s.zone = { x: s.w / 2, y: s.h / 2, r: Math.hypot(s.w, s.h) / 2, fx: 0, fy: 0, fr: 0, nx: 0, ny: 0, nr: 0, phase: 0, stage: 'wait', t: 0, len: 0, dps: 0 });
  nextCircle(s, z);
}

// Pick the next circle: its center is a uniform random spot that keeps it inside the current circle (and a bit away from the map edge), then wait.
// A point that would be left outside it jumps inside.
function nextCircle(s, z) {
  const ph = ZONE_PHASES[z.phase], nr = Math.min(ph.r, z.r), m = Math.min(25, s.w / 4, s.h / 4);
  let x, y;
  for (let i = 0; i < 30; i++) {                      // a center on open ground (not inside a wall), the last try is taken as it is
    [x, y] = inDisc(z.x, z.y, z.r - nr);
    x = Math.min(Math.max(x, m), s.w - m);
    y = Math.min(Math.max(y, m), s.h - m);
    if (!hitsWall(s, x, y, 3)) break;
  }
  Object.assign(z, { nx: x, ny: y, nr, stage: 'wait', t: ph.wait, len: ph.wait });
  if (s.point && !inNext(s, s.point.x, s.point.y)) placePoint(s);
}

function tickZone(s) {
  const z = s.zone;
  if (!z) return;
  z.t--;
  if (z.stage === 'shrink') {                         // the edge slides onto the next circle
    const u = 1 - z.t / z.len;
    z.x = z.fx + (z.nx - z.fx) * u;
    z.y = z.fy + (z.ny - z.fy) * u;
    z.r = z.fr + (z.nr - z.fr) * u;
  }
  if (z.t > 0) return;
  if (z.stage === 'wait') {                           // wait over: the edge starts to close, with the storm of this phase
    const ph = ZONE_PHASES[z.phase];
    Object.assign(z, { stage: 'shrink', t: ph.shrink, len: ph.shrink, fx: z.x, fy: z.y, fr: z.r, dps: ph.dps });
    s.events.push({ t: 'zone', closing: true });
  } else if (z.stage === 'shrink') {                  // closed: the next phase, or the last circle for a while
    Object.assign(z, { x: z.nx, y: z.ny, r: z.nr });
    if (++z.phase < ZONE_PHASES.length) nextCircle(s, z);
    else Object.assign(z, { stage: 'hold', t: ZONE_HOLD, len: ZONE_HOLD });
  } else {                                            // held long enough: a new round at full size
    startZone(s);
    s.events.push({ t: 'zone', reset: true });
  }
}

// The storm: a head outside the safe circle takes the closing circle's damage per second. The head shield soaks it (like grinding), and no
// `by`, so nobody gets a kill for it.
function storm(s, d) {
  const z = s.zone, h = d.body[0];
  if (z && z.dps && !inZone(s, h.x, h.y)) hurt(d, h, z.dps * DT);
}

// ---- objective (see POINT_R) ----
export function startObjective(s) {
  s.point = { x: s.w / 2, y: s.h / 2, r: POINT_R, owner: null, p: 0, n: 0, wait: 0 };
  placePoint(s);
}

// Put the point on open ground (a whole POINT_R disc free of walls; after 60 failed tries a smaller one): inside the middle 60% of the next circle
// when there is a zone, anywhere away from the border when there is not. No spot found = it stays where it was.
function placePoint(s) {
  const pt = s.point, z = s.zone;
  for (let i = 0; i < 120; i++) {
    const [x, y] = z ? inDisc(z.nx, z.ny, z.nr * 0.6) : [rand(15, s.w - 15), rand(15, s.h - 15)];
    if (hitsWall(s, x, y, i < 60 ? POINT_R : 1.5)) continue;
    Object.assign(pt, { x, y, owner: null, p: 0, n: 0, wait: 0 });
    s.events.push({ t: 'point', x, y });
    return;
  }
}

// Heads inside the point count. One dragon alone fills the bar (someone else's progress drains first, 2 per tick), two or more freeze it, an
// empty point slowly drains. A full bar is a capture. After a capture the point rests for POINT_PAUSE ticks (the loot lies there), then it jumps.
function tickPoint(s) {
  const pt = s.point;
  if (!pt) return;
  if (pt.wait > 0) { if (--pt.wait === 0) placePoint(s); return; }
  const on = Object.values(s.dragons).filter((d) => d.alive && dist(d.body[0].x, d.body[0].y, pt.x, pt.y) < pt.r);
  pt.n = on.length;
  if (on.length > 1) return;
  if (!on.length) { pt.p = Math.max(0, pt.p - 0.5); if (!pt.p) pt.owner = null; return; }
  const d = on[0];
  if (pt.owner && pt.owner !== d.id) { pt.p -= 2; if (pt.p > 0) return; pt.p = 0; }
  pt.owner = d.id;
  if (++pt.p < POINT_TICKS) return;
  for (let i = 0; i < POINT_SHARDS; i++) eatShard(s, d);          // one level
  for (let i = 0; i < POINT_ORBS; i++) { const [x, y] = inDisc(pt.x, pt.y, 2); s.pickups.push({ x, y, type: pick(TYPES), color: d.color }); }
  s.events.push({ t: 'capture', x: pt.x, y: pt.y, c: d.color, id: d.id, k: d.name });
  Object.assign(pt, { owner: null, p: 0, n: 0, wait: POINT_PAUSE });
}

// Status counters: Burn hurts the head every tick (the shield soaks it) and runs out; EMP just runs out (hurt, regen and useSkill read it).
function status(d) {
  d.byAge++;
  if (d.burn > 0) { d.burn--; hurt(d, d.body[0], BURN_DPS * DT, d.burnBy); }
  if (d.emp > 0) d.emp--;
}

// Keep the core mid-body: when the middle block is a plate, the core and that plate swap type and HP (nothing moves, and
// modules never move). Called after the body grows or is cut.
function centerCore(d) {
  const c = d.body.findIndex((b) => b.type === 'core'), m = Math.max(1, d.body.length >> 1);
  if (c < 0 || c === m || d.body[m]?.type !== 'plate') return;
  const [core, plate] = [d.body[c], d.body[m]];
  for (const k of ['type', 'hp', 'max']) [core[k], plate[k]] = [plate[k], core[k]];
}

// The turret turns toward the wanted aim at AIM_TURN, so a flick of the mouse is not an instant 180 degree turn.
function turnAim(d) {
  const max = AIM_TURN * DT;
  d.aim += Math.max(-max, Math.min(max, angleDiff(d.aim, d.aimWant)));
}

// Find the surface the projectile hit (bisect the last step) and report it.
function impact(s, b) {
  let lo = 0, hi = 1;
  const at = (f) => [b.px + (b.x - b.px) * f, b.py + (b.y - b.py) * f];
  for (let i = 0; i < 6; i++) {
    const m = (lo + hi) / 2;
    if (hitsWall(s, ...at(m), b.r)) hi = m; else lo = m;
  }
  const [x, y] = at(lo), [hx, hy] = at(hi);
  const edge = hx < b.r * 1.5 || hy < b.r * 1.5 || hx > s.w - b.r * 1.5 || hy > s.h - b.r * 1.5;
  s.events.push({ t: b.kind === 'missile' ? 'boom' : 'wall', x, y, a: Math.atan2(b.vy, b.vx), edge, c: s.dragons[b.owner]?.color });
}

function shoot(s, id, d, kind, x, y, a, extra = {}) {
  const w = WEAPONS[kind], speed = w.speed * DT;
  if (hitsWall(s, x, y, w.r)) {                          // the barrel tip is inside a wall: the shot dies on the spot
    s.events.push({ t: kind === 'missile' ? 'boom' : 'wall', x, y, a, edge: false, c: d.color });
    return;
  }
  s.bullets.push({ x, y, px: x, py: y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: w.r, owner: id, kind,
    ttl: ttlOf(w), life: ttlOf(w), dmg: w.dmg * damageMult(d), ...extra });
}

// Hold fire: one bullet per barrel (head + gun blocks), from the tip of each barrel, along the aim fanned out by `spread`.
function fire(s, id, d) {
  d.reload = Math.max(d.reload - 1, -1);                 // floor of -1 so a long pause does not store a burst
  if (!d.fire || d.reload > 0) return;
  d.reload += VOLLEY_TICKS / (1 + RAPID_STEP * statsOf(d).rapid);
  const k = scaleOf(d), barrels = barrelsOf(d);
  barrels.forEach((seg, j) => {
    const a = barrelAngle(d, seg, j, barrels.length);
    const x = seg.x + Math.cos(a) * GUN_LEN * k, y = seg.y + Math.sin(a) * GUN_LEN * k;
    shoot(s, id, d, 'basic', x, y, a);
    s.events.push({ t: 'muzzle', x, y, a, c: d.color });
  });
}

// Tail guns: every tick each one turns toward the nearest enemy block in range with no wall in between (g.ta, for the renderer) and,
// when the shared cooldown d.acd is over, all that have a target fire one small shot. No trigger, no aim, no core needed.
function autoFire(s, id, d) {
  d.acd = Math.max(d.acd - 1, 0);
  const k = scaleOf(d);
  let fired = false;
  for (const g of autosOf(d)) {
    let best, bd = WEAPONS.auto.range;
    for (const [oid, o] of Object.entries(s.dragons)) {
      if (!o.alive || oid === id) continue;
      for (const seg of o.body) {
        const dd = dist(g.x, g.y, seg.x, seg.y);
        if (dd < bd && clear(s, g.x, g.y, seg.x, seg.y)) { bd = dd; best = seg; }
      }
    }
    if (!best) continue;
    const a = g.ta = Math.atan2(best.y - g.y, best.x - g.x);
    if (d.acd > 0) continue;
    const x = g.x + Math.cos(a) * GUN_LEN * 0.6 * k, y = g.y + Math.sin(a) * GUN_LEN * 0.6 * k;
    shoot(s, id, d, 'auto', x, y, a);
    s.events.push({ t: 'muzzle', x, y, a, c: d.color, small: true });
    fired = true;
  }
  if (fired) d.acd = AUTO_TICKS;
}

// Right click: a salvo of missiles from the head, spread a little, then a cooldown.
function launch(s, id, d) {
  d.mcd = Math.max(d.mcd - 1, 0);
  if (!d.cast || d.mcd > 0) return;
  d.mcd = MISSILE_CD;
  const head = d.body[0], k = scaleOf(d), n = statsOf(d).missiles;
  for (let i = 0; i < n; i++) {
    const a = d.aim + (i - (n - 1) / 2) * 0.22;
    const x = head.x + Math.cos(a) * GUN_LEN * k, y = head.y + Math.sin(a) * GUN_LEN * k;
    shoot(s, id, d, 'missile', x, y, a);
    s.events.push({ t: 'muzzle', x, y, a, c: d.color, big: true });
  }
}

function moveDragon(s, d) {
  for (const seg of d.body) { seg.px = seg.x; seg.py = seg.y; }
  const max = turnRate(d) * DT;
  d.angle += Math.max(-max, Math.min(max, angleDiff(d.angle, d.target)));
  const head = d.body[0], v = SPEED * DT * (d.boost > 0 ? BOOST_MULT : d.grind ? GRIND_SLOW : 1);   // a boost ignores the grind slow
  head.x += Math.cos(d.angle) * v;
  head.y += Math.sin(d.angle) * v;
  d.grind = pushOut(s, head, HEAD_WALL_R * scaleOf(d)) > 0.01;     // pressed into a wall or the border: slide, slow down, chip
  if (d.grind) {
    hurt(d, head, GRIND_DPS * DT);
    s.events.push({ t: 'grind', x: head.x, y: head.y, a: d.angle, c: d.color });
  }
  // each block follows the one in front, never farther than the spacing (spacing grows with size)
  const gap = SPACING * scaleOf(d);
  for (let i = 1; i < d.body.length; i++) {
    const prev = d.body[i - 1], seg = d.body[i];
    const dx = seg.x - prev.x, dy = seg.y - prev.y, len = Math.hypot(dx, dy);
    if (len > gap) {
      seg.x = prev.x + (dx * gap) / len;
      seg.y = prev.y + (dy * gap) / len;
    }
    const moved = pushOut(s, seg, SEG_WALL_R * scaleOf(d));      // blocks never sit inside a wall
    if (moved > 0.03 && i % 2 === 0) s.events.push({ t: 'scrape', x: seg.x, y: seg.y, c: d.color });
  }
}

// Death: head HP at 0 (shots, grinding a wall, bumping another dragon). Touching another dragon only hurts, it does not kill.
const isDead = (d) => d.body[0].hp <= 0;

// Dragon vs dragon: every pair of touching blocks (head or body, either dragon) is pushed apart half each (then out of any wall)
// and both blocks take BUMP_DPS. A block is hurt once per tick. A touching head grinds: it is slowed like on a wall.
// One `bump` event per pair of dragons per tick, at the first contact.
function bump(s, list) {
  const hurt1 = new Set();
  const shove = (d, seg, i, dx, dy) => {
    seg.x += dx;
    seg.y += dy;
    pushOut(s, seg, (i ? SEG_WALL_R : HEAD_WALL_R) * scaleOf(d));
  };
  for (let a = 0; a < list.length; a++) {
    for (let b = a + 1; b < list.length; b++) {
      const A = list[a], B = list[b], ka = hitK(A), kb = hitK(B);
      let told = false;
      A.body.forEach((p, i) => B.body.forEach((q, j) => {
        const need = TOUCH * ((i ? SEG_R : HEAD_R) * ka + (j ? SEG_R : HEAD_R) * kb);
        let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
        if (d >= need) return;
        if (d < 1e-6) { dx = Math.cos(A.angle); dy = Math.sin(A.angle); d = 1; }      // exactly on top of each other: split along A's heading
        const push = (need - d) / 2, nx = dx / d, ny = dy / d;
        shove(A, p, i, -nx * push, -ny * push);
        shove(B, q, j, nx * push, ny * push);
        for (const [dr, seg, other] of [[A, p, B], [B, q, A]]) if (!hurt1.has(seg)) { hurt1.add(seg); hurt(dr, seg, BUMP_DPS * DT, other.id); }
        if (!i) A.grind = true;
        if (!j) B.grind = true;
        if (!told) { told = true; s.events.push({ t: 'bump', x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, a: Math.atan2(dy, dx), c: A.color, c2: B.color }); }
      }));
    }
  }
}

// Blocks turn into pickups in the dragon's color. A module drops the orb of its own type (a gun block drops a gun orb),
// a plate or the head drops a random orb half of the time. On top of that about 2 shards per block (and `bonus` more).
function drop(s, d, blocks, bonus = 0) {
  const put = (x, y, type) => s.pickups.push({
    x: Math.min(Math.max(x, 0.3), s.w - 0.3), y: Math.min(Math.max(y, 0.3), s.h - 0.3), type, color: d.color });
  for (const seg of blocks) {
    if (TYPES.includes(seg.type)) put(seg.x, seg.y, seg.type);
    else if (Math.random() < PLATE_ORB) put(seg.x, seg.y, pick(TYPES));
  }
  const shards = Math.min(120, blocks.length * 2 + bonus);
  for (let i = 0; i < shards; i++) {
    const seg = blocks[i % blocks.length];
    put(seg.x + rand(-0.5, 0.5), seg.y + rand(-0.5, 0.5), 'frag');
  }
}

// Death: the whole dragon scatters (plus half of the shards it ate). The last dragon that hurt it within KILL_CREDIT ticks gets
// the kill (s.score, and a `kill` event for the banner and the standing); none = it just died (a wall, a burn that outlived its owner...).
function scatter(s, d) {
  const by = d.by && d.byAge <= KILL_CREDIT && d.by !== d.id ? s.dragons[d.by] : null;
  const sc = (id) => (s.score[id] ??= { kills: 0, deaths: 0 });
  sc(d.id).deaths++;
  if (by) sc(by.id).kills++;
  s.events.push({ t: 'kill', kid: by?.id, k: by?.name, kc: by?.color, vid: d.id, v: d.name, vc: d.color });
  s.events.push({ t: 'death', x: d.body[0].x, y: d.body[0].y, c: d.color, k: scaleOf(d) });
  drop(s, d, d.body, Math.floor(d.frags / 2));
  d.alive = false;
  d.body = [];
}

// Cut rule: a block behind the head at 0 HP cuts the dragon there. It and everything behind it scatter, the front lives.
function cutDead(s, d) {
  const i = d.body.findIndex((seg, n) => n > 0 && seg.hp <= 0);
  if (i < 0) return;
  s.events.push({ t: 'cut', x: d.body[i].x, y: d.body[i].y, c: d.color, k: scaleOf(d) });
  drop(s, d, d.body.slice(i));
  d.body.length = i;
  d.shield = Math.min(d.shield, statsOf(d).shieldMax);     // a cut shield block takes its HP with it
  centerCore(d);
}

function collect(s, d) {
  const h = d.body[0], range = PICKUP_RANGE * scaleOf(d);
  for (let i = s.pickups.length - 1; i >= 0; i--) {
    const p = s.pickups[i];
    if (dist(h.x, h.y, p.x, p.y) > range) continue;
    s.pickups.splice(i, 1);
    s.events.push({ t: 'pickup', x: p.x, y: p.y, c: p.color, orb: p.type !== 'frag' });
    if (p.type === 'frag') { eatShard(s, d); continue; }
    // every orb adds a block at the tail, of its own type; at the cap for that type AT THIS LEVEL (capOf) it is only a plate (modules never exceed the caps).
    // A dragon without a core grows one first: the orb becomes the core (no shield refill and no skill until then)
    const type = !hasCore(d) ? 'core' : d.body.filter((b) => b.type === p.type).length < capOf(p.type, d.level) ? p.type : 'plate';
    growTail(d, type);
    centerCore(d);
    if (type === 'shield') d.shield = Math.min(statsOf(d).shieldMax, d.shield + SHIELD_STEP);   // a fresh shield block comes charged
  }
}

// An orb adds one block of the given type at the tail.
function growTail(d, type) {
  const tail = d.body.at(-1), max = Math.round(baseHp(type) * hpMult(d.level));
  d.body.push({ x: tail.x, y: tail.y, px: tail.px, py: tail.py, hp: max, max, type });
}

// A shard is XP. Every FRAGS_PER_LEVEL shards = a level: all blocks get more max HP (and heal by the gain).
function eatShard(s, d) {
  d.frags++;
  const level = Math.floor(Math.min(d.frags, MAX_FRAGS) / FRAGS_PER_LEVEL);
  if (level === d.level) return;
  d.level = level;
  s.events.push({ t: 'level', x: d.body[0].x, y: d.body[0].y, c: d.color });
  d.body.forEach((seg) => {
    const max = Math.round(baseHp(seg.type) * hpMult(level));
    seg.hp += max - seg.max;
    seg.max = max;
  });
}

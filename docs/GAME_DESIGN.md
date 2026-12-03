# GAME DESIGN (gameplay rules, balance, perks, skills)

Status tags: CONFIRMED (user agreed), PROPOSED (my default, waiting for user).
All numbers live as constants at the top of `public/shared/sim.js` so they can be tuned in one place.
Units: 1 unit is about one body-segment width.

## Core loop
- Guest enters name + color, joins a room (or the public Hotpot, see Rounds and Hotpot) and plays. A round ends when the last circle has held; the top of the standing wins (Session 21, replaces "last dragon alive wins": dragons respawn, so there is never a last one). CONFIRMED (rooms), PROPOSED (the win rule)
- Only the CAMERA and the SNAKE MOVEMENT are copied from slither.io. The look is not: dragons are SQUARE blocks like the sketch, not circles. CONFIRMED
- The dragon always moves forward; WASD (or arrows) sets the direction it turns toward: W up, A left, S down, D right, diagonals by holding two keys, no key = keep heading. The mouse is NOT used for steering. CONFIRMED
- Longer dragons turn slower. PROPOSED
- Death: head HP reaches 0 (shots, grinding a wall, grinding another dragon). No self-collision. Walls, the border AND other dragons do NOT kill by touching: a mechanical dragon grinds (see Walls and Dragons grind each other). CONFIRMED (user requests, Sessions 11 and 15)
- Collecting an orb (gun, rapid, shield, missile) adds one body block OF ITS OWN TYPE at the tail (see Modules). CONFIRMED
- Collecting small shards (see Shards) levels the dragon up. CONFIRMED
- On death every block scatters as pickups tinted with the dragon's color: a module drops the orb of its own type, a plate or the head a random orb half of the time, plus shards. CONFIRMED (Pass A)
- Every part has HP. When a segment reaches 0 HP the dragon is cut there: segments behind it scatter as pickups, the front part lives. CONFIRMED
- Head HP 0 = death. CONFIRMED
- Goal: LONG battles, nothing overpowered. CONFIRMED

## Controls (desktop only, touch is parked)
| Input | Action |
|---|---|
| W A S D (or arrows) | Steer: the head turns toward that direction (Phase 1, built) |
| Mouse move | Aim (crosshair cursor) and camera pan: the camera drifts 40% of the way toward the cursor (built) |
| Left click (hold) | Basic attack, fires toward the cursor (built, damages other dragons) |
| Right click (hold) | Cast Missile (built early; the skill slot / cycling arrives in Phase 6) |
| E (hold) | Cast the equipped skill, Wing Boost (built, Session 15). Needs a core |
| Mouse wheel or Q | Cycle skills: NOT built, a dragon equips one skill, nothing to cycle |
| 1 / 2 / 3 | Choose a card when offered (Phase 7) |

Browser-native: `mousemove`, `mousedown`/`mouseup`, `contextmenu` (preventDefault), `wheel`, `keydown`.
Camera follows your head and zooms out as the dragon grows (slither-style): view width = 32 x (1 + 0.8 x (bulk - 1)), capped at 96 units, where bulk = shard size x (1 + 0.03 per block beyond 5). Right click holds = cast missiles (built early, Combat pass).

## Movement and collision numbers (built in Phase 1, PROPOSED, tune in play)
| Constant | Value |
|---|---|
| Sim tick | 20 per second |
| Speed | 6 units/s, always forward |
| Turn rate | 4.5 rad/s minus 0.04 per segment, floor 1.5 rad/s |
| Block spacing | 0.8 units |
| Drawn square side: head / body block / orb / shard | 0.95 / 0.7 / 0.7 / 0.3 (all times dragon size for the dragon) |
| Collision circles: head / body block | radius 0.5 / 0.4 (between the inscribed and circumscribed circle of the square) |
| Touch distance (any block to any block of another dragon) | 0.82 x sum of radii (`TOUCH`) = 0.74 for two heads at size 1 (a bit under touching, forgiving) |
| Pickup collect range | 0.8 x dragon size |
| Start length | 5 segments |
| Maps | Session 35: 5 maps picked at random each round (never the same twice in a row): Classic Arena, Volcano Caldera, Frozen Lake, Sunken Temple, Overgrown Jungle. Same size and the same mirrored build rules, only the walls and the look differ. Floor decals are visual only. 400 x 300 units (Session 23: x4 the area of the old 200 x 150, wall positions and lengths, pools and the emblem scaled x2 per side by `S` in `public/shared/map.js`; Session 24: wall THICKNESS stays 3 to 4 units, mirrored after scaling), rectangle (sketch), the border grinds like a wall |
| Walls | rectangles `{x, y, w, h}`. Collision box = the top face plus the front lip (`WALL_LIP` 0.7, below the face). The HEAD is pushed out (circle radius 0.6 x size), slides along the wall, moves at 60% speed (`GRIND_SLOW`) and loses 15 HP/s (`GRIND_DPS`, shield first) while pressed in, so a 150 HP head lasts 10 s pinned head-on. The border works the same. Body blocks are pushed out (radius 0.45 x size, no damage); bullets and missiles die on them. PROPOSED numbers. 50 walls, 8.7% of the area, at least 5 units between walls so a size x2 dragon fits |
| Spawn | random spot, at least 6 from other dragons, clear of walls, and 15 units of open ground straight ahead (about 2.5 s) |

Body = chain: each block follows the one in front and is never farther than the spacing (spacing grows with size). Blocks are drawn as squares turned toward the block in front; collisions use the circles above.

## Combat balance targets (PROPOSED, Phases 5 to 7)
- Time to kill, 1v1, base kit, real accuracy: about 40 s.
- Fully stacked build: about 15 s.
- Nothing stacks forever: every stat pickup has a cap.

| Constant | Value |
|---|---|
| Head HP | 150 |
| Segment HP | 50 |
| Basic bullet damage | 4 |
| Base fire rate | 2.5 shots/s |
| Bullet speed | 12 units/s = 0.6 units per tick. Walls are at least 3 units thick, so a per-tick wall check cannot skip one (tested: 3000 aimed shots at a 3x3 pillar, 0 leaked). Bullet radius 0.15 + body block radius 0.4 = 0.55 < 0.6, so a grazing shot could skip a block: add a swept check when damage is built. |
| Bullet range | 15 units (basic), 26 units (missile, 9 units/s, 10 dmg, homing within 18 units, turn 0.1 rad/tick, 6 s cooldown). Short on purpose so guns cannot snipe across the screen. Table: `WEAPONS` in `sim.js` (PROPOSED, was 24 / 36) |
| Fire rate | 2.5 volleys/s; each volley is one bullet per barrel (PROPOSED, matches the 2.5 shots/s target) |

## Shards (XP, built in Phase 1, PROPOSED numbers)
Small glowing diamonds with no name. Eating shards levels the dragon up.
- Spawn on the map (practice keeps 120) and drop when a dragon dies: about 2 per block plus half of the shards it ate (max 120).
- Eating a shard does NOT add a block. It adds to the dragon's shard count.
- Every 10 shards = 1 level. Each level: +10% max HP on every block (and heals by the gained amount), +8% damage (applies once attacks exist in Phase 5).
- Body size grows gradually: +1% per shard, so x2 at 100 shards. Bigger size also means longer block spacing, a bigger hitbox and a wider camera view.
- Cap: effects stop at 100 shards (level 10, x2 size). Shards beyond that are still collected.
- Orbs (below) are separate: they add a body block and later give weapons/shield/missiles.

## Modules (Pass A, Session 13: typed blocks; numbers PROPOSED, constants in `sim.js`)
Every block has a type. The starter dragon is a head and 4 plates. Picking up an orb adds a block of that orb's type at the tail; at the cap for its type the orb becomes a plate (the body still grows). All module stats are counted from the blocks, so cutting a block takes its module away. The head carries a free base kit (1 barrel, 1 missile per cast), so a cut can never leave a dragon unable to shoot.
| Block | HP | What it gives | Max blocks | Look |
|---|---|---|---|---|
| Head | 150 | base kit: 1 barrel, 1 missile per cast; holds the shield | 1 | skin head + eyes |
| Plate | 70 | nothing, it is the armor (starter filler, what an orb becomes at its cap) | any | plain skin |
| Gun | 50 | +1 barrel mounted on that block (5 barrels with the head). Gun blocks past the 4th are automatic TAIL GUNS (see below) | 8 (4 manual + 4 tail) | barrel + red rim |
| Rapid | 50 | +10% fire rate (up to +50%) | 5 | yellow rim + icon |
| Missile pod | 50 | +1 missile per cast (3 with the head) | 2 | orange rim + icon |
| Shield | 50 | +40 shield cap (cap 120), a new block comes charged | 3 | blue rim + icon |
| Core | 60 | power: the head-shield refill needs it (skills too in Pass B). Not an orb | 1 | green glow |
One core per dragon, in the starter body (head, plate, core, plate, plate), kept in the middle of the body (it swaps place with a plate when the body grows or is cut, modules never move). A cut that takes it away leaves the dragon without a core: no shield refill and no skill (E) until it grows a new one. There is no timer: the next orb it eats becomes the core (in the middle of the body) instead of its own type. The core is the only block that is not an orb: a cut core drops shards and maybe a random orb like a plate. CONFIRMED (user answer, Session 15; before that a new core was built after 5 s).
Loot: cut or dead module blocks drop the orb of their own type, plates and the head drop a random orb 50% of the time, plus the usual shards.

### Tail guns (Session 16, PROPOSED, reading of "more guns on the body, the one in the lower / tail is automatic, much smaller damage")
The 5th to 8th gun block (the rearmost, since orbs grow at the tail) are automatic. No trigger, no aim, no core: each one turns toward the nearest enemy block within 10 units that has no wall in between, and all of them shoot together every 12 ticks (0.6 s). A tail gun shot does 1 damage (a manual barrel 4) and flies 10 units (manual 15), so four tail guns are about 4 damage per 0.6 s against 50 per second for five manual barrels. They are cut off first by a cut at the tail and drop gun orbs. Rapid does not speed them up.

### Short = nimble (Session 14, PROPOSED)
Below 10 blocks a dragon turns faster (up to +1.0 rad/s for a lone head) and its collision circles shrink (up to -20%), so a cut dragon is harder to hit and can get away. Fresh 5 block dragons get about half. Walls and drawing do not change.

### Shooting depth (Session 14, PROPOSED)
- The turret turns toward the cursor at 5 rad/s (a 180 degree flick takes about 0.65 s); shots fly along the turret.
- Every barrel is 0.05 rad from its neighbour (5 barrels = +-0.1 rad): a close-range shotgun (all 5 hit a block at 5 units, 3 at 8, 1 at 15), while a single barrel stays exact.
- Body as armor: a shot hits the first block it touches. A straight chain covers the rear 87 of 360 directions, a coil of 10 blocks covers 265 (a very long body is a rope, not a ring, so 24 blocks covers 120).
- Parked: damage falloff near the end of range.

### Head shield (built, Session 13)
- The shield pool belongs to the head. Hits on the head (bullets, missiles) and wall grinding drain it first; hits on body blocks bypass it completely, so the body is armor and the shield protects only the head.
- It refills at 5 HP/s after 4 s (80 ticks) without any damage (a hit on a body block restarts the timer too), up to 40 per shield block. A cut that removes a shield block clamps the pool to the new cap.

## Zone and control point (built, Session 18, numbers PROPOSED, `ZONE_PHASES` / `POINT_*` in `sim.js`)
- Zone (the PUBG blue zone): a safe circle covers the map at the start and shrinks in 5 phases. Each phase first shows the next circle (white ring) for a wait, then the edge closes onto it. Outside is the storm: a head outside takes damage per second, 2, 4, 7, 11, 16 for the phases (the closing circle's tier), the head shield soaks it, nobody gets a kill for it.
- Timeline (Session 23, user request "8-10 min", seconds, wait + shrink): radius 170 (60 + 45), 110 (50 + 40), 64 (45 + 35), 36 (40 + 30), 18 (35 + 25), 10 (30 + 20), then the last circle holds 45 s, the round ends (results for 10 s) and a new round starts at full size. 6 phases, storm 2 / 4 / 7 / 11 / 16 / 20 per second. 8:20 of play per round (8:30 with results). Measured with 12 bots: 1 to 3 deaths a minute early on, 15 to 22 in minutes 5 to 8.
- Timeline (Session 32, shorter rounds): radius 170 (35 + 30), 110 (30 + 28), 64 (28 + 25), 36 (25 + 22), 18 (22 + 20), 10 (20 + 18), hold 30 s. About 5:33 of play per round. While the first circle waits, every shard counts double (faster start without more pickups on the wire).

## Fun systems (Session 32)
- Kill streaks: `score[id].streak` counts kills since your last death. Kill events carry `streak`, `multi` (kills within 5 s), `shut` (the victim had a 3+ streak), `rev` (you killed whoever last killed you), `bounty`. Callouts for you: DOUBLE/TRIPLE/QUAD KILL, RAMPAGE, KILLING SPREE (3), UNSTOPPABLE (5), GODLIKE (7), LEGENDARY (10), SHUT DOWN, REVENGE, BOUNTY CLAIMED.
- Bounty: the alive player with the most kills (at least 2, ties keep the current holder) is marked: gold aura and label in the arena, gold ring or edge arrow on everyone's minimap. Killing them drops their normal pile plus 30 shards and 4 orbs.
- Supply drops: when a zone phase starts closing (phases 1 to 5), a drop is marked inside the next circle with a 12 s countdown, then lands as a gold crate. Opening it: a new random skill, 15 shards, 3 module blocks (cap rules apply), full shield.
- Bots: medium and hard pick targets by distance, low HP, short body and bounty (hard hunts the bounty from 45 units), go for marked drops within 30-45 units, and retreat toward the safe circle at low HP.
- Crown endgame (Session 33, user picked king of the hill): when the last circle is announced (about 4:25 in), the control point turns into the CROWN at that circle's center. The first head on it holds it; others crowding in do not stop the holder's timer, they must kill or push them off (then the head nearest the center takes it). Crown time per dragon is kept through deaths. 20 s in total wins the round at once. The final hold lasts at most 60 s; if nobody reaches 20 s, the most crown time wins, then kills. Callouts: THE CROWN HAS APPEARED, HALFWAY / ALMOST THERE for the holder, STOP <NAME>! for everyone else at 15 s.
- First crown version froze the timer whenever two heads were on it: in 6 simulated 12-bot rounds nobody ever reached 20 s (best 12 s), every round ended on the timer. With the holder-keeps-it rule, 6 of 6 rounds ended with a crown win 60 to 95 s after it appeared, runner-ups at 7 to 14 s.
- World boss (Session 34): when zone 2 starts closing (about 1:35), THE WYRM is announced (10 s warning, takes that zone's supply drop) and lands in a lair (radius 40 since Session 35, was 16) near the center of the circle; following circles keep the lair inside while it lives. Giant dragon (size 2.6, half speed, level 10 damage), head 1200 HP (900 since Session 37), 23 body blocks of 160 HP with 7 guns (5 barrels + auto tail guns). Specials: a ring of 20 shots every 5 s and homing missiles at up to 3 nearby dragons every 7 s; contact hurts 4x. Truce: while it lives, no damage between players or bots if either one is inside the lair (bullets pass through, homing ignores them). Kill: 2 crates, 8 orbs, the body's own drops + 60 shards; XP 300 for everyone who dealt 20+ damage, +200 for the final blow.
- Lock-in (Session 35, user: "high risk high reward"): while the Wyrm lives, a head that enters the lair is LOCKED IN (`s.boss.in`). The lair edge holds the head (`keepIn` in `moveDragon`) until the Wyrm dies, flies away, or the dragon dies; dragons already inside when it lands are locked too. The storm does not hurt inside the live lair. Respawns never land inside it. Locked-in fighters get +150 XP when it falls (`XP.bossIn`). Session 37: circles still touch the lair but their centre is never inside it (there is always safe ground outside the lair), and the control point and supply drops avoid the lair. Only strong bots enter (Hard, level 4+, or 12+ blocks); the others steer clear of the edge. Bots-only simulation after that: slain in about half of the rounds. Simulation (12 bots, 6 rounds, classic map): slain 5 of 6, 8 to 12 bots locked in per round; across all 5 maps 14 of 20. Not killed: it flies away when zone 5 starts closing.
- Balance by simulation (12 bots, 3 rounds after tuning): slain in 2 of 3 rounds after 94 to 103 s with 8 to 9 helpers, it killed 6 to 10 dragons. Earlier versions (head 4000/2000, shields, lair anywhere in the circle) were never killed: bots arrived late and the zone moved off the lair.
- Account progress (client only, saved on the device in `dragoon.profile`): XP for kills 100, cuts 15 per block (max 4), captures 150, crate 120, bounty 250, level-ups 25, each round 60, top 3 +120, win +250, daily challenge 300. Level n needs 400 + 100n XP. The first 3 looks of each kind are free; the other 50 unlock 2 per level (levels 2 to 26), round-robin skin, gun, bullet, missile. Looks equipped before this update stay owned. 3 daily challenges a day, picked from 9 by the date.
- Dragons respawn and pickups spawn inside the NEXT circle. Pickup quotas scale with the circle's share of the map, so the last circle is not flooded.
- Control point: one at a time, radius 5, placed on open ground inside the next circle. A head alone on it fills a bar in 5 s (someone else's progress drains first, 2 per tick), two or more heads freeze it, an empty point drains slowly. Captured: the holder gets 10 shards (one level), a RANDOM SKILL (see Skills) and 3 module orbs drop on the point (the holder sitting on it usually eats the first ones), the point rests 5 s, then jumps. A point left outside a new next circle jumps inside it.
- Why it is built this way: with orbs thinned to a quarter and caps tied to level, the point is one of the few places to get a level and modules in bulk, so the fights happen there.

## Orbs (4 types from the sketch, retuned)
Session 18: every module type has a cap that grows with level, `round(ceiling x level / 10)`, at least 1: gun blocks 1 / 2 / 2 / 3 / 4 at levels 0 to 4, up to 8 at level 10, rapid up to 5, missile pods up to 2, shield blocks up to 3. An orb past the cap for your level only becomes a plate. Orb density is a quarter of the old one (one constant, `PRACTICE_ORBS` in `main.js`).
Square glowing cards with a letter. Random type on scatter and on the map. Each stacks up to a cap and lasts until death. In Phase 1 an orb only adds a body block.
| # | Pickup | Effect | Cap |
|---|---|---|---|
| 1 | Gun | +1 barrel (every dragon starts with 1). Barrel i is mounted on body block i (block 0 is the head) and every barrel fires one bullet per volley along the cursor aim, from the tip of its barrel. Built; this replaces the earlier "small fan". | 5 barrels |
| 2 | Rapid | +10% fire rate (built) | +50% |
| 3 | Shield | A shield block: +40 shield cap and +40 shield HP at once. Head only, refills after 4 s without damage (see Modules). | 120 |
| 4 | Missile | Every dragon starts with 1 missile per cast; each Missile orb adds 1 (built, Combat pass). | 3 per cast |

Barrels are drawn on the head and on each gun block (the chosen gun sprite); blocks are the chosen skin tinted with the dragon's color. A cut that removes a gun block removes its barrel (stats come from the blocks).

Why change the guns: with free aiming, "bullet 1" and "bullet 2" as two separate bullet types is redundant. Gun (width) vs Rapid (speed) gives a real choice.
Length cap per dragon: TBD in play (every orb adds a block, so scatter can make long dragons fast).

## Skills (E key, cooldown based, no ammo, keeps fights long)
Right click is the Missile (built early). Skills go on E, a dragon holds ONE skill (CONFIRMED, Session 15). Situational skills (Session 23, user request, CONFIRMED): every dragon spawns WITHOUT a skill; capturing the control point gives a random skill, never the one you hold (so a second capture always swaps it), ready at once. It is lost on death and with a new round. The Settings picker and the per-level bot skill lists are gone; bots win skills at the point like players (Easy bots ignore the point, so they rarely have one). A skill needs a core (no core = no skill until a new one is grown) and starts its cooldown when cast.
| Skill | Effect | Cooldown | First build |
|---|---|---|---|
| Homing Missile (starter) | Slow-turning homing missile, 10 damage each. Missile pickups add more per cast. | 6 s | yes |
| Fire Breath | 2 s cone along the turret, range 4 units, half-angle 0.45 rad, 12 damage/s (times damage mult) to the FIRST block of each other dragon in the cone, no wall in between, applies Burn. Built Session 16 | 9 s | yes |
| Wing Boost | 1.5 s double speed (this is the only boost, no free boost key); ignores the wall slow, so it is a dash and a way out of a wall. BUILT (Session 15): `BOOST_TICKS` 30, `BOOST_MULT` 2, `BOOST_CD` 200. A cut that takes the core ends it | 10 s | yes |
| Repair Nanites | Heals the head 60 HP over 4 s (head only, nothing else heals, grind damage is otherwise permanent). Built Session 16 | 20 s | yes |
| EMP Pulse | Radius 5 from your head (any enemy block inside): enemy head shield soaks and refills nothing, no skill can be cast and a running skill stops, for about 2 s. The shield pool is kept and is back after. Built Session 16 | 14 s | yes |
| Tail Mines | Drops a mine on your tail block: 30 damage to the first enemy block that touches it (a head hit is soaked by the shield first), you are immune, at most 3 mines (the oldest goes), 30 s life. Built Session 16 | 8 s | yes |
| Frost Roar | Radius 5 units, slows enemy dragons 40% for 3 s | 12 s | later |

## Status effects (only two, to keep combos readable)
- Burn (built, Session 16): 3 damage/s for 3 s on the HEAD (the shield soaks it), refreshed by every flame hit, does not stack. `d.burn` ticks.
- EMP (built, Session 16): `d.emp` ticks, the disabled flag: no shield, no skills (see EMP Pulse).
- Slow: -40% speed for 3 s.

## Perks and cards (build system, PROPOSED, Phase 7)
- Every N pickups collected (6, 14, 24, 36) the player is offered 3 random cards, press 1/2/3 to take one. Play is not paused.
- Cards are perks (passive) or skills (new right-click). Lost on death.
- Perks (max 3 stacks unless noted):
  - Burning Rounds: bullets apply Burn
  - Heavy Rounds: +50% bullet damage, -20% fire rate
  - Homing Rounds: bullets curve slightly toward the nearest enemy
  - Thick Scales: +25% segment HP
  - Vampiric Fangs: heal 1 head HP per bullet hit
  - Shield Regen: shield recovers 5 HP/s after 4 s without damage
  - Salvo: Missile skill fires +1 extra missile
  - Cooldown Scales: -20% skill cooldowns
  - Big Hunger: pickups count double toward the next card

### Example builds (the combos)
- Pyro: Burning Rounds + Fire Breath + Cooldown Scales
- Gunner: Gun x5 + Rapid + Heavy Rounds + Homing Rounds
- Missile battery: Missile pickups + Salvo + Cooldown Scales
- Tank: Shield + Shield Regen + Thick Scales + Vampiric Fangs (wins by lasting)

## Aim and camera (built, PROPOSED numbers)
- `aim` = world angle from your head to the cursor's world position. The sim stores it per dragon (`d.aim`) and fires along it; WASD steering is separate (`d.target`).
- Camera pan: the view center sits `PAN = 0.4` of the way from the head toward the cursor, eased (`render.js`). Near the map border the camera clamps, and the aim still goes to the cursor's world position.
- Crosshair aim (Session 17): every barrel shoots from its own block toward the cursor's world point, so a long body's shots meet at the crosshair (before, they flew parallel and a rear gun block missed by its own distance from the head). The turret still turns at `AIM_TURN` 5 rad/s and its lag applies to every barrel; the fan (`SPREAD` 0.05 rad per neighbouring barrel) is centered on the crosshair. A cursor closer than 1 unit to a barrel makes that barrel follow the turret. PROPOSED.
- The crosshair is the OS cursor (CSS `cursor: url(...)`), not drawn on the canvas.
- Bullets die on dragons (damage), walls, the border, or after their range.

## Damage and the cut rule (built, Session 11)
- A shot hurts the first block of another dragon its last step passed through (swept test, current and previous block position). It never hurts its owner. Damage = `WEAPONS[kind].dmg x damageMult(owner)`. A missile explodes on contact.
- Shield HP soaks damage first (shots and grinding), then the block's HP drops.
- Block HP 0 behind the head: the dragon is cut there, that block and everything behind it scatter as orbs + shards, the front lives. Head HP 0 = death, everything scatters. Barrels are NOT removed by a cut yet.
- Dragons grind each other (Session 15, replaces "ramming kills"): two touching blocks (head or body, either dragon) are pushed apart half each and BOTH lose `BUMP_DPS` 15 HP per second (a block is hurt once per tick however many blocks touch it; the head's shield soaks first). A touching head also grinds: 60% speed, like on a wall. Nobody dies from the touch itself: a head at 0 HP dies (shield and HP drain like on a wall), a body block at 0 HP cuts the tail as always. A boost ignores the slow. PROPOSED numbers, same as the wall grind.

## Kills and standing (built, Session 17, PROPOSED)
- Who killed whom: the last dragon that damaged you (shot, missile, flame, burn, mine, grinding against it) gets the kill if you die within 5 s of that damage. A wall or border death with nobody to blame is a plain death (no kill for anyone). If two heads die in the same tick each gets the other's kill.
- Banner at the top center: "Cog killed Rivet" (colors of the dragons), "Rivet died" without a killer. A kill you are part of has a gold frame. Lines fade after 5 s, at most 5 at once.
- Standing at the top right: all dragons ranked by kills, then fewer deaths, then more shards, shown as `kills / deaths`. The numbers stay when a dragon respawns (bots too) and reset with a new game. Hidden in solo Practice.

## Bots (built, Session 11, PROPOSED numbers in `LEVELS`, `public/shared/bot.js`)
Bots are normal dragons driven by `botInput()`, which returns the same `{ angle, aim, aimX, aimY, fire, cast, skill }` a player sends (since Session 17 with the crosshair point, so their barrels converge on the target too). They fight everyone, including each other. A dead bot respawns after 5 s.
| Level | Bots | Reacts every | Aim error | Looks ahead for walls | Sees dragons within | Behaviour |
|---|---|---|---|---|---|---|
| Easy | 0 to 8 (menu) | 0.5 s | +-0.5 rad | 3 units | 14 | shoots the head, wanders, grabs close pickups, fires bursts through walls, does not dodge other dragons |
| Medium | 0 to 8 (menu) | 0.2 s | +-0.2 rad | 5 | 20 | dodges walls and dragons, checks line of sight, fires missiles, flees under 30% HP, hunts when idle |
| Hard | 0 to 8 (menu) | every tick | +-0.05 rad | 8 | 28 | all of Medium, plus leads its shots and sees the farthest |
Session 14: Medium and Hard shoot the frontmost gun block or core nothing else covers (head if none), only fire when the turret points at the target; Hard coils up (tight turn in place, keeps firing) under 60% head HP with the target within 5 units. In 100 duels per pairing: Hard beat Medium 93-3, Medium beat Easy 44-2, Hard beat Easy 93-0. Part targeting and the coil are about even against the same bot without them.
Session 16, skills: each bot carries one random skill of its level (Easy: boost, repair. Medium: boost, repair, breath, mines. Hard: all five) and presses E by one rule: boost when grinding a wall or another dragon, or when running away (smart bots under 30% HP); repair under 40% / 50% / 60% head HP (Easy / Medium / Hard); breath when the target block is within 3.6 units and the turret points at it (breath and EMP bots close in to 80% of the range instead of circling at 9); EMP when a shielded foe without an EMP is within 4.5 units; mines when a foe within 12 units is beside or behind (more than 1.2 rad off its heading).
Session 18: the menu sets how many bots of each level play (12 in all, any mix, Practice included). Session 26: no more choice, Practice always has 12 bots, 4 easy, 4 medium, 4 hard (`BOTS_PER_LEVEL` in `main.js`). With a zone every level runs to the next circle when it is outside the current one or about to be left behind, and ignores loot outside the next circle. Medium and Hard go for the control point when nobody is in sight and do not chase a foe that is away from it (shots still go at the foe); Easy ignores it.
Older numbers, measured in 60 headless 1v1 duels per pairing (base kit, small arena): Hard beat Easy 92%, Hard beat Medium 83%, Medium beat Easy 68%, same level vs same level about even.

## Missile and shield rules (from user)
- Shield has its own HP, deploys automatically, absorbs damage first, but only on the head (Pass A). CONFIRMED
- Missile is homing with modest damage. CONFIRMED
- Basic attack bullets per click = number of Gun pickups. CONFIRMED

## Looks (cosmetic, built in Session 13)
Each dragon has a skin (head + body image), a gun sprite, a bullet sprite and a missile sprite, chosen in Settings (preview included), picked at random for bots. They change nothing in play: same hitbox, range and damage. Skins are multiplied by the dragon's color. The bundle is described in `public/assets/sprites/manifest.json` (16 skins + classic, 13 guns + cannon, 12 bullets + classic, 8 missiles + classic).

## Rounds and Hotpot (built, Session 21, PROPOSED, `ROUND_PAUSE` in `sim.js`, `HOTPOT_*` in `server/server.js`)
- Win: the round ends when the last circle has held its 30 s. The winner is the top of the standing (kills, then fewer deaths, then more shards: `ranking` in `sim.js`, the same rule as the list on screen). Alone, you win by surviving. Session 26: the zone and the control point are always on (Practice and private rooms), so every game has rounds.
- What happens next: the results show for 10 s (winner, top 5 with kills / deaths, the storm is off), then a NEW ROUND: score, loot, bullets and mines are wiped, the zone starts over at full size and EVERY dragon (the dead too) respawns as a fresh level 0 dragon with its name, color, look, skill and bot level. Nothing carries over, so the winner has no head start and no crown. Parked: a rounds-won counter, a crown, keeping a bonus for the winner.
- Hotpot (the hot pot: everybody in one pot): one public arena, no code, no lobby, no host. Play Online puts you in it at once. 8 dragons in all: bots (any level, same rules as Practice) fill the seats the humans leave empty, a human arriving makes the newest bot leave, up to 12 humans (then no bots). Zone and control point always on, rounds loop forever. Dead? press Respawn. It exists while one human is in it; the next visitor starts a fresh pot. Private rooms (Create / Join with a code, up to 4 humans, host presses Start) stay as they are, without bots.

## Session 37 additions
- Kill cam: when you die, the camera follows your killer for 2.8 s with a banner (killer name, weapon: guns, missiles, tail guns, fire breath, burns, a mine, a body slam; killer length and level; or "The storm got you" / "You crashed into a wall"). The death panel shows after it. Practice keeps running during the kill cam.
- Emotes: keys 1-4 or the chat buttons: GG, Help!, Boss!, LOL as a bubble over the dragon for 2.5 s, at most one per 1.5 s. Bots answer a kill with GG or LOL 30% of the time.
- Round stats: per player damage dealt, longest length, blocks cut, boss damage, crown time (`s.stats`, reset each round). The round panel shows yours plus awards: Destroyer (most damage, 50+), Boss Slayer (most boss damage, 20+), Titan (longest, 8+), Butcher (most blocks cut, 5+), Survivor (best 2 x kills - 3 x deaths, 1+).

## Session 39 additions (PROPOSED numbers)
- Map hazards: Volcano lava vents erupt every 9 s for 1.5 s (2 s orange warning first), 30 dps to every block on them. Frozen Lake glare ice: low grip, you keep sliding the old way and turn wide, 15% faster. Jungle tall grass: a dragon inside is hidden (screen and minimap, and from bots) from anyone more than 7 units away, until it fires. Sunken Temple: the long walls break after 240 damage (cracks show the damage), they are back next round.
- Daily Wyrm (one per day, the same for everybody): Void Wyrm (purple, the old one), Frost Wyrm (blue, its shots chill you: 60% speed for 2.5 s), Fire Wyrm (orange, its tail leaves fire for 6 s that sets you burning).
- Spectator: after the kill cam the camera follows the leader until you respawn, Next switches to another live dragon.
- Teams: Red vs Blue. Teammates cannot hurt each other (bullets, mines, bumps), always see each other in grass, capture the point together (an enemy freezes it). The winner's team wins the round; everybody on it gets the win XP. Practice: you + 5 bots vs 6 bots. Private room: host picks Free for all, Teams (players split evenly) or Co-op (all players vs 2 bots per player + 1, max 9).
- Instant steering online (setting, on by default): your own dragon is predicted on your device from the last server snapshot plus your inputs since then, so turning shows at once instead of after your ping.
- Session 40: Team Deathmatch is a main button (public Red vs Blue arena, bots fill to 8). In every team mode dragons are only red or blue, and the first team to 25 kills wins the round (otherwise the normal crown / zone end).

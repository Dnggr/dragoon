# CHECKLIST

Legend: `[x]` done, `[ ]` todo. Do not start a phase without the user saying "go".

## Phases

### Session 23: 8-10 min rounds, skills from the control point, x4 map, round minimap (awaiting playtest)
- [x] Rounds last 8:20 of play (6 zone phases, 45 s hold), was about 5 min (`ZONE_PHASES`, `ZONE_HOLD` in `sim.js`)
- [x] Skills are situational: spawn with none, a point capture gives a random one (never the same twice in a row), lost on death / new round. Settings skill picker removed
- [x] Map x4 area: 400 x 300 (layout scaled x2 per side, `S` in `map.js`; Session 24: wall thickness no longer doubled)
- [x] Minimap is a circle: radar centred on your dragon, arrows on the rim for an off-radar point / next circle
- [ ] User: playtest. Open: early minutes are quiet on the big map with 8 dragons; the first snapshot on join is about 100 KB (4x the pickups)

### Session 22: no comments, multiplayer review, phone + long Hotpot checks (awaiting the deploy)
- [x] All comments removed from every `.js`, `.mjs`, `.css` file (AST / stylesheet checked identical). Not touched: `render.yaml`, `.env.example`, `.gitignore`, the docs. The two `ponytail:` markers moved to AI_ACTIVITY Session 22
- [x] Multiplayer review, fixed: a throwing room tick no longer kills the server (`guarded` in `server.js`), a late joiner gets the current score at once, a bot that leaves takes its score, the client snapshot queue is bounded for hidden tabs (`QUEUE_MAX` in `net.js`)
- [x] Phone in Hotpot (Chromium touch emulation, real server): works; fixed Play Online sitting below the fold on landscape phones. NOT a real phone
- [x] Long multi-human Hotpot: `node --expose-gc tools/test-hotpot-long.mjs` (not in `npm test`, takes minutes). Bot balance: `node tools/balance-hotpot.mjs`
- [ ] User: deploy (cannot be done from the build sandbox): Render server, real `wss://` address in `config.js`, `ALLOWED_ORIGINS`, Vercel client (README), then a real phone and two devices

### Hotpot + round end (user request, Session 21, awaiting playtest and the deploy)
- [x] Win condition (answer to "if I win, what happens next?"): before this nothing happened, the zone looped. Now the round ends when the last circle has held, the top of the standing wins, a results panel shows for 10 s, then a new round starts for everybody at level 0 (`ranking`, `newRound`, `ROUND_PAUSE` in `sim.js`; `#round` in `main.js`). No zone = no rounds. Parked: rounds-won counter, crown
- [x] Hotpot (user request): menu button Play Online (Hotpot) puts you straight into one public arena, no code, no host, no lobby. Server bots fill it to 8 dragons (humans take their seats, up to 12 humans), zone + point always on, rounds loop (`server/server.js`, `hotpot` message). Private rooms unchanged
- [x] Multiplayer "not working" (user report, details in Bugs): the room code passes all tests locally, the likely causes are in the deployed wiring; fixed what code can fix: clear error when the site is not in ALLOWED_ORIGINS (also tolerant of slash, case, wildcard), the "could not reach" message names the address that failed, `SERVER_URL` cleaned (trailing slash, https://)
- [x] Tests: `node tools/test-hotpot.mjs` (45 checks), `test-net.mjs` 38, `test-modules.mjs` all passing (one zone test updated for the new `over` stage)
- [ ] User: deploy (Render server, then Vercel client, README), then the two-device test and a Hotpot playtest: is 8 dragons in the pot right, are the bots too easy or hard, is 5 minutes a round right, is the results panel enough

### NEXT, Pass A: Modules + head shield (user decisions CONFIRMED; Sessions 13 and 14 built everything, awaiting playtest)
Decisions: head-only shield with regen; typed body modules with real loot drops; body is armor; modules first, skills after (Pass B).
- [x] Head shield (Session 13): the shield pool belongs to the head only. Hits on body blocks bypass it, hits on the head and grinding drain it first. Regen after ~4 s without damage (numbers PROPOSED, constants in `sim.js`: `SHIELD_DELAY` 80 ticks, `SHIELD_REGEN` 5 HP/s; any damage to the dragon, body hits included, restarts the timer)
- [x] Typed blocks (Session 13): every block has a `type`: plate (starter filler, high HP), gun, rapid, missile pod, shield, core. An orb picked up becomes a block of its own type instead of a plain block. Built types: head, plate, gun, rapid, missile, shield. `core` is NOT built (see the Core item). Starter body = head + 4 plates (plate 70 HP, modules 50 HP). At the cap for its type an orb becomes a plate
- [x] Stats come from the blocks: barrels = gun blocks, fire rate = rapid blocks, missiles per cast = missile pods, shield cap = shield blocks. A cut recomputes everything (replaces the loose counters `guns`, `rapid`, `missiles`, `shield` cap). Built as `statsOf(d)` in `sim.js`, nothing is stored. ASSUMPTION: the head carries a free base kit (1 barrel, 1 missile per cast), so gun blocks add to it (max 4) and missile pods add to it (max 2); a cut can never leave a dragon unarmed
- [x] Real loot: a cut or dead block drops the orb of its own type (a gun block drops a gun orb), plus shards. Plates drop shards or a random orb (built: a plate or the head drops a random orb 50% of the time, `PLATE_ORB`, plus the usual shards)
- [x] Core block (Session 14, rule changed in Session 15): `core` block type, 60 HP, one per dragon, in the starter body (head, plate, core, plate, plate) and kept at `body.length / 2` when the middle block is a plate (`centerCore`). A cut that takes it leaves the dragon WITHOUT a core: no head-shield refill and no skill (`powered(d)` = `hasCore(d)`). Session 15 (user answer "yes" in Pass B): no timer and no automatic rebuild any more; the next orb the dragon eats becomes the core instead of its own type (`collect`). Not an orb itself, so it is never dropped as one. HUD slot + green glow built
- [x] Body as armor (Session 14): checked and kept. `hitDragon` (now exported) returns the first block a bullet touches. Measured with frozen dragons and 360 rays: a straight chain covers the rear 87 of 360 directions, a coil after 150 ticks of circling covers 184 (5 blocks), 265 (10), 215 (16), 120 (24). The body is a rope, not a ring, so a very long coil protects less. Tests in `test-modules.mjs`
- [x] Short = nimble (Session 14): `nimbleOf(d)` is 1 for a lone head and 0 from `NIMBLE_LEN` (10) blocks up. Turn rate +1.0 rad/s at 1 (`NIMBLE_TURN`), collision circles -20% at 1 (`NIMBLE_HIT`, `hitK`); walls and drawing unchanged. A fresh 5 block dragon gets about 56% of it (+0.56 rad/s, -11% hitbox)
- [x] Shooting depth (Session 14): `d.aim` (turret) follows `d.aimWant` (cursor) at `AIM_TURN` 5 rad/s; barrels fan out `SPREAD` 0.05 rad per neighbour (`spread(j, n)`, 5 barrels = +-0.1 rad: all 5 hit at 5 units, 3 at 8, 1 at 15). NOT built: the optional damage falloff near the end of range (parked, say go)
- [x] Render: each block type has a look (barrel on gun blocks, pod on missile blocks, glow on the core, plate plain); HUD slots read counts from the blocks. Built in Sessions 13 and 14: gun blocks carry a barrel (fanned by the spread), modules have a rim in their HUD color and a small icon, plates are plain, HUD slots read the blocks, the core pulses green (smaller halo with Glow off) and has a HUD slot (online / seconds of outage)
- [x] Bots (Session 14): Medium and Hard shoot the frontmost gun block or core that no other block covers (sticky target), Easy the head; smart bots only fire when the turret points at the target. Hard coils up (tight turn in place, keeps firing) when its head is under 60% HP and the target is within 5 units. Measured, see AI_ACTIVITY Session 14: the coil is even with no coil in duels (37-34 of 150), wider versions lost, and part targeting is also about even in 1v1 duels, so neither is a proven win; both are constants in `LEVELS` (`parts`, `armor`, `armorRange`)
- [x] Docs: GAME_DESIGN, ARCHITECTURE, AI_ACTIVITY, README (Sessions 13 and 14)
- [x] Tests: `node tools/test-modules.mjs` covers all of it plus core, armor, nimble, turret, spread and bot targeting (Session 14)
- [ ] User playtest: core glow and outage, plate/core HP, turret lag (`AIM_TURN`), spread, nimble numbers, whether Hard's coil looks right
Done when: where you mount a gun or shield on the body matters, and cutting a specific block hurts the owner in a specific way.

### THEN, Pass B: Skills on the E key (Session 15 started it on the user's explicit request, although the Pass A playtest is still open)
- [x] `E` casts the equipped skill (held, like right click). Q / mouse wheel NOT built: the user decided a dragon equips ONE skill, so there is nothing to cycle (say if you want Q/wheel to swap the equipped skill later, with cards). Right click stays Missile. `keydown`/`keyup` for E in `input.js`, `skill` field in the input object, cooldown in the weapon HUD (Wing Boost slot)
- [x] Skills need a core: `useSkill` gates on `powered(d)`. User answer: a dragon with no core stays without skills until it grows one (no 5 s rebuild any more, the next orb becomes the core, see Pass A)
- [x] Wing Boost: 1.5 s (`BOOST_TICKS` 30) of double speed (`BOOST_MULT`), a dash and a way out of a wall (it ignores the grind slow), 10 s cooldown (`BOOST_CD` 200 ticks, counted from the cast). Losing the core ends a running boost. Effect: pixelfx jetpack jets on the tail while it lasts
- [ ] User playtest: boost length/speed, cooldown feel, jets look, grind-slow bypass as a wall escape
- [x] Repair nanites (Session 16): heals the head 60 HP over 4 s (`REPAIR_HP`, `REPAIR_TICKS`), 20 s cooldown (the longest), head only, an EMP stops it
- [x] Fire Breath (Session 16): 2 s cone along the turret, range 4, half-angle 0.45 rad, 12 dmg/s to the FIRST block of each dragon in the cone (body is armor, walls block it), applies Burn, 9 s cooldown
- [x] EMP pulse (Session 16): radius 5 from your head, any enemy block inside counts; `d.emp` 40 ticks: its head shield soaks and refills nothing (the pool is kept), it casts no skill, a running skill stops. 14 s cooldown
- [x] Tail mines (Session 16): a mine on the tail block, 30 damage to the first enemy block that touches it (shield soaks a head hit), owner immune, max 3 per dragon (oldest goes), 30 s life, 8 s cooldown. `state.mines`
- [x] Status effects (Session 16): Burn `d.burn` (3 dmg/s on the head for 3 s, refreshes, never stacks), EMP `d.emp` (a tick counter used as the disabled flag)
- [x] Bots (Session 16): each bot carries ONE random skill of its level (Easy: boost, repair; Medium: + breath, mines; Hard: + emp) and presses E by one rule per skill (`wantsSkill` in `bot.js`). Wing Boost is used now too (the old note said it was not)
- [ ] User playtest: the four new skills, the bot skill rules, the Settings skill picker
- [x] Effects and icons for each skill (Session 16): own SVGs `repair`, `breath`, `emp`, `mines`; effects are code-made particles in `effects.js` (flame, EMP rings, repair ring + sparks, mine, burning and EMP auras), mines are drawn in `render.js`. pixelfx versions stay parked
- [x] Docs + tests (Session 16): `node tools/test-modules.mjs`, 176 checks
Settled: the dragon equips ONE skill (GAME_DESIGN said max 2). Until the cards of Phase 7 exist the player picks it in Settings (`skill`, applies at spawn), bots get a random one of their level.
Done when: all five skills work in a match, show cooldowns in the HUD, and bots use them.

### Tail guns (user request, Session 16, awaiting playtest)
- [x] More guns on the body: gun blocks now go up to 8 (was 4). The first 4 (nearest the head) are the manual barrels as before (5 with the head); gun blocks 5 to 8 are AUTOMATIC tail guns
- [x] Tail guns: no trigger, no aim, no core. Each turns toward the nearest enemy block within 10 units with no wall between and, all together every 12 ticks, shoots a small shot: 1 damage (manual 4), range 10 (manual 15). `WEAPONS.auto`, `autoFire`, `autosOf`, `statsOf().autos`. Drawn as a smaller barrel that turns by itself (`seg.ta`)
- [ ] User playtest: is "the gun blocks past the 4th" what you meant by "gun in the lower / tail"? Damage 1, rate 0.6 s, range 10, cap 4 tail guns

### Aim, kills, standing (user request, Session 17, awaiting playtest)
- [x] Crosshair aim: the input now carries the cursor's WORLD point (`aimX`, `aimY`, stored as `d.pt`) next to `aim`. Every barrel (head and gun blocks) shoots from its own block toward that point (`barrelAngle` in `sim.js`, also used by `render.js`), so the shots of a long body meet at the crosshair. Before, all barrels flew parallel along one angle from the head: a rear gun block missed the crosshair by its own distance from the head (measured: 2.4 and 3.2 units with the cursor to the side). The turret still turns at `AIM_TURN` and its lag still applies to every barrel; the wanted angle now follows the point while the head moves (it used to freeze between mouse moves). An input with only `aim` (no point) behaves as before. Bots send a point too (their aim error stays)
- [ ] User playtest: does the crosshair now feel right? If a fast flick still feels late, that is the turret lag (`AIM_TURN` 5 rad/s), one constant. The fan (`SPREAD` 0.05 per neighbouring barrel) is centered on the crosshair, 5 barrels = +-0.1 rad = +-1 unit at 10 units
- [x] Kill credit (`hurt(d, seg, amount, by)`): the last dragon that damaged you (shot, missile, flame, burn, mine, bump) gets the kill if you die within `KILL_CREDIT` 100 ticks (5 s) of that damage. A wall or border death with nobody to blame is a plain death. `s.score[id] = { kills, deaths }` survives a respawn, `kill` event `{ kid, k, kc, vid, v, vc }` (killer id / name / color, victim id / name / color)
- [x] Kill banner (`#feed`, top center): "Cog killed Rivet" in the dragons' colors, "Rivet died" with no killer, a line you are part of has a gold frame, 5 s then it fades, at most 5 lines
- [x] Standing (`#standing`, top right under Leave): every dragon ranked by kills, then fewer deaths, then more shards, as `kills / deaths`, you in bold, a dead one dimmed. Hidden while you play alone (Practice)
- [x] Bots: they already existed (Easy 3, Medium 4, Hard 5, menu buttons). What was missing was their score, so they count in the standing and the banner now (the old "bot kill counter" item). NO new bot controls were built, see the question in AI_ACTIVITY Session 17
- [x] "I can easily hit the limit (max)": answered by your pick in Session 18 (A thin the orbs, B caps grow with level), see the Battle pass section below
- [x] Tests: `node tools/test-modules.mjs`, 204 checks (aim point, lag, fallback, kill credit for every damage source, score, respawn)

### Battle pass: bots menu, caps, zone, objective (user request, Session 18, awaiting playtest)
- [x] Bots menu: three number boxes (Easy, Medium, Hard, 0 to 8 each, 12 in all) next to Practice, saved in `localStorage` (`bots`, default 1 / 1 / 1). Any mix of levels in one game, bots in Practice, all zeros = solo. Replaces the three fixed-count buttons. 12 names and colors. The standing shows the top 8 rows plus you
- [x] Option A (your pick): orbs thinned to a quarter, ONE constant, `PRACTICE_ORBS` in `main.js` (188 -> 47 on the 200 x 150 map). With a zone the orb and shard quotas also shrink with the next safe circle (`zoneFrac`)
- [x] Option B (your pick): caps grow with level, `capOf(type, level)` in `sim.js` = `round(ceiling x level / 10)`, at least 1. Level 0 = 1 block of each type, level 10 = the old ceilings (gun 8, rapid 5, missile pod 2, shield 3). An orb past the cap for your level is a plate (the body still grows). The HUD has a third line with the caps at your level. The four old cap tests now run at level 10
- [x] Zone (PUBG blue zone): safe circle shrinks in 5 phases, the next circle is shown first (white ring, also on the minimap), outside is the storm (red tint, blue edge, red pulse on screen, `STORM -n/s` in the HUD). A HEAD outside takes `dps` per second (2, 4, 7, 11, 16), the shield soaks it, no kill credit. After the last circle it holds 30 s, then a new round at full size. Spawns, pickups and the point use the NEXT circle. Always on since Session 26 (the menu and lobby checkboxes are gone). All numbers PROPOSED (`ZONE_PHASES`, `ZONE_HOLD` in `sim.js`)
- [x] Objective (my suggestion, you said "you suggest"): ONE control point. A head alone inside for 5 s captures it: +1 level, 3 module orbs drop on it, 5 s later it jumps to a new spot inside the next circle. Two heads freeze it (contested), an empty point drains. Gold ring on the floor with a capture bar, gold ring on the minimap, line in the top pill and the banner. Medium and Hard bots go for it and do not chase foes that are away from it, Easy ignores it. Alternatives I did not build: supply drops, several points
- [x] Bots and the zone: every level runs to the next circle when outside the current one or about to be left behind, ignores loot outside the next circle, Wing Boost also fires in the storm
- [x] Tests: 243 checks (new: caps by level, zone phases and shrink, storm damage, spawns and loot in the zone, point capture / contest / drain / jump, bots vs storm and point, 12 bots for 3 minutes)
- [ ] User playtest: bot counts and mixes, is the cap-by-level too strict at the start (level 0 = 1 block per type), zone speed and storm damage, is 5 s on the point right (a capture happened 3 to 6 times per 10 minutes in a 12-bot headless run), do you want 2 points or supply drops instead
- [ ] NOT tested by a human or in a real browser: menu inputs, HUD pill, banner lines, storm pulse (only a headless canvas frame of the zone, ring and minimap was looked at)

### Collision pass (user request, Session 15, awaiting playtest)
- [x] Dragon vs dragon: touching no longer kills. Any two touching blocks (head or body, either dragon) are pushed apart and both lose `BUMP_DPS` (15) HP per second (a block is hurt once per tick, the head's shield soaks first). A touching head grinds (60% speed, like on a wall). Head HP 0 is still a death, a body block at 0 HP cuts the tail as before (`bump` in `sim.js`, tests in `tools/test-modules.mjs`)
- [x] pixelfx (https://github.com/patch-gg/pixelfx, MIT, 244 code-made pixel effects) used as sprite sheets, no runtime dependency: `impacts/hit-spark` on every bullet hit on a dragon, `impacts/parry` when two dragons touch (at most every 0.3 s), `scifi/jetpack` as the Wing Boost jets. Sheets in `public/assets/pixelfx/`, player in `effects.js`
- [ ] User playtest: bump damage and push feel (`BUMP_DPS`, `TOUCH`), whether the grind is too sticky, effect size and amount
- [x] More pixelfx if wanted (parked, say which): `scifi/emp-blast` for the EMP skill, `status/burning` for Burn, `fire/fire-breath`, `explosions/*` for missiles

### Phase 0: Plan (done)
- [x] `.gitignore`, `README.md`, `AI_RULES.md`, all docs, sketch saved
- [x] Q1 to Q5, QA to QF answered; user said "go"
- [x] Slither-style pivot approved (QG to QJ accepted as defaults)

### Phase 1: Single-player dragon + screens, no network (current, built, awaiting playtest)
- [x] `public/index.html`: three `<section>` screens (menu, settings, game), `hidden` attribute, no router
- [x] Main menu: title, Practice (solo), Create Room / Join Room (live since Phase 3), Settings
- [x] Settings: name, color (`<input type="color">`), glow on/off, saved in `localStorage`. No login.
- [x] `public/shared/sim.js`: pure `step(state, inputs)`, 20 ticks/s, free movement, chain body
- [x] WASD / arrow steering with limited turn rate (slower when longer); no key = keep heading (replaced mouse steering)
- [x] Dragons drawn as squares (sketch), not circles
- [x] World 200x150 (was 80x60, see Map pass below), camera follows the head and zooms out as the dragon grows, smooth interpolation between ticks
- [x] Orb pickup adds 1 block at the tail
- [x] Shards: small no-name XP pickups; 10 shards = 1 level (+10% max HP per block, +8% damage stat); body grows 1% per shard (x2 at 100); also drop on death
- [x] Every part has HP (constants in `sim.js`), not damaged yet
- [x] Death on border/wall/other dragon's body; no self-collision
- [x] On death all segments scatter as colored pickups (dragon's color)
- [x] Practice mode keeps 187 orbs and 750 shards on the map (same density as before, scaled to the area); HUD shows HP, level, shards, damage, size, length
- [x] Respawn / Menu panel after death
- [ ] User playtest in a real browser confirms it works and feels right (never seen in a real browser yet, see AI_ACTIVITY)
Done when: menu, settings, solo play, death and scatter work locally and feel like slither.io.

### Map pass (user request, done before Phase 2, awaiting playtest)
- [x] Big map: 200x150, 4-way symmetric, 50 walls (central fortress with 4 gates + inner pillars, corner L-keeps, lane ridges, pillar lattice), data in `public/shared/map.js`
- [x] Depth: tinted floor pools, raised walls (front lip + cast shadow), drop shadows under dragons and orbs, floating orbs, 2 ember layers (parallax), vignette, red border haze
- [x] Icons on orbs (game-icons.net, CC BY 3.0, credited in `public/assets/CREDITS.md` and on the menu); dragon-head emblem on the fortress floor
- [x] Spawn looks 15 units ahead so walls cannot kill a fresh dragon
- [ ] User playtest: map size, wall layout, speed across 200 units (about 33 s edge to edge), zone colors
- [x] Minimap: bottom-right corner map with zone colors, walls, border, the visible area (white box) and your dragon (triangle). Enemies are not shown on purpose. `public/minimap.js`
- [ ] User playtest: minimap size and readability
Not done: tileset sprites for floor and walls. Kenney CC0 packs ARE reachable from the build sandbox through the GitHub mirror `shorepine/kenney` (see `public/assets/CREDITS.md`), floor and walls are still drawn in code.

### Combat pass (user request, Session 10, awaiting playtest)
- [x] Free sprites: more Kenney CC0 (barrels 2 and 3, missile, muzzle flash, explosion, burst, smoke, fire), credited in `public/assets/CREDITS.md`
- [x] Gun UI: weapon slots under the HUD (game-icons on light tiles: barrels, fire rate, shield HP, missile count + cooldown); barrels cycle 3 sprites, sit on a round turret cap, are drawn above the eyes and kick back after a volley
- [x] Walls solid for the whole dragon: collision box = top face + front lip (head and bullets no longer sink into the lip); body blocks are pushed out of walls and the border (no damage), so the tail cannot cut a corner. (Head rule changed in the Damage + bots pass: it grinds instead of dying.)
- [x] Camera zoom uses shards AND length (`bulkOf`): view 32 units wide at the start, up to 96 (`MAX_VIEW`)
- [x] "Other guns": Missile (right click, 1 to 3 homing missiles per cast, 6 s cooldown, built early from Phase 6) and Shield (+40 HP per orb, cap 120, shown as a ring + HUD). The multi-barrel Gun is checked by test (5 barrels = 5 bullets per volley)
- [x] Ranges: `WEAPONS` in `sim.js` (retuned in the Damage + bots pass to basic 15, missile 26); a faint dashed line + ring shows the basic range along the aim; shots fade and fizzle at the end
- [x] Effects (`public/effects.js`, fed by `state.events`): muzzle flash, wall hit (flash, sparks, dust, scorch mark), fizzle, missile explosion with fire/smoke trail, dragon death explosion with debris, pickup / level-up rings, sparks when a body block scrapes a wall
- [ ] User playtest in a real browser: gun slot look, effect amount and speed, zoom curve (`ZOOM_PER_SIZE`, `BULK_PER_BLOCK`), wall feel
- [x] Shield absorbs damage and bullets/missiles hurt dragons (done in the Damage + bots pass)

### Damage + bots pass (user request, Session 11, awaiting playtest)
- [x] Own sprites and icons (CC0, made for Dragoon): `icons/{gun,rapid,shield,missile,bot}.svg` (white glyph, dark outline, works on orb cards and dark HUD) and `sprites/cannon.svg` (gunmetal barrel replaces the sand tank barrels)
- [x] Gun UI: weapon slots restyled (tinted tile per weapon, value + small line with range, fill bar), head HP bar in the HUD, HP bar + shield bar over every dragon, cannon barrels on the dragon
- [x] Wall grinding: head is pushed out of walls and the border, slows to 60%, loses 15 HP/s while pressed in (`GRIND_DPS`, `GRIND_SLOW`), sparks. Body blocks still take no damage. Ramming another dragon still kills
- [x] Damage system: shots hurt other dragons (swept hit test, shield first), cut rule (a block at 0 HP scatters itself and everything behind it), head HP 0 = death
- [x] Ranges shortened: basic 24 -> 15, missile 36 -> 26 (seek 24 -> 18)
- [x] Bots (`public/shared/bot.js`): Easy, Medium, Hard. Since Session 18 the menu sets how many of each (the fixed 3 / 4 / 5 and the three buttons are gone). Dead bots respawn after 5 s
- [ ] User playtest: grind damage and slowdown, range feel, bot difficulty (all numbers are constants in `sim.js` / `LEVELS` in `bot.js`)
- [ ] Not built: losing a barrel when its block is cut, damage-taken screen feedback (the bot kill counter came in Session 17)

### Art pass (user request, Session 12, assets built, NOT wired into the game, awaiting your look)
- [x] 16 dragon skins, each a head + a body block (`sprites/skins/<id>_{head,body}.svg`): scale, plate, bone, ember, frost, toxic, circuit, obsidian, tiger, mech, royal, camo, leaf, wave, carbon, void. Pale on purpose, so `tint()` multiplies them by the player's color like the Kenney hull. Heads leave the eye zone clear: `render.js` still draws the two eyes
- [x] 13 gun barrels (`sprites/guns/`): twin, rail, gatling, shotgun, plasma, flame, tesla, bone, mortar, needle, laser, brass, hydra (the existing `cannon.svg` stays the default). Same 30x60 box as `cannon.svg`, so each is a drop-in for `sprites.gun`
- [x] 12 bullets (`sprites/bullets/`, tinted like `bulletSand1.png`): round, tracer, plasma, spike, arrow, crescent, flame, shard, bolt, beads, needle, comet
- [x] 8 missiles (`sprites/missiles/`, fixed colors, drop-in for `bulletSand3.png`): rocket, torpedo, drone, firework, spear, comet, cluster, thorn
- [x] `sprites/manifest.json` (ids, files, which categories are tinted), `sprites/preview.html` (all sprites on one page with a color picker), `tools/gen-sprites.mjs` (regenerates everything)
- [ ] User check: open `/assets/sprites/preview.html`, say which skins / guns / bullets to keep, cut or redo
- [x] Wiring (Session 13): `skin`, `gun`, `bullet`, `missile` ids in Settings (`localStorage`, four pickers + a preview), stored on the dragon as `d.look` (cosmetic only, `step()` never reads it, the server can relay it in Phase 3), `render.js` picks the images per dragon, bots get a random look each. Gun/bullet choice stays cosmetic (same range, damage, hitbox)
- [ ] User playtest: skins at game size, the picker, the module rims
- [x] Open question for Pass A, settled by reading in Session 13: the chosen gun sprite is drawn on the head and on every gun block; modules get a rim + icon over the chosen skin. Say if you want per-module skins instead

### Phase 2: Deploy static client to Vercel
- [ ] Push to GitHub, import in Vercel (Framework: Other, Output Directory `public`)
Done when: the public URL runs Phase 1.

### Phase 3: Multiplayer (hosting A: separate Node `ws` server)
- [x] `server/server.js` with `ws`: rooms by code, join/leave, 20 Hz tick loop (Session 19, 4 players per room, 20 rooms per server)
- [x] Menu: Create Room (6-char code + shareable link `?room=CODE`), Join Room
- [x] Lobby: player list, host starts the match (host also picks zone + control point on or off)
- [x] Server sends snapshots (numbers rounded to 2 decimals, blocks per dragon capped at 64, bullets 300, events 120); client interpolates between snapshots (100 ms behind)
- [x] Measure snapshot size and decide: plain JSON stays (`node tools/measure-snap.mjs`, numbers in ARCHITECTURE.md)
- [ ] Deploy the server (Render, region Singapore, `render.yaml` is ready), URL in `public/config.js`. NEEDS YOU: the steps are in README "Deploy"
Done when: two browsers on different devices play in the same room. (Proven with two headless browsers on one machine; the different-devices part waits for the deploy.)
### Phase 3b: Phones (Session 20)
- [x] Touch controls (`public/touch.js`): left thumb steers, right thumb aims + fires (floating sticks), round missile and skill buttons that show their cooldown, two thumbs at once
- [x] Phone layout: compact HUD and weapon bar, minimap bottom-center, safe-area insets, portrait stacks the panels and asks to turn the phone, no zoom / scroll / long-press / pull-to-refresh
- [x] Fullscreen + landscape lock on Android (tap Practice / Create / Join), `manifest.webmanifest` + iOS meta tags for Add to Home Screen, canvas pixel ratio capped at 2, glow off by default, Share link button uses the phone's share sheet
Done when: a phone plays Practice and a room with thumbs only. (Proven in Chromium mobile emulation with real touch events; NOT yet on a real phone, see AI_ACTIVITY Session 20.)
Parked: haptics, left-handed layout, a settings switch for stick size / aim sensitivity, auto-fire option, pinch to zoom.

Parked (Phase 3 leftovers, none needed for "done when"): reconnect after a drop, bots in private rooms (Hotpot has them since Session 21), client-side prediction (your own dragon is drawn 100 ms late), a way back to the lobby after a private match, sending only what is near each player, a binary or compressed format (see measured sizes), a rooms list.

### Phase 4: Map and walls (mostly done early in the Map pass)
- [x] Wall rectangles in shared state; kill on touch
- [x] Walls block bullets (built with bullets, Phase 5; the border stops them too); wall box now includes the front lip (Combat pass)
- [x] Draw walls
Done when: dragons and bullets collide with walls.

### Phase 5: Aim + basic attack + stat pickups (test with two browser tabs)
- [x] Mouse aim (crosshair sprite as the cursor, cursor to world angle, sent as `aim`)
- [x] Camera pans toward the cursor (user request, 40% of the way, eased)
- [x] Left click hold = basic attack toward the cursor; bullets as sprites, per-tick wall check. `damageMult(d)` is stored on each bullet (`dmg`) but NOT applied to dragons yet
- [x] Guns are visible barrel sprites mounted on body blocks (user request, replaces the fan: barrel i on block i, all fire along the aim)
- [x] Damage segments; cut rule (rear scatters); head HP 0 = death (built in the Damage + bots pass, with a swept hit test)
- [x] Pickups: Gun (+1 barrel, cap 5), Rapid (+10% fire rate, cap +50%); glow rendering respects the setting
- [ ] User playtest: aim feel, camera pan strength (`PAN` in `render.js`), fire rate, barrel and hull sprites
- [x] Shield pickup: auto-deploy, shield HP absorbs first (built)
Done when: a 1v1 with base kit lasts about 40 s and feels fair.

### Phase 6: Right-click skills (SUPERSEDED by Pass B above: skills go on E, right click stays Missile)
- [ ] Skill slot + cooldown + wheel/Q cycle, `contextmenu` blocked
- [ ] Homing Missile (+ Missile pickup adds missiles per cast)
- [ ] Fire Breath + Burn, Wing Boost
Done when: all three skills work in a match and cooldowns show in the HUD.

### Phase 7: Perks and cards
- [ ] Card offers at pickup milestones, press 1/2/3
- [ ] Perks from GAME_DESIGN.md; Frost Roar + Slow if time allows
- [ ] Playtest the 4 example builds, tune numbers
Done when: at least 3 distinct builds are viable.

### Session 35: bigger boss lair with lock-in, 4 new maps
- [x] Lair radius 16 -> 40; entering the live lair locks you in until the Wyrm falls/leaves or you die; storm-safe inside; +150 XP for locked-in fighters
- [x] 5 maps (Classic + Volcano, Ice, Ruins, Jungle), random each round, map id in snapshots
- [x] Blender floor, wall, pillar and decal art per theme (`tools/blender/maps.py`)
- [ ] User playtest: lair size, lock-in feel, each map's look and layout, phone performance with textures
- [ ] Render deploy needed for online (old server sends no map id: clients fall back to Classic)

### Session 37: bug hunt + kill cam, emotes, match stats
- [x] Fixed: respawn while locked in teleported you back into the lair; circles swallowed by the lair (forced lock-in); point/drops in the lair; point cooldown skipped; storm HUD inside the lair; mines wasted under truce; locked bots grinding the edge
- [x] Only strong bots enter the lair; boss head 900 HP
- [x] Kill cam + killer info, emotes (1-4 / buttons, bot taunts), round stats + awards
- [ ] User playtest: kill cam length, emote button spot on phones, awards
- [ ] Render deploy for online emotes, kill info, stats

### Session 40: Team Deathmatch button
- [x] Team Deathmatch main button, public team room, 25-kill goal, red/blue only

### Session 39: hazards, daily Wyrm, spectator, teams, prediction
- [x] Map hazards: lava vents, glare ice, tall grass, breakable temple walls
- [x] Daily Wyrm: Void / Frost / Fire
- [x] Spectator view after the kill cam
- [x] Team mode: Practice teams, private room Teams and Co-op vs bots
- [x] Instant steering online (client prediction of your own dragon)
- [ ] Render deploy so online play gets all of this
- [ ] Playtest: hazard balance, Frost/Fire Wyrm difficulty, how prediction feels on real phone ping

### Session 38: graphics setting, movable controls
- [x] Graphics: Auto / Low / Medium / High / Ultra (no fps cap, sharper)
- [x] Touch controls: opacity, size, drag-to-move editor with reset
- [ ] User playtest on the brother's phone (Ultra) and a weaker phone

### Phase 8: Match flow
- [x] Win condition (Session 21, different rule: the round ends when the last circle has held, the top of the standing wins; "last alive" cannot happen because dragons respawn), results panel, automatic next round, back to the menu with Leave
- [ ] Rematch button / vote (parked: rounds start by themselves)
- [x] "More fun" pass (Session 32): bounty, kill streaks, account XP + unlocks + daily challenges, ~5.5 min rounds, supply drops, smarter bots
- [ ] Client-side prediction for online play (parked, user said later)
- [ ] 2v2 team mode (parked, user said later)
Done when: a full match can be played start to finish.

## Bugs
| ID | Description | Status |
|---|---|---|
| B1 | Multiplayer does not work (user report after the first deploy, Session 21). Not reproducible here: 38 + 47 network checks and two real Chromium pages pass against the real server. Candidates, in order: (1) `public/config.js` holds a guessed `wss://dragoon-server.onrender.com/` that may not be the real Render address, (2) `ALLOWED_ORIGINS` on Render missing or not equal to the Vercel address, (3) the free Render server asleep (up to a minute) | Code side fixed (messages say which of them it is). Needs you to confirm on the deployed pair |

## Dev suggestions (parked, NOT approved, do not build)
- Optional accounts/login + saved stats
- "Hide in cover" wall tiles that hide dragons
- Shards drift toward the head (magnet) like slither
- Level-up flash/sound
- Spectator mode for dead players
- Touch controls for phones (virtual joystick)
- Sound effects via Web Audio + mute setting
- Rebindable keys in Settings
- Auto-reconnect to the same room
- Client-side prediction / lag compensation
- Map editor (multiple maps done in Session 35)
- Pixel tileset for floor and walls (Kenney CC0 packs: kenney.nl is not reachable from the build sandbox, but the GitHub mirror `shorepine/kenney` is, see `public/assets/CREDITS.md`)
- Losing a gun when its block is cut (barrels are mounted on blocks; the cut rule exists now but a cut dragon keeps its gun count, extra barrels just stay idle until it regrows)
- Explosion / smoke / hit sprites (Kenney Explosion Pack, Smoke Particles, Particle Pack are in the same mirror)
- Fun twists to brainstorm for Phase 8 (arena shrinking, chain-reaction missiles)

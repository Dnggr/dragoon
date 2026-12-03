# ARCHITECTURE

Status tags: CONFIRMED (user agreed), PROPOSED (my default, waiting for user).
Gameplay rules and numbers: see `docs/GAME_DESIGN.md`.

## Overview
One authoritative simulation. Solo practice runs it in the browser; multiplayer (Phase 3) runs it on a Node `ws` server. Clients send inputs and draw snapshots. The same pure `step()` is used in both.

## Stack
- Client: plain HTML + Canvas 2D + ES modules. No framework, no bundler. CONFIRMED
- Server: Node.js + `ws` (only dependency), separate always-on host near the players. CONFIRMED (hosting A)
- Client hosting: Vercel static, Output Directory `public`. CONFIRMED

## No login, no save game (CONFIRMED)
Players are guests. Name, color and settings live in `localStorage`. They join a room with a code. Nothing is stored server-side.

## Screens (single page, no router)
Three `<section>` elements in `index.html`, switched by `main.js` with the `hidden` attribute.
- `#menu`: title, Practice, Create Room, Join Room (code input), Settings
- `#settings`: name, color picker, glow on/off, Back
- `#game`: canvas + HUD (Phase 1: head HP + length; later shield, barrels, skill + cooldown), Leave, and a small `#dead` panel with Respawn / Menu
Later: `#lobby` (Phase 3), `#over` (Phase 8).

## Folder structure
```
dragoon/
  AI_RULES.md  README.md  .gitignore
  docs/
    CHECKLIST.md  ARCHITECTURE.md  AI_ACTIVITY.md  GAME_DESIGN.md  sketch.png
  public/                 <- deployed to Vercel
    index.html  style.css  config.js (SERVER_URL, public, not a secret)  manifest.webmanifest (Add to Home Screen: fullscreen, landscape)
    assets/               <- icons/*.svg (own CC0 icons; dragon.svg is game-icons.net CC BY 3.0), sprites/ (own cannon.svg, Kenney PNGs CC0, own bundle: skins/ guns/ bullets/ missiles/ + manifest.json + preview.html, wired in since Session 13), CREDITS.md
    main.js               <- boot, screen switching, game loop, HUD, look pickers
    looks.js              <- cosmetic ids (skin, gun, bullet, missile) -> image files via sprites/manifest.json; cleanLook, randomLook
    settings.js           <- localStorage (name, color, glow, skin, gun, bullet, missile, bots, battle)
    input.js              <- WASD/arrows -> steering angle; mouse position + held left button (right click in Phase 6); touch state from touch.js (angle, aim stick, two buttons)
    touch.js              <- phones (`(pointer: coarse)`): builds the floating sticks and reports to input.setTouch(); exports TOUCH, which render / minimap / settings use to adapt
    render.js             <- canvas, sprite dragons, barrels, bullets, camera + zoom + cursor pan, interpolation, glow
    effects.js            <- particles (muzzle, hits, explosions, rings, trails) fed by state.events; client only
    sound.js              <- Web Audio sound effects, synthesized (no audio files); client only
    music.js              <- looping game music, a Web Audio step sequencer (no audio files); client only
    progress.js           <- account XP, levels, look unlocks, daily challenges (localStorage dragoon.profile); client only
    hype.js               <- big in-game callouts (streaks, bounty, supply drop) and feed notes; client only
    minimap.js            <- round corner radar centred on your dragon (zones, walls, view box, point; off-radar point / next circle as rim arrows)
    net.js                <- WebSocket client (retries while the host wakes) + snapshot buffer: slides 20 Hz snapshots into smooth frames, same state shape as the sim
    shared/
      sim.js              <- pure step(state, inputs), constants at top
      bot.js              <- bots: botInput(state, id, bot) -> { angle, aim, aimX, aimY, fire, cast, skill }, LEVELS table (pure)
      map.js              <- MAPS (5 maps: id, name, size, wall rects, floor decals), mapOf, pickMap, floor zones, emblem
      snap.js             <- network snapshot format: encode (server) and decode (client), positional arrays, 2 decimals, caps
      loot.js             <- topUp(state): keeps shards and orbs at their quota (practice loop and room server share it)
  tools/
    gen-sprites.mjs       <- writes the sprite bundle (node tools/gen-sprites.mjs), dev only, not deployed
    test-modules.mjs      <- Pass A tests, no dependencies (node tools/test-modules.mjs), dev only, not deployed
    test-net.mjs          <- Phase 3 tests: snapshot round trip, server over real sockets, pickup deltas, interpolation (needs npm install)
    test-hotpot.mjs       <- Session 21 tests: round end and new round (sim), Hotpot over real sockets (bots, joins, 12 humans, rounds), ALLOWED_ORIGINS (needs npm install)
    measure-snap.mjs      <- bytes per snapshot with bots standing in for players (node tools/measure-snap.mjs [minutes])
  server/
    server.js             <- ws server: rooms, lobby, tick loop, snapshots (imports ../public/shared/*). Also exports advance / snapshotOf for the tools
  package.json            <- type module, one dependency (ws), `npm start` runs the server
  render.yaml             <- Render blueprint for the server (region, health check, ALLOWED_ORIGINS)
  vercel.json             <- static client: output directory public, no build
  .env.example            <- variable names only (PORT, ALLOWED_ORIGINS)
```

## Responsibilities
- `sim.js` (Phase 1 exports: createState, addDragon, spawnPickup, step, constants): movement, chain body, collisions, orbs, shards (xp, levels, size), scatter. Later: HP/damage/cut, bullets, skills, cooldowns, status effects, card offers. No DOM, no network, no timers.
- `render.js`: reads snapshots, draws dragons (tinted hull sprites, squares as fallback), barrels on blocks, bullets, camera follows own head, pans toward the cursor and zooms out with size, slides blocks and bullets between ticks. Exports `toWorld(px, py)` (screen pixel to world, using the camera of the last frame). Never mutates state.
- `effects.js`: `addEvents(state.events)` (called by `main.js` after every `step()`) turns sim events into particles; `updateFx` / `drawFx(layer)` run inside `draw()` (layer `under` = scorch marks and the boost jets, `over` = the rest). Missile trails are spawned per frame from `state.bullets`. pixelfx (MIT, github.com/patch-gg/pixelfx) sprite sheets from `assets/pixelfx/` (`<name>.png` + `<name>.json`, `meta.pixelfx` = fps, loop, frames, frameSize, pivot, columns) are played natively with `drawImage` (`kind: 'sheet'`, `playSheet`, `drawSheet`): `hit-spark` on `hit`, `parry` on `bump` (at most one per 0.3 s), `jetpack` (looping) on the tail block of every dragon with `d.boost > 0` (`makeJets`, rebuilt each frame). A sheet that fails to load is skipped. Re-export with `node tools/render.mjs <id> --sheet` in a pixelfx checkout. Never touches the state.
- Session 28 (effects pass): `render.js` calls `setFocus(meId, cam)` every frame, `effects.js` uses it to scale screen shake (`shakeOffset`, trauma that decays) and sound volume by distance. The `hit` event carries `dmg`, `id` (target) and `by` (shooter): damage numbers show only for your own hits (yellow) and hits on you (red), plus a hit marker; `flashAt(id, x, y)` lets `render.js` flash the block that was hit. New particle kinds: `glow` (additive radial light), `chunk`, `ember`, `text`, `mark`. `capture` and `kill` have handlers now.
- Session 37: `hurt(d, seg, amount, by, what)` records the cause (`d.hit`, and `d.byWhat` for credited damage) and adds to `s.stats[by]`; kill events carry `w` (cause), `kl`, `kv`. The `round` event carries `aw` (awards) and `st` (stats per id: dmg, len, cuts, boss, crown s). Emotes are a one-shot input field `emote` (Practice: `pendingEmote` in `main.js`; online: message `{t:'emote', i}`, the server adds it to that client's next input), sim emits `{t:'emote', id, i}`, `render.js emoteEvents/drawBubbles` draw it. `render.js setFollow(id)` moves the camera to the killer while you are dead.
- Session 39: map data has `vents`, `ice`, `grass` (mirrored spots) and walls get an index `i` (`b` = breakable on Ruins). The sim keeps `s.broken` and `s.wallHp`, removes a broken wall from `s.walls`, and snapshots send `wb`/`wd`; `net.js wallsOf` rebuilds the wall list. `ventPhase`, `hidden`, `inGrass` are shared by sim, bots and render. Wyrm kind: `s.boss.v` (`WYRMS`, `wyrmOf`, `todayWyrm`, override with `s.wyrm` or `?wyrm=` in Practice), fire trail in `s.boss.fires`, chill in `d.chill`. Teams: `setTeams(s, teamOf)`, `d.team`, `mates`, `truce` includes teammates; snapshots send `tm` and each dragon's team. Prediction: `public/predict.js` replays your inputs (`noteInput`) on a copy of your dragon from the newest snapshot with `predictMove` (the sim's own `moveDragon`), ahead by the smoothed ping (`ping`/`pong` messages every 2 s).
- Session 38: `settings.gfx` (auto adapts; otherwise fixed `setQuality`, Ultra = `setUltra(true)`: pixel ratio up to 3, no touch frame cap). `touch.js` keeps the draggable controls in `ctl` (steer, aim, missile, skill, emotes); `applyControls(settings)` places them (`ctlPos` fractions, `ctlSize` as CSS `scale`, `ctlOpacity` as `--ctl-op`); `editControls(on, save)` toggles `body.edit-controls`.
- Session 41: phone HUD is compact (`body.touch` rules in `style.css`): 170 px HUD with no stats line (only BURNING/EMP/STORM flags), small weapon pills, 3-row standing with no header, small Music/SFX/Leave, smaller minimap (`minimap.js geom`). `touch.js` adds a Chat toggle (`.emote-toggle`) that opens the emote row; `#emotes` sits above the touch zones (z-index 10).
- Session 42: `touch.js uiScale()` (0.68 to 1 from the screen size) shrinks the touch UI on small phones: CSS `--ui` drives `zoom` on the HUD panels and multiplies the control `scale`; the minimap uses it too.
- Maps (Session 35): `s.map` holds the map id (`createState(w, h, walls, map)`); `newRound` swaps `s.walls` to a random other map when `s.map` is set (tests without a map are unchanged). Snapshots carry `mp`, `net.js` takes the walls from `mapOf`. Practice accepts `?map=<id>` for testing. `render.js THEMES` holds the colors per map; floor and wall-top textures are canvas patterns (quality 1+), square walls (pillars) are drawn as the map's pillar sprite, decals at quality 1+. Art: `tools/blender/maps.py`, run `blender -b --python tools/blender/maps.py` (env `ONLY=<theme>` for one), writes `public/assets/maps/<theme>_floor.jpg` (512, seamless via 4D noise on a torus), `_wall.jpg` (256, seamless), `_pillar.png` (160), `_decal0/1.png` (128), 468 KB in all.
- Performance (Session 30): `render.js` quality 0/1/2 (canvas pixel ratio 1/1.5/2, grid, embers, bullet detail), `main.js adaptQuality` picks it from frame time; `effects.js setFxQuality` thins optional particles; `minimap.js` caches the radar below quality 2. `net.js` interpolation delay = 1 + 3*jitter ticks, clamped 1.2..3. Input goes out on change (max ~60/s) plus the 50 ms timer.
- `music.js` (Session 29): original 8-bar loop, A minor, 112 BPM, Am F C G, 128 sixteenth steps scheduled 150 ms ahead on the `sound.js` AudioContext (`audio()`). `setIntensity(0..2)` from `main.js zoneBar`: 0 = first zone waiting (pad, bass, hats), 1 = + kick, snare, echo arpeggio, 2 = storm or phase 4+ (+ lead, 16th hats). Starts with a match, stops on Leave; `settings.music`, Music button / N key.
- Bullets (Session 29): every bullet draws an additive tracer streak in the owner colour; the default bullet (`classic`, "Bolt") is drawn as a glowing bolt instead of a sprite. Missiles: exhaust glow at the tail, and `effects.js` keeps a ribbon of recent positions per missile (`ribbons`, keyed by `b.id` online or the bullet object offline) drawn as a widening smoke trail with a hot core. The default missile is the Blender `missiles/warhead3d.png`.
- `sound.js`: `initSound(on)` on the first menu click (browsers need a gesture), `sfx(name, vol)` with per-sound rate limits, `setMuted`. `effects.js` maps events to sounds (`SFX`). Mute: in-game button and the M key, saved as `settings.sound`.
- Sprites from Blender (Session 28): `tools/blender/sprites.py`, run `blender -b --python tools/blender/sprites.py` from the project root (Blender 5.3, Cycles, orthographic top camera, transparent PNG). Skins, the shard gem and the orb crate are white/grey so the existing multiply tint colors them; guns and missiles keep their own colors. Outputs: `skins3d/<id>_head.png` / `_body.png` (128 px), `pickups/gem.png` (64), `pickups/crate.png` (96), `guns/<id>.png` (64x128, muzzle up from the block center), `missiles/<id>.png` (64x224). `tools/gen-sprites.mjs` lists them (`RENDERED`, `RENDERED_GUNS`, `RENDERED_MISSILES`) in `manifest.json`. Blender is a dev tool only, the game ships the PNGs.
- `minimap.js`: `drawMinimap()` called last by `draw()`. Zones + walls are painted once into an offscreen layer. Session 23: a circle, centred on your head (the view centre while dead), showing `RANGE` 110 units around you; the layer is drawn offset and clipped to the circle. A control point or next circle off the radar gets an arrow on the rim. Enemies are not shown.
- `input.js`: held WASD/arrow keys -> one steering angle (undefined = no key); cursor position; held left button (only a press on the canvas counts, so UI buttons never fire). `main.js` turns the cursor into a world point and an `aim` angle with `toWorld()` (`aimInput`) and passes `{ angle, aim, aimX, aimY, fire, cast, skill }` to `step()` each tick (`skill` = E held, `skilling()` in `input.js`).
- `settings.js`: `localStorage` with defaults. Session 18 added `bots` (`{ easy, medium, hard }`, 0 to 8 each, 12 in all, cleaned by `cleanBots` in `main.js`) and `battle` (zone + control point on or off).
- Zone and control point (Session 18): `sim.js` owns both. `s.zone` and `s.point` are `null` until a game calls `startZone(s)` / `startObjective(s)`, so every test and any room without them is unchanged. `tickZone` runs first in `step()`, `tickPoint` after the deaths, `storm` per dragon in the dragon loop. Helpers `inZone` (current circle, the storm test), `inNext` (the circle it closes onto), `zoneFrac` (share of the map, scales the pickup quotas). Spawns (`addDragon`), pickups (`spawnPickup`) and the point (`placePoint`) all use the NEXT circle. `render.js` draws `drawZone` and `drawPoint` under the dragons, `minimap.js` adds the storm, both rings and the point, `main.js` has the pill (`zoneBar`), the banner events and the storm pulse. `bot.js` has `toSafety` and `toPoint`.
- `server.js`: owns rooms and state, calls `step()` every tick, broadcasts snapshots. Validates everything a client sends (name, #rrggbb color, look ids, skill, input numbers), 1 KB message limit, 100 messages per second per client, a silent client gets a neutral input after 2 s, a client more than 1 MB behind is cut off. In-memory only: restarting the server ends every room.

## Simulation model (CONFIRMED: slither-style; numbers PROPOSED)
- Fixed tick, 20/s. Positions are floats in world units. Dragons always move forward at SPEED; the head turns toward `target` at a limited turn rate (shorter = faster).
- Body is a chain of circles: each segment is pulled toward the one in front, never farther than SPACING. No path history needed. A new segment appears at the tail.
- Collision: circle distance checks (radii scale with dragon size), O(dragons x blocks) per tick, fine for 2 to 4 players. Any block vs any block of another dragon < `TOUCH` (0.82) x sum of radii = dragons grind each other (`bump`: both pushed apart, both blocks chipped, see Dragon bump below); head vs wall rect or border = grind (pushed out, slowed, chipped; see Damage and Wall grinding below). Nothing kills by touching. No self-collision.
- Look: dragons, orbs and shards are drawn as squares (rotated along the chain), as in the sketch. Collision stays circles because they are simpler and fair.
- Shards: `d.frags` counts eaten shards; `level = floor(frags/10)`; `scaleOf(d) = 1 + 0.01 * frags` (capped at 100). Level-up raises every block's max HP and heals by the gain.
- Death of several dragons in one tick is decided before any scatter (`isDead` = head HP <= 0).
- Rendering: each segment keeps `px,py` (position one tick ago); the client draws `p + (cur - p) * alpha`. In multiplayer the client will interpolate between snapshots instead (Phase 3).
- World 200x150 units (`shared/map.js`; `createState(w, h, walls)` defaults to 80x60 with no walls). Camera shows 32 units across and follows the head, clamped to the map.
- Depth rendering (`render.js`): the floor (cloud blotches + `ZONES` color pools) is painted once into an offscreen canvas at 4 px/unit and only the visible part is drawn; walls draw all shadows first, then block + front lip; orbs and dragons get offset drop shadows; embers are drawn in screen space with a parallax factor above 1; icons are rasterized once from SVG into small canvases and fall back to the letter if they fail to load. Collision is unchanged: the wall rectangle is exactly the lit top face.
- Steering: WASD/arrows -> screen-space angle (y points down) -> `target`. The mouse only aims and fires (`aim`, `fire`).
- Guns and bullets (Session 9, reworked in 13, 14 and 17): the barrels are `barrelsOf(d)` (the head + gun blocks, at most 5). While `d.fire` is true and `d.reload` has run out, `step()` spawns one bullet per barrel at the barrel tip (`GUN_LEN` from the block center) flying along `barrelAngle(d, seg, j, n)` at 0.6 units/tick. `d.aim` is the turret: it turns toward `d.aimWant` (the input `aim`) at `AIM_TURN` per second (`turnAim`). `d.reload` is counted in ticks and refilled with `VOLLEY_TICKS / (1 + 0.1 * d.rapid)`. Bullets move first in a tick, die on walls (same `hitsWall` as dragons, so the border too) or when `ttl` hits 0, and carry `dmg` (not applied yet). Order in `step()`: inputs + move dragons, move bullets, deaths + scatter, then collect + fire for the survivors.
- Walls (Combat pass): a wall's collision box is its top face plus the front lip (`WALL_LIP`). `hitsWall` is used by the head (radius `HEAD_WALL_R` 0.6 x size = death), by bullets and missiles, and by spawns. Body blocks use `pushOut` after the chain follow step: shortest push out of every wall and the border, no damage, so the chain wraps around corners instead of cutting through them.
- Weapons (Combat pass): `WEAPONS = { basic, missile }` holds speed, range, damage, radius. Bullets carry `kind`, `r`, `ttl`, `life`, `dmg`. A missile (`kind: 'missile'`, right click, `d.cast`, cooldown `d.mcd` ticks, `d.missiles` per cast) turns toward the nearest other living dragon within 18 units. A barrel tip inside a wall emits the impact right away instead of a bullet.
- Crosshair aim (Session 17): the input may carry the cursor's world point (`aimX`, `aimY`), stored as `d.pt` (an input with only `aim`, or a non-finite point, sets `d.pt = null`). While `d.pt` is set and farther than 0.2 from the head, `step()` recomputes `d.aimWant` from it every tick, so the wanted angle follows the point while the head moves. `barrelAngle(d, seg, j, n)` = angle from that block to the point, minus the turret error `angleDiff(d.aim, d.aimWant)` (so a lagging turret lags every barrel by the same amount and the head barrel is exactly `d.aim`), plus `spread(j, n)`. A point closer than `AIM_MIN` (1 unit) to a barrel, or no point, gives `d.aim + spread(j, n)`: the old parallel barrels. `render.js` draws the barrels with the same function. Missiles, Fire Breath and the range marker still use the turret angle `d.aim`. Bots send a point at their target's distance along their (error-carrying) angle.
- Kills and standing (Session 17): `hurt(d, seg, amount, by)` stores `d.by` (id of the last dragon that damaged it) and resets `d.byAge`; `status(d)` counts `byAge` up. Callers pass the attacker: bullets and missiles `b.owner`, flame `id` (and sets `o.burnBy`, which the Burn tick passes), mines `m.owner`, `bump` the other dragon's `id`; walls and the border pass nothing. `scatter(s, d)` credits `s.dragons[d.by]` when `byAge <= KILL_CREDIT` (100 ticks), updates `s.score[id] = { kills, deaths }` (created lazily, kept across respawns of the same id, new state = empty) and pushes a `kill` event before the `death` event. `main.js` turns `kill` events into the banner lines (`killLine`, `#feed`) and ranks `s.score` + `s.dragons` into `#standing` (`standing()`, rebuilt only when the numbers change); names are put in with `textContent`.
- Events: `step()` rebuilds `s.events` each tick: `muzzle`, `wall` (with surface point by bisecting the last step, `edge` for the border), `fizzle`, `boom`, `death`, `pickup`, `level`, `scrape`, `bump`, `boost`. The sim never reads them; the server will send them with the snapshot (Phase 3) or the client can derive them.
- Camera zoom: target `zoomW` = `min(MAX_VIEW, VIEW_W x (1 + ZOOM_PER_SIZE x (bulkOf(d) - 1)))`, eased. Session 24: pixels per unit = `sqrt(W x H) / (zoomW x VIEW_ASPECT)`, so a screen of any shape shows the same area (a 16:9 screen still shows `zoomW` units across; a portrait phone is no longer zoomed out to a thin strip). `bulkOf` (sim.js) = shard size x (1 + 0.03 per block beyond the start length).
- Camera pan: after the zoom, the camera center is `head + pan`, where `pan` eases toward `PAN (0.4) x (cursor - screen center) / pixels per unit`. `toWorld` inverts the final, clamped camera, so aim stays exact at the map edge.
- Sprites: `tankBody_sand.png` (hull), `tankSand_barrel1.png` (barrel), `bulletSand1.png` (bullet), `crosshair_white_large.png` (cursor), all Kenney CC0. Hull and bullet are multiplied by the dragon's color into a cached canvas (`tint()` in `render.js`); the barrel stays sand colored so it reads on any color. A sprite that fails to load falls back to the old squares / a plain barrel / a circle.

- Damage (Session 11): `moveBullets` first tests each bullet against every other dragon's blocks (`hitDragon`: closest point on the bullet's last step to the block's current and previous position, so fast shots cannot skip a block), then walls. `hurt(d, seg, amount)` takes the shield first. After the deaths are decided, `cutDead` cuts any dragon with a block at 0 HP behind the head and `drop` scatters the cut part (`scatter` uses the same `drop`). `isDead` = head HP <= 0 (touching another dragon no longer kills, Session 15).
- Wall grinding (Session 11): `moveDragon` moves the head (60% speed while `d.grind`), then `pushOut`s it with radius `HEAD_WALL_R x size`. A push of more than 0.01 sets `d.grind`, costs `GRIND_DPS x DT` HP through `hurt` and emits a `grind` event. Walls and the border no longer kill.
- Bots (Session 11): `bot.js` is pure. `newBot(level)` returns the bot's memory, `botInput(s, id, bot)` decides every `think` ticks (it repeats the last input in between) and returns a normal input object. It picks a goal (foe: close in, then circle at 60% of the shot range; else nearest pickup; else hunt or wander), then `freeHeading` tries the wanted heading and 0.35 rad steps either side until the path ahead is free of walls (and, for Medium/Hard, other dragons' blocks). `main.js` owns the bot list, spawns them, respawns them after 100 ticks and passes their inputs to `step()`; a bot dragon has `d.bot = level` so `render.js` draws a robot icon by its name. The server will do the same in Phase 3.
- Sprite bundle (Session 12, wired in Session 13): `public/assets/sprites/{skins,guns,bullets,missiles}` are generated by `tools/gen-sprites.mjs` (deterministic SVG strings). All images point up. Skins (64x64 head + body) and bullets (12x32) are pale and meant for `tint()`; guns (30x60, base at the block center, same as `cannon.svg`) and missiles (16x56) keep their own colors. `manifest.json` lists ids, files and which categories are tinted, `preview.html` draws everything with the same multiply-then-cut trick as `tint()`. Heads keep their eye zone clear because `render.js` draws the eyes. Cosmetics are ids on the dragon (`d.look`) that `render.js` looks up, never read by `step()`.
- Typed blocks and modules (Session 13): every block has a `type`. Starter body = `head` + 4 `plate`. An orb becomes a block of its own type at the tail (`growTail`); at the cap for its type (`MOD_CAP`) it becomes a plate. `statsOf(d)` counts the blocks into `{ guns, rapid, missiles, shieldMax }` (the head adds a free barrel and a free missile) and `barrelsOf(d)` lists the blocks that carry a barrel (head + gun blocks); nothing is stored, so a cut recomputes it. `fire` spawns one bullet per barrel, `launch` casts `statsOf(d).missiles`. Max HP per block comes from its type (`baseHp`: head 150, plate 70, module 50, times the level multiplier).
- Head shield (Session 13): `d.shield` is a pool that only the HEAD has. `hurt(d, seg, amount)` soaks into it when `seg` is the head (bullets, missiles, grinding) and skips it for body blocks. Any damage sets `d.sdelay = SHIELD_DELAY`; `regen(d)` counts it down and then refills `SHIELD_REGEN` HP/s up to `statsOf(d).shieldMax`. A cut clamps the pool to the new cap.
- Loot (Session 13): `drop` turns a module block into the orb of its own type; a plate or the head drops a random orb with chance `PLATE_ORB`; shards as before.
- Looks (Session 13): `looks.js` loads `sprites/manifest.json` and maps `d.look` ids to files (unknown id = default). `render.js` loads images by path on first use (`img`, `tint`), draws each block with `block()` (own skins are 64x64: the head image at head size with its crown in front, the body image scaled 1.12; the Kenney hull keeps its 76 x 72 ratio), adds `moduleMark` (rim + icon) on module blocks, the chosen gun on `barrelsOf`, and the chosen bullet / missile per bullet owner. `drawLookPreview` draws the Settings preview. Bots get a random look in `main.js`.
- Core (Session 14): block type `core` (`CORE_HP` 60), part of the starter body, not an orb. `hasCore(d)`, `powered(d)` = `hasCore(d)`. Session 15: no outage timer, `rebuildCore` and `d.dark` are gone. A dragon without a core has no refill (`regen` needs `powered`) and no skill (`useSkill` needs `powered`) until `collect` makes the next orb it eats a core (`!hasCore(d) ? 'core' : ...`); `centerCore` swaps `type/hp/max` between the core and the middle block when that is a plate (after growth and after a cut).
- Skills (Session 15): `d.equip` ('boost'), `d.use` (E held, input field `skill`), `d.scd` (cooldown ticks), `d.boost` (boost ticks left). `useSkill(s, d)` runs per dragon after `launch`: counts `scd` and `boost` down, ends a boost when there is no core, casts when `use`, `scd` is 0 and the core is up, emits `boost`. `moveDragon` moves the head at `BOOST_MULT` x speed while `d.boost > 0` and then ignores `GRIND_SLOW`. One skill only, so there is no skill list or selection yet (add `skills` / `sel` with the cards of Phase 7).
- Dragon bump (Session 15): `bump(s, alive)` runs after every dragon has moved. For each pair of living dragons and each pair of blocks closer than `TOUCH` x sum of the circles (`hitK`), both blocks are pushed apart half the overlap each (then `pushOut` of walls), both are `hurt` by `BUMP_DPS x DT` once per tick (a `Set` of already hurt blocks), a touching head sets `d.grind` (slow next tick), and one `bump` event per dragon pair per tick is pushed (midpoint, direction, both colors). O(pairs x blocks^2): 6 dragons x 30 blocks piled together = 1.3 ms per tick.
- Short = nimble (Session 14): `nimbleOf(d)` (0 from `NIMBLE_LEN` blocks up, 1 for a lone head) feeds `turnRate(d)` and `hitK(d)`; `hitK` replaces `scaleOf` in `hitDragon` and `isDead` only (wall radii and drawing keep `scaleOf`). `hitDragon` is exported for the armor tests.
- Bot targeting (Session 14): `targetBlock` in `bot.js` picks the frontmost gun block or core that `covered` says nothing blocks (sticky in `bot.tb`); `LEVELS` flags `parts`, `armor` (head HP fraction), `armorRange`. The bot input `aim` is the wanted aim; the sim turns the turret.
- Skills (Session 16): `d.equip` is one of `SKILLS`; `useSkill(s, id, d)` counts `scd`, stops every running skill when there is no core or `d.emp > 0`, runs `d.boost` / `d.breath` (`flame`) / `d.heal`, and on E casts by `d.equip` (`SKILL_CD` per skill). Fire Breath: `flame` hurts the nearest block of each other dragon inside the cone (angle to `d.aim`, `clear()` = no wall, sampled every 0.5 units) and sets `o.burn`. EMP: `pulse` sets `o.emp` and zeroes the running skills of dragons with a block in `EMP_RADIUS`. `status(d)` (after `useSkill`): burn hurts the head (via `hurt`, so the shield soaks it), both counters tick down. `hurt` and `strike` skip the shield while `d.emp`, `regen` does not refill. Mines: `s.mines = [{x, y, owner, color, dmg, ttl}]`, `layMine` (max `MAX_MINES` per owner, oldest removed), `tickMines` after `moveBullets` (first enemy block within `MINE_R` + its radius takes `dmg`, a `boom` event). `addDragon(..., look, equip)` validates the id.
- Tail guns (Session 16): `autosOf(d)` = gun blocks 5 to 8 (`slice(MAX_GUNS - 1, ...)`), `statsOf().autos`. `autoFire` runs per dragon after `fire`: each gun picks the nearest enemy block within `WEAPONS.auto.range` with a clear line, stores the angle on the block (`seg.ta`, read by `render.js`), and when `d.acd` is 0 all with a target shoot `kind: 'auto'` bullets (1 damage) and `d.acd = AUTO_TICKS`. Needs no input and no core. `MOD_CAP.gun` is 8.
- Bots and skills (Session 16): `LEVELS[l].skills` / `repairAt`, `botSkill(level)`, `wantsSkill(d, cfg, near)` returns the `skill` field of the bot input (same `skill` boolean a player sends). `main.js` stores `b.skill` per bot slot (kept across respawns).
- Situational skills (Session 23): `addDragon` no longer takes `equip`, `d.equip` starts `null` and `useSkill` casts nothing without it. `tickPoint` calls `grantSkill(d)` on a capture (random of `SKILLS` minus the current one, `scd` 0, running skills stopped) and the `capture` event carries `skill`. `newRound` does not carry skills over. The snapshot packs `SKILLS.indexOf(d.equip)` after the body (`snap.js`); `net.js` no longer reads the skill from the roster. Removed: `settings.skill`, the Settings picker, the `skill` profile field on the server, `botSkill` and `LEVELS[l].skills`.
- UI (Session 16): `main.js` has one HUD slot `#w-skill` whose icon, color and tooltip follow `d.equip` (`SKILL_UI`, numbers read from `sim.js`).
- Events added: `flame`, `repair`, `emp` (with `r`), `mine`, and `muzzle` with `small` (tail guns), and `kill` (Session 17: `kid`, `k`, `kc` of the killer, `vid`, `v`, `vc` of the victim; `k` is undefined without a killer). `hit` (bullet hit, `shield` flag), `grind` (head on a wall), `cut` (chain cut). A missile hit is a `boom`.

## State shape (CONFIRMED structure, PROPOSED numbers)
```js
state = {
  tick: 0, w: 80, h: 60,
  walls: [{ x, y, w, h }],
  zone: null,                              // Session 18, null = no zone: { x, y, r (current safe circle), nx, ny, nr (the circle it closes onto), fx, fy, fr (where the shrink started), phase, stage: 'wait'|'shrink'|'hold', t, len (ticks), dps }
  point: null,                             // Session 18, null = no objective: { x, y, r, owner (dragon id), p (capture ticks), n (heads inside), wait (ticks of rest after a capture) }
  dragons: {                               // keyed by player id
    id: { id, name, color, alive,    // id again inside the dragon (Session 17: the kill credit needs it)
          angle, target,                   // radians: current heading, wanted heading
          frags: 0, level: 0,              // shards eaten, level (10 shards each)
          body: [{ x, y, px, py, hp, max, type, ta? }], // ta = a tail gun's own turret angle (Session 16); body[0] is the head; px/py = one tick ago; type 'head'|'plate'|'core'|'gun'|'rapid'|'missile'|'shield'
          pt: null, by: null, byAge: 0, burnBy: null,   // built (Session 17): cursor world point {x, y} or null, id of the last dragon that damaged it + ticks since, id that set it on fire
          aim, aimWant, fire, reload,      // turret angle (turns at AIM_TURN), wanted angle (cursor), trigger held, ticks until the next volley (built)
          equip: 'boost', use: false, scd: 0, boost: 0,   // built (Session 15): the one equipped skill ('boost'|'repair'|'breath'|'emp'|'mines'), E held, skill cooldown ticks, boost ticks left
          breath: 0, heal: 0, burn: 0, emp: 0, acd: 0,    // built (Session 16): flame ticks left, repair ticks left, Burn ticks, EMP ticks (the disabled flag), tail gun cooldown ticks
          shield: 0, sdelay: 0,            // built: head shield HP (soaks head hits and grinding only), ticks until it refills
          look: { skin, gun, bullet, missile }, // built: cosmetic ids for render.js, step() never reads them
          grind: false, bot: 'easy'|'medium'|'hard'|undefined,   // built: head pressed into a wall last tick, bot level
          cast: false, mcd: 0,             // built: right click held, missile cooldown ticks (guns, rapid, missiles per cast and the shield cap come from the blocks: statsOf)
          skills: [...], sel: 0,           // Phase 7 (cards): a list to pick from, not needed while a dragon equips one skill
          perks: {}, status: { burn: 0, slow: 0 },           // Phase 7+
          pickups: 0, cardAt: 6, offer: null }
  },
  pickups: [{ x, y, type, color }],        // 'gun'|'rapid'|'shield'|'missile'
  mines: [{ x, y, owner, color, dmg, ttl }],   // built (Session 16)
  score: { id: { kills, deaths } },        // built (Session 17), entries appear at a dragon's first death or kill, kept across respawns
  bullets: [{ x, y, px, py, vx, vy, r, owner, kind, ttl, life, dmg }]   // kind 'basic' | 'missile' | 'auto' (tail gun); px/py = one tick ago, dmg applied on a hit
  events: [{ t, x, y, ... }]               // this tick only, for effects (see Events)
}
```
Built dragons have name, color, alive, grind, angle, target, aim, aimWant, equip, use, scd, boost, fire, cast, reload, mcd, shield, sdelay, frags, level, look, body. Pickup type `'frag'` is a shard; the other four types are orbs (gun and rapid have an effect, shield and missile only add a block for now).

## Network protocol (JSON over WebSocket, BUILT in Phase 3)
Client -> server (everything is checked and clamped by the server):
- `{t:'create', name, color, look, skill}` makes a room (6 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, you become host). `{t:'join', room, name, color, look, skill}` (case does not matter).
- `{t:'hotpot', name, color, look, skill}` (Session 21) joins the public arena `HOTPOT` (created on the first visit): no code, no host, no lobby. See Hotpot below.
- `{t:'start', battle}` host only: starts the match (`battle` = zone + control point).
- `{t:'input', angle, aim, aimX, aimY, fire, cast, skill}` every 50 ms (the same object `step()` takes in Practice; a missing `angle` keeps the heading). `{t:'respawn'}` only works while dead. `{t:'leave'}` (closing the socket does the same).
Server -> client:
- `{t:'joined', id, room}`, `{t:'lobby', room, host, started, players:[{id,name,color,look,skill}]}` on every change (the roster: static facts about a dragon travel here, not in snapshots).
- `{t:'start', pa:[pickups]}` a match runs: every pickup the others already have (empty at match start, the first snapshot then carries them all).
- `{t:'s', k, d, b, m, pa, pr, z, p, sc?, ev}` a snapshot every tick (format and field order in `public/shared/snap.js`): dragons and blocks as positional arrays, bullets with server ids (so the client can slide each one), mines, pickups as a delta (`pa` added with ids, `pr` removed ids, apply `pr` first), zone, point, score only when it changed, the tick's effect events.
- `{t:'error', msg}` (Room not found, Room is full, Hotpot is full, server full, and since Session 21 "<site> is not allowed to use this server. On Render, add it to ALLOWED_ORIGINS": the message arrives BEFORE the socket closes, so a blocked site is told why instead of looking like a dead server).
Client side (`net.js`): the picture runs 2 ticks (100 ms) behind the newest snapshot and slides blocks and bullets between the two around it. Pickup changes, score and effect events wait until the picture reaches their tick, so they line up with the dragons. No prediction: your own dragon is drawn 100 ms late and your input needs one trip to the server (pick a region close to the players).
Measured (`node tools/measure-snap.mjs 3`, Hard bots as players, 20 snapshots a second, per client, downstream):
| case | plain JSON | deflate each message | deflate stream |
|---|---|---|---|
| 2 players | 1.2 KB, 23 KB/s (p95 43) | 10 KB/s | 4 KB/s |
| 4 players | 1.7 KB, 33 KB/s (p95 51) | 15 KB/s | 7 KB/s |
| 4 players, worst case I could build (40 blocks each, triggers held) | 6.3 KB, 123 KB/s (p95 156) | 41 KB/s | 25 KB/s |
The first snapshot is 24 to 29 KB once (all pickups). Decision: plain JSON stays, no binary format, no compression yet (`ws` server compression costs CPU and memory per socket). Revisit if a phone on mobile data struggles: turning on `perMessageDeflate` in `server.js` is the first step (about 3x smaller), then `SNAP_EVERY = 2` (10 snapshots a second, the client already copes), then sending only what is near each player.

## Session 22 notes
Code files have no comments (rule in AI_RULES). `server.js` runs each room tick in `guarded`: an exception closes only that room (players get an error message, `1011` close) and the timer keeps going. `enter` clears `room.score` so the next snapshot carries the whole standing to a late joiner; `balanceBots` deletes a leaving bot's score. `net.js`: when more than `QUEUE_MAX` (200) snapshots wait for the picture (a hidden tab does not draw), the old ones are applied at once (pickups, score) without effects. Menu on screens up to 520 px tall puts Play Online right under the title. Tools: `test-hotpot-long.mjs` (sped-up clock, up to 12 stand-in humans on the real client code), `balance-hotpot.mjs` (sim only).

## Rounds (Session 21)
`tickZone` ends a round when the last circle's hold runs out: `ranking(s)` (kills, fewer deaths, more shards) gives the board, the zone goes to `stage: 'over'` (`dps` 0, `t = ROUND_PAUSE` 200 ticks) and a `round` event `{ n, win, board: [{ id, n, c, k, d }] x top 5 }` is pushed. When `over` runs out `newRound(s)` wipes `dragons`, `pickups`, `bullets`, `mines`, `score`, bumps `s.round`, restarts the zone (and the point if there is one) and re-adds every dragon with `addDragon` (keeps id, name, color, look, equip and the `bot` level), then pushes `zone` `{ reset: true }`. A dragon `addDragon` could not place is missing for a moment: the server tick (`!s.dragons[c.id]` sets `c.spawn`) and the practice tick (`spawnMe`) put it back. `s.round` is not in the snapshot: the `round` event carries the number. The snapshot format did not change (`stage` is a free string, the board travels as an event). `main.js` shows the board (`#round`, `showRound`) for `ROUND_PAUSE` and hides it on the `zone` reset event. No zone = no rounds.

## Hotpot (Session 21)
One public arena, `rooms.get('HOTPOT')`, made by the first `hotpot` message with `startMatch(room, true)` (zone + point) and deleted with its last human like any room (no empty room ticks). It is a normal room plus `room.hotpot` and `room.bots`: `balanceBots` keeps `HOTPOT_SIZE` (8) dragons in the pot (a bot sits down or leaves on every join / leave, a leaving bot just vanishes), `tickRoom` runs each bot like Practice does (`botInput` from `shared/bot.js`, a dead bot comes back after `BOT_RESPAWN` 100 ticks, `d.bot` = its level) and adds their inputs to the humans'. Slot i has the name / color `BOT_NAMES[i]` / `BOT_COLORS[i]` (moved from `main.js` into `bot.js`, both sides import them) and level `BOT_LEVEL[i % 3]`; looks are random from the sprite manifest read from disk. Bots are in the `lobby` roster (the client joins names and colors by id), `lobby.started` is true so the client never shows a lobby. `HOTPOT_MAX` 12 humans, a typed `join` of the code is refused. Same wire format as any room, so the client has no special case besides the menu button.
Measured (real server, 1 human + 7 bots, then 12 humans, 25 s each, Hard / Medium / Easy bots shooting): about 41 KB/s per player (a 2.1 KB snapshot, 20 a second) in both cases, the first snapshot 25 KB. That is about 150 MB per player-hour; the levers in the table above (deflate, `SNAP_EVERY = 2`) are still the plan if that hurts.

## Hosting and deploy (researched Nov 2026)
Vercel Functions support WebSockets (GA Oct 2026), but a connection ends at the function max duration (default 5 min) and connections can land on different instances. A tick loop needs one long-lived process holding room state, so the server runs on an always-on host (Render, Fly.io or Railway). Vercel serves only the static client (`vercel.json`: output directory `public`, no build). The server runs on Render, region Singapore (`render.yaml`); the free plan sleeps after 15 minutes without traffic and wakes in about a minute (the client pings `/health` when the page loads and retries the connection for a minute), a paid `starter` plan stays on. `config.js` holds the server's `wss://` address; over plain http (localhost, LAN) the client uses the same host on port 8080. `ALLOWED_ORIGINS` on the server limits which sites may connect (Session 21: comma separated, trailing slashes and case ignored, `*` matches one site-name piece so `https://dragoon-*.vercel.app` covers preview deploys, a refused site is told why). `net.js` cleans `SERVER_URL` (spaces and trailing slashes removed, `https://` becomes `wss://`).

## Browser-native features used
Canvas 2D (`translate`/`rotate` for squares and sprites, `globalCompositeOperation` multiply for tinting), CSS `cursor: url()` for the crosshair, `requestAnimationFrame`, `keydown`/`keyup`/`blur`, later `mousemove`/`mousedown`/`mouseup`/`wheel`/`contextmenu`, `<input type="color">`, `localStorage`, `hidden` attribute, `shadowBlur` (glow), `WebSocket`, `URLSearchParams`, `crypto.randomUUID`, `structuredClone`.

## Key decisions
| Decision | Why | Status |
|---|---|---|
| Module caps = `round(ceiling x level / 10)`, at least 1 (`capOf`) | User pick B in Session 18: level, not luck, sets the ceiling | PROPOSED (formula) |
| Orb density a quarter of the old one (`PRACTICE_ORBS`) | User pick A in Session 18 | CONFIRMED |
| Zone in 5 phases with a 30 s hold and a new round (`ZONE_PHASES`) | User asked for the PUBG concept; the loop keeps a practice game going | PROPOSED |
| Storm hurts the head only, the shield soaks it, no kill credit | Same rule as grinding, easy to read | PROPOSED |
| Spawns inside a zone check only 6 units ahead (15 without a zone) | Walls grind now; 15 units rejected every spot of a small circle among walls (measured: a quarter of late circles had 0 spawns) | PROPOSED |
| One control point, 5 s alone to capture, contested = frozen | You said "you suggest"; fights happen where the point is | PROPOSED |
| Plain JS + Canvas, no framework | Game is one canvas | CONFIRMED |
| Slither-style free movement and camera only, steered with WASD (replaced the grid and mouse steering) | User request; keeps the mouse free for aiming | CONFIRMED |
| Square dragons, not circles | Sketch; only camera and movement are copied from slither | CONFIRMED |
| Shards = XP (level, HP, damage, size) | User request | CONFIRMED (numbers PROPOSED) |
| No self-collision | Tight turns would constantly kill you | CONFIRMED |
| No free boost, Wing Boost is a skill | Avoid scope; right click is for skills | CONFIRMED |
| Rectangular map with rect walls (from sketch), 200x150, 4-way symmetric | User sketch; user asked for a big map | CONFIRMED (layout PROPOSED) |
| Map data in `shared/map.js`, visuals (zones, emblem) beside it | Server will import the same file in Phase 3 | PROPOSED |
| Spawn needs 15 units of open ground ahead (6 with a zone, see above) | Walls made instant deaths possible | PROPOSED |
| Server-authoritative, separate host (A) | One source of truth, long-lived tick loop | CONFIRMED |
| No login, guests + localStorage | Nothing worth saving yet | CONFIRMED |
| Cut-the-body rule, HP on every part | User request | CONFIRMED |
| Mouse aim + left/right click, desktop only | User request | CONFIRMED (details PROPOSED) |
| Camera pans 40% toward the cursor | User request ("mouse aim panning"); keeps your head on screen at any cursor position | CONFIRMED (0.4 PROPOSED) |
| Barrels are sprites mounted on body blocks 0..n-1, all firing along the aim (replaces the fan) | User asked for guns attached to the player | PROPOSED |
| Kenney CC0 sprites via the GitHub mirror `shorepine/kenney` | kenney.nl is not reachable from the build sandbox, GitHub is | PROPOSED |
| Wall box = top face + front lip; head grinds (pushed out, slowed, chipped), body is pushed out | User: head must not sink into the wall, body must collide with it | PROPOSED (reading of the request, see AI_ACTIVITY Session 10) |
| Missile + Shield orbs built early (ring only) | User: "other guns not working" | PROPOSED |
| Effects layer is client-only, fed by `state.events` | Keeps `sim.js` pure and the server cheap | PROPOSED |
| Minimap shows only your dragon and the view box | Walls are for hiding (sketch); matches the checklist item | PROPOSED |
| Perks and skills as cards, built last | Core combat must be fun first | PROPOSED |
| Sprites generated from a script (SVG, CC0) instead of hand-edited files | 65 variations stay consistent and one edit regenerates all | PROPOSED |
| Skins / guns / bullets are cosmetic only (same hitbox, range, damage) | Keeps balance in `sim.js` constants | PROPOSED |
| Head-only shield with refill; body hits bypass it | User decision (Pass A) | CONFIRMED (numbers PROPOSED) |
| Typed body blocks, orb = block of its own type, real loot | User decision (Pass A) | CONFIRMED |
| Head carries a free base kit (1 barrel, 1 missile) | A cut must not leave a dragon unable to shoot | PROPOSED |
| Plate 70 HP, modules 50 HP, an orb at its cap becomes a plate | Body is armor; no dead modules | PROPOSED |
| Looks are `d.look` ids, cosmetic only | Server can relay four ids; no balance work | PROPOSED |
| Core block: no core = no shield refill and no skill until the next orb grows one (it becomes the core); the core is not an orb | User answer in Pass B (Session 15), replaces the 5 s rebuild; skills gated on one `powered(d)` | CONFIRMED |
| One equipped skill, cast with E (hold), no Q/wheel | User answer (Session 15): a dragon equips one skill | CONFIRMED |
| Dragons grind each other (both blocks pushed apart and chipped), nothing kills by touching | User request (Session 15) | CONFIRMED (numbers PROPOSED) |
| pixelfx used as exported sprite sheets (MIT), not as a library | Native `drawImage` is enough, no dependency, no bundler | PROPOSED |
| One skill per dragon, picked in Settings until cards exist; bots get a random one of their level | The five skills need a way to be tried before Phase 7 | PROPOSED |
| Burn hurts the head only, flame hits the first block only | Flame must not bypass the body armor, burn stays a small DoT | PROPOSED |
| Gun blocks past the 4th are automatic tail guns (1 damage, range 10) | User request, Session 16 (reading, see GAME_DESIGN) | PROPOSED |
| Short = nimble from `NIMBLE_LEN` 10 blocks down | Softens the penalty of a cut | PROPOSED |
| Turret turn rate 5 rad/s, 0.05 rad spread per neighbouring barrel | Shooting depth | PROPOSED |
| Barrels shoot at the cursor POINT from their own block (the input carries `aimX`, `aimY`) | User request (Session 17): the crosshair is where the shots go. Parallel barrels missed it by their own offset | PROPOSED (the turret lag and the fan stay, `AIM_TURN`, `SPREAD`) |
| Kill = last damage within 5 s, `s.score` in the sim, banner and standing in `main.js` | One place decides who killed whom (the server in Phase 3 sends the same `kill` event) | PROPOSED |
| Round = one zone cycle, winner = top of the standing, then a fresh round for everybody (`newRound`) | Session 21: dragons respawn so "last alive" never happens; the zone already gives a clock | PROPOSED |
| Hotpot: one public room with server bots, 8 dragons, up to 12 humans, deleted when empty | Session 21 user request ("like hot pot": click, you are in, bots and humans fight). One tick loop, no idle CPU, bots reuse `bot.js` | PROPOSED (8 and 12 are constants) |
| ALLOWED_ORIGINS tolerant (slash, case, wildcard) and a refused site gets an error message | Session 21: the likeliest reason for "multiplayer does not work" after a deploy is a mismatched origin, and a silent close looked like a dead server | PROPOSED |
| Shared pure `step()` | Solo and server use identical logic | PROPOSED |
| No `package.json` until Phase 3 | Client has zero dependencies | PROPOSED |

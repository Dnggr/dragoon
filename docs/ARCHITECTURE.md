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
    index.html  style.css  config.js (Phase 3)
    assets/               <- icons/*.svg (own CC0 icons; dragon.svg is game-icons.net CC BY 3.0), sprites/ (own cannon.svg, Kenney PNGs CC0, own bundle: skins/ guns/ bullets/ missiles/ + manifest.json + preview.html, wired in since Session 13), CREDITS.md
    main.js               <- boot, screen switching, game loop, HUD, look pickers
    looks.js              <- cosmetic ids (skin, gun, bullet, missile) -> image files via sprites/manifest.json; cleanLook, randomLook
    settings.js           <- localStorage (name, color, glow)
    input.js              <- WASD/arrows -> steering angle; mouse position + held left button (right click in Phase 6)
    render.js             <- canvas, sprite dragons, barrels, bullets, camera + zoom + cursor pan, interpolation, glow
    effects.js            <- particles (muzzle, hits, explosions, rings, trails) fed by state.events; client only
    minimap.js            <- corner minimap (zones, walls, view box, your dragon)
    net.js                <- WebSocket client (Phase 3)
    shared/
      sim.js              <- pure step(state, inputs), constants at top
      bot.js              <- bots: botInput(state, id, bot) -> { angle, aim, fire, cast }, LEVELS table (pure)
      map.js              <- map data: size, wall rects, floor zones, emblem (no logic)
  tools/
    gen-sprites.mjs       <- writes the sprite bundle (node tools/gen-sprites.mjs), dev only, not deployed
    test-modules.mjs      <- Pass A tests, no dependencies (node tools/test-modules.mjs), dev only, not deployed
  server/                 <- Phase 3
    server.js             <- ws server, rooms, tick loop (imports ../public/shared/sim.js)
  package.json            <- added in Phase 3, not before
```

## Responsibilities
- `sim.js` (Phase 1 exports: createState, addDragon, spawnPickup, step, constants): movement, chain body, collisions, orbs, shards (xp, levels, size), scatter. Later: HP/damage/cut, bullets, skills, cooldowns, status effects, card offers. No DOM, no network, no timers.
- `render.js`: reads snapshots, draws dragons (tinted hull sprites, squares as fallback), barrels on blocks, bullets, camera follows own head, pans toward the cursor and zooms out with size, slides blocks and bullets between ticks. Exports `toWorld(px, py)` (screen pixel to world, using the camera of the last frame). Never mutates state.
- `effects.js`: `addEvents(state.events)` (called by `main.js` after every `step()`) turns sim events into particles; `updateFx` / `drawFx(layer)` run inside `draw()` (layer `under` = scorch marks and the boost jets, `over` = the rest). Missile trails are spawned per frame from `state.bullets`. pixelfx (MIT, github.com/patch-gg/pixelfx) sprite sheets from `assets/pixelfx/` (`<name>.png` + `<name>.json`, `meta.pixelfx` = fps, loop, frames, frameSize, pivot, columns) are played natively with `drawImage` (`kind: 'sheet'`, `playSheet`, `drawSheet`): `hit-spark` on `hit`, `parry` on `bump` (at most one per 0.3 s), `jetpack` (looping) on the tail block of every dragon with `d.boost > 0` (`makeJets`, rebuilt each frame). A sheet that fails to load is skipped. Re-export with `node tools/render.mjs <id> --sheet` in a pixelfx checkout. Never touches the state.
- `minimap.js`: `drawMinimap()` called last by `draw()`. Zones + walls are painted once into an offscreen layer; each frame adds the view box and your head. Enemies are not shown.
- `input.js`: held WASD/arrow keys -> one steering angle (undefined = no key); cursor position; held left button (only a press on the canvas counts, so UI buttons never fire). `main.js` turns the cursor into a world `aim` angle with `toWorld()` and passes `{ angle, aim, fire, cast, skill }` to `step()` each tick (`skill` = E held, `skilling()` in `input.js`).
- `settings.js`: `localStorage` with defaults.
- `server.js`: owns rooms and state, calls `step()` every tick, broadcasts snapshots.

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
- Guns and bullets (Session 9, reworked in 13 and 14): the barrels are `barrelsOf(d)` (the head + gun blocks, at most 5). While `d.fire` is true and `d.reload` has run out, `step()` spawns one bullet per barrel at the barrel tip (`GUN_LEN` from the block center) flying along `d.aim + spread(j, n)` at 0.6 units/tick. `d.aim` is the turret: it turns toward `d.aimWant` (the input `aim`) at `AIM_TURN` per second (`turnAim`). `d.reload` is counted in ticks and refilled with `VOLLEY_TICKS / (1 + 0.1 * d.rapid)`. Bullets move first in a tick, die on walls (same `hitsWall` as dragons, so the border too) or when `ttl` hits 0, and carry `dmg` (not applied yet). Order in `step()`: inputs + move dragons, move bullets, deaths + scatter, then collect + fire for the survivors.
- Walls (Combat pass): a wall's collision box is its top face plus the front lip (`WALL_LIP`). `hitsWall` is used by the head (radius `HEAD_WALL_R` 0.6 x size = death), by bullets and missiles, and by spawns. Body blocks use `pushOut` after the chain follow step: shortest push out of every wall and the border, no damage, so the chain wraps around corners instead of cutting through them.
- Weapons (Combat pass): `WEAPONS = { basic, missile }` holds speed, range, damage, radius. Bullets carry `kind`, `r`, `ttl`, `life`, `dmg`. A missile (`kind: 'missile'`, right click, `d.cast`, cooldown `d.mcd` ticks, `d.missiles` per cast) turns toward the nearest other living dragon within 18 units. A barrel tip inside a wall emits the impact right away instead of a bullet.
- Events: `step()` rebuilds `s.events` each tick: `muzzle`, `wall` (with surface point by bisecting the last step, `edge` for the border), `fizzle`, `boom`, `death`, `pickup`, `level`, `scrape`, `bump`, `boost`. The sim never reads them; the server will send them with the snapshot (Phase 3) or the client can derive them.
- Camera zoom: target view width = `min(MAX_VIEW, VIEW_W x (1 + ZOOM_PER_SIZE x (bulkOf(d) - 1)))`, eased. `bulkOf` (sim.js) = shard size x (1 + 0.03 per block beyond the start length).
- Camera pan: after the zoom, the camera center is `head + pan`, where `pan` eases toward `PAN (0.4) x (cursor - screen center) / pixels per unit`. `toWorld` inverts the final, clamped camera, so aim stays exact at the map edge.
- Sprites: `tankBody_sand.png` (hull), `tankSand_barrel1.png` (barrel), `bulletSand1.png` (bullet), `crosshair_white_large.png` (cursor), all Kenney CC0. Hull and bullet are multiplied by the dragon's color into a cached canvas (`tint()` in `render.js`); the barrel stays sand colored so it reads on any color. A sprite that fails to load falls back to the old squares / a plain barrel / a circle.

- Damage (Session 11): `moveBullets` first tests each bullet against every other dragon's blocks (`hitDragon`: closest point on the bullet's last step to the block's current and previous position, so fast shots cannot skip a block), then walls. `hurt(d, seg, amount)` takes the shield first. After the deaths are decided, `cutDead` cuts any dragon with a block at 0 HP behind the head and `drop` scatters the cut part (`scatter` uses the same `drop`). `isDead` = head HP <= 0 or head touching another dragon.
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
- Events added: `hit` (bullet hit, `shield` flag), `grind` (head on a wall), `cut` (chain cut). A missile hit is a `boom`.

## State shape (CONFIRMED structure, PROPOSED numbers)
```js
state = {
  tick: 0, w: 80, h: 60,
  walls: [{ x, y, w, h }],
  dragons: {                               // keyed by player id
    id: { name, color, alive,
          angle, target,                   // radians: current heading, wanted heading
          frags: 0, level: 0,              // shards eaten, level (10 shards each)
          body: [{ x, y, px, py, hp, max, type }], // body[0] is the head; px/py = one tick ago; type 'head'|'plate'|'core'|'gun'|'rapid'|'missile'|'shield'
          aim, aimWant, fire, reload,      // turret angle (turns at AIM_TURN), wanted angle (cursor), trigger held, ticks until the next volley (built)
          equip: 'boost', use: false, scd: 0, boost: 0,   // built (Session 15): the one equipped skill, E held, skill cooldown ticks, boost ticks left
          shield: 0, sdelay: 0,            // built: head shield HP (soaks head hits and grinding only), ticks until it refills
          look: { skin, gun, bullet, missile }, // built: cosmetic ids for render.js, step() never reads them
          grind: false, bot: 'easy'|'medium'|'hard'|undefined,   // built: head pressed into a wall last tick, bot level
          cast: false, mcd: 0,             // built: right click held, missile cooldown ticks (guns, rapid, missiles per cast and the shield cap come from the blocks: statsOf)
          skills: [...], sel: 0,           // Phase 7 (cards): a list to pick from, not needed while a dragon equips one skill
          perks: {}, status: { burn: 0, slow: 0 },           // Phase 7+
          pickups: 0, cardAt: 6, offer: null }
  },
  pickups: [{ x, y, type, color }],        // 'gun'|'rapid'|'shield'|'missile'
  bullets: [{ x, y, px, py, vx, vy, r, owner, kind, ttl, life, dmg }]   // kind 'basic' | 'missile'; px/py = one tick ago, dmg applied on a hit
  events: [{ t, x, y, ... }]               // this tick only, for effects (see Events)
}
```
Built dragons have name, color, alive, grind, angle, target, aim, aimWant, equip, use, scd, boost, fire, cast, reload, mcd, shield, sdelay, frags, level, look, body. Pickup type `'frag'` is a shard; the other four types are orbs (gun and rapid have an effect, shield and missile only add a block for now).

## Network protocol (JSON over WebSocket, PROPOSED)
Client -> server:
- `{t:'join', room, name, color}`
- `{t:'input', angle, aim, fire}` about 20/s (angle = steering from WASD, aim = world-space radians from the head toward the cursor, fire = left button held; the solo client already passes exactly this object to `step()`)
- `{t:'cast'}` right click, `skill` (E held) in the input message, `{t:'select', i}` wheel/Q only if skills ever need selecting, `{t:'card', i}` pick card
Server -> client:
- `{t:'joined', id, room}`
- `{t:'state', ...state}` every tick
- `{t:'over', winner}`
Snapshots carry every segment, so they are bigger than a grid game would need. In Phase 3: round numbers to 2 decimals, cap dragon length, measure bytes per snapshot, and only then decide if a lighter format is needed.
No client-side prediction in v1 (ponytail). Interpolation only. Input is applied at the server's next tick, so expect one round trip of delay; pick a server region close to the players.

## Hosting and deploy (researched Nov 2026)
Vercel Functions support WebSockets (GA Oct 2026), but a connection ends at the function max duration (default 5 min) and connections can land on different instances. A tick loop needs one long-lived process holding room state, so the server runs on an always-on host (Render, Fly.io or Railway). Vercel serves only the static client.

## Browser-native features used
Canvas 2D (`translate`/`rotate` for squares and sprites, `globalCompositeOperation` multiply for tinting), CSS `cursor: url()` for the crosshair, `requestAnimationFrame`, `keydown`/`keyup`/`blur`, later `mousemove`/`mousedown`/`mouseup`/`wheel`/`contextmenu`, `<input type="color">`, `localStorage`, `hidden` attribute, `shadowBlur` (glow), `WebSocket`, `URLSearchParams`, `crypto.randomUUID`, `structuredClone`.

## Key decisions
| Decision | Why | Status |
|---|---|---|
| Plain JS + Canvas, no framework | Game is one canvas | CONFIRMED |
| Slither-style free movement and camera only, steered with WASD (replaced the grid and mouse steering) | User request; keeps the mouse free for aiming | CONFIRMED |
| Square dragons, not circles | Sketch; only camera and movement are copied from slither | CONFIRMED |
| Shards = XP (level, HP, damage, size) | User request | CONFIRMED (numbers PROPOSED) |
| No self-collision | Tight turns would constantly kill you | CONFIRMED |
| No free boost, Wing Boost is a skill | Avoid scope; right click is for skills | CONFIRMED |
| Rectangular map with rect walls (from sketch), 200x150, 4-way symmetric | User sketch; user asked for a big map | CONFIRMED (layout PROPOSED) |
| Map data in `shared/map.js`, visuals (zones, emblem) beside it | Server will import the same file in Phase 3 | PROPOSED |
| Spawn needs 15 units of open ground ahead | Walls made instant deaths possible | PROPOSED |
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
| Short = nimble from `NIMBLE_LEN` 10 blocks down | Softens the penalty of a cut | PROPOSED |
| Turret turn rate 5 rad/s, 0.05 rad spread per neighbouring barrel | Shooting depth | PROPOSED |
| Shared pure `step()` | Solo and server use identical logic | PROPOSED |
| No `package.json` until Phase 3 | Client has zero dependencies | PROPOSED |

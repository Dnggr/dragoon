# AI ACTIVITY LOG (append-only, newest at the bottom)

## 2026-11-25: Session 1 (Phase 0, planning only)
Changed:
- Created `.gitignore`, `README.md`, `AI_RULES.md`, `docs/CHECKLIST.md`, `docs/ARCHITECTURE.md`, `docs/AI_ACTIVITY.md`
- Saved sketch to `docs/sketch.png`

Notes:
- Attached `dragoon.xml` / `dragoon_1.xml` (Repomix packs) contained zero files. Treated the project as greenfield. If code exists elsewhere, re-pack from the repo root and re-attach.
- Sketch reading: P1 dragon (segmented body) -> arrow -> scattered colored blocks ("any color") -> arrow -> 4 glowing pickups (1 bullet, 2 bullet, 3 shield, 4 missile). Map box: "walls or anything that will cover the dragons". Title: multiplayer.
- No game code written.

Open questions (blocking Phase 1):
- Q1 Movement: grid tick-based or free movement? (default: grid)
- Q2 Hosting for realtime: separate Node `ws` server, WebRTC P2P, or Vercel WS + external store? (default: separate Node `ws` server)
- Q3 Pickup source and growth: do dragon segments scatter as colored pieces that become the glowing pickups (as the sketch arrows suggest), or do pickups spawn randomly? Do dragons grow? (default: dead dragon's segments scatter as pickups, random type; dragons grow when collecting)
- Q4 Combat: what differs between bullet 1 and bullet 2, what do shield and missile do, what does a hit do? (default: bullet 1 = single straight shot, bullet 2 = fast shot; both remove 1 tail segment; shield blocks 1 hit; missile = slow, removes 3 segments; head collision = death)
- Q5 Walls: block movement, block bullets, hide dragons, or all? (default: block movement and bullets; "hiding" deferred)

Assumed defaults (change anytime): 2 to 4 players per room, 6-character room code in a shareable link, last dragon alive wins.

Next: wait for answers to Q1 to Q5 and a "go".

## 2026-11-25: Session 2 (Phase 0, planning only)
User answers: Q1 grid. Q2 hosting A (static Vercel + separate Node `ws` server). Q3 default, plus: when a dragon dies it scatters, and every part of the dragon has health. Q4 default, head collision = death like snake.io, user wants it "more fun" (twists parked for Phase 6). Q5 default (walls block movement and bullets).
New requests: main screen and settings screen; asked whether players should log in.
Decision: no login, guests with name/color in `localStorage` (recommended, user did not object).
Changed: rewrote `docs/CHECKLIST.md` (screens in Phase 1, scatter/HP, statuses) and `docs/ARCHITECTURE.md` (screens, folder layout, HP state shape, CONFIRMED tags). No game code written.

Open questions (defaults apply if the user says "go"):
- QA: when a segment reaches 0 HP, does it cut the body (segments behind it scatter as pickups, front part lives), or is just that one segment removed? (default: cut; the rear part scatters)
- QB: damage and HP numbers. (default: segment HP 3, head HP 5; bullet 1 dmg, bullet2 1 dmg but faster, missile 3 dmg; head HP 0 = death; shield absorbs 1 hit)

Next: wait for "go", then Phase 1.

## 2026-11-25: Session 3 (Phase 0, planning only)
User answers: QA yes (cut the body, rear scatters). QB yes, but battles must be long and nothing overpowered.
New requests: manual mouse aiming with camera panning toward the enemy; left click = basic attack; right click = skills; bullets per basic attack = number of Gun pickups; shield has its own HP and auto-deploys; missile is homing with modest damage; asked whether to change the guns; wants perks for combos and builds; wants right-click skills.
Changed: created `docs/GAME_DESIGN.md` (controls, balance targets, retuned pickups, 4 skills, 2 status effects, 9 perks, 4 example builds). Rewrote `docs/CHECKLIST.md` (combat/skills/perks phases split, aim moved to Phase 5) and `docs/ARCHITECTURE.md` (20 Hz tick, camera, interpolation, aim/skill state and protocol). Added GAME_DESIGN.md to the read-first list in `AI_RULES.md`. No game code written.
Pushback given: aim + skills + perks doubled the scope; perks/skills are built last (Phases 6 and 7) so the core fight is tuned first. Desktop only because mouse aim has no good phone equivalent.

Open questions (defaults apply if the user says "go"):
- QC: camera follows your head and the mouse only aims (you move with the keyboard)? Or did "camera panning" mean something else? (default: follows head, keyboard moves, mouse aims)
- QD: accept the retuned pickups: Gun (+1 barrel, cap 5), Rapid (+fire rate) replacing the second bullet, Shield, Missile? (default: yes)
- QE: perks and extra skills come from "choose 1 of 3" cards at pickup milestones? (default: yes)
- QF: accept the balance numbers in GAME_DESIGN.md (head 150, segment 50, bullet 4 dmg, about 40 s 1v1 kill)? (default: yes, tuned in playtests)

Next: wait for "go", then Phase 1.

## 2026-11-25: Session 4 (Phase 1 built)
User said "go" (QC to QF accepted as defaults).
Created: `public/index.html`, `style.css`, `main.js`, `settings.js`, `input.js`, `render.js`, `public/shared/sim.js`.
What works: menu (Practice; Create/Join Room disabled), settings (name max 12, color picker, glow, saved in `localStorage`), practice game on an 80x60 grid with a 32-cell-wide camera following the head, smooth interpolation between cells, arrows/WASD with no reversing, growth on pickup, HP on every part (not damaged yet), death on wall/body hit with all segments scattering as random-type pickups tinted with the dragon's color, Respawn/Menu panel, 25 pickups kept on the map. Pickup letters: G gun, R rapid, S shield, M missile (effects arrive in Phases 5 and 6; for now every pickup only grows you).
Testing done: node unit tests of `sim.js` (move cadence, HP stays with segment, no reverse, border death + scatter, eating, self/other-body/head-on collisions, spawn avoids solids) and a jsdom run of the whole client with a mocked canvas (screens, settings persistence, game loop, death, respawn, leave). Test files were not added to the repo.
NOT tested: real browser rendering. Nobody has looked at the canvas output yet, so visual problems (sizes, eyes, glow, camera feel) are possible.
Decisions made without asking (small): added a Respawn/Menu panel on death; name capped at 12 chars; world 80x60, view 32 cells wide; pickups drawn as glowing circles with a type letter.
Known limitations: spawn has no safe-distance check from other dragons (solo only, revisit in Phase 3); a pickup can land under a surviving head on a scatter move (harmless).
Bugs found: none.

Next: user playtests Phase 1 and reports anything off, then "go" for Phase 2 (deploy static client to Vercel).

## 2026-11-25: Session 5 (suggestion, no code)
User suggested slither.io-style movement and map. Logged as a PENDING DECISION in ARCHITECTURE.md and a PENDING block in CHECKLIST.md; no confirmed doc was rewritten yet, grid Phase 1 code is untouched.
Open questions (defaults apply on "go"):
- QG: mouse steers (head turns toward cursor, slower when longer), WASD removed, attack fires toward the cursor? (default: yes)
- QH: no self-collision, only other dragons' bodies, walls and the border kill? (default: yes)
- QI: no free boost in v1, Wing Boost stays a right-click skill? (default: yes)
- QJ: keep the rectangular map with obstacle walls from the sketch, not a big circle arena? (default: yes)
Next: wait for "go", then rewrite Phase 1 in slither style and re-test.

## 2026-11-25: Session 6 (Phase 1 rewritten, slither style)
User said "go" on the slither-style pivot (QG to QJ accepted as defaults): mouse steers, no self-collision, no free boost, rectangular map.
Rewrote: `public/shared/sim.js` (float positions, heading + limited turn rate, chain-follow body, circle collisions, rect walls + border, scatter, pickup growth, safe-distance spawn), `render.js` (circles, eyes, camera, `toWorld`), `input.js` (mouse only), `main.js` (mouse -> world angle -> steer, dead zone, 60 practice pickups). Small edits to `index.html` (controls text, mouse hint) and `style.css` (crosshair cursor). Reused unchanged: `settings.js`, screens, game loop shape.
Docs: rewrote GAME_DESIGN.md, ARCHITECTURE.md, CHECKLIST.md, README.md (grid and pending sections replaced). The old grid-based Phase 1 is gone.
Constants (PROPOSED): speed 6 u/s, turn 4.5 rad/s - 0.04 per segment (floor 1.5), spacing 0.7, head r 0.6, segment r 0.5, kill distance 0.9, start length 5, map 80x60.
Testing done (files not in repo): node unit tests for sim (forward speed, chain spacing, hp stays with segment, turn limit + shortest direction + length slowdown + bad inputs ignored, border/wall death + scatter, passing beside a wall, eating, hitting another body, head-on kills both, no self-collision, 1.0 gap safe / 0.8 gap deadly, pickups avoid walls); render tests (camera center, 40 px/unit, interpolation, edge clamp, dead dragon draws); jsdom run of the whole client with a mocked canvas (screens, settings saved, game loop, death, respawn, leave).
NOT tested: real browser rendering and the feel of steering (turn rate, speed, camera). Nobody has looked at the canvas output yet.
Note: if the mouse stays at screen center the dragon keeps steering toward the center and circles. That is normal slither behavior, not a bug.
Known limitations: growth has no cap yet (scatter can create very long dragons); pickups can be collected the instant a dead dragon scatters next to a survivor; touch devices have no steering.
Bugs found: none.

Next: user playtests Phase 1 (speed, turning, camera, glow) and reports tuning changes, then "go" for Phase 2 (deploy static client to Vercel).

## 2026-11-25: Session 7 (Phase 1 fixes)
User attached `dragoon_e551c1.xml`: a Repomix pack of the repo, identical to our files (no user edits).
User feedback: dragon should be square, not circle; only the camera and the snake movement are copied from slither.io; steering should be WASD, not the mouse; add small no-name fragments that act as XP (level up: more health, more damage, body gradually bigger with how many were eaten). User asked for a zip of modified files only (overrides the usual full-project zip for this delivery).
My reading: "its square and not circle" = the dragon should be square blocks like the sketch (we had circles). If you meant something else, say so.
Changed: `public/shared/sim.js` (shards, levels, size scale, per-block max HP, size-scaled collisions and spacing, new constants, shards drop on death), `render.js` (squares drawn rotated along the chain, shards as small diamonds, orbs as square cards, camera zooms out with size), `input.js` (WASD/arrows, mouse removed), `main.js` (steering from keys, 30 orbs + 120 shards in practice, bigger HUD), `index.html` (texts), `style.css` (HUD line breaks, crosshair cursor removed), and docs (GAME_DESIGN, ARCHITECTURE, CHECKLIST, README, this log).
Decisions made without asking: arrows also steer; 10 shards per level, +10% max HP per level, +8% damage per level, +1% size per shard, all capped at 100 shards (level 10, x2); level-up heals by the HP gained; shards do not add blocks (orbs do); practice orbs lowered from 60 to 30 because shards now supply growth; collision stays circles under the squares.
Testing done (files not in repo): node tests for sim (all earlier cases updated, plus shards, level-up heal, cap, size effects, shard/orb scatter, typed vs shard spawn), input (WASD/arrows, diagonals, cancel, reset, blur, inactive), render (squares only, eyes are the only circles, zoom out at max size), and a jsdom run of the whole client (screens, settings, keys only prevented inside the game, death, respawn, leave).
NOT tested: real browser rendering and feel. The damage bonus is only a number on the HUD until Phase 5 adds attacks.
Next: user playtests, then "go" for Phase 2 (deploy static client to Vercel).

## 2026-11-28: Session 8 (map pass: big map, depth, icons)
User asked: fix the map first, add depth, make it big, find free sprites and icons. Treated that prompt as the "go" (AI_RULES wants a "go" per phase) and delivered a zip of changed files only (prompt overrides the whole-project rule).
Docs vs prompt check: no conflict with the code. Note: the checklist's current phase is still "Phase 1, awaiting playtest"; this work is a Map pass plus the early half of Phase 4 (walls exist and kill, bullets blocking waits for Phase 5).
Created: `public/shared/map.js` (200x150, 50 walls, 5 floor zones, emblem), `public/assets/icons/{gun,rapid,shield,missile,dragon}.svg`, `public/assets/CREDITS.md`.
Changed: `sim.js` (`createState(w, h, walls)`; spawn needs 15 units of open ground ahead), `main.js` (uses MAP; orbs and shards scale with area: 187 and 750), `render.js` (rewritten: offscreen floor, raised walls, shadows, floating orbs, embers, vignette, icons with letter fallback), `index.html` (credit line), docs.
Assets: game-icons.net via GitHub (per-author folders, CC BY 3.0). Looked for tilesets: Kenney Hexagon pack (CC0, npm) rejected as isometric city art that clashes with the neon look; no other CC0 2D tileset was reachable from the sandbox (allowed hosts: GitHub, npm, PyPI), so floor and walls are drawn in code.
Decisions made without asking: size 200x150; mirror-symmetric layout; pickup density kept the same as before; wall top face = collision rect exactly (the lip and shadow are decoration); dragons stay squares.
Bug found and fixed in this session: first layout put a pillar row on the map center line, mirroring it into a touching 3x6 slab; a first spawn check (9 units ahead) still let 10% of spawns hit a wall within 2 s, now 15 units, 0 of 1500.
Testing done (files not in repo): node tests on the real map (1500 spawns survive 2 s straight, 6000 pickups none in walls, flying through a fortress gate, dying on a wall and on the border, passing beside a pillar, step cost 0.13 ms with 937 pickups and 4 dragons); frames rendered to PNG with node-canvas and checked by eye (fortress, corner, size x2, fortress center); `main.js` smoke run with a stubbed DOM (start, 10 s of frames, death, respawn, about 4 ms per frame on CPU).
NOT tested: a real browser (GPU speed, SVG icon loading over HTTP, devicePixelRatio above 1, touch). Feel of a 200-unit map at speed 6 (about 33 s edge to edge) and the wall layout are untested by a human.
Known limitations: no minimap, so navigation relies on zone colors and the emblem; dragons overlapping a wall's front lip are drawn on top of it (the lip is decoration at floor level); a size x2 dragon has only 5 units of clearance between the inner pillars and the fortress ring.
Next: user playtests; then "go" for Phase 2 (deploy) or tell me what to change (size, wall density, zone colors, minimap).

Follow-up (same day): user asked to add the minimap to the checklist. Added as an unchecked item in the Map pass block (removed from parked suggestions). No code changed.

## 2026-11-28: Session 9 (sprites, minimap, mouse aim + camera pan, firing, guns on the dragon)
User asked: find free sprites and icons; add the minimap; make the guns attach to the player (sprites for the body and the guns); mouse aim with camera panning and firing. Treated the goal list as the "go" (AI_RULES wants a "go" per phase) and delivered a zip of new and modified files only (the prompt overrides the whole-project rule, as in Session 8).
Docs vs prompt check: no conflict with the code. Two notes: (1) AI_RULES says "deliver a whole-project zip after every step", the prompt says changed files only by default, the prompt won. (2) "Guns mounted on segments" was parked as NOT approved; the request approves it, so it moved into Phase 5 (built) and the parked list.
Created: `public/minimap.js`, `public/assets/sprites/{tankBody_sand,tankSand_barrel1,bulletSand1,crosshair_white_large}.png`.
Changed: `public/shared/sim.js` (bullets, firing, Gun and Rapid effects, `aim`/`fire`/`reload`/`guns`/`rapid` on dragons), `render.js` (tinted hull sprites, barrels, bullets, cursor pan, `toWorld`, minimap call), `input.js` (cursor + held left button), `main.js` (aim from cursor, fire, HUD line for guns and fire rate), `index.html` (texts, Kenney credit), `style.css` (crosshair cursor, HUD/controls ignore the mouse, controls leave room for the minimap), `public/assets/CREDITS.md`, README, and all four docs.
Assets: the previous session said no CC0 sprite pack was reachable. Wrong for GitHub: the whole Kenney library (CC0) is mirrored at github.com/shorepine/kenney and can be fetched file by file with a partial clone (the GitHub REST API is rate limited, plain git is not). Picked from Topdown Tanks Remastered: hull (`tankBody_sand`, cream so it tints well), barrel (`tankSand_barrel1`), bullet (`bulletSand1`); crosshair from Shooting Gallery. Rejected: the colored tank hulls (cannot be recolored per player), `tankDark_barrel*` (dark olive, invisible on the dark floor). The mirror's license was not re-checked on kenney.nl (unreachable).
Decisions made without asking:
- Barrel i is mounted on body block i and all barrels fire parallel along the aim (GAME_DESIGN said "small fan" from the head; changed in the docs, PROPOSED). Start with 1 barrel, Gun orb +1 (cap 5), Rapid orb +10% (cap +50%), both as in GAME_DESIGN. Shield and Missile orbs still only add a block.
- Bullets: 12 units/s, 40 ticks of range, 2.5 volleys/s base, sprite tinted with the owner's color. `dmg = 4 x damageMult` is stored but NOT applied: nobody can be hit yet, and there are no enemies in practice mode to test it on, so the damage and cut rule items stay unchecked.
- Camera pan: 40% of the way toward the cursor, eased. Aim is the angle from the head to the cursor's world position, so it stays exact when the camera clamps at the map edge.
- Minimap: bottom-right, zone colors + walls + border + view box + your dragon only (enemies hidden on purpose). Hull tint is a multiply, so dark track parts stay dark.
- Crosshair is the OS cursor via CSS, not canvas drawing. Only a left press on the canvas fires, so Leave/Respawn/Menu never shoot.
Testing done (files not in repo): node tests of `sim.js` (no fire without the button, 2.5 volleys/s and 3.75 with Rapid x5, one bullet per barrel at the barrel tips along the aim, range 40 ticks, walls and border stop bullets, 3000 aimed shots at a 3x3 pillar with 0 leaks, Gun/Rapid pickups and caps, other orbs do not touch them, NaN/string inputs ignored, dead dragons do not fire, bullets stay bounded on the real map); `input.js` (cursor, button presses, right button, blur, reset, inactive screen, WASD unchanged); frames rendered with node-canvas and checked by eye (open ground with 5 barrels and bullets, the clamped top-left corner, a wall), aim checked numerically against the cursor in both; a `main.js` run with a stubbed DOM (start, 90 frames while firing, blur, leave, restart).
NOT tested: a real browser (GPU speed with glow and sprite tinting, the CSS cursor image and its hotspot, devicePixelRatio above 1). The orb SVG icons did not load in node-canvas (letters showed), same as before, so icons are unverified here. Feel of the pan, fire rate and barrel size is untested by a human.
Known limitations: bullets pass through dragons (no damage, no cut rule yet); a grazing shot could skip a body block once damage exists (needs a swept check, noted in GAME_DESIGN); holding fire does not stop when you die until the next respawn resets the trigger (harmless, dead dragons do not fire); barrel rotation steps at 20 Hz like the sim; with more barrels than blocks the extra ones are skipped.
Next: user playtests (aim feel, `PAN`, fire rate, minimap size, sprite look); then either the rest of Phase 5 (damage, cut rule, shield, ideally with a training dummy so it can be tested alone) or Phase 2 (deploy). Your call.

## 2026-11-28: Session 10 (Combat pass: sprites, gun UI, solid walls, zoom, missiles/shield, ranges, effects)
User asked: free sprites and icons; fix the gun UI sprites; fix wall vs head and body collision; camera zoom by dragon size; "the other guns not working"; ranges on the guns; effects for guns, dragon and bullets hitting walls. Treated the goal list as the "go" (as in Sessions 8 and 9) and delivered new and modified files only.
Docs vs prompt check: (1) AI_RULES says whole-project zip every step, the prompt says changed files only, the prompt won. (2) CHECKLIST says the zoom already follows size; it only used shard size (x1.4 at most), so it barely moved with length. Changed. (3) Missile and Shield were Phase 5/6 items; built early because the request says the other guns do not work.
My reading of ambiguous lines (tell me if wrong, each is one constant or one function):
- "wall and player head (should not)": the head should not visibly overlap a wall. The old box was the top face only, so a dragon south of a wall was drawn over the wall's front lip. The box now includes the lip and the head dies at radius 0.6 (the corner of its square). Head still dies on contact (CONFIRMED rule kept).
- "body collision (can collide to the wall)": body blocks are solid too. They are pushed out of walls (no damage), so the tail cannot cut a corner. If you want body contact to hurt or kill, change `pushOut`'s caller in `moveDragon`.
- "other guns": the Missile and Shield orbs only added a block. Missile = right click, Shield = ring + HP. Multi-barrel Gun was tested (5 barrels = 5 bullets).
Created: `public/effects.js`, sprites `tankSand_barrel2.png`, `tankSand_barrel3.png`, `bulletSand3.png`, `fx/{burst,greyCloud1,orangeCloud1,regularExplosion04,shotOrange}.png`.
Changed: `sim.js` (WEAPONS table with ranges, missiles, shield, `pushOut`, wall box + lip, `bulkOf`, `s.events`), `render.js` (zoom by bulk, barrel sprites + turret cap + recoil, shield ring, range marker, missile sprite, fx layers), `main.js` (events to fx, right click, weapon slots), `input.js` (right click + `contextmenu`), `index.html`, `style.css` (weapon slots), `CREDITS.md`, README, and the docs.
Testing done (files not in repo): node tests of `sim.js` (5 barrels = 5 bullets and 5 muzzle events, basic range 24.0, missile range 36.3, 3 missiles per cast and cooldown, homing closest approach 0.6 to a moving target, bullet stops at a wall face and at the lip, head dies at x 39.6 on a wall at 40, tail cannot enter a corner, shield +40, missile count, pickup events, bulk number, 300 real-map spawns survive 2 s); frames rendered with node-canvas and checked by eye (5 barrels with caps, missile fan with trails, shield ring, wall hit sparks and scorch, missile explosion, dragon death explosion); `main.js` run with a stubbed DOM (60 frames, right click held, contextmenu prevented, HUD slots update, cooldown counts down).
NOT tested: a real browser (GPU speed, additive blending cost, SVG icons in the HUD tiles, devicePixelRatio above 1). node-canvas cannot load the SVG icons (same as before). Feel of the zoom curve, effect amount and the missile sprite size is untested by a human. Missiles and bullets still do no damage and the shield absorbs nothing (no damage system yet).
Known limitations: the range marker only shows the basic range; missiles home only on other dragons (practice has none, so they fly straight); one missile salvo is in the air at a time per cooldown; effects are not sent over the network (Phase 3 must send `events` or derive them); scorch marks are drawn above the wall face, not clipped to it.
Next: playtest, then the rest of Phase 5 (damage, cut rule, shield absorb, ideally with a training dummy so missiles can be tested) or Phase 2 (deploy). Your call.

## 2026-11-29: Session 11 (Damage + bots pass: own sprites and icons, gun UI, wall grinding, ranges, bots)
User asked: free or self-made sprites and icons; fix the gun UI sprites; wall collision should grind with chipping damage instead of instant death (the dragon is mechanical); add ranges to the guns so they are not OP; add Easy / Medium / Hard bots. Treated the goal list as the "go" and delivered new and modified files only.
Docs vs prompt check: (1) AI_RULES says whole-project zip every step, the prompt says changed files only, the prompt won (as in Sessions 8 to 10). (2) CHECKLIST and code already had free sprites and weapon ranges (24 / 36). I did not rebuild them from nothing: ranges were retuned and sprites redone. (3) Bots and wall chipping both need damage, which did not exist (bullets stored `dmg`, nothing applied it). I built the minimum of the unchecked Phase 5 items: damage, shield absorb, cut rule, head HP 0 = death. (4) GAME_DESIGN said walls kill the head (CONFIRMED). The request overrides it, docs updated.
My reading of ambiguous lines (each is one constant or one function):
- "fix the ui sprites of the guns": I could not see what you saw, so I screenshotted the old game in headless Chromium. The HUD tiles were near-black pistol / arrow / shield glyphs on pale grey, and the barrels were small dull sand stubs. Redone: own white-with-outline icons on a tinted tile per weapon, a two-line value (with range), and an own gunmetal cannon sprite. Tell me if you meant something else.
- Grinding: head only. Pushed out, 60% speed, 15 HP/s, shield soaks it first, border too. Body blocks scrape without damage (a damaged tail would be cut off by the cut rule). No regen exists, so grind damage is permanent.
- Ranges: basic 24 -> 15, missile 36 -> 26, missile homing 24 -> 18. 15 is just under half of the starting view width (32).
- Bots: separate menu buttons (Practice stays solo), 3 / 4 / 5 bots, FFA (they also shoot each other), respawn after 5 s.
Created: `public/shared/bot.js`, `public/assets/icons/{rapid,gun,shield,missile}.svg` (replaced), `icons/bot.svg`, `sprites/cannon.svg`.
Changed: `sim.js` (damage, `hitDragon`, `hurt`, `cutDead`, `drop`, grind, ranges, exports `hitsWall` and `HEAD_WALL_R`), `render.js` (cannon sprite, HP and shield bars, bot icon), `effects.js` (`hit`, `grind`, `cut`), `main.js` (bots, HUD HP bar, weapon slot text), `index.html`, `style.css`, `CREDITS.md`, README, CHECKLIST, ARCHITECTURE, GAME_DESIGN.
Testing done (files not in repo): 15 node tests of `sim.js` (pinned head lives exactly 10.00 s, chip equals GRIND_DPS x contact ticks, grind slows the dragon, shallow slide keeps moving, steering away stops it, border and corner, shield soaks grind, basic range 15.0 and missile 26.1, bullet damage and no self-hit, swept graze at 0.5 hits and 0.9 misses, shield soaks a bullet and a missile does 10, cut rule, head HP 0 death, head-on ram kills both, no hits through walls, 1500 real-map spawns survive 2 s); bot duels (60 per pairing: Hard beat Easy 92%, Hard beat Medium 83%, Medium beat Easy 68%, mirror matches about even, 300 hard mirror duels 134 / 154); 5 simulated minutes per level on the real map with pickups and respawns (no bot pinned longer than 0.8 s, no NaN, 0.2 to 0.33 ms per tick); real headless Chromium runs of all four menu buttons with screenshots checked by eye (no console errors).
Bug found and fixed: the first HUD CSS gave every weapon slot the same color because `#weapons .slot` outweighed `#w-rapid`; the color rules are prefixed with `#weapons` now.
NOT tested: a human playtest (grind damage and slowdown, range feel, bot difficulty), GPU speed on a real machine, mobile.
Known limitations: a cut dragon keeps its gun count (extra barrels idle until it regrows); no hit feedback on your own screen besides the HP bar and sparks; easy bots rarely meet each other because they only see 14 units; bots do not use pickups strategically; practice still freezes the world while you are dead, bots included; effects are still not networked.
Next: playtest and tell me which numbers feel wrong (`GRIND_DPS`, `GRIND_SLOW`, `WEAPONS`, `LEVELS`), then Phase 5 leftovers (barrel loss on cut) or Phase 2 (deploy). Your call.

## 2026-11-29: Session 12 (Art pass: sprite bundle of skins, guns, bullets, missiles)
User asked: create many sprites, focus on the dragoon skins (made by me), guns and bullets, bundle them, many variations. Treated the goal as the "go" (as in Sessions 9 to 11) and delivered new and modified files only.
Docs vs prompt check: (1) AI_RULES says whole-project zip every step, the prompt says changed files only, the prompt won. (2) CHECKLIST says the NEXT phase is Pass A (typed modules); this request is art only and does not touch it, Pass A is still unbuilt. (3) The request does not say to wire the sprites into the game. I did NOT: picking a skin needs settings, state fields on the dragon (cosmetic ids) and a render lookup, which touches `sim.js` state that Phase 3 will send over the network. Pushing back on that scope instead of guessing; the wiring proposal is in the CHECKLIST (Art pass).
My reading of ambiguous lines (each is one entry in `tools/gen-sprites.mjs`):
- "skins": a skin = a head image + a body-block image, because dragons are a square head and a chain of square blocks. Skins are pale so the player's color still multiplies in (a Tiger skin in blue is a blue tiger). If you want fixed-color skins instead, that is a different set.
- "guns": barrel sprites that replace `cannon.svg` (same 30x60 box, muzzle up). Cosmetic only, not new weapons.
- "bullets": 12 pale, tintable shots (basic bullet) plus 8 missiles in fixed colors, because missiles are not tinted in `render.js`.
Created: `tools/gen-sprites.mjs`, `public/assets/sprites/skins/*` (32 files), `guns/*` (13), `bullets/*` (12), `missiles/*` (8), `sprites/manifest.json`, `sprites/preview.html`.
Changed: `public/assets/CREDITS.md`, `README.md`, `docs/CHECKLIST.md`, `docs/ARCHITECTURE.md`, `docs/AI_ACTIVITY.md`. No game code changed.
Testing done (files not in repo): the generator runs twice with the same output; all 65 SVGs parse as XML; `preview.html` loaded in headless Chromium with no errors except the missing Kenney PNGs (binaries are not in the Repomix pack, so my copy of the repo lacked them) and the favicon; screenshots checked by eye at 1x and 2x with red and blue tints (chains of head + 4 blocks, guns, bullets, missiles). Found and fixed: the first Crescent bullet read as an umbrella, redrawn; a leftover empty path in Hydra removed.
NOT tested: anything in the game itself (nothing is wired), a real browser on your machine, SVG rasterization cost with many dragons (render.js would draw SVG skins through `tint()` into cached canvases like the PNG hull, so it should be one-time), a human opinion of the art.
Known limitations: skins are tinted by multiply, so very dark player colors hide the pattern lines; the head sprite's eye sockets assume the eyes `render.js` draws today (0.22 offset, 0.12 radius); guns and bullets look different but behave the same; the `classic` entries in the manifest point at the Kenney PNGs and cannon that already exist.
Next: you look at `preview.html` and say what to keep, cut or redo; then your "go" for the wiring (settings picker + per-dragon ids + render lookup + random bot looks), or Pass A (typed modules, where the gun barrels could become the gun-block look).

## 2026-11-29: Session 13 (Pass A items 1 to 4: head shield, typed blocks, stats from blocks, real loot; skins wired in)
User asked: the first four Pass A items from the CHECKLIST (head shield, typed blocks, stats from blocks, real loot), "then apply the skins", and repeated the Session 12 line "create many sprites ... bundle it, many variations". Treated the goal as the "go" and delivered new and modified files only.
Docs vs prompt check: (1) AI_RULES says whole-project zip every step, the prompt says changed files only, the prompt won (as in Sessions 8 to 12). (2) The prompt's goal block lists 4 of the 12 Pass A items. I built exactly those 4 (plus the minimum glue: HUD, render and starter body) and left Core, Short = nimble, Shooting depth, Bots and the Core/regen interplay unbuilt. (3) The sprite bundle already exists (Session 12: 16 skins, 13 guns, 12 bullets, 8 missiles), so I did NOT generate a new batch; "apply the skins" = the wiring proposed in the Art pass.
My reading of ambiguous lines (each is a constant or one function):
- Starter body: head + 4 plates. The head carries a free base kit (1 barrel, 1 missile per cast), so "barrels = gun blocks" is head + gun blocks. Reason: with the literal rule the starter gun would sit on block 1, one side hit would cut it off with the whole tail and leave the dragon unable to shoot. Change `statsOf` / `barrelsOf` if you want the literal rule.
- Plate 70 HP, modules 50 HP, head 150 (`PLATE_HP`, `SEG_HP`). Plates are "high HP" and the body is armor; this raises the starter dragon's tail HP from 50 to 70 per block.
- An orb at the cap for its type (4 gun blocks, 5 rapid, 2 missile pods, 3 shield) becomes a plate: still +1 block, so the body never holds a module that does nothing.
- Shield: head only. Cap = 40 per shield block (max 120). A new shield block comes charged (+40, as the old orb did). Refill 5 HP/s after 4 s (80 ticks) without damage; ANY damage to the dragon restarts the timer, body hits included. Cutting a shield block clamps the pool to the new cap.
- Loot: a module drops the orb of its own type when cut or on death; a plate or the head drops a random orb 50% of the time; shards unchanged.
- Looks: `d.look = { skin, gun, bullet, missile }`, cosmetic. The chosen gun sprite is on the head and every gun block. Module blocks (gun, rapid, missile, shield) get a rim in their HUD color and a small icon over the skin.
Created: `public/looks.js` (manifest loader, `cleanLook`, `randomLook`), `tools/test-modules.mjs`.
Changed: `public/shared/sim.js` (block `type`, `statsOf`, `barrelsOf`, `hurt` with head-only shield, `regen`, typed `drop` / `collect` / `growTail`, `addDragon(..., look)`, removed `guns` / `rapid` / `missiles`), `render.js` (image loader by path, `block`, `moduleMark`, `eyes`, per-dragon looks, `drawLookPreview`), `main.js` (pickers, bot looks, HUD from blocks, shield refill timer), `settings.js`, `index.html`, `style.css`, `CREDITS.md`, README, CHECKLIST, ARCHITECTURE, GAME_DESIGN.
Testing done: `node tools/test-modules.mjs` (all pass): starter body, orb to typed block, caps, barrels / missiles per block, head shot soaked and body shot not (bullet and missile), grinding drains shield first, regen delay and rate and cap, body hit restarts the timer, cut recomputes stats and shield, every module drops its own orb on a cut and on death, plates drop an orb about half the time, level-up HP by type, bot duels (60 each: Hard beat Medium 55-2, Medium beat Easy 22-1, Hard beat Easy 57-0, the rest timed out as draws). The real `render.js` run headless with @napi-rs/canvas (Skia, SVG works): settings preview for all 16 skins with other guns / bullets / missiles, and a full frame with four dragons (mixed looks, module rims, shield ring, missiles) checked by eye.
NOT tested: a real browser and a human playtest (feel of the 70 HP plates, shield refill rate, picker usability, rim readability at the real zoom); the Kenney PNGs are not in the Repomix pack, so the `classic` skin / bullet / missile fall back to squares in my renders (they are unchanged code); a manifest that fails to load (falls back to defaults in code, not run); effects with new looks.
Known limitations: skins are multiplied by the player's color so very dark colors hide patterns; the shield HUD line says `no shield block` until one is picked up; bots do not value module orbs differently yet (Bots item); core does not exist yet, so nothing disables regen.
Questions for you: (1) head base kit OK, or literal "barrels = gun blocks"? (2) plate 70 HP OK? (3) should a body hit restart the shield timer, or only head hits and grinding?
Next: playtest and answer the three questions, then Pass A leftovers (Core block, Short = nimble, Shooting depth, Bots) or Phase 2 (deploy).

## 2026-11-29: Session 14 (Pass A leftovers: core, short = nimble, shooting depth, bots, render, tests)
User asked: the rest of Pass A (core block, body as armor check, short = nimble, shooting depth, render, bots, docs, tests). Treated the goal as the "go" and delivered new and modified files only.
Docs vs prompt check: (1) AI_RULES says whole-project zip every step, the prompt says changed files only, the prompt won (as in Sessions 8 to 13). (2) ARCHITECTURE had stale lines (`d.guns`, missile seek 24, "sprites not wired yet") and GAME_DESIGN said the border kills: fixed. (3) The goal text said core "powers skills and regen" while Pass B says "no core, no skills" forever: I built a 5 s outage then a rebuilt core (as the goal says), `powered(d)` is the gate for Pass B. See the questions.
My reading of ambiguous lines (each is a constant or one function):
- Core: 60 HP, in the starter body at index 2, kept mid-body by swapping with a plate. A cut takes it with everything behind it, then 100 ticks dark, then a new core replaces the plate nearest the middle (or grows at the tail). Not an orb.
- Short = nimble: linear in length below 10 blocks, +1.0 rad/s turn and -20% collision circles at a lone head. A fresh 5 block dragon already gets about half, so the baseline moves a little.
- Spread: 0.05 rad between neighbouring barrels, symmetric around the aim. Turret 5 rad/s.
- Damage falloff (optional): NOT built, it would change bot balance and the goal says optional.
Created: `public/assets/icons/core.svg`.
Changed: `sim.js` (core, `centerCore`, `rebuildCore`, `power`, nimble, `turnAim`, `spread`, exports `hitDragon`), `bot.js` (part targeting, sticky target, turret-aware firing, Hard coil), `render.js` (core glow, fanned barrels), `main.js` (core HUD slot), `index.html`, `style.css`, `CREDITS.md`, README, all docs, `tools/test-modules.mjs`.
Testing done: `node tools/test-modules.mjs` all pass (core placement, outage, rebuild, armor rays, nimble, turret, spread, bot targeting, bot order: hard-medium 51-2, medium-easy 18-1, hard-easy 57-0 in 60 each). A real `render.js` frame rendered headless with @napi-rs/canvas and checked by eye (green core glow, fanned barrels).
Measured, not assumed (100 to 150 duels each, small arena, no walls):
- Body armor: a straight chain covers the rear 87 of 360 directions, a coil 184 (5 blocks), 265 (10), 215 (16), 120 (24). The body follows like a rope, it is not a tidy ring.
- Hard bot armor: a first version (flee when the nose points at the foe) lost 10-42 against the same bot without it. Coil whenever in range lost up to 14-46. Narrow version (under 60% HP, target within 5 units) is even: 37-34 of 150. Shipped that one; it is NOT a proven improvement.
- Part targeting: even against head-only bots (26-26, 25-21, 31-34, small samples, one run 13-32), even when both sides have 3 gun blocks. The target was flipping between blocks, so it is sticky now, which did not change the result. The base code already ends 55 of 80 Hard mirror duels in a draw (timeout), so this is not new.
NOT tested: a human playtest, a real browser, GPU cost of the core glow, the outage on the HUD in a real match. Skins did not load in my render harness (no manifest), so the frame used the classic look.
Known limitations: the 4 s quiet timer keeps running during the outage, so the outage adds only about 1 s of lost refill after the hit that caused it (one-line change to pause it); the Hard coil and part targeting are not shown to help in duels; damage falloff not built; nothing in the world shows the outage besides the HUD slot.
Questions for you: (1) after the 5 s outage should the core be rebuilt, or should a core-less dragon stay without regen and skills until it grows one? (2) should the outage pause the shield quiet timer too (regen dark a full 5 s after the cut)? (3) keep Hard's coil and part targeting although duels show no gain, or switch them off (`armor: 0`, `parts: false`) until modules matter more?
Next: playtest, answer the questions, then Pass B (skills on E) or Phase 2 (deploy).

## 2026-11-30: Session 15 (Pass B start: E skill + Wing Boost + core gating, dragons grind each other, pixelfx)
User asked: Pass B items 1 to 3 (E casts the skill, skills need a core, Wing Boost), change dragon vs dragon collision to a mutual grind with damage and no death, and use https://github.com/patch-gg/pixelfx. Treated the goal as the "go" and delivered new and modified files only.
Docs vs prompt check: (1) AI_RULES says whole-project zip every step, the prompt says changed files only, the prompt won (as in Sessions 8 to 14). (2) CHECKLIST says Pass B starts after the Pass A playtest, which is still open; the request overrides it. (3) GAME_DESIGN said "max 2 skills equipped"; the user's answer in the checklist says one, docs updated. (4) Pass A said a new core is built after 5 s; the user's answer ("no core stays without skills until it grows one, yes") replaced that.
My reading of ambiguous lines (each is one constant or one function):
- "grows one": no timer; the next orb eaten becomes the core (`collect`). Alternative: a core orb, or a level-up.
- Q / wheel: NOT built, one equipped skill leaves nothing to cycle.
- Grind: pair of touching blocks pushed apart half each, both hurt BUMP_DPS 15/s once per tick, head slowed like on a wall, no death from touching (`bump`). Boost ignores the slow.
- Wing Boost: 30 ticks at 2x, cooldown 200 ticks counted from the cast, ends if the core is lost.
- pixelfx: MIT code library of code-made effects; used as exported sprite sheets (hit-spark, parry, jetpack), no dependency.
Created: `public/assets/icons/boost.svg`, `public/assets/pixelfx/*` (3 sheets + json + LICENSE).
Changed: `sim.js`, `input.js`, `main.js`, `effects.js`, `index.html`, `style.css`, `tools/test-modules.mjs`, CHECKLIST, GAME_DESIGN, ARCHITECTURE, README, CREDITS, this log.
Testing done: `node tools/test-modules.mjs` 111 checks pass (boost, cooldown, wall bypass, core regrow, bump, cut by grinding, 1.3 ms per tick for 6x30 blocks); headless Chromium run of Practice and Hard bots, no JS errors, jets and HUD checked by eye; pixelfx sheets rendered in a test page.
Bug found and fixed: jets were rotated 180 degrees (pointed into the body) and too small.
NOT tested: human playtest, bump effect in a live collision, real GPU, Kenney PNGs (missing from the pack, 404s in my run).
Known limitations: bots do not use Wing Boost or avoid being bumped differently; one skill, everyone has Wing Boost; pixelfx spark gravity points down the screen even when rotated.
Question: is "next orb becomes the core" the regrow you meant?
Next: playtest Pass A + this, then the next skill (Repair nanites or Fire Breath) and bot rules.

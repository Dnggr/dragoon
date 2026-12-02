# Dragoon

Browser multiplayer game. Slither.io camera and snake movement, but with square dragons and WASD steering. Each player is a dragon: a square head followed by a chain of square blocks. Pick any color, eat small shards to level up and grow, grab glowing orbs (gun, rapid, shield, missile), and survive on a map with walls.

Status: **Hotpot + round end built (Session 21: Play Online puts you in one public arena with bots and other players, no code; a round ends when the last circle has held, the top of the standing wins, then a new round starts; clearer connection errors; awaiting the deploy and a playtest); before that Battle pass built (Session 18: bots menu with any mix of levels, orbs thinned to a quarter, module caps that grow with level, shrinking zone with storm, control point objective, awaiting playtest); before that aim, kills and standing built (Session 17: every barrel shoots at the crosshair, kill banner, standing with kills / deaths for you and the bots, awaiting playtest); before that Pass B skills built (Session 16: Repair Nanites, Fire Breath, EMP Pulse, Tail Mines, Burn and EMP statuses, bots use skills, automatic tail guns, Settings skill picker, awaiting playtest); before that Pass B started (Session 15: E key skill, Wing Boost, skills need a core, dragons grind each other instead of dying, pixelfx effects); Pass A complete, awaiting playtest (Session 14: core block, short = nimble, turret turn rate + barrel spread, bots shoot parts first, render + tests); before that items 1 to 4 (head-only shield with refill, typed body blocks, stats from the blocks, real loot) + skins wired in (Session 13), Phase 1 built + big map pass + Phase 5 combat (damage, cut rule, shield) + Combat pass + Damage + bots pass (wall grinding instead of instant death, shorter gun ranges, Easy / Medium / Hard bots, own cannon sprite and icons)** (solo practice on a 200x150 map with walls and depth, minimap, mouse aim with camera pan, hold-to-fire bullets from barrels mounted on the dragon, shards that level you up, death + scatter). Shots hurt dragons now, and multiplayer is next. See `docs/CHECKLIST.md`.

No login: players are guests. Name, color and settings are saved in the browser (`localStorage`).

Screens: Main menu (Play Online (Hotpot), Practice against 12 bots (4 per level) with the zone always on, Create Room, Join Room; on the right a "Your dragon" panel: name, color, glow, live preview and picture tiles for skin, gun, bullet, missile), Lobby, Game.

Sprite bundle (own, CC0, pickable in Settings): 16 dragon skins, 13 gun barrels, 12 bullets, 8 missiles in `public/assets/sprites/`. Look at them with `npx serve public` and open `/assets/sprites/preview.html`. Regenerate with `node tools/gen-sprites.mjs`.

## Docs (read these first, humans and AIs)
| File | Purpose |
|---|---|
| `AI_RULES.md` | Rules and `ponytail` commands every AI session must follow |
| `docs/CHECKLIST.md` | Phases, bugs, dev suggestions |
| `docs/ARCHITECTURE.md` | Structure, state shape, network protocol, decisions |
| `docs/GAME_DESIGN.md` | Gameplay rules, balance numbers, pickups, skills, perks |
| `docs/AI_ACTIVITY.md` | Append-only session log |
| `docs/sketch.png` | Original hand-drawn design sketch |

## Stack
Plain HTML + Canvas 2D + JavaScript (ES modules). No framework, no bundler. A small Node `ws` room server (`server/`) runs on a separate always-on host (see ARCHITECTURE.md).

## Run locally
ES modules need a web server (opening `index.html` by double click will not work). No install needed for the client:
```bash
npx serve public
# or
python3 -m http.server 8000 --directory public
```
Then open http://localhost:8000. Practice works with just that. For rooms also start the server (needs Node 20+):
```bash
npm install
npm start          # room server on port 8080
```
A page served over plain http talks to the same host on port 8080, so two browser tabs (or two devices on your Wi-Fi, open `http://<your-computer-ip>:8000`) can play together without any setup. Long Hotpot run: `node --expose-gc tools/test-hotpot-long.mjs` (SPEED, ROUNDS env); bot balance: `node tools/balance-hotpot.mjs` (LEVEL, HUMANS, ROUNDS env). Tests: `npm test` (or `node tools/test-modules.mjs`, `node tools/test-net.mjs`); snapshot sizes: `node tools/measure-snap.mjs`.

## Deploy to Vercel (static client)
1. Push this repo to GitHub.
2. Vercel dashboard -> Add New Project -> import the repo.
3. Framework Preset: **Other**. Build Command: empty. Output Directory: **public**.
4. Deploy. Every push to `main` redeploys.
5. The room server is NOT on Vercel (a Vercel function cannot hold a game loop for long), see the next section. `vercel.json` already says: no build, output `public`.

## Deploy the room server (Render)
1. Render dashboard -> New -> **Blueprint** -> pick this repo (`render.yaml` sets region Singapore, health check `/health`). Free plan sleeps when idle and wakes in about a minute; use `starter` for always-on.
2. When it is live, copy its address (`https://dragoon-server-xxxx.onrender.com`) and put it as `wss://dragoon-server-xxxx.onrender.com` in `public/config.js` (`SERVER_URL`). Push: Vercel redeploys.
3. In Render -> Environment set `ALLOWED_ORIGINS` to your Vercel address, e.g. `https://dragoon.vercel.app` (several separated by commas; a trailing slash and upper case are ignored; `*` is a wildcard, `https://dragoon-*.vercel.app` covers the preview deploys). Without it any site can use your server. A site that is not in the list is refused and told so on the menu.
   Check: open `https://<your-render-address>/health` in a browser, it must say `ok` (the first request can take a minute on the free plan).
4. Open the Vercel address on two devices. Easiest test: press **Play Online (Hotpot)** on both, you are in the same arena. Or Create Room on one, open the invite link on the other, host presses Start.

If the menu says it could not reach the server, the address it prints is the one from `config.js`: it must be exactly the address Render shows for the service (with `wss://` in front). If it says a site is not allowed, copy that site into `ALLOWED_ORIGINS`.

## Controls
Phone: left thumb steers, right thumb aims and fires (hold), the two round buttons cast the missile and your skill. Best sideways; on Android the game goes fullscreen and landscape when you tap Practice / Create Room / Join; on iPhone use Share -> Add to Home Screen for fullscreen.

Keyboard + mouse:
Keyboard + mouse. Works now: W A S D (or arrows) steer, the mouse aims (every barrel shoots at the crosshair, the camera drifts toward the cursor), hold left click to fire, hold right click for homing missiles, hold E for your skill (pick one in Settings: Wing Boost, Repair Nanites, Fire Breath, EMP Pulse or Tail Mines; all need a core), gun blocks past the 4th shoot by themselves as weak automatic tail guns. Eat shards to level up and get bigger, an orb becomes a block of its own type at your tail (Gun = +1 barrel up to 5 with the head, Rapid = faster fire, Missile pod = +1 missile per cast up to 3, Shield = head shield, refills after 4 s without damage; body hits bypass it; the green core powers the refill and the skill; a cut that takes it stops both until the next orb you eat grows a new core); a short dragon turns faster and is harder to hit; the turret turns at a limited speed and extra barrels fan out; a cut block drops its own orb, walls and the border grind you (slow, sparks, 15 HP per second, steer away), touching another dragon grinds both of you (pushed apart, every touching block loses 15 HP per second, nobody dies from the touch alone), shots hurt (a block at 0 HP cuts your tail off) and your body scatters when you die. The minimap is in the bottom-right corner, the standing (kills / deaths) top right and a banner at the top shows who killed whom. Planned: more skills on E, 1/2/3 picks a card. Details in `docs/GAME_DESIGN.md`.

## Credits
Orb and HUD icons, bot icon and cannon barrel: made for Dragoon, CC0. Floor emblem: game-icons.net by Lorc, CC BY 3.0. Dragon hull, barrel, bullet, missile, effect and crosshair sprites: Kenney (kenney.nl), CC0. Details in `public/assets/CREDITS.md`.

Tests: `node tools/test-modules.mjs` (typed blocks, head shield, loot, caps by level, zone, storm, control point, core, body armor, nimble, turret and spread, bots; no install needed, takes about a minute because of the bot duels).

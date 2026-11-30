# Asset credits

## Made for Dragoon (CC0)
`icons/gun.svg`, `icons/rapid.svg`, `icons/shield.svg`, `icons/missile.svg`, `icons/bot.svg` and `sprites/cannon.svg` were drawn for this project (Session 11) and are CC0; `icons/core.svg` was added the same way in Session 14, and `icons/repair.svg`, `icons/breath.svg`, `icons/emp.svg`, `icons/mines.svg` in Session 16 (all CC0). They replace the earlier game-icons.net pistol / fast-forward / shield / rocket icons and the Kenney sand barrels.

## Sprite bundle made for Dragoon (CC0, Session 12)
All drawn for this project by `tools/gen-sprites.mjs` (plain SVG strings, no outside art): `sprites/skins/*_{head,body}.svg` (16 dragon skins), `sprites/guns/*.svg` (13 barrels), `sprites/bullets/*.svg` (12), `sprites/missiles/*.svg` (8), plus `sprites/manifest.json` and `sprites/preview.html`. Edit the script and run `node tools/gen-sprites.mjs` from the repo root to change or add variations. Used by the game since Session 13: Settings picks the skin, gun, bullet and missile (`public/looks.js`, `render.js`).

## Icons: game-icons.net (CC BY 3.0)
Source: https://github.com/game-icons/icons , license: https://creativecommons.org/licenses/by/3.0/
Changes made: the black background square was removed and the icon color set to near-black (`#111`).
The emblem copy in `render.js` is recolored to light violet at load time.

| File | Icon | Author |
|---|---|---|
| `icons/dragon.svg` | Dragon head (floor emblem), the only game-icons file still used | Lorc |

## Sprites: Kenney (CC0)
Author: Kenney, https://kenney.nl . License: Creative Commons Zero (public domain), https://creativecommons.org/publicdomain/zero/1.0/ . Credit is not required, it is given anyway.
Source: kenney.nl is not reachable from the build sandbox, so the files were copied unchanged from the GitHub mirror https://github.com/shorepine/kenney (commit `3694c6879e487c108f55677be7dd2ca75b07cc3b`, its README says the whole library is CC0). The license was not re-checked on kenney.nl itself.
Changes made: none to the files. `render.js` tints the hull and bullet by multiplying a color at load time.

| File | Pack and original path in the mirror | Used for |
|---|---|---|
| `sprites/tankBody_sand.png` | Topdown Tanks Remastered, `Retina/tankBody_sand.png` | dragon head and body blocks (tinted) |
| `sprites/tankSand_barrel1.png` | Topdown Tanks Remastered, `Retina/tankSand_barrel1.png` | UNUSED since Session 11 (replaced by `cannon.svg`), safe to delete |
| `sprites/bulletSand1.png` | Topdown Tanks Remastered, `Retina/bulletSand1.png` | bullets (tinted) |
| `sprites/crosshair_white_large.png` | Shooting Gallery, `HUD/crosshair_white_large.png` | mouse cursor |
| `sprites/tankSand_barrel2.png`, `sprites/tankSand_barrel3.png` | Topdown Tanks Remastered, `Retina/tankSand_barrel2.png`, `Retina/tankSand_barrel3.png` | UNUSED since Session 11, safe to delete |
| `sprites/bulletSand3.png` | Topdown Tanks Remastered, `Retina/bulletSand3.png` | missile |
| `sprites/fx/shotOrange.png` | Topdown Tanks Remastered, `Retina/shotOrange.png` | muzzle flash |
| `sprites/fx/regularExplosion04.png` | Explosion Pack, `Regular explosion/regularExplosion04.png` | missile and death explosion |
| `sprites/fx/burst.png` | Explosion Pack, `Particles/burst.png` | impact flash, level-up flash |
| `sprites/fx/greyCloud1.png`, `sprites/fx/orangeCloud1.png` | Explosion Pack, `Particles/greyCloud1.png`, `Particles/orangeCloud1.png` | smoke and fire puffs |

The mirror commit is the same for the new files. Other CC0 packs in the same mirror that may fit later (not used): Topdown Tanks Remastered (barricades, crates, tiles, `specialBarrel1-4`), the rest of Explosion Pack (pixel / sonic / ground explosions, frames 00-08), Smoke Particles, Particle Pack (muzzle flashes on black), Splat Pack, Topdown Shooter, Tank Pack, Robot Pack, Monster Builder Pack, Minimap Pack, Cursor Pack, UI Pack - Sci-fi, Game Icons (`icons/Game Icons`). To fetch single files without cloning everything: `git clone --filter=blob:none --no-checkout --depth 1 https://github.com/shorepine/kenney`, then `git checkout HEAD -- "<path>"`.

Everything else (floor, walls, shadows, embers, minimap, glow) is drawn in code.

## Effects: pixelfx (MIT)
Author: Patch (and Hugo Duprez for the adapted Sprite Fusion effects). License: MIT, copy in `pixelfx/LICENSE`. Source: https://github.com/patch-gg/pixelfx
Changes made: exported as sprite sheets with `node tools/render.mjs <id> --sheet` (jetpack with `--fps 15`), no edits to the pictures.
| File | Effect id | Used for |
|---|---|---|
| `pixelfx/hit-spark.png/.json` | `impacts/hit-spark` | bullet hits on a dragon |
| `pixelfx/parry.png/.json` | `impacts/parry` | two dragons grinding |
| `pixelfx/jetpack.png/.json` | `scifi/jetpack` | Wing Boost jets |

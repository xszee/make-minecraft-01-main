# Graviflip

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/xszee/make-minecraft-01-main/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/xszee/make-minecraft-01-main/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

A first-person voxel sandbox that runs in a desktop browser from its own files, offline. One floating
island hangs in the dark, and its mirror hangs above it, root-side up. Mine it, build on it, and find
the eight crystals it hides.

## The twist: gravity flips

Press **G** and gravity lets go. You fall *up*, land on the ceiling island, and walk its underside as
the floor. The camera rolls a half turn so the ceiling reads as ground, and the movement and look axes
invert with the flip, so the keys keep pointing where the screen says they do. Every ledge becomes a
fall hazard, and every fall hazard becomes a ledge: a tower you build to reach one crystal is a hole
you can drop through once you flip. Four crystals sit on the island's top face and four are only
reachable after a fall upward.

Mining matters too — the mirrored island is generated as the reflection of the ground island, so a
shaft you dig on top is a shaft in the ceiling you then have to cross.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / arrows | walk |
| Mouse | look (click to lock the pointer) |
| `Space` | jump |
| `G` | flip gravity |
| Left click | mine a block |
| Right click | place a block |
| `1`–`4` | pick a block: Turf, Soil, Rock, Bark |
| `R` | restart on a new island |
| Wheel | cycle the hotbar |

## The goal

Collect all **8 crystals** on three lives. Falling off either face of the island into the void costs a
life; at zero lives the run ends and a new island can be started. HUD shows crystals found, lives,
elapsed time, the nearest crystal, and which way gravity points. The win screen scores the run on time
and lives left.

## Blocks

Turf, Soil, Rock, Bark, Canopy, Crystal, and unbreakable Bedrock.

## Run it

The game is static files under `game/` with no build step. Serve `game/` from any static HTTP server
and open it in desktop Chrome:

```sh
npx serve game           # or: python3 -m http.server -d game 8080
```

To hand it in, the way the bounty expects — the program copies `game/` and `screenshots/` into
`/output` and writes `dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the page: title, HUD, win, game-over and pause screens
- `game/src/` — the game's own modules (world, mesher, player, controls, crystals, raycast, hud, audio, textures, random, config)
- `game/vendor/three.min.js` — vendored three.js, listed as a library and not as the game's source
- `screenshots/` — four renders of the game: title, play, a gravity flip, and the win screen
- `main.ts` — the hand-in: copies the game and screenshots, writes the dossier
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).

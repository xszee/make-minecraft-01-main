// Graviflip's make.fun entry (Node 22, standard library only).
//
// The game is this directory's game/ folder: plain static files a desktop browser loads offline
// (game/index.html plus its ES modules, three.js vendored under game/vendor/, no network request).
// This program hands it in: it copies game/ and screenshots/ from beside this file into /output and
// then writes /output/dossier.json, the summary the judge reads, with the kit's vendored
// buildDossier (vendor/makefun-game.ts, kept unchanged so the dossier is the one the gate expects).
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const gameSrc = join(here, 'game');
const shotsSrc = join(here, 'screenshots');
for (const [what, dir] of [['game/', gameSrc], ['screenshots/', shotsSrc]] as const) {
  if (!existsSync(dir)) throw new Error(`${what} is missing beside main.ts: the entry hands in the game's files`);
}

mkdirSync(out, { recursive: true });

// Copy from scratch each run so a rerun writes the same bytes (a stale file from an earlier run would
// otherwise linger in /output and change the dossier): the program must be deterministic.
// dossier.json goes too: if buildDossier refuses this run, /output must hold no dossier rather than the one
// an earlier run wrote, which would be handed in as if it described the files beside it.
for (const name of ['game', 'screenshots', 'dossier.json'] as const) rmSync(join(out, name), { recursive: true, force: true });
cpSync(gameSrc, join(out, 'game'), { recursive: true });
cpSync(shotsSrc, join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others make the
// program refuse an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB; more than
// 993 files and directories in game/, 48 MiB of game bytes or a path under game/ over 1000 bytes: game/
// counts beside /output's own 1000-entry cap, with screenshots/ and dossier.json).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`wrote ${out}: game/, screenshots/ and dossier.json (${statSync(join(out, 'dossier.json')).size} bytes)`);

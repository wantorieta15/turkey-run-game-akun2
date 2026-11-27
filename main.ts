// Turkey Run — Midnight Corn Maze: the hand-in program (Node 22,
// standard library only). It gathers this repository's game/ and
// screenshots/ into /output and writes /output/dossier.json — the
// summary the judge reads — with the kit's vendored library.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps, so a bad hand-in fails here first instead of on
// the server: at most 4 screenshots of 256 KiB, at most 993 files and
// 48 MiB under game/, no game/ path over 1,000 bytes.
const MAX_SCREENSHOTS = 4;
const MAX_SCREENSHOT_BYTES = 262144;
const MAX_GAME_FILES = 993;
const MAX_GAME_BYTES = 50331648;
const MAX_GAME_PATH_BYTES = 1000;

function fail(message) {
  throw new Error(`turkey-run hand-in: ${message}`);
}

function checkScreenshots(dir) {
  if (!existsSync(dir)) fail('screenshots/ is missing');
  const names = readdirSync(dir).filter((name) => !name.startsWith('.')).sort();
  if (names.length < 3 || names.length > MAX_SCREENSHOTS) {
    fail(`screenshots/ holds ${names.length} images, need 3 or 4`);
  }
  for (const name of names) {
    const path = join(dir, name);
    const stats = statSync(path);
    if (!stats.isFile()) fail(`screenshots/${name} is not a regular file`);
    if (stats.size > MAX_SCREENSHOT_BYTES) {
      fail(`screenshots/${name} is ${stats.size} bytes, over the 256 KiB cap`);
    }
    if (!/^[A-Za-z0-9._-]+$/.test(name) || name.startsWith('-')) {
      fail(`screenshots/${name} has a name the gate refuses`);
    }
  }
  return names;
}

function checkGame(dir) {
  if (!existsSync(join(dir, 'index.html'))) fail('game/index.html is missing');
  let files = 0;
  let bytes = 0;
  const walk = (path, rel) => {
    for (const name of readdirSync(path)) {
      const child = join(path, name);
      const childRel = rel ? `${rel}/${name}` : name;
      const stats = statSync(child);
      if (stats.isDirectory()) {
        walk(child, childRel);
      } else if (stats.isFile()) {
        files += 1;
        bytes += stats.size;
        if (Buffer.byteLength(childRel, 'utf8') > MAX_GAME_PATH_BYTES) {
          fail(`game/${childRel} has a path over 1,000 bytes`);
        }
      } else {
        fail(`game/${childRel} is neither a file nor a directory`);
      }
    }
  };
  walk(dir, '');
  if (files > MAX_GAME_FILES) fail(`game/ holds ${files} files, over the 993 cap`);
  if (bytes > MAX_GAME_BYTES) fail(`game/ is ${bytes} bytes, over the 48 MiB cap`);
}

const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');
const shotNames = checkScreenshots(shotsDir);
checkGame(gameDir);

mkdirSync(out, { recursive: true });
cpSync(gameDir, join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: MAX_SCREENSHOTS, max_bytes: MAX_SCREENSHOT_BYTES },
    game_max_files: MAX_GAME_FILES,
    game_max_bytes: MAX_GAME_BYTES,
    game_path_max_bytes: MAX_GAME_PATH_BYTES,
  }),
);

console.log(`handed in ${shotNames.length} screenshots (${shotNames.join(', ')}) to ${out}`);

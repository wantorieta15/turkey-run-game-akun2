// Turkey Run — Midnight Corn Maze: the hand-in program (Node 22,
// standard library only). It gathers this repository's game/ and
// screenshots/ into /output and writes /output/dossier.json — the
// summary the judge reads — with the kit's vendored library.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The hand-in runs in three stages, in order, and fails loudly on the
// first problem instead of handing the server a broken bundle:
//   1. validate  — screenshots are real images under the caps, game/
//                  holds a playable index.html and nothing oversized;
//   2. copy      — game/ and screenshots/ go to /output verbatim;
//   3. dossier   — the vendored builder summarises the bundle.
//
// Reviser rewrite (27 Nov): the builder's version only checked
// names and sizes. This one also opens each screenshot and checks its
// magic bytes (a renamed text file is not a screenshot), confirms
// index.html actually references the scripts it ships, and prints a
// short inventory so a bad hand-in is visible here, not on the server.

import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

// The gate's own caps, so a bad hand-in fails here first instead of on
// the server: at most 4 screenshots of 256 KiB, at most 993 files and
// 48 MiB under game/, no game/ path over 1,000 bytes.
const MAX_SCREENSHOTS = 4;
const MIN_SCREENSHOTS = 3;
const MAX_SCREENSHOT_BYTES = 262144;
const MAX_GAME_FILES = 993;
const MAX_GAME_BYTES = 50331648;
const MAX_GAME_PATH_BYTES = 1000;

// JPEG starts FF D8 FF; PNG starts 89 50 4E 47 0D 0A 1A 0A. Anything
// else in screenshots/ is a file wearing an image's name.
const IMAGE_MAGIC = [
  { name: 'JPEG', bytes: [0xff, 0xd8, 0xff] },
  { name: 'PNG', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
];

function fail(message) {
  throw new Error(`turkey-run hand-in: ${message}`);
}

function imageKind(path) {
  const head = readFileSync(path).subarray(0, 8);
  for (const magic of IMAGE_MAGIC) {
    if (magic.bytes.every((byte, i) => head[i] === byte)) return magic.name;
  }
  return null;
}

function listFiles(dir) {
  return readdirSync(dir).filter((name) => !name.startsWith('.')).sort();
}

// ---- Stage 1a: screenshots must be 3-4 real images under the cap. ----
function validateScreenshots(dir) {
  if (!existsSync(dir)) fail('screenshots/ is missing');
  const names = listFiles(dir);
  if (names.length < MIN_SCREENSHOTS || names.length > MAX_SCREENSHOTS) {
    fail(`screenshots/ holds ${names.length} images, need ${MIN_SCREENSHOTS} to ${MAX_SCREENSHOTS}`);
  }
  const report = [];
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
    const kind = imageKind(path);
    if (!kind) fail(`screenshots/${name} is not a JPEG or PNG image`);
    report.push({ name, kind, bytes: stats.size });
  }
  return report;
}

// ---- Stage 1b: game/ must be a playable bundle under the caps. ----
function validateGame(dir) {
  const indexPath = join(dir, 'index.html');
  if (!existsSync(indexPath)) fail('game/index.html is missing');
  const index = readFileSync(indexPath, 'utf8');
  // Every local script index.html loads must actually ship in game/,
  // or the judge opens a page that throws on load.
  const referenced = [...index.matchAll(/src="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((src) => !src.startsWith('http') && !src.startsWith('data:'));
  for (const src of referenced) {
    if (!existsSync(join(dir, src))) {
      fail(`game/index.html loads ${src}, which is not in game/`);
    }
  }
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
  return { files, bytes, scripts: referenced.length };
}

// ---- Stage 2: copy the validated bundle verbatim. ----
function copyBundle(shotNames) {
  mkdirSync(out, { recursive: true });
  cpSync(gameDir, join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });
  return shotNames;
}

// ---- Stage 3: the vendored builder writes the judge's dossier. ----
function writeDossier() {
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
}

const shotReport = validateScreenshots(shotsDir);
const gameReport = validateGame(gameDir);
const handedIn = copyBundle(shotReport.map((shot) => shot.name));
writeDossier();

for (const shot of shotReport) {
  console.log(`shot ${shot.name} (${shot.kind}, ${shot.bytes} bytes)`);
}
console.log(`game/ ${gameReport.files} files, ${gameReport.bytes} bytes, ${gameReport.scripts} local scripts`);
console.log(`handed in ${handedIn.length} screenshots (${handedIn.join(', ')}) to ${out}`);

// The screenshot scenes behind ?shot=start|play|escape|end. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot, so every frame is what a real
// game looks like and the same seed always gives the same frame.

import { TILE, HUD_H, MAZE_COLS, MAZE_ROWS, SHOT_SEEDS } from './config.js';
import {
  SCREEN_TITLE, SCREEN_PLAY, SCREEN_CAUGHT, SCREEN_ESCAPED,
  resetRun, startLevel, stepWorld, exitTileCenter, playerHidden,
} from './world.js';
import { findPath, isFloor } from './maze.js';

const STEP = 1 / 60;
const START_SECONDS = 6;
const PLAY_SECONDS = 14;
const END_LIMIT_SECONDS = 90;
const ESCAPE_LIMIT_SECONDS = 20;
const ESCAPE_RUN_SECONDS = 45;

function tileOfPx(px, py) {
  return { x: Math.floor(px / TILE), y: Math.floor((py - HUD_H) / TILE) };
}

function centreOf(tile) {
  return { x: tile.x * TILE + TILE / 2, y: HUD_H + tile.y * TILE + TILE / 2 };
}

// Steer toward `target` tile centre, hugging corridor centres so the
// turkey does not scrape walls. Returns a -1..1 move vector.
function steerToward(world, target) {
  const goal = centreOf(target);
  const dx = goal.x - world.player.x;
  const dy = goal.y - world.player.y;
  if (Math.hypot(dx, dy) < 6) return { x: 0, y: 0 };
  const len = Math.hypot(dx, dy);
  return { x: dx / len, y: dy / len };
}

// The careful pilot: follow the shortest path to the exit (never through
// a hot oven), detour for a nearby corn cob while the farmer is far away,
// wait out a knife that is about to cross the next step, and sidestep
// the farmer before he gets close.
function autopilot(world) {
  const playerTile = tileOfPx(world.player.x, world.player.y);
  const exit = { x: MAZE_COLS - 2, y: MAZE_ROWS - 2 };
  const blocked = new Set(world.ovens.map((o) => `${o.tile.x},${o.tile.y}`));
  // The farmer is breathing down the turkey's neck: run away from him.
  const fdx = world.player.x - world.farmer.x;
  const fdy = world.player.y - world.farmer.y;
  const farmerDist = Math.hypot(fdx, fdy);
  if (farmerDist < TILE * 2.6) {
    const len = farmerDist || 1;
    return { x: fdx / len, y: fdy / len };
  }
  let target = exit;
  if (farmerDist > TILE * 6) {
    let bestCob = null;
    let bestDist = 4;
    for (const cob of world.corn) {
      if (cob.taken) continue;
      const d = Math.abs(cob.tile.x - playerTile.x) + Math.abs(cob.tile.y - playerTile.y);
      if (d < bestDist) {
        bestDist = d;
        bestCob = cob.tile;
      }
    }
    if (bestCob) target = bestCob;
  }
  const path = findPath(world.grid, playerTile, target, blocked);
  if (path.length === 0) return { x: 0, y: 0 };
  const next = path[0];
  // A knife crossing the next tile: hold still this step.
  for (const knife of world.knives) {
    let kx;
    let ky;
    if (knife.run.axis === 'x') {
      kx = knife.pos;
      ky = knife.run.fixed;
    } else {
      kx = knife.run.fixed;
      ky = knife.pos;
    }
    if (Math.abs(kx - next.x) < 1.2 && Math.abs(ky - next.y) < 1.2) return { x: 0, y: 0 };
  }
  return steerToward(world, next);
}

// The reckless pilot: waddle straight at the farmer, as a hurried
// player does when the knives speed up.
function recklessPilot(world) {
  const dx = world.farmer.x - world.player.x;
  const dy = world.farmer.y - world.player.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

function simulate(world, seconds, pilot) {
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    events |= stepWorld(world, STEP, pilot ? pilot(world) : { x: 0, y: 0 });
    if (world.over) break;
  }
  return events;
}

// Drop the turkey a few tiles from the back door.
function teleportNearExit(world) {
  const exit = exitTileCenter();
  for (let r = 1; r < 6; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const tx = Math.floor((exit.x + dx * TILE) / TILE);
        const ty = Math.floor((exit.y + dy * TILE - HUD_H) / TILE);
        if (isFloor(world.grid, tx, ty)) {
          world.player.x = tx * TILE + TILE / 2;
          world.player.y = HUD_H + ty * TILE + TILE / 2;
          return;
        }
      }
    }
  }
}

// Set `world` to the named scene and return the screen to draw over it.
export function stageShot(name, world) {
  const seed = SHOT_SEEDS[name] || SHOT_SEEDS.start;
  world.seed = seed;
  if (name === 'play') {
    // A caught turkey makes a dead gameplay shot, a turkey buried in
    // tall corn makes an invisible one, and a battered one makes a sad
    // one: retry on fresh seeds until one run survives unscathed.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      world.seed = seed + attempt * 77;
      resetRun(world);
      simulate(world, PLAY_SECONDS, autopilot);
      if (!world.over && !playerHidden(world) && world.lives === 3) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'escape') {
    resetRun(world);
    startLevel(world, 2);
    // First try the honest way: run the whole kitchen from the spawn.
    simulate(world, ESCAPE_RUN_SECONDS, autopilot);
    if (!world.won) {
      // Not out yet (caught, or still running): restart the level, keep
      // the run's score, time and ground covered, and drop near the door.
      world.over = false;
      world.lives = 3;
      world.invuln = 2;
      startLevel(world, 2);
      teleportNearExit(world);
      simulate(world, ESCAPE_LIMIT_SECONDS, autopilot);
    }
    if (world.over && world.won) return { screen: SCREEN_ESCAPED, best: world.score };
    return { screen: SCREEN_PLAY, best: world.score };
  }
  if (name === 'end') {
    resetRun(world);
    // Run a few honest seconds first, so the end screen shows a run
    // that actually went somewhere, then get reckless and get caught.
    simulate(world, 6, autopilot);
    if (!world.over) simulate(world, END_LIMIT_SECONDS, recklessPilot);
    if (world.over && !world.won) return { screen: SCREEN_CAUGHT, best: world.score };
    return { screen: SCREEN_PLAY, best: world.score };
  }
  // Title: a few idle seconds so the farmer is already on the hunt
  // behind the title card.
  resetRun(world);
  simulate(world, START_SECONDS, null);
  return { screen: SCREEN_TITLE, best: 0 };
}

export function shotSeed(name) {
  return SHOT_SEEDS[name] || SHOT_SEEDS.start;
}

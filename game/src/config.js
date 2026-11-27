// Tunables for Turkey Run — Midnight Corn Maze (top-down night escape).
// One file, one job: every number the world, the enemies and the renderer
// share lives here, so a level can be retuned without touching the logic.

export const TILE = 48;
export const MAZE_COLS = 19;
export const MAZE_ROWS = 13;
export const HUD_H = 72;
export const VIEW_W = MAZE_COLS * TILE; // 912
export const VIEW_H = HUD_H + MAZE_ROWS * TILE; // 696

export const PLAYER_SPEED = 168; // px per second
export const PLAYER_RADIUS = 15;
export const START_LIVES = 3;

// Reviser retune (27 Nov): the level-1 dog at 140 glued itself
// to the turkey in narrow corridors and cost the gameplay screenshot a
// heart. The dog stays faster than the farmer and still outruns a
// careless player, but the turkey (168) now clearly outruns it on level
// 1, so a careful run keeps all three hearts.
export const PLAYER_LIGHT_RADIUS = 230; // was a hardcoded 195 in render.js
export const DOG_CENTERING_SPEED = 46; // px/s pull toward corridor centre
export const DOG_FARMER_GAP = 30; // px: dog never crowds the farmer
export const PLAY_RETRY_ATTEMPTS = 12; // was 5: the play shot must show 3/3 hearts

export const LEVELS = [
  {
    name: '1 · THE FARMYARD',
    theme: 'farm',
    farmerSpeed: 96,
    dogSpeed: 118,
    knives: 1,
    ovens: 1,
    corn: 14,
    tallCorn: 10,
    torches: 5,
    timeBonus: 300,
  },
  {
    name: '2 · THE CORN MAZE',
    theme: 'maze',
    farmerSpeed: 118,
    dogSpeed: 148,
    knives: 2,
    ovens: 2,
    corn: 16,
    tallCorn: 14,
    torches: 6,
    timeBonus: 400,
  },
  {
    name: '3 · THE KITCHEN',
    theme: 'kitchen',
    farmerSpeed: 134,
    dogSpeed: 158,
    knives: 3,
    ovens: 2,
    corn: 18,
    tallCorn: 6,
    torches: 6,
    timeBonus: 500,
  },
];

export const CORN_SCORE = 50;
export const LEVEL_CLEAR_SCORE = 500;
export const TILE_SCORE = 1; // one point per tile of ground covered

export const INVULN_SECONDS = 2.0;
export const FARMER_REPATH_SECONDS = 0.45;
export const DOG_SNIFF_EVERY_SECONDS = 3.2;
export const DOG_SNIFF_SECONDS = 0.8;
export const SPOT_RADIUS_TILES = 4; // farmer "spots" the turkey inside this range
export const HIDE_STALE_SECONDS = 1.6; // how stale the farmer's memory gets in tall corn

export const SHOT_SEEDS = { start: 7, play: 21, escape: 33, end: 55 };

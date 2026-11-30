// config.js - canvas/world size, tuning numbers, palette for EMBERFALL.
// One job: every number the rest of the game reads lives here, so tuning
// never means hunting through draw code.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1900;

export const DAY_SECONDS = 90;   // daylight per cycle
export const NIGHT_SECONDS = 60; // night per cycle
export const CYCLE_SECONDS = DAY_SECONDS + NIGHT_SECONDS;
export const TOTAL_NIGHTS = 7;

export const PLAYER_SPEED = 235;      // px per second
export const PLAYER_RADIUS = 16;
export const PLAYER_MAX_HEALTH = 100;
export const HUNGER_MAX = 100;
export const HUNGER_DRAIN_DAY = 0.32;   // per second
export const HUNGER_DRAIN_NIGHT = 0.62; // per second
export const STARVE_DPS = 2.5;          // health lost per second at 0 hunger
export const BERRY_FOOD = 26;           // hunger restored by one raw berry
export const COOKED_FOOD = 48;          // hunger restored by one cooked meal
export const COOK_HEAL = 6;             // health restored by one cooked meal

export const GATHER_RANGE = 64;    // px from a node to gather it
export const GATHER_HITS = 3;      // hits to deplete a node
export const NODE_REGROW_SECONDS = 55;

export const FIRE_LIGHT_RADIUS = 300;  // px of light around a lit campfire
export const FIRE_SAFE_RADIUS = 150;   // wolves will not cross this
export const TORCH_LIGHT_RADIUS = 175;
export const PLAYER_LIGHT_RADIUS = 95; // faint light Mara always carries

export const WOLF_BITE_DAMAGE = 12;
export const WOLF_BITE_COOLDOWN = 1.1; // seconds between bites per wolf
export const WOLF_SPEED = 148;
export const WOLF_HP = 100;
export const BEAR_HP = 320;
export const BEAR_SPEED = 96;
export const BEAR_DAMAGE = 22;
export const SPEAR_DAMAGE = 34;
export const SPEAR_RANGE = 78;
export const SPEAR_ARC = 1.15; // radians either side of aim

export const WOLF_COUNT_BASE = 2; // wolves on night 1, +1 each night
export const BEAR_FROM_NIGHT = 4;

export const SCORE_PER_NIGHT = 1000;
export const SCORE_PER_KILL = 60;
export const SCORE_PER_CRAFT = 25;
export const SCORE_PER_RESOURCE = 10;

// Palette: ash-grey island, ember-orange accents, golden day, deep-blue night.
export const PALETTE = {
  sand: '#c9b18a',
  sandDark: '#b39a72',
  ash: '#8d8578',
  ashDark: '#6f6a5e',
  ashLight: '#a89f8d',
  grass: '#7d8a5a',
  grassDry: '#a89a5e',
  pine: '#3e5c3a',
  pineDark: '#2c4229',
  pineTrunk: '#5d4630',
  stone: '#8a8a86',
  stoneDark: '#6d6d69',
  ember: '#ff7a1a',
  emberBright: '#ffb347',
  fireCore: '#ffd76a',
  daySky: '#f2c14e',
  nightSky: '#0d1b33',
  nightOverlay: 'rgba(10, 18, 46, 0.82)',
  duskOverlay: 'rgba(120, 52, 20, 0.28)',
  dawnOverlay: 'rgba(255, 170, 90, 0.16)',
  hudPanel: 'rgba(24, 18, 12, 0.78)',
  hudPanelLight: 'rgba(250, 240, 214, 0.92)',
  hudInk: '#f5ead0',
  hudInkDark: '#2b2118',
  health: '#e5484d',
  hunger: '#f5a524',
  wolf: '#221f2b',
  wolfEye: '#ff5a1f',
  bear: '#4a3423',
  bearScar: '#e8dcc8',
  deer: '#d8cbb2',
  playerCloak: '#b3402a',
  playerSkin: '#e8b98a',
};

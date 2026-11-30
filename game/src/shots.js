// shots.js - deterministic ?shot= states for the 4 screenshots.
// Each state sets the clock, Mara, inventory, structures and creatures so
// a headless render shows exactly the frame the design calls for.
// ?shot=day | night | craft | dawn  (seed via &seed=N, default 7)

import { DAY_SECONDS } from './config.js';
import { craft } from './craft.js';
import { createWolf, createBear, createDeer } from './creatures.js';

function placeNear(player, world, dx, dy) {
  player.x = world.cx + dx;
  player.y = world.cy + dy;
}

function buildCamp(game, withShelter) {
  const { player, structures } = game;
  player.inv.wood = 30; player.inv.stone = 20; player.inv.fiber = 20;
  craft('campfire', player, structures);
  if (withShelter) craft('shelter', player, structures);
  craft('spear', player, structures);
  craft('torch', player, structures);
  player.inv.wood = 9; player.inv.stone = 6; player.inv.fiber = 7; player.inv.berries = 5;
  player.cooked = 2;
}

// Crafting drops every structure on Mara's feet; spread them out so the
// fire and shelter are visible in the frame instead of stacked under her.
function spreadStructures(game, fire, shelter, snareSpots) {
  const { player, structures } = game;
  let si = 0;
  for (const s of structures) {
    if (s.id === 'campfire' && fire) { s.x = player.x + fire[0]; s.y = player.y + fire[1]; }
    if (s.id === 'shelter' && shelter) { s.x = player.x + shelter[0]; s.y = player.y + shelter[1]; }
    if (s.id === 'snare' && snareSpots && snareSpots[si]) {
      s.x = player.x + snareSpots[si][0]; s.y = player.y + snareSpots[si][1]; si += 1;
    }
  }
}

export function applyShot(game, name, seed) {
  const { world, player, clock, structures } = game;
  const rngSeed = seed || 7;

  if (name === 'day') {
    // Cover: bright day, Mara gathering wood by an ash-pine, campfire +
    // shelter built, inventory + health/hunger visible, a wolf watching
    // from the treeline, sun dial on Day 2.
    clock.day = 2; clock.t = 34; // mid-morning
    placeNear(player, world, -40, 30);
    buildCamp(game, true);
    // Mara stands next to a pine.
    const pine = world.nodes.find((n) => n.kind === 'pine');
    if (pine) { player.x = pine.x + 44; player.y = pine.y + 30; player.aimX = -1; player.aimY = -0.4; }
    spreadStructures(game, [-120, 70], [150, -80]);
    const wolf = createWolf(player.x + 420, player.y - 180, () => 0.5);
    wolf.state = 'stalk';
    game.creatures.push(wolf);
    const deer = createDeer(player.x - 380, player.y - 120, () => 0.5);
    game.creatures.push(deer);
    game.cam.x = player.x - 640;
    game.cam.y = player.y - 360;
    return 'day';
  }

  if (name === 'night') {
    // Night: campfire glow circle, 3 ash-wolves closing in, spear
    // equipped, moon + Night 3, hunger low, torch lit.
    clock.day = 3; clock.t = DAY_SECONDS + 22;
    placeNear(player, world, 0, 0);
    buildCamp(game, true);
    spreadStructures(game, [-70, 60], [170, -90]);
    player.hunger = 24;
    player.health = 68;
    for (let i = 0; i < 3; i++) {
      const a = -0.6 + i * 0.7;
      const w = createWolf(player.x + Math.cos(a) * 215, player.y + Math.sin(a) * 175, () => 0.5 + i * 0.1);
      w.state = 'chase';
      game.creatures.push(w);
    }
    game.cam.x = player.x - 640;
    game.cam.y = player.y - 360;
    return 'night';
  }

  if (name === 'craft') {
    // Dusk: crafting panel open, gathered stacks, a snare built.
    clock.day = 2; clock.t = DAY_SECONDS - 6; // dusk light
    placeNear(player, world, -20, 10);
    buildCamp(game, true);
    craft('snare', player, structures);
    spreadStructures(game, [-330, 130], [340, 130], [[300, 190]]);
    player.inv.wood = 11; player.inv.stone = 8; player.inv.fiber = 9; player.inv.berries = 6;
    game.craftOpen = true;
    game.cam.x = player.x - 640;
    game.cam.y = player.y - 360;
    return 'craft';
  }

  if (name === 'dawn') {
    // Dawn after night 7: win banner, final score, shelter + fire +
    // snares standing, deer at the treeline.
    clock.day = 8; clock.t = 4;
    placeNear(player, world, 0, 20);
    buildCamp(game, true);
    craft('snare', player, structures);
    craft('snare', player, structures);
    spreadStructures(game, [-330, 130], [330, 120], [[300, 190], [-300, 200]]);
    player.inv.wood = 14; player.inv.stone = 9; player.inv.fiber = 5; player.inv.berries = 8;
    player.health = 82; player.hunger = 61;
    game.score = { total: 7840, nights: 7, gathered: 96, crafted: 7, kills: 4 };
    game.screen = 'won';
    const deer = createDeer(player.x + 400, player.y - 150, () => 0.5);
    game.creatures.push(deer);
    game.cam.x = player.x - 640;
    game.cam.y = player.y - 360;
    return 'dawn';
  }

  return null;
}

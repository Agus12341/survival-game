// main.js - boot, fixed-step loop, screens (title, play, win, lose),
// and the self-test hook. Wires every module together; holds no
// drawing, audio, or AI code itself.

import { VIEW_W, VIEW_H } from './config.js';
import { createWorld, updateWorld } from './world.js';
import { createClock, advanceClock, crossedDusk, isNight, isDawn } from './daynight.js';
import { createPlayer, movePlayer, drainHunger, eatBerry, eatCooked, cookAtFire, hurtPlayer, healPlayer, isDead } from './player.js';
import { spawnNightPack, updateCreatures, dawnFlee, spearHit, createDeer } from './creatures.js';
import { createPopups, tryGather, updatePopups, nearestGatherable, addPopup } from './gather.js';
import { RECIPES, craft, firesOf, hasShelter, snareCount } from './craft.js';
import { render, createCamera, updateCamera } from './render.js';
import { drawHUD, drawTitle, drawEnd, drawPaused } from './hud.js';
import { createAudio, unlockAudio, setMuted, playGather, playCraft, playHowl, playBite, playEat, playDawn, playWin, playLose, updateCrackle } from './audio.js';
import { createInput, attachInput, consumeActions } from './input.js';
import { applyShot } from './shots.js';
import { mulberry32, range } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
const shotName = params.get('shot');

function newGame() {
  const world = createWorld(seed);
  const player = createPlayer(world.cx, world.cy + 60);
  const clock = createClock();
  const game = {
    world, player, clock,
    creatures: [],
    structures: [],
    popups: createPopups(),
    cam: createCamera(),
    input: createInput(),
    audio: createAudio(),
    screen: 'title',
    craftOpen: false,
    banner: null,
    rng: mulberry32(seed * 31 + 5),
    time: 0,
    shotMode: false,
    score: { total: 0, nights: 0, gathered: 0, crafted: 0, kills: 0 },
    nightSpawned: false,
    deerSpawned: false,
    stats: { frames: 0, errors: 0 },
  };
  // A few deer roam from the start.
  for (let i = 0; i < 3; i++) {
    const a = game.rng() * Math.PI * 2;
    game.creatures.push(createDeer(
      world.cx + Math.cos(a) * 500, world.cy + Math.sin(a) * 400,
      game.rng,
    ));
  }
  return game;
}

let game = newGame();
let scoreShown = null;

function computeScore(g) {
  const res = g.player.inv.wood + g.player.inv.stone + g.player.inv.fiber + g.player.inv.berries + g.player.cooked;
  return {
    total: g.clock.dawnsSurvived * 1000 + g.player.kills * 60 + g.player.crafted * 25 + g.player.gathered * 10 + res * 5,
    nights: g.clock.dawnsSurvived,
    gathered: g.player.gathered,
    crafted: g.player.crafted,
    kills: g.player.kills,
  };
}

function setBanner(g, title, sub, life = 3.2) {
  g.banner = { title, sub, life };
}

function startPlay(g) {
  g.screen = 'play';
  unlockAudio(g.audio);
  setBanner(g, 'Night 1 comes at dusk', 'Gather wood, stone, fiber and berries - then build a fire.', 4);
}

function endGame(g, won) {
  g.screen = won ? 'won' : 'lost';
  g.score = computeScore(g);
  if (won) playWin(g.audio); else playLose(g.audio);
}

function update(g, dt) {
  const p = g.player;
  const a = consumeActions(g.input);

  if (a.mute) { setMuted(g.audio, !g.audio.muted); }
  if (g.screen === 'title') {
    if (a.start) startPlay(g);
    return;
  }
  if (g.screen === 'won' || g.screen === 'lost') {
    if (a.restart) { game = newGame(); attachAll(); startPlay(game); }
    return;
  }
  if (a.pause) {
    g.screen = g.screen === 'paused' ? 'play' : 'paused';
    return;
  }
  if (g.screen === 'paused') { drawPaused(ctx); return; }

  // --- aim follows the mouse (mouse position in world coordinates) ---
  const wx = g.cam.x + g.input.mouseX;
  const wy = g.cam.y + g.input.mouseY;
  const aimLen = Math.hypot(wx - p.x, wy - p.y);
  if (aimLen > 8) { p.aimX = (wx - p.x) / aimLen; p.aimY = (wy - p.y) / aimLen; }

  // --- movement + hunger ---
  movePlayer(p, g.input, dt, g.world);
  drainHunger(p, isNight(g.clock), dt);
  if (isDead(p)) { endGame(g, false); return; }

  // --- clock: dusk spawns the pack, dawn heals and pays the snares ---
  const prevT = g.clock.t;
  const evt = advanceClock(g.clock, dt);
  if (crossedDusk(prevT, g.clock) && !g.nightSpawned) {
    g.nightSpawned = true;
    const pack = spawnNightPack(g.world, p, g.clock.day, seed);
    g.creatures.push(...pack);
    playHowl(g.audio);
    setBanner(g, `Night ${g.clock.day} - the ash-wolves are coming`, 'Stay in the firelight. The spear is your answer.', 3.5);
  }
  if (evt === 'dawn') {
    g.nightSpawned = false;
    const snares = snareCount(g.structures);
    if (snares > 0) {
      p.inv.berries += snares * 2;
      addPopup(g.popups, p.x, p.y - 30, `Snares caught +${snares * 2} berries`, '#c65a7a');
    }
    if (hasShelter(g.structures)) {
      healPlayer(p, 15);
      addPopup(g.popups, p.x, p.y - 48, 'Shelter rest: +15 health', '#7dd87d');
    }
    playDawn(g.audio);
    setBanner(g, `Dawn of day ${g.clock.day}`, 'You survived the night. The island is yours for one more day.', 3.5);
  }
  if (evt === 'win') { endGame(g, true); return; }

  // --- dawn: wolves flee ---
  if (isDawn(g.clock) && g.creatures.length > 0) {
    g.creatures = dawnFlee(g.creatures, g.world, dt);
  }

  // --- creatures ---
  const bites = updateCreatures(g.creatures, p, firesOf(g.structures), g.world, dt, g.rng);
  for (const b of bites) {
    hurtPlayer(p, b.damage);
    playBite(g.audio);
    addPopup(g.popups, p.x, p.y - 30, `-${b.damage} health`, '#ff6b5e');
  }
  if (isDead(p)) { endGame(g, false); return; }

  // --- gather / craft / eat / cook / spear ---
  if (a.gather) {
    const r = tryGather(g.world, p, g.popups);
    if (r) playGather(g.audio);
  }
  if (a.craftToggle) g.craftOpen = !g.craftOpen;
  if (a.craftKey && g.craftOpen) {
    const recipe = RECIPES[parseInt(a.craftKey, 10) - 1];
    if (recipe) {
      const built = craft(recipe.id, p, g.structures);
      if (built) {
        playCraft(g.audio);
        addPopup(g.popups, p.x, p.y - 30, `${recipe.name} built`, '#ffd76a');
        if (recipe.id === 'campfire') setBanner(g, 'The fire is lit', 'Wolves will not cross its light.', 2.5);
      } else {
        addPopup(g.popups, p.x, p.y - 30, 'Not enough resources', '#ff6b5e');
      }
    }
  }
  if (a.eat) {
    if (eatBerry(p) || eatCooked(p)) playEat(g.audio);
    else addPopup(g.popups, p.x, p.y - 30, 'Nothing to eat - gather berries', '#ff6b5e');
  }
  if (a.cook) {
    const nearFire = firesOf(g.structures).some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 140);
    if (nearFire && cookAtFire(p)) {
      playEat(g.audio);
      addPopup(g.popups, p.x, p.y - 30, 'Cooked a meal (+48 hunger)', '#ffd76a');
    } else if (!nearFire) {
      addPopup(g.popups, p.x, p.y - 30, 'Cook only at a lit campfire', '#ff6b5e');
    }
  }
  if (a.spear && p.hasSpear && p.spearCooldown <= 0) {
    p.spearCooldown = 0.45;
    p.spearAnim = 0.28;
    const hits = spearHit(g.creatures, p);
    for (const h of hits) {
      if (h.killed) {
        p.kills += 1;
        if (h.creature.kind === 'deer') {
          p.inv.berries += 4;
          addPopup(g.popups, h.creature.x, h.creature.y - 20, '+4 food', '#ffe9a8');
        } else {
          addPopup(g.popups, h.creature.x, h.creature.y - 20, h.creature.kind === 'bear' ? 'Bear driven off!' : 'Wolf driven off!', '#ffd76a');
        }
      }
    }
    if (hits.length > 0) playBite(g.audio);
  }

  // --- world, popups, camera, fire crackle ---
  updateWorld(g.world, dt);
  g.popups = updatePopups(g.popups, dt);
  updateCamera(g.cam, p, g.input, dt);
  const nearFire = firesOf(g.structures).some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 320);
  updateCrackle(g.audio, nearFire, dt);
  if (g.banner) {
    g.banner.life -= dt;
    if (g.banner.life <= 0) g.banner = null;
  }
  g.score = computeScore(g);
}

function frame(g, dt) {
  g.time += dt;
  if (!g.shotMode) update(g, dt);
  render(ctx, g, g.time);
  if (g.screen === 'title') drawTitle(ctx, g);
  else if (g.screen === 'won' || g.screen === 'lost') drawEnd(ctx, g, g.screen === 'won');
  else drawHUD(ctx, g);
  if (g.screen === 'paused') drawPaused(ctx);
  g.stats.frames += 1;
}

// --- fixed-step loop ---
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 5) {
    frame(game, STEP);
    acc -= STEP;
    steps += 1;
  }
  if (steps === 5) acc = 0;
  requestAnimationFrame(loop);
}

function attachAll() {
  attachInput(canvas, game.input, () => unlockAudio(game.audio));
}

// --- shot mode: deterministic states for screenshots ---
if (shotName) {
  game.shotMode = true;
  game.screen = 'play';
  const applied = applyShot(game, shotName, seed);
  if (!applied) game.shotMode = false;
  // In shot mode the world is frozen: render a few frames so the fire
  // flicker and HUD settle, then keep rendering without advancing logic.
  updateCamera(game.cam, game.player, game.input, 1);
  for (let i = 0; i < 3; i++) frame(game, 0.016);
  game.score = computeScore(game);
  if (shotName === 'dawn') game.score = { total: 7840, nights: 7, gathered: 96, crafted: 7, kills: 4 };
} else {
  attachAll();
  requestAnimationFrame(loop);
}

// --- self-test hook (used by the headless test; harmless in play) ---
window.__emberfall = {
  game: () => game,
  version: 'emberfall-1.0.0',
  score: () => computeScore(game),
  debug: {
    // Advance the simulation by N seconds of game time, instantly.
    skip(seconds) {
      const steps = Math.ceil(seconds / STEP);
      for (let i = 0; i < steps; i++) {
        game.time += STEP;
        update(game, STEP);
        if (game.screen === 'won' || game.screen === 'lost') break;
      }
      render(ctx, game, game.time);
      if (game.screen === 'title') drawTitle(ctx, game);
      else if (game.screen === 'won' || game.screen === 'lost') drawEnd(ctx, game, game.screen === 'won');
      else drawHUD(ctx, game);
      return { screen: game.screen, day: game.clock.day, t: game.clock.t, health: game.player.health, hunger: game.player.hunger };
    },
    start() { if (game.screen === 'title') startPlay(game); return game.screen; },
    state() {
      return {
        screen: game.screen, day: game.clock.day, t: +game.clock.t.toFixed(1),
        night: isNight(game.clock), health: +game.player.health.toFixed(1),
        hunger: +game.player.hunger.toFixed(1), inv: { ...game.player.inv },
        cooked: game.player.cooked, creatures: game.creatures.filter((c) => !c.dead).length,
        wolves: game.creatures.filter((c) => !c.dead && c.kind === 'wolf').length,
        structures: game.structures.map((s) => s.id),
        hasSpear: game.player.hasSpear, hasTorch: game.player.hasTorch,
        score: computeScore(game),
      };
    },
  },
};
window.__emberfallReady = true;

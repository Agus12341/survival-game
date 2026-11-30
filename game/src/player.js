// player.js - Mara: movement, health, hunger, inventory, eating,
// cooking at the fire, and the spear thrust.

import {
  PLAYER_SPEED, PLAYER_RADIUS, PLAYER_MAX_HEALTH, HUNGER_MAX,
  HUNGER_DRAIN_DAY, HUNGER_DRAIN_NIGHT, STARVE_DPS,
  BERRY_FOOD, COOKED_FOOD, COOK_HEAL, WORLD_W, WORLD_H,
} from './config.js';

export function createPlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    facing: 1,           // -1 left, 1 right (for the sprite)
    aimX: 1, aimY: 0,    // mouse aim direction (unit vector)
    health: PLAYER_MAX_HEALTH,
    maxHealth: PLAYER_MAX_HEALTH,
    hunger: 82,
    inv: { wood: 0, stone: 0, fiber: 0, berries: 2 },
    cooked: 0,           // cooked meals ready to eat
    hasSpear: false,
    hasTorch: false,
    torchLit: false,
    spearCooldown: 0,    // seconds until the next thrust
    spearAnim: 0,        // seconds left of the thrust animation
    hurtFlash: 0,        // seconds left of the damage vignette
    walkPhase: 0,
    moving: false,
    kills: 0,
    gathered: 0,
    crafted: 0,
  };
}

export function movePlayer(player, input, dt, world) {
  let mx = 0, my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my);
  player.moving = len > 0;
  if (len > 0) {
    mx /= len; my /= len;
    player.x += mx * PLAYER_SPEED * dt;
    player.y += my * PLAYER_SPEED * dt;
    player.walkPhase += dt * 11;
    if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
  }
  // Stay on the island (and inside the world).
  const dx = (player.x - world.cx) / world.islandRX;
  const dy = (player.y - world.cy) / world.islandRY;
  const d = dx * dx + dy * dy;
  if (d > 0.98) {
    const s = Math.sqrt(0.98 / d);
    player.x = world.cx + (player.x - world.cx) * s;
    player.y = world.cy + (player.y - world.cy) * s;
  }
  player.x = Math.max(24, Math.min(WORLD_W - 24, player.x));
  player.y = Math.max(24, Math.min(WORLD_H - 24, player.y));
  player.spearCooldown = Math.max(0, player.spearCooldown - dt);
  player.spearAnim = Math.max(0, player.spearAnim - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
}

export function drainHunger(player, night, dt) {
  player.hunger -= (night ? HUNGER_DRAIN_NIGHT : HUNGER_DRAIN_DAY) * dt;
  if (player.hunger <= 0) {
    player.hunger = 0;
    player.health -= STARVE_DPS * dt;
  }
  player.hunger = Math.max(0, Math.min(HUNGER_MAX, player.hunger));
}

export function eatBerry(player) {
  if (player.inv.berries <= 0) return false;
  player.inv.berries -= 1;
  player.hunger = Math.min(HUNGER_MAX, player.hunger + BERRY_FOOD);
  return true;
}

export function eatCooked(player) {
  if (player.cooked <= 0) return false;
  player.cooked -= 1;
  player.hunger = Math.min(HUNGER_MAX, player.hunger + COOKED_FOOD);
  player.health = Math.min(player.maxHealth, player.health + COOK_HEAL);
  return true;
}

// Cook raw berries at a lit campfire: 1 berry -> 1 cooked meal.
export function cookAtFire(player) {
  if (player.inv.berries <= 0) return false;
  player.inv.berries -= 1;
  player.cooked += 1;
  return true;
}

export function hurtPlayer(player, amount) {
  player.health -= amount;
  player.hurtFlash = 0.5;
}

export function healPlayer(player, amount) {
  player.health = Math.min(player.maxHealth, player.health + amount);
}

export function isDead(player) {
  return player.health <= 0;
}

export function totalResources(player) {
  return player.inv.wood + player.inv.stone + player.inv.fiber + player.inv.berries + player.cooked;
}

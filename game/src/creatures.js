// creatures.js - ash-wolves (spawn at dusk, hunt Mara, circle the fire),
// the ember-bear (night 4+), and pale deer (food on the hoof).

import {
  WOLF_SPEED, WOLF_HP, WOLF_BITE_DAMAGE, WOLF_BITE_COOLDOWN,
  BEAR_HP, BEAR_SPEED, BEAR_DAMAGE, FIRE_SAFE_RADIUS,
} from './config.js';
import { mulberry32, range } from './random.js';

export function createWolf(x, y, rng) {
  return {
    kind: 'wolf',
    x, y,
    hp: WOLF_HP,
    speed: WOLF_SPEED * range(rng, 0.9, 1.15),
    biteTimer: 0,
    state: 'stalk', // stalk -> chase -> circle -> bite
    circleAngle: rng() * Math.PI * 2,
    howled: false,
    flash: 0,
    dead: false,
  };
}

export function createBear(x, y) {
  return {
    kind: 'bear',
    x, y,
    hp: BEAR_HP,
    speed: BEAR_SPEED,
    biteTimer: 0,
    state: 'chase',
    circleAngle: 0,
    howled: false,
    flash: 0,
    dead: false,
  };
}

export function createDeer(x, y, rng) {
  return {
    kind: 'deer',
    x, y,
    hp: 1,
    speed: 60,
    biteTimer: 0,
    state: 'graze',
    circleAngle: 0,
    howled: true,
    flash: 0,
    dead: false,
    wanderT: range(rng, 2, 6),
    wanderX: 0, wanderY: 0,
  };
}

// Spawn the night's pack at the island edge, away from Mara.
export function spawnNightPack(world, player, night, seed) {
  const rng = mulberry32(seed * 1000 + night * 77);
  const count = 2 + night; // night 1: 3 wolves, night 7: 9
  const pack = [];
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const x = world.cx + Math.cos(a) * world.islandRX * 0.95;
    const y = world.cy + Math.sin(a) * world.islandRY * 0.95;
    pack.push(createWolf(x, y, rng));
  }
  if (night >= 4) {
    const a = rng() * Math.PI * 2;
    pack.push(createBear(
      world.cx + Math.cos(a) * world.islandRX * 0.9,
      world.cy + Math.sin(a) * world.islandRY * 0.9,
    ));
  }
  return pack;
}

function distToFire(c, fires) {
  let d = Infinity;
  for (const f of fires) d = Math.min(d, Math.hypot(c.x - f.x, c.y - f.y));
  return d;
}

function stepToward(c, tx, ty, speed, dt) {
  const dx = tx - c.x, dy = ty - c.y;
  const d = Math.hypot(dx, dy) || 1;
  c.x += (dx / d) * speed * dt;
  c.y += (dy / d) * speed * dt;
}

export function updateCreatures(creatures, player, fires, world, dt, rng) {
  const events = []; // { type: 'bite', damage, x, y } etc.
  for (const c of creatures) {
    if (c.dead) continue;
    c.biteTimer = Math.max(0, c.biteTimer - dt);
    c.flash = Math.max(0, c.flash - dt);

    if (c.kind === 'deer') {
      c.wanderT -= dt;
      if (c.wanderT <= 0) {
        c.wanderT = range(rng, 2, 6);
        const a = rng() * Math.PI * 2;
        c.wanderX = Math.cos(a); c.wanderY = Math.sin(a);
        // Flee from Mara when she gets close.
        const dp = Math.hypot(player.x - c.x, player.y - c.y);
        if (dp < 220) {
          c.wanderX = (c.x - player.x) / dp;
          c.wanderY = (c.y - player.y) / dp;
          c.wanderT = 1.2;
        }
      }
      c.x += c.wanderX * c.speed * dt;
      c.y += c.wanderY * c.speed * dt;
      continue;
    }

    const dp = Math.hypot(player.x - c.x, player.y - c.y);
    const df = distToFire(c, fires);
    const fireBlocks = df < FIRE_SAFE_RADIUS;

    if (c.kind === 'wolf') {
      if (fireBlocks && dp > 90) {
        // Circle the fire, waiting for the light to die.
        c.state = 'circle';
        c.circleAngle += dt * 0.7;
        const fx = fires.length ? fires[0].x : player.x;
        const fy = fires.length ? fires[0].y : player.y;
        const tx = fx + Math.cos(c.circleAngle) * (FIRE_SAFE_RADIUS + 26);
        const ty = fy + Math.sin(c.circleAngle) * (FIRE_SAFE_RADIUS + 26);
        stepToward(c, tx, ty, c.speed * 0.55, dt);
      } else if (dp > 320) {
        c.state = 'stalk';
        stepToward(c, player.x, player.y, c.speed * 0.8, dt);
      } else {
        c.state = 'chase';
        stepToward(c, player.x, player.y, c.speed, dt);
      }
      if (dp < 34 && c.biteTimer <= 0) {
        c.biteTimer = WOLF_BITE_COOLDOWN;
        events.push({ type: 'bite', damage: WOLF_BITE_DAMAGE, x: player.x, y: player.y, from: c });
      }
    } else if (c.kind === 'bear') {
      // The bear does not fear fire; it fears nothing. Slow, heavy, deadly.
      c.state = 'chase';
      stepToward(c, player.x, player.y, c.speed, dt);
      if (dp < 52 && c.biteTimer <= 0) {
        c.biteTimer = 1.6;
        events.push({ type: 'bite', damage: BEAR_DAMAGE, x: player.x, y: player.y, from: c });
      }
    }
  }
  return events;
}

// At dawn the wolves flee off-screen and despawn; the bear lumbers away.
export function dawnFlee(creatures, world, dt) {
  for (const c of creatures) {
    if (c.dead) continue;
    const dx = c.x - world.cx, dy = c.y - world.cy;
    const d = Math.hypot(dx, dy) || 1;
    c.x += (dx / d) * 190 * dt;
    c.y += (dy / d) * 190 * dt;
  }
  return creatures.filter((c) => {
    const dx = (c.x - world.cx) / world.islandRX;
    const dy = (c.y - world.cy) / world.islandRY;
    return dx * dx + dy * dy < 1.35 && !c.dead;
  });
}

// Spear thrust: everything in range and inside the arc takes damage.
export function spearHit(creatures, player) {
  const hits = [];
  for (const c of creatures) {
    if (c.dead) continue;
    const dx = c.x - player.x, dy = c.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 78) continue;
    const ang = Math.atan2(dy, dx);
    const aim = Math.atan2(player.aimY, player.aimX);
    let diff = Math.abs(ang - aim);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.15) continue;
    c.hp -= 34;
    c.flash = 0.25;
    if (c.hp <= 0) {
      c.dead = true;
      hits.push({ creature: c, killed: true });
    } else {
      hits.push({ creature: c, killed: false });
    }
  }
  return hits;
}

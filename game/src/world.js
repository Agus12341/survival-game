// world.js - island generation: shore, ash-pines, boulders, ash-grass,
// berry bushes, and the gather nodes that live on them, with regrow.

import { WORLD_W, WORLD_H, NODE_REGROW_SECONDS } from './config.js';
import { mulberry32, range, intRange } from './random.js';

// Node kinds: what they give and how they look.
export const NODE_KINDS = {
  pine:   { gives: 'wood',   label: 'Ash-pine',  color: '#3e5c3a' },
  boulder:{ gives: 'stone',  label: 'Boulder',   color: '#8a8a86' },
  grass:  { gives: 'fiber',  label: 'Ash-grass', color: '#a89a5e' },
  bush:   { gives: 'berries',label: 'Berry bush',color: '#7a4a6e' },
};

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  const islandRX = WORLD_W / 2 - 90;
  const islandRY = WORLD_H / 2 - 80;

  const nodes = [];
  const decor = []; // non-gatherable dressing: pebbles, bones, driftwood, flowers

  function insideIsland(x, y, margin = 40) {
    const dx = (x - cx) / (islandRX - margin);
    const dy = (y - cy) / (islandRY - margin);
    return dx * dx + dy * dy < 1;
  }

  function scatter(kind, count, minR, maxR) {
    for (let i = 0; i < count; i++) {
      let x = 0, y = 0, tries = 0;
      do {
        const a = rng() * Math.PI * 2;
        const r = Math.sqrt(rng());
        x = cx + Math.cos(a) * islandRX * r * 0.92;
        y = cy + Math.sin(a) * islandRY * r * 0.92;
        tries++;
      } while (!insideIsland(x, y) && tries < 20);
      nodes.push({
        id: nodes.length,
        kind,
        x, y,
        size: range(rng, minR, maxR),
        hitsLeft: 3,
        regrowIn: 0,
        sway: rng() * Math.PI * 2,
      });
    }
  }

  scatter('pine', 46, 16, 26);
  scatter('boulder', 26, 14, 24);
  scatter('grass', 60, 10, 16);
  scatter('bush', 22, 12, 18);

  for (let i = 0; i < 160; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng());
    const x = cx + Math.cos(a) * islandRX * r;
    const y = cy + Math.sin(a) * islandRY * r;
    decor.push({
      kind: ['pebble', 'bone', 'driftwood', 'emberflower'][intRange(rng, 0, 3)],
      x, y, s: range(rng, 3, 9), rot: rng() * Math.PI * 2,
    });
  }

  // The wreck: Mara's starting landmark, a beached rowboat on the south shore.
  const wreck = { x: cx + 120, y: cy + islandRY - 70 };

  return {
    seed, cx, cy, islandRX, islandRY,
    nodes, decor, wreck,
    insideIsland,
    // Ashfall ember motes drift with the wind; purely visual.
    ash: Array.from({ length: 90 }, () => ({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      s: range(rng, 1, 3.5), v: range(rng, 12, 42), drift: range(rng, -14, 14),
    })),
  };
}

export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const n of world.nodes) {
    if (n.hitsLeft <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

export function updateWorld(world, dt) {
  for (const n of world.nodes) {
    if (n.hitsLeft <= 0) {
      n.regrowIn -= dt;
      if (n.regrowIn <= 0) n.hitsLeft = 3;
    }
  }
  for (const m of world.ash) {
    m.y += m.v * dt;
    m.x += m.drift * dt;
    if (m.y > WORLD_H) { m.y = -4; m.x = Math.random() * WORLD_W; }
    if (m.x < 0) m.x = WORLD_W;
    if (m.x > WORLD_W) m.x = 0;
  }
}

export function depleteNode(node) {
  node.hitsLeft -= 1;
  if (node.hitsLeft <= 0) node.regrowIn = NODE_REGROW_SECONDS;
}

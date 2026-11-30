// gather.js - gathering: walk up to a node, press E (or click), take a
// resource. Nodes deplete after 3 hits and regrow. Popups float up.

import { GATHER_RANGE, GATHER_HITS } from './config.js';
import { nearestNode, depleteNode, NODE_KINDS } from './world.js';

export function createPopups() {
  return [];
}

export function addPopup(popups, x, y, text, color = '#ffe9a8') {
  popups.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
  if (popups.length > 24) popups.shift();
}

export function updatePopups(popups, dt) {
  for (const p of popups) {
    p.y -= 34 * dt;
    p.life -= dt;
  }
  return popups.filter((p) => p.life > 0);
}

// One gather action at the player's position. Returns a result object
// the HUD/audio can react to, or null when nothing is in reach.
export function tryGather(world, player, popups) {
  const node = nearestNode(world, player.x, player.y, GATHER_RANGE + 26);
  if (!node) return null;
  const kind = NODE_KINDS[node.kind];
  depleteNode(node);
  player.inv[kind.gives] += 1;
  player.gathered += 1;
  const label = `+1 ${kind.gives[0].toUpperCase() + kind.gives.slice(1)}`;
  addPopup(popups, node.x, node.y - node.size - 8, label, '#ffe9a8');
  if (node.hitsLeft <= 0) {
    addPopup(popups, node.x, node.y - node.size - 26, 'Depleted - regrows', '#cbb89a');
  }
  return { node, resource: kind.gives, depleted: node.hitsLeft <= 0 };
}

export function nearestGatherable(world, player) {
  return nearestNode(world, player.x, player.y, GATHER_RANGE + 26);
}

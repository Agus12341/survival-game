// craft.js - recipes: campfire, shelter, spear, torch, snare.
// Crafting spends one resource to save another: wood for fire vs wood
// for shelter is the game's central choice.

export const RECIPES = [
  {
    id: 'campfire', key: '1', name: 'Campfire',
    desc: 'Light + safety radius. Wolves keep their distance.',
    cost: { wood: 5, stone: 3 }, icon: '🔥',
  },
  {
    id: 'shelter', key: '2', name: 'Shelter',
    desc: 'Heal +15 at dawn. Raises max health by 25.',
    cost: { wood: 8, fiber: 4 }, icon: '⛺',
  },
  {
    id: 'spear', key: '3', name: 'Spear',
    desc: 'Fight back. Space to thrust. Kills wolves and deer.',
    cost: { wood: 3, stone: 2 }, icon: '🗡️',
  },
  {
    id: 'torch', key: '4', name: 'Torch',
    desc: 'Portable light. See the dark beyond the fire.',
    cost: { wood: 2, fiber: 1 }, icon: '🏮',
  },
  {
    id: 'snare', key: '5', name: 'Snare',
    desc: 'Passive food: +2 berries every dawn.',
    cost: { fiber: 4 }, icon: '🪤',
  },
];

export function canAfford(inv, recipe) {
  return Object.entries(recipe.cost).every(([res, n]) => (inv[res] || 0) >= n);
}

export function missingCost(inv, recipe) {
  return Object.entries(recipe.cost)
    .filter(([res, n]) => (inv[res] || 0) < n)
    .map(([res, n]) => `${n - (inv[res] || 0)} ${res}`);
}

// Pay the cost and return the built structure (or null when unaffordable).
// Structures are placed near the player; campfires and shelters anchor
// at the player's position, snares a little off to the side.
export function craft(recipeId, player, structures) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return null;
  if (recipeId === 'spear' && player.hasSpear) return null;
  if (recipeId === 'torch' && player.hasTorch) return null;
  if (!canAfford(player.inv, recipe)) return null;
  for (const [res, n] of Object.entries(recipe.cost)) player.inv[res] -= n;

  if (recipeId === 'spear') { player.hasSpear = true; player.crafted += 1; return { id: 'spear', built: true }; }
  if (recipeId === 'torch') { player.hasTorch = true; player.torchLit = true; player.crafted += 1; return { id: 'torch', built: true }; }

  const angle = Math.random() * Math.PI * 2;
  const dist = recipeId === 'snare' ? 90 : 0;
  const s = {
    id: recipeId,
    x: player.x + Math.cos(angle) * dist,
    y: player.y + Math.sin(angle) * dist,
    lit: recipeId === 'campfire',
    flicker: Math.random() * 10,
  };
  if (recipeId === 'shelter') {
    player.maxHealth += 25;
    player.health = Math.min(player.maxHealth, player.health + 10);
  }
  structures.push(s);
  player.crafted += 1;
  return s;
}

export function firesOf(structures) {
  return structures.filter((s) => s.id === 'campfire' && s.lit);
}

export function hasShelter(structures) {
  return structures.some((s) => s.id === 'shelter');
}

export function snareCount(structures) {
  return structures.filter((s) => s.id === 'snare').length;
}

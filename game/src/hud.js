// hud.js - parchment-and-ember HUD: health/hunger bars, inventory chips,
// day dial, banners, craft panel, and the title/win/lose screens' text.

import { PALETTE, VIEW_W, VIEW_H } from './config.js';
import { dialAngle, phaseLabel } from './daynight.js';
import { RECIPES, canAfford } from './craft.js';

function panel(ctx, x, y, w, h, radius = 10) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 179, 71, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(6, w * frac), h, 5); ctx.fill();
  }
  ctx.fillStyle = PALETTE.hudInk;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
}

export function drawHUD(ctx, game) {
  const { player, clock } = game;
  const pad = 14;

  // --- top-left: health + hunger ---
  panel(ctx, pad, pad, 250, 66);
  bar(ctx, pad + 12, pad + 10, 226, 18, player.health / player.maxHealth, PALETTE.health, `Health ${Math.ceil(player.health)}`);
  bar(ctx, pad + 12, pad + 36, 226, 18, player.hunger / 100, PALETTE.hunger, `Hunger ${Math.ceil(player.hunger)}`);

  // --- top-center: day dial ---
  const cx = VIEW_W / 2, cy = 44, r = 19;
  panel(ctx, cx - 150, pad, 300, 72);
  ctx.fillStyle = PALETTE.hudInk;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${Math.min(clock.day, 7)} of 7  -  ${phaseLabel(clock)}`, cx, pad + 21);
  // Dial arc with sun/moon marker, below the label so they never overlap.
  ctx.strokeStyle = 'rgba(245, 234, 208, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy + 22, r, Math.PI, 0); ctx.stroke();
  const a = Math.PI + dialAngle(clock);
  const mx = cx + Math.cos(a) * r, my = cy + 22 - Math.sin(a - Math.PI) * r;
  const night = clock.t >= 90;
  ctx.fillStyle = night ? '#e8ecf5' : '#ffd76a';
  ctx.beginPath(); ctx.arc(mx, my, 7, 0, Math.PI * 2); ctx.fill();

  // --- top-right: inventory ---
  const inv = player.inv;
  const items = [
    ['🪵', 'Wood', inv.wood], ['🪨', 'Stone', inv.stone],
    ['🌾', 'Fiber', inv.fiber], ['🫐', 'Berries', inv.berries],
    ['🍲', 'Meals', player.cooked],
  ];
  panel(ctx, VIEW_W - pad - 268, pad, 268, 66);
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'left';
  let ix = VIEW_W - pad - 256;
  for (const [icon, name, n] of items) {
    ctx.fillStyle = PALETTE.hudInk;
    ctx.fillText(`${icon} ${n}`, ix, pad + 26);
    ctx.fillStyle = 'rgba(245, 234, 208, 0.6)';
    ctx.font = '11px Georgia, serif';
    ctx.fillText(name, ix, pad + 46);
    ctx.font = 'bold 14px Georgia, serif';
    ix += 53;
  }

  // --- bottom hints ---
  ctx.fillStyle = 'rgba(24, 18, 12, 0.65)';
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 330, VIEW_H - 34, 660, 24, 8); ctx.fill();
  ctx.fillStyle = PALETTE.hudInk;
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move  •  E gather  •  Q craft  •  F eat berry  •  Space spear  •  C cook at fire  •  P pause', VIEW_W / 2, VIEW_H - 17);

  // --- spear / torch status ---
  if (player.hasSpear || player.hasTorch) {
    ctx.fillStyle = PALETTE.hudInk;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'left';
    const bits = [];
    if (player.hasSpear) bits.push('🗡️ Spear ready');
    if (player.hasTorch) bits.push('🏮 Torch lit');
    ctx.fillText(bits.join('   '), pad + 4, 108);
  }

  // --- craft panel ---
  if (game.craftOpen) drawCraftPanel(ctx, game);

  // --- banners (dawn / dusk warnings) ---
  if (game.banner) {
    const b = game.banner;
    ctx.globalAlpha = Math.max(0, Math.min(1, b.life));
    ctx.fillStyle = 'rgba(24, 18, 12, 0.8)';
    ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 320, 120, 640, 64, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.7)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.title, VIEW_W / 2, 150);
    ctx.fillStyle = PALETTE.hudInk;
    ctx.font = '15px Georgia, serif';
    ctx.fillText(b.sub, VIEW_W / 2, 172);
    ctx.globalAlpha = 1;
  }
}

function drawCraftPanel(ctx, game) {
  const { player } = game;
  const w = 460, h = 34 + RECIPES.length * 52;
  const x = VIEW_W / 2 - w / 2, y = 110;
  panel(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Craft  (1-5 to build, Q to close)', VIEW_W / 2, y + 26);
  RECIPES.forEach((r, i) => {
    const ry = y + 40 + i * 52;
    const ok = canAfford(player.inv, r) && !(r.id === 'spear' && player.hasSpear) && !(r.id === 'torch' && player.hasTorch);
    ctx.fillStyle = ok ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.roundRect(x + 10, ry, w - 20, 46, 8); ctx.fill();
    ctx.fillStyle = ok ? PALETTE.hudInk : 'rgba(245, 234, 208, 0.45)';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${r.key}  ${r.icon} ${r.name}`, x + 22, ry + 20);
    ctx.font = '13px Georgia, serif';
    ctx.fillText(r.desc, x + 22, ry + 38);
    const cost = Object.entries(r.cost).map(([res, n]) => `${n} ${res}`).join(' + ');
    ctx.textAlign = 'right';
    const owned = (r.id === 'spear' && player.hasSpear) || (r.id === 'torch' && player.hasTorch);
    ctx.fillStyle = owned ? '#7dd87d' : ok ? '#ffd76a' : '#e5484d';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(owned ? 'Owned' : cost || 'free', x + w - 22, ry + 20);
  });
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(10, 14, 26, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL', VIEW_W / 2, 210);
  ctx.fillStyle = PALETTE.hudInk;
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Seven Nights on the Ashen Coast', VIEW_W / 2, 252);
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Mara is shipwrecked on a volcanic island. Gather by day, build by dusk,', VIEW_W / 2, 320);
  ctx.fillText('and hold the fire through seven nights of ash-wolves.', VIEW_W / 2, 344);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('7 nights  •  5 crafts  •  4 resources  •  wolves, a bear, and one dawn', VIEW_W / 2, 396);
  ctx.fillStyle = PALETTE.hudInk;
  ctx.font = '15px Georgia, serif';
  ctx.fillText('WASD move  •  E gather  •  Q craft  •  F eat  •  Space spear  •  C cook', VIEW_W / 2, 448);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Press Enter or click to begin', VIEW_W / 2, 510);
}

export function drawEnd(ctx, game, won) {
  ctx.fillStyle = won ? 'rgba(255, 170, 90, 0.38)' : 'rgba(10, 10, 18, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#2b2118' : '#e5484d';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'SEVEN NIGHTS SURVIVED' : 'THE EMBER DIES', VIEW_W / 2, 250);
  ctx.fillStyle = won ? '#2b2118' : PALETTE.hudInk;
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText(
    won ? 'Dawn breaks over the Ashen Coast. Mara lives to tell it.' : 'Mara fell on night ' + Math.min(game.clock.day, 7) + '. The island keeps her story.',
    VIEW_W / 2, 296,
  );
  ctx.font = '18px Georgia, serif';
  const s = game.score;
  ctx.fillText(`Score ${s.total}  •  Nights survived ${s.nights}  •  Gathered ${s.gathered}  •  Crafted ${s.crafted}  •  Creatures driven off ${s.kills}`, VIEW_W / 2, 350);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Press R to play again', VIEW_W / 2, 420);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10, 14, 26, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = PALETTE.hudInk;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Paused', VIEW_W / 2, VIEW_H / 2);
  ctx.font = '16px Georgia, serif';
  ctx.fillText('P to resume', VIEW_W / 2, VIEW_H / 2 + 36);
}

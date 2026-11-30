// render.js - canvas drawing: the island, weather, firelight, creatures,
// Mara, and effects. One job: turn state into a picture. No game logic.

import { VIEW_W, VIEW_H, PALETTE, FIRE_LIGHT_RADIUS, TORCH_LIGHT_RADIUS, PLAYER_LIGHT_RADIUS } from './config.js';
import { lightLevel, isNight, phaseLabel } from './daynight.js';
import { NODE_KINDS } from './world.js';

// Offscreen canvas for the night overlay: the dark tint is painted here
// and its light-holes are punched out of the tint only, so the world
// beneath (fire, Mara, trees) is never erased with it.
let nightCanvas = null;
let nightCtx = null;
function getNightCanvas() {
  if (!nightCanvas) {
    nightCanvas = document.createElement('canvas');
    nightCanvas.width = VIEW_W;
    nightCanvas.height = VIEW_H;
    nightCtx = nightCanvas.getContext('2d');
  }
  return nightCtx;
}

export function createCamera() {
  return { x: 0, y: 0 };
}

// Camera follows Mara with lookahead toward movement, so danger enters
// the frame before it reaches her.
export function updateCamera(cam, player, input, dt) {
  let lookX = 0, lookY = 0;
  if (input.left) lookX -= 1;
  if (input.right) lookX += 1;
  if (input.up) lookY -= 1;
  if (input.down) lookY += 1;
  const tx = player.x + lookX * 90 - VIEW_W / 2;
  const ty = player.y + lookY * 70 - VIEW_H / 2;
  const k = 1 - Math.pow(0.0015, dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
}

function inView(cam, x, y, margin = 120) {
  return x > cam.x - margin && x < cam.x + VIEW_W + margin && y > cam.y - margin && y < cam.y + VIEW_H + margin;
}

export function render(ctx, game, time) {
  const { world, player, creatures, structures, popups, clock, cam } = game;
  const light = lightLevel(clock);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  // --- sea + island ground ---
  const seaGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  seaGrad.addColorStop(0, light > 0.5 ? '#5e8fa8' : '#0e2438');
  seaGrad.addColorStop(1, light > 0.5 ? '#3f6d88' : '#0a1a2c');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  const sx = world.cx - cam.x, sy = world.cy - cam.y;

  // Sand ring, then ash ground.
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath(); ctx.ellipse(world.cx, world.cy, world.islandRX, world.islandRY, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.ash;
  ctx.beginPath(); ctx.ellipse(world.cx, world.cy, world.islandRX - 34, world.islandRY - 30, 0, 0, Math.PI * 2); ctx.fill();
  // Ash patches.
  ctx.fillStyle = 'rgba(111, 106, 94, 0.5)';
  for (let i = 0; i < 26; i++) {
    const a = (i * 2.399) % (Math.PI * 2);
    const r = (i % 5) / 5;
    const px = world.cx + Math.cos(a) * (world.islandRX - 60) * r;
    const py = world.cy + Math.sin(a) * (world.islandRY - 55) * r;
    ctx.beginPath(); ctx.ellipse(px, py, 26 + (i % 3) * 16, 14 + (i % 4) * 8, a, 0, Math.PI * 2); ctx.fill();
  }
  // Decor.
  for (const d of world.decor) {
    if (!inView(cam, d.x, d.y, 40)) continue;
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    if (d.kind === 'pebble') { ctx.fillStyle = PALETTE.stoneDark; ctx.beginPath(); ctx.ellipse(0, 0, d.s, d.s * 0.7, 0, 0, Math.PI * 2); ctx.fill(); }
    if (d.kind === 'bone') { ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-d.s, 0); ctx.lineTo(d.s, 0); ctx.stroke(); }
    if (d.kind === 'driftwood') { ctx.strokeStyle = '#6b4e2e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-d.s, 2); ctx.lineTo(d.s, -2); ctx.stroke(); }
    if (d.kind === 'emberflower') { ctx.fillStyle = PALETTE.ember; ctx.beginPath(); ctx.arc(0, 0, d.s * 0.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  // The wreck.
  drawWreck(ctx, world.wreck, time);

  // --- gather nodes (sorted by y for depth) ---
  const drawables = [];
  for (const n of world.nodes) if (inView(cam, n.x, n.y, 80)) drawables.push({ y: n.y, draw: () => drawNode(ctx, n, time) });
  for (const s of structures) drawables.push({ y: s.y, draw: () => drawStructure(ctx, s, time) });
  for (const c of creatures) if (!c.dead && inView(cam, c.x, c.y, 80)) drawables.push({ y: c.y, draw: () => drawCreature(ctx, c, time) });
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // --- popups ---
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (const p of popups) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;

  // --- ashfall ---
  ctx.fillStyle = 'rgba(220, 205, 180, 0.5)';
  for (const m of world.ash) {
    if (!inView(cam, m.x, m.y, 10)) continue;
    ctx.fillRect(m.x, m.y, m.s, m.s);
  }
  ctx.restore();

  // --- day/night tint + firelight ---
  const night = isNight(clock);
  if (light < 1) {
    const darkness = 1 - light;
    // Paint the dark tint on the offscreen canvas, punch light-holes out
    // of the tint only, then lay the tint over the world.
    const octx = getNightCanvas();
    octx.clearRect(0, 0, VIEW_W, VIEW_H);
    octx.globalCompositeOperation = 'source-over';
    octx.fillStyle = `rgba(10, 18, 46, ${0.62 * darkness})`;
    octx.fillRect(0, 0, VIEW_W, VIEW_H);
    const lights = [];
    for (const s of structures) if (s.id === 'campfire' && s.lit) lights.push([s.x - cam.x, s.y - cam.y, FIRE_LIGHT_RADIUS * (0.94 + 0.06 * Math.sin(time * 7 + s.flicker))]);
    if (player.hasTorch && player.torchLit) lights.push([player.x - cam.x, player.y - cam.y, TORCH_LIGHT_RADIUS]);
    lights.push([player.x - cam.x, player.y - cam.y, PLAYER_LIGHT_RADIUS]);
    octx.globalCompositeOperation = 'destination-out';
    for (const [lx, ly, lr] of lights) {
      const g = octx.createRadialGradient(lx, ly, 10, lx, ly, lr);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = g;
      octx.beginPath(); octx.arc(lx, ly, lr, 0, Math.PI * 2); octx.fill();
    }
    octx.globalCompositeOperation = 'source-over';
    ctx.drawImage(nightCanvas, 0, 0);
    if (light < 0.6) {
      ctx.fillStyle = `rgba(120, 52, 20, ${0.12 * darkness})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    // Warm glow wash over the lit areas.
    ctx.globalCompositeOperation = 'lighter';
    for (const [lx, ly, lr] of lights) {
      const g = ctx.createRadialGradient(lx, ly, 10, lx, ly, lr);
      g.addColorStop(0, 'rgba(255, 150, 50, 0.07)');
      g.addColorStop(1, 'rgba(255, 150, 50, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (phaseLabel(clock) === 'Dawn') {
    ctx.fillStyle = 'rgba(255, 170, 90, 0.10)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // --- damage vignette ---
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200, 30, 20, ${player.hurtFlash * 0.45})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Low-health pulse.
  if (player.health < 30 && player.health > 0) {
    const pulse = 0.10 + 0.06 * Math.sin(time * 4);
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    g.addColorStop(0, 'rgba(180,0,0,0)');
    g.addColorStop(1, `rgba(180,0,0,${pulse})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawWreck(ctx, wreck, time) {
  ctx.save();
  ctx.translate(wreck.x, wreck.y);
  ctx.rotate(0.35);
  ctx.fillStyle = '#6b4e2e';
  ctx.beginPath(); ctx.ellipse(0, 0, 46, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a3520';
  ctx.beginPath(); ctx.ellipse(0, 0, 38, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-30, -6); ctx.lineTo(30, -6); ctx.stroke();
  ctx.restore();
}

function drawNode(ctx, n, time) {
  const k = NODE_KINDS[n.kind];
  ctx.save();
  ctx.translate(n.x, n.y);
  const depleted = n.hitsLeft <= 0;
  ctx.globalAlpha = depleted ? 0.35 : 1;
  if (n.kind === 'pine') {
    const sway = Math.sin(time * 0.8 + n.sway) * 2;
    ctx.fillStyle = PALETTE.pineTrunk;
    ctx.fillRect(-4, -6, 8, 22);
    ctx.fillStyle = PALETTE.pineDark;
    ctx.beginPath(); ctx.moveTo(-24 + sway, 2); ctx.lineTo(sway, -52); ctx.lineTo(24 + sway, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.pine;
    ctx.beginPath(); ctx.moveTo(-18 + sway, -12); ctx.lineTo(sway, -62); ctx.lineTo(18 + sway, -12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,122,26,0.85)';
    ctx.beginPath(); ctx.arc(6 + sway, -34, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-8 + sway, -22, 2, 0, Math.PI * 2); ctx.fill();
  } else if (n.kind === 'boulder') {
    ctx.fillStyle = PALETTE.stoneDark;
    ctx.beginPath(); ctx.ellipse(2, 3, n.size + 3, n.size * 0.75, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.stone;
    ctx.beginPath(); ctx.ellipse(0, 0, n.size, n.size * 0.72, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.ellipse(-n.size * 0.3, -n.size * 0.3, n.size * 0.4, n.size * 0.2, -0.4, 0, Math.PI * 2); ctx.fill();
  } else if (n.kind === 'grass') {
    ctx.strokeStyle = PALETTE.grassDry;
    ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) {
      const sway = Math.sin(time * 1.4 + n.sway + i) * 3;
      ctx.beginPath(); ctx.moveTo(i * 5, 4); ctx.quadraticCurveTo(i * 5 + sway, -10, i * 6 + sway * 1.6, -16 - Math.abs(i)); ctx.stroke();
    }
  } else if (n.kind === 'bush') {
    ctx.fillStyle = '#4a5c2e';
    ctx.beginPath(); ctx.arc(-8, 0, 11, 0, Math.PI * 2); ctx.arc(8, 0, 11, 0, Math.PI * 2); ctx.arc(0, -8, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c65a7a';
    for (let i = 0; i < 5; i++) {
      const a = (i * 2.4 + n.sway) % (Math.PI * 2);
      ctx.beginPath(); ctx.arc(Math.cos(a) * 9, -4 + Math.sin(a) * 7, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Depletion ticks: three small marks that fade as the node is worked.
  if (!depleted && n.hitsLeft < 3) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('·'.repeat(n.hitsLeft), 0, -n.size - 14);
  }
  ctx.restore();
}

function drawStructure(ctx, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  if (s.id === 'campfire') {
    ctx.fillStyle = PALETTE.stoneDark;
    ctx.beginPath(); ctx.ellipse(0, 4, 26, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.stone;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 20, 2 + Math.sin(a) * 6, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#5d4630';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(14, -2); ctx.moveTo(-12, -2); ctx.lineTo(12, 2); ctx.stroke();
    if (s.lit) {
      const fl = 1 + 0.14 * Math.sin(time * 9 + s.flicker);
      const fs = 1.5; // flames read bigger at night
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath(); ctx.moveTo(0, -34 * fl * fs); ctx.quadraticCurveTo(14 * fs, -12, 8 * fs, 0); ctx.quadraticCurveTo(0, -6, -8 * fs, 0); ctx.quadraticCurveTo(-14 * fs, -12, 0, -34 * fl * fs); ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath(); ctx.moveTo(0, -20 * fl * fs); ctx.quadraticCurveTo(8 * fs, -6, 4 * fs, 0); ctx.quadraticCurveTo(0, -4, -4 * fs, 0); ctx.quadraticCurveTo(-8 * fs, -6, 0, -20 * fl * fs); ctx.fill();
    }
  } else if (s.id === 'shelter') {
    ctx.fillStyle = '#7a5c38';
    ctx.beginPath(); ctx.moveTo(-34, 8); ctx.lineTo(0, -34); ctx.lineTo(34, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8f6f45';
    ctx.beginPath(); ctx.moveTo(-24, 8); ctx.lineTo(0, -24); ctx.lineTo(24, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(0, -8); ctx.lineTo(10, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-34, 8); ctx.lineTo(0, -34); ctx.lineTo(34, 8); ctx.stroke();
  } else if (s.id === 'snare') {
    ctx.strokeStyle = '#cbb89a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(16, 0); ctx.stroke();
    ctx.fillStyle = '#7a4a6e';
    ctx.beginPath(); ctx.arc(6, -2, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCreature(ctx, c, time) {
  ctx.save();
  ctx.translate(c.x, c.y);
  if (c.flash > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 40);
  if (c.kind === 'wolf') {
    const bob = Math.sin(time * 8 + c.circleAngle) * 1.5;
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath(); ctx.ellipse(0, bob - 4, 22, 11, 0, 0, Math.PI * 2); ctx.fill(); // body
    ctx.beginPath(); ctx.arc(20, bob - 10, 9, 0, Math.PI * 2); ctx.fill(); // head
    ctx.beginPath(); ctx.moveTo(14, bob - 16); ctx.lineTo(17, bob - 26); ctx.lineTo(21, bob - 16); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(22, bob - 16); ctx.lineTo(25, bob - 26); ctx.lineTo(28, bob - 15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a3547';
    ctx.beginPath(); ctx.ellipse(-18, bob + 2, 10, 5, 0.5, 0, Math.PI * 2); ctx.fill(); // tail
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath(); ctx.arc(23, bob - 12, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(17, bob - 12, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (c.kind === 'bear') {
    ctx.fillStyle = PALETTE.bear;
    ctx.beginPath(); ctx.ellipse(0, -6, 40, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(38, -16, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(30, -30, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(44, -30, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.bearScar; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(30, -24); ctx.lineTo(44, -10); ctx.stroke();
    ctx.fillStyle = '#ff8c2a';
    ctx.beginPath(); ctx.arc(43, -18, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (c.kind === 'deer') {
    ctx.fillStyle = PALETTE.deer;
    ctx.beginPath(); ctx.ellipse(0, -6, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(16, -14, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b09a78'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(12, -20); ctx.lineTo(10, -30); ctx.moveTo(18, -20); ctx.lineTo(20, -30); ctx.stroke();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.arc(18, -15, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // HP bar for wounded predators.
  if ((c.kind === 'wolf' || c.kind === 'bear') && c.hp < (c.kind === 'wolf' ? 100 : 320)) {
    const max = c.kind === 'wolf' ? 100 : 320;
    const w = c.kind === 'bear' ? 56 : 34;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(-w / 2, -46, w, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(-w / 2, -46, w * (c.hp / max), 5);
  }
  ctx.restore();
}

function drawPlayer(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  const step = p.moving ? Math.sin(p.walkPhase) * 3 : 0;
  // Legs.
  ctx.strokeStyle = '#3a2c1e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-4 + step, 12); ctx.moveTo(4, 2); ctx.lineTo(4 - step, 12); ctx.stroke();
  // Cloak body (dark outline so Mara reads against firelight and ash).
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath(); ctx.moveTo(-11, 10); ctx.quadraticCurveTo(-13, -8, 0, -12); ctx.quadraticCurveTo(13, -8, 11, 10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20, 10, 6, 0.8)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-11, 10); ctx.quadraticCurveTo(-13, -8, 0, -12); ctx.quadraticCurveTo(13, -8, 11, 10); ctx.closePath(); ctx.stroke();
  // Head + hair.
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath(); ctx.arc(0, -18, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a2c14';
  ctx.beginPath(); ctx.arc(0, -20, 9, Math.PI, Math.PI * 2); ctx.fill();
  // Torch in hand.
  if (p.hasTorch && p.torchLit) {
    const ax = p.facing * 14, ay = -4;
    ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + p.facing * 4, ay - 12); ctx.stroke();
    ctx.fillStyle = PALETTE.emberBright;
    ctx.beginPath(); ctx.arc(ax + p.facing * 4, ay - 14, 5 + Math.sin(time * 11) * 1.2, 0, Math.PI * 2); ctx.fill();
  }
  // Spear thrust animation.
  if (p.spearAnim > 0 && p.hasSpear) {
    const ext = 1 - p.spearAnim / 0.28;
    const sx = p.aimX * (26 + ext * 34), sy = p.aimY * (26 + ext * 34);
    const ang = Math.atan2(p.aimY, p.aimX);
    ctx.save();
    ctx.translate(sx, sy); ctx.rotate(ang);
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(18, 0); ctx.stroke();
    ctx.fillStyle = '#d8d8d8';
    ctx.beginPath(); ctx.moveTo(18, -5); ctx.lineTo(32, 0); ctx.lineTo(18, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (p.hasSpear) {
    // Spear carried on the back.
    ctx.save(); ctx.rotate(0.7);
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(14, -16); ctx.stroke();
    ctx.fillStyle = '#d8d8d8';
    ctx.beginPath(); ctx.arc(15, -16, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

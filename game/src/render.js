// The renderer: everything the player sees, drawn on one canvas with
// plain 2D shapes — no image assets. Maze tiles, hand-drawn sprites
// (turkey, farmer, dog, oven, knife, corn), torchlight darkness, the HUD
// bar and the title / caught / escaped screens.

import { TILE, MAZE_COLS, MAZE_ROWS, HUD_H, VIEW_W, VIEW_H, PLAYER_RADIUS, PLAYER_LIGHT_RADIUS } from './config.js';
import { exitTileCenter } from './world.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PAUSED } from './world.js';

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return (((h ^ (h >> 16)) >>> 0) % 1000) / 1000;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -5, -9, 0, -4);
  ctx.bezierCurveTo(5, -9, 9, -3, 0, 5);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#ff4d6d';
    ctx.fill();
  } else {
    ctx.strokeStyle = '#7a5a52';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dark = document.createElement('canvas');
  dark.width = VIEW_W;
  dark.height = VIEW_H;
  const darkCtx = dark.getContext('2d');
  const particles = [];
  const ui = { startButton: null, restartButton: null };

  function burst(x, y, kind) {
    const colors = kind === 'corn' ? ['#ffd94d', '#ffb347', '#fff3b0']
      : kind === 'feather' ? ['#8a5a2b', '#a9713a', '#e8c39a']
      : ['#ffb347', '#ff7b2f', '#ffe9b0'];
    for (let i = 0; i < 14; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 90;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life: 0.5 + Math.random() * 0.4,
        age: 0,
        size: 2 + Math.random() * 3.5,
        color: colors[i % colors.length],
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 140 * dt;
      if (p.age >= p.life) particles.splice(i, 1);
    }
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloorTile(x, y, theme, time) {
    const px = x * TILE;
    const py = HUD_H + y * TILE;
    const h = hash2(x, y);
    if (theme === 'kitchen') {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#7a6a55' : '#6e5f4c';
    } else if (theme === 'maze') {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#332a14' : '#2e2510';
    } else {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#3b2f1d' : '#352a19';
    }
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = 'rgba(255, 220, 140, 0.05)';
    ctx.beginPath();
    ctx.arc(px + 8 + h * 30, py + 10 + hash2(y, x) * 26, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.beginPath();
    ctx.arc(px + 14 + hash2(x + 9, y) * 22, py + 30 + hash2(x, y + 5) * 12, 1.6, 0, Math.PI * 2);
    ctx.fill();
    if (theme !== 'kitchen' && h > 0.86) {
      // A stray dry leaf on the ground.
      ctx.fillStyle = '#8a6a2f';
      ctx.save();
      ctx.translate(px + 24, py + 24);
      ctx.rotate(h * 3);
      ctx.fillRect(-5, -2, 10, 4);
      ctx.restore();
    }
  }

  // Reviser: the old wall drew the same three stalks on every tile, so
  // the maze read as flat wallpaper — worse when the frame is shrunk to
  // a contact sheet. Three seeded variants now break the repetition:
  // tall stalks with a ripe golden cob, a dense young stand, and a dry
  // patch with fallen leaves and a bare stalk. The base green also
  // varies per tile so no two neighbours are the same shade.
  function drawCornWall(x, y, time) {
    const px = x * TILE;
    const py = HUD_H + y * TILE;
    const h = hash2(x, y);
    const variant = Math.floor(h * 3);
    const bases = ['#1d3312', '#22401a', '#182c0f'];
    ctx.fillStyle = bases[variant];
    ctx.fillRect(px, py, TILE, TILE);
    const sway = Math.sin(time * 1.4 + x * 0.7 + y) * 2;
    const stalk = (sx, top, leaf, stem) => {
      ctx.strokeStyle = stem;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx, py + TILE);
      ctx.quadraticCurveTo(sx + sway, py + 24, sx + sway * 1.4, py + top);
      ctx.stroke();
      ctx.fillStyle = leaf;
      ctx.beginPath();
      ctx.ellipse(sx + sway, py + 14, 7, 3.5, -0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(sx + sway, py + 22, 6, 3, 0.7, 0, Math.PI * 2);
      ctx.fill();
    };
    if (variant === 0) {
      // Tall stand with a ripe cob peeking out of the middle stalk.
      for (let i = 0; i < 3; i += 1) {
        stalk(px + 9 + i * 15 + sway * (i % 2 === 0 ? 1 : -1) * 0.5, 4 + hash2(x + i, y) * 8, '#5d8f2e', i === 1 ? '#4d7a26' : '#3c6120');
      }
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.ellipse(px + 24 + sway, py + 26, 4.5, 8, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f7a24';
      ctx.beginPath();
      ctx.ellipse(px + 20 + sway, py + 30, 4, 2.5, -0.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (variant === 1) {
      // Dense young stand: four shorter, brighter stalks.
      for (let i = 0; i < 4; i += 1) {
        stalk(px + 6 + i * 11, 12 + hash2(x, y + i) * 6, '#6fae3a', '#55852a');
      }
    } else {
      // Dry patch: two bare stalks, fallen leaves, bare earth showing.
      ctx.fillStyle = '#2a1f10';
      ctx.fillRect(px + 4, py + 34, TILE - 8, 10);
      for (let i = 0; i < 2; i += 1) {
        stalk(px + 13 + i * 22, 10 + hash2(x + i, y) * 6, '#8a7a3a', '#6b5a22');
      }
      ctx.fillStyle = '#a8823a';
      ctx.save();
      ctx.translate(px + 24, py + 38);
      ctx.rotate(h * 3);
      ctx.fillRect(-6, -2, 12, 4);
      ctx.restore();
      ctx.fillStyle = '#c9a86a';
      ctx.save();
      ctx.translate(px + 12, py + 30);
      ctx.rotate(h * 5);
      ctx.fillRect(-4, -1.5, 8, 3);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px, py + TILE - 4, TILE, 4);
  }

  function drawKitchenWall(x, y) {
    const px = x * TILE;
    const py = HUD_H + y * TILE;
    ctx.fillStyle = '#4a3421';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(px + 2, py + 2, TILE - 4, 12);
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(px + 2, py + 2, TILE - 4, 3);
    ctx.fillStyle = '#3a2817';
    ctx.fillRect(px + 6, py + 20, 12, 22);
    ctx.fillRect(px + 30, py + 20, 12, 22);
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(px + 21, py + 28, 6, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(px + 2, py + 16, TILE - 4, 2);
  }

  function drawTallCorn(x, y, time, foreground) {
    const px = x * TILE;
    const py = HUD_H + y * TILE;
    const sway = Math.sin(time * 1.8 + x + y * 0.5) * 2.5;
    ctx.globalAlpha = foreground ? 0.92 : 1;
    for (let i = 0; i < 4; i += 1) {
      const sx = px + 6 + i * 11;
      ctx.strokeStyle = foreground ? '#6fae3a' : '#55852a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(sx, py + TILE);
      ctx.quadraticCurveTo(sx + sway, py + 20, sx + sway * 1.5, py + 2);
      ctx.stroke();
      ctx.fillStyle = '#7cbf45';
      ctx.beginPath();
      ctx.ellipse(sx + sway, py + 12, 6, 3, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (foreground) {
      ctx.globalAlpha = 1;
      return;
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(20, 60, 10, 0.25)';
    ctx.fillRect(px, py, TILE, TILE);
  }

  function drawTorch(t, time) {
    const flick = Math.sin(time * 9 + t.phase) * 0.5 + Math.sin(time * 23 + t.phase * 2) * 0.5;
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(t.x - 2, t.y - 6, 4, 16);
    const r = 7 + flick * 1.5;
    const grad = ctx.createRadialGradient(t.x, t.y - 10, 1, t.x, t.y - 10, r * 2.4);
    grad.addColorStop(0, 'rgba(255, 240, 170, 0.95)');
    grad.addColorStop(0.4, 'rgba(255, 170, 60, 0.7)');
    grad.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 10, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath();
    ctx.ellipse(t.x, t.y - 10, r * 0.55, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8c1a';
    ctx.beginPath();
    ctx.ellipse(t.x, t.y - 7, r * 0.35, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawOven(o, time) {
    const pulse = 0.5 + Math.sin(time * 3 + o.phase) * 0.5;
    const glow = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, 52 + pulse * 14);
    glow.addColorStop(0, `rgba(255, 120, 20, ${0.5 + pulse * 0.25})`);
    glow.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(o.x, o.y, 52 + pulse * 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5e3a28';
    roundRect(ctx, o.x - 20, o.y - 18, 40, 36, 4);
    ctx.fill();
    ctx.fillStyle = '#7a4a30';
    roundRect(ctx, o.x - 20, o.y - 18, 40, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#1a0d06';
    roundRect(ctx, o.x - 12, o.y - 6, 24, 18, 3);
    ctx.fill();
    ctx.fillStyle = `rgba(255, ${110 + Math.floor(pulse * 70)}, 30, 0.95)`;
    ctx.beginPath();
    ctx.moveTo(o.x - 9, o.y + 10);
    ctx.quadraticCurveTo(o.x - 4, o.y - 2 - pulse * 4, o.x, o.y + 2);
    ctx.quadraticCurveTo(o.x + 4, o.y - 2 - pulse * 4, o.x + 9, o.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2416';
    ctx.fillRect(o.x - 4, o.y - 26, 8, 9);
    ctx.fillStyle = '#ff5a1a';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', o.x, o.y - 30);
  }

  function drawKnife(pos, knife, time) {
    const angle = knife.run.axis === 'x' ? (knife.dir > 0 ? 0 : Math.PI) : (knife.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle + Math.sin(time * 6 + knife.phase) * 0.06);
    const glint = ctx.createLinearGradient(-16, 0, 18, 0);
    glint.addColorStop(0, '#e8ecf2');
    glint.addColorStop(0.6, '#9aa4b2');
    glint.addColorStop(1, '#dfe5ec');
    ctx.fillStyle = glint;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(2, -5);
    ctx.lineTo(-12, -4);
    ctx.lineTo(-12, 4);
    ctx.lineTo(2, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b1a10';
    ctx.fillRect(-22, -4, 11, 8);
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(-12, -4, 2, 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(14, -2);
    ctx.lineTo(-6, -3);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255, 90, 60, 0.35)';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 20 + Math.sin(time * 5 + knife.phase) * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCornCob(cob, time) {
    const bob = Math.sin(time * 2.4 + cob.bob) * 2;
    ctx.save();
    ctx.translate(cob.x, cob.y + bob);
    ctx.fillStyle = '#3f7a24';
    ctx.beginPath();
    ctx.ellipse(-7, 2, 7, 3.5, -0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(7, 2, 7, 3.5, 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.ellipse(0, -2, 7.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a91c';
    for (let r = -1; r <= 1; r += 1) {
      for (let c = -1; c <= 1; c += 1) {
        ctx.beginPath();
        ctx.arc(c * 4, -2 + r * 6, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawGate(world, time) {
    const exit = exitTileCenter();
    const glow = 0.6 + Math.sin(time * 2) * 0.25;
    const grad = ctx.createRadialGradient(exit.x, exit.y, 4, exit.x, exit.y, 64);
    grad.addColorStop(0, `rgba(180, 255, 150, ${0.5 * glow})`);
    grad.addColorStop(1, 'rgba(180, 255, 150, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(exit.x, exit.y, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(exit.x - 22, exit.y - 20, 5, 40);
    ctx.fillRect(exit.x + 17, exit.y - 20, 5, 40);
    ctx.fillStyle = '#7a5228';
    ctx.fillRect(exit.x - 24, exit.y - 24, 48, 7);
    ctx.fillStyle = '#a8e063';
    ctx.font = 'bold 11px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    const gateLabel = world.levelIndex >= 2 ? 'BACK DOOR' : 'FOREST →';
    const labelW = ctx.measureText(gateLabel).width + 12;
    ctx.fillStyle = 'rgba(10, 25, 5, 0.8)';
    roundRect(ctx, exit.x - labelW / 2, exit.y - 42, labelW, 16, 7);
    ctx.fill();
    ctx.fillStyle = '#a8e063';
    ctx.fillText(gateLabel, exit.x, exit.y - 30);
    ctx.strokeStyle = '#d8ffb0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(exit.x - 16, exit.y + 6);
    ctx.lineTo(exit.x + 16, exit.y + 6);
    ctx.lineTo(exit.x + 10, exit.y);
    ctx.moveTo(exit.x + 16, exit.y + 6);
    ctx.lineTo(exit.x + 10, exit.y + 12);
    ctx.stroke();
  }

  function drawTurkey(player, time, hidden) {
    const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3 : Math.sin(time * 2) * 1;
    const legSwing = player.moving ? Math.sin(player.walkPhase) * 5 : 0;
    ctx.save();
    ctx.translate(player.x, player.y - bob);
    if (hidden) ctx.globalAlpha = 0.75;
    if (player.facing < 0) ctx.scale(-1, 1);
    // Feather fan.
    ctx.fillStyle = '#7a4a22';
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.42);
      ctx.beginPath();
      ctx.ellipse(-12, -8, 7, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i === 0 ? '#a9713a' : '#7a4a22';
      ctx.restore();
    }
    // Legs.
    ctx.strokeStyle = '#ff9d2e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-4, 10);
    ctx.lineTo(-4 + legSwing, 17);
    ctx.moveTo(4, 10);
    ctx.lineTo(4 - legSwing, 17);
    ctx.stroke();
    // Body.
    const bodyGrad = ctx.createRadialGradient(-3, -4, 2, 0, 0, 20);
    bodyGrad.addColorStop(0, '#b07a42');
    bodyGrad.addColorStop(1, '#7a4a22');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5e3a1a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Wing.
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.ellipse(-3, 1, 8, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Head, beak, wattle, eye.
    ctx.fillStyle = '#c98d54';
    ctx.beginPath();
    ctx.arc(10, -13, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8c1a';
    ctx.beginPath();
    ctx.moveTo(16, -15);
    ctx.lineTo(23, -12);
    ctx.lineTo(16, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e23b3b';
    ctx.beginPath();
    ctx.ellipse(13, -6, 2.5, 4.5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(11, -15, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (hidden) {
      ctx.fillStyle = 'rgba(190, 255, 150, 0.9)';
      ctx.font = 'bold 10px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HIDDEN', player.x, player.y - 30);
    }
  }

  function drawFarmer(farmer, time) {
    const legSwing = farmer.moving ? Math.sin(farmer.walkPhase) * 4 : 0;
    ctx.save();
    ctx.translate(farmer.x, farmer.y);
    ctx.strokeStyle = '#2b4a7a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-4, 8);
    ctx.lineTo(-4 + legSwing, 16);
    ctx.moveTo(4, 8);
    ctx.lineTo(4 - legSwing, 16);
    ctx.stroke();
    // Overalls + red shirt.
    ctx.fillStyle = '#c0392b';
    roundRect(ctx, -11, -10, 22, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#2b4a7a';
    ctx.fillRect(-11, -2, 22, 10);
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(-2, -2, 4, 4);
    // Head + beard + straw hat.
    ctx.fillStyle = '#e8b88a';
    ctx.beginPath();
    ctx.arc(0, -17, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath();
    ctx.ellipse(0, -11, 6, 4, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#e8c93a';
    ctx.beginPath();
    ctx.ellipse(0, -22, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -24, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(-3, -18, 1.5, 0, Math.PI * 2);
    ctx.arc(3, -18, 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Lantern glow dot.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(13, 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDog(dog, time) {
    const wag = Math.sin(time * 10) * 0.4;
    const legSwing = dog.moving ? Math.sin(dog.walkPhase) * 4 : 0;
    ctx.save();
    ctx.translate(dog.x, dog.y);
    const dir = dog.moving ? Math.sign(dog.x - (dog.px || dog.x)) || 1 : 1;
    if (dir < 0) ctx.scale(-1, 1);
    dog.px = dog.x;
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, 6);
    ctx.lineTo(-6 + legSwing, 13);
    ctx.moveTo(6, 6);
    ctx.lineTo(6 - legSwing, 13);
    ctx.stroke();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4a2c';
    ctx.beginPath();
    ctx.ellipse(-13, -4, 5, 3.5, wag, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.arc(12, -6, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5e3a1a';
    ctx.beginPath();
    ctx.ellipse(9, -11, 3, 5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(15, -11, 3, 5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(18, -7, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(14, -4, 1.4, 0, Math.PI * 2);
    ctx.fill();
    if (dog.sniffing > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 10px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('sniff sniff…', 0, -22);
    }
    ctx.restore();
  }

  // Reviser: the night was too heavy — at contact-sheet size the maze
  // went nearly black and the turkey vanished into it. The player's
  // light is wider now (PLAYER_LIGHT_RADIUS, 230 instead of a hardcoded
  // 195), the dark overlay is lighter (0.46 instead of 0.52) and the
  // vignette is gentler, so the frame stays a night scene but the maze,
  // the corn and the turkey all stay readable when shrunk.
  function applyNightLight(world, time) {
    darkCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    darkCtx.fillStyle = 'rgba(5, 7, 22, 0.46)';
    darkCtx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
    darkCtx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
      const g = darkCtx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      darkCtx.fillStyle = g;
      darkCtx.beginPath();
      darkCtx.arc(x, y, r, 0, Math.PI * 2);
      darkCtx.fill();
    };
    hole(world.player.x, world.player.y, PLAYER_LIGHT_RADIUS);
    hole(world.farmer.x, world.farmer.y, 95);
    for (const t of world.torches) hole(t.x, t.y - 10, 120);
    for (const o of world.ovens) hole(o.x, o.y, 80);
    const exit = exitTileCenter();
    hole(exit.x, exit.y, 110);
    darkCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(dark, 0, 0);
    // Vignette.
    const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.32, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  }

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function drawHud(world, screen, muted) {
    const grad = ctx.createLinearGradient(0, 0, 0, HUD_H);
    grad.addColorStop(0, '#33200f');
    grad.addColorStop(1, '#1c1106');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, HUD_H);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);

    // Lives.
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LIVES', 14, 20);
    for (let i = 0; i < 3; i += 1) {
      drawHeart(ctx, 30 + i * 26, 42, 20, i < world.lives);
    }
    // Score.
    ctx.fillText('SCORE', 108, 20);
    ctx.font = 'bold 26px Trebuchet MS, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(world.score).padStart(5, '0'), 108, 48);
    // Corn.
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.fillText('CORN', 226, 20);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.ellipse(238, 40, 7, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Trebuchet MS, sans-serif';
    ctx.fillText(`× ${world.cornEaten}`, 250, 48);
    // Level + distance bar.
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.level.name, 560, 18);
    ctx.fillText('TO FREEDOM', 560, 60);
    const barX = 420;
    const barY = 28;
    const barW = 280;
    ctx.fillStyle = '#120a04';
    roundRect(ctx, barX, barY, barW, 16, 8);
    ctx.fill();
    const progress = world.exitProgressValue || 0;
    const pg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    pg.addColorStop(0, '#ffb347');
    pg.addColorStop(1, '#7ed957');
    ctx.fillStyle = pg;
    if (progress > 0.01) {
      roundRect(ctx, barX + 2, barY + 2, Math.max(8, (barW - 4) * progress), 12, 6);
      ctx.fill();
    }
    ctx.fillStyle = '#2b1a05';
    ctx.beginPath();
    ctx.arc(barX + 10 + (barW - 20) * progress, barY + 8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 9px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('T', barX + 10 + (barW - 20) * progress, barY + 11);
    ctx.textAlign = 'left';
    // Time + sound.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.fillText('TIME', VIEW_W - 16, 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Trebuchet MS, sans-serif';
    ctx.fillText(formatTime(world.time), VIEW_W - 16, 48);
    ctx.fillStyle = '#c9a86a';
    ctx.font = '11px Trebuchet MS, sans-serif';
    ctx.fillText(muted ? 'SOUND OFF (M)' : 'SOUND ON (M)', VIEW_W - 16, 66);
    if (world.spotted && screen === SCREEN_PLAY) {
      const blink = Math.sin(world.time * 10) > 0 ? 1 : 0.45;
      ctx.globalAlpha = blink;
      ctx.fillStyle = 'rgba(20, 5, 5, 0.78)';
      roundRect(ctx, VIEW_W / 2 - 135, HUD_H + 10, 270, 28, 14);
      ctx.fill();
      ctx.strokeStyle = '#ff5a4d';
      ctx.lineWidth = 2;
      roundRect(ctx, VIEW_W / 2 - 135, HUD_H + 10, 270, 28, 14);
      ctx.stroke();
      ctx.fillStyle = '#ff6a5e';
      ctx.font = 'bold 15px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!  SPOTTED!  RUN!  !', VIEW_W / 2, HUD_H + 29);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';
  }

  function drawButton(label, x, y, w, h, hover) {
    ctx.fillStyle = hover ? '#ffb347' : '#e8930c';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = '#7a4a00';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    ctx.fillStyle = '#2b1a05';
    ctx.font = 'bold 22px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 8);
    ctx.textAlign = 'left';
    return { x, y, w, h };
  }

  function drawTitle(world, time, mouse, best) {
    ctx.fillStyle = 'rgba(8, 6, 18, 0.72)';
    ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.fillText('T H A N K S G I V I N G   E V E  ·  T H E   F A R M   A T   M I D N I G H T', VIEW_W / 2, 150);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 74px Trebuchet MS, sans-serif';
    ctx.fillText('TURKEY RUN', VIEW_W / 2, 228);
    ctx.fillStyle = '#7ed957';
    ctx.font = 'bold 30px Trebuchet MS, sans-serif';
    ctx.fillText('— Midnight Corn Maze —', VIEW_W / 2, 272);
    ctx.fillStyle = '#f5e6c8';
    ctx.font = '19px Trebuchet MS, sans-serif';
    ctx.fillText('Tomorrow you are Thanksgiving dinner. Tonight, you run.', VIEW_W / 2, 316);
    ctx.fillText('Dodge the farmer, his dog, the ovens and the carving knives —', VIEW_W / 2, 344);
    ctx.fillText('eat the corn, hide in the tall corn, and reach the forest gate.', VIEW_W / 2, 372);
    ctx.fillStyle = '#c9a86a';
    ctx.font = '16px Trebuchet MS, sans-serif';
    ctx.fillText('WASD / ARROWS to run  ·  3 lives  ·  3 levels: Farmyard → Corn Maze → Kitchen', VIEW_W / 2, 414);
    ctx.fillText('The farmer hunts by sight — tall corn hides you. The dog never sleeps.', VIEW_W / 2, 438);
    const btn = { x: VIEW_W / 2 - 130, y: 470, w: 260, h: 56 };
    const hover = mouse.x >= btn.x && mouse.x <= btn.x + btn.w && mouse.y >= btn.y && mouse.y <= btn.y + btn.h;
    ui.startButton = drawButton('▶  START THE RUN', btn.x, btn.y, btn.w, btn.h, hover);
    if (Math.sin(time * 4) > -0.2) {
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'bold 15px Trebuchet MS, sans-serif';
      ctx.fillText('or press ENTER', VIEW_W / 2, 556);
    }
    if (best > 0) {
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 15px Trebuchet MS, sans-serif';
      ctx.fillText(`BEST SCORE: ${best}`, VIEW_W / 2, 592);
    }
    ctx.textAlign = 'left';
  }

  function drawStats(world) {
    const lines = [
      `SCORE  ${world.score}`,
      `CORN EATEN  ${world.cornEaten}`,
      `GROUND COVERED  ${world.distanceTiles} tiles`,
      `TIME  ${formatTime(world.time)}`,
      `REACHED  ${world.level.name}`,
    ];
    ctx.font = '19px Trebuchet MS, sans-serif';
    ctx.fillStyle = '#f5e6c8';
    ctx.textAlign = 'center';
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 400 + i * 30));
    ctx.textAlign = 'left';
  }

  function drawCaught(world, time, mouse) {
    ctx.fillStyle = 'rgba(40, 4, 4, 0.78)';
    ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a4d';
    ctx.font = 'bold 68px Trebuchet MS, sans-serif';
    ctx.fillText('CAUGHT!', VIEW_W / 2, 250);
    ctx.fillStyle = '#f5e6c8';
    ctx.font = '20px Trebuchet MS, sans-serif';
    ctx.fillText('The farmer got you. Tomorrow, Thanksgiving dinner awaits…', VIEW_W / 2, 292);
    ctx.fillText('unless you run again — faster this time.', VIEW_W / 2, 320);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.fillText('— THE OVEN AND THE CARVING KNIFE WERE WAITING TOO —', VIEW_W / 2, 352);
    drawStats(world);
    const btn = { x: VIEW_W / 2 - 130, y: 566, w: 260, h: 56 };
    const hover = mouse.x >= btn.x && mouse.x <= btn.x + btn.w && mouse.y >= btn.y && mouse.y <= btn.y + btn.h;
    ui.restartButton = drawButton('↻  RUN AGAIN  (R)', btn.x, btn.y, btn.w, btn.h, hover);
    ctx.textAlign = 'left';
  }

  function drawEscaped(world, time, mouse) {
    ctx.fillStyle = 'rgba(10, 32, 8, 0.78)';
    ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7ed957';
    ctx.font = 'bold 68px Trebuchet MS, sans-serif';
    ctx.fillText('ESCAPED!', VIEW_W / 2, 250);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 26px Trebuchet MS, sans-serif';
    ctx.fillText('You made it to the forest — no Thanksgiving dinner this year!', VIEW_W / 2, 296);
    ctx.fillStyle = '#f5e6c8';
    ctx.font = '20px Trebuchet MS, sans-serif';
    ctx.fillText('Three levels. One farmer. One very fast dog. Zero dinners.', VIEW_W / 2, 330);
    drawStats(world);
    const btn = { x: VIEW_W / 2 - 130, y: 566, w: 260, h: 56 };
    const hover = mouse.x >= btn.x && mouse.x <= btn.x + btn.w && mouse.y >= btn.y && mouse.y <= btn.y + btn.h;
    ui.restartButton = drawButton('↻  PLAY AGAIN  (R)', btn.x, btn.y, btn.w, btn.h, hover);
    ctx.textAlign = 'left';
  }

  function draw(world, screen, time, mouse, best, muted) {
    ui.startButton = null;
    ui.restartButton = null;
    const theme = world.level.theme;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#141021';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (let y = 0; y < MAZE_ROWS; y += 1) {
      for (let x = 0; x < MAZE_COLS; x += 1) {
        if (world.grid[y][x] === 0) drawFloorTile(x, y, theme, time);
      }
    }
    // Tall-corn hideouts under the actors.
    for (const key of world.tallCorn) {
      const [x, y] = key.split(',').map(Number);
      drawTallCorn(x, y, time, false);
    }
    for (const cob of world.corn) {
      if (!cob.taken) drawCornCob(cob, time);
    }
    for (const o of world.ovens) drawOven(o, time);
    for (const t of world.torches) drawTorch(t, time);
    for (let y = 0; y < MAZE_ROWS; y += 1) {
      for (let x = 0; x < MAZE_COLS; x += 1) {
        if (world.grid[y][x] !== 0) {
          if (theme === 'kitchen') drawKitchenWall(x, y);
          else drawCornWall(x, y, time);
        }
      }
    }
    drawGate(world, time);
    // Reviser: a soft warm halo under the turkey, so the hero never
    // sinks into the dark maze — the eye should find the turkey first,
    // even on a shrunk contact sheet.
    const halo = ctx.createRadialGradient(world.player.x, world.player.y, 4, world.player.x, world.player.y, 52);
    halo.addColorStop(0, 'rgba(255, 214, 120, 0.30)');
    halo.addColorStop(0.6, 'rgba(255, 190, 90, 0.12)');
    halo.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(world.player.x, world.player.y, 52, 0, Math.PI * 2);
    ctx.fill();
    // Actors, back to front by row.
    const actors = [
      { y: world.dog.y, draw: () => drawDog(world.dog, time) },
      { y: world.farmer.y, draw: () => drawFarmer(world.farmer, time) },
      { y: world.player.y, draw: () => drawTurkey(world.player, time, world.hiddenNow) },
    ];
    actors.sort((a, b) => a.y - b.y);
    for (const actor of actors) actor.draw();
    // Knives glide above the floor.
    for (let i = 0; i < world.knives.length; i += 1) {
      const knife = world.knives[i];
      let pos;
      if (knife.run.axis === 'x') pos = { x: knife.pos * TILE + TILE / 2, y: HUD_H + knife.run.fixed * TILE + TILE / 2 };
      else pos = { x: knife.run.fixed * TILE + TILE / 2, y: HUD_H + knife.pos * TILE + TILE / 2 };
      drawKnife(pos, knife, time);
    }
    // Tall corn in front of a hidden turkey.
    if (world.hiddenNow) {
      const tx = Math.floor(world.player.x / TILE);
      const ty = Math.floor((world.player.y - HUD_H) / TILE);
      if (world.tallCorn.has(`${tx},${ty}`)) drawTallCorn(tx, ty, time, true);
    }
    drawParticles();
    applyNightLight(world, time);
    if (world.spotFlash > 0) {
      ctx.fillStyle = `rgba(255, 60, 40, ${Math.min(0.35, world.spotFlash * 0.5)})`;
      ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
    }
    drawHud(world, screen, muted);
    if (world.bannerTime > 0 && world.banner) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7ed957';
      ctx.font = 'bold 34px Trebuchet MS, sans-serif';
      ctx.globalAlpha = Math.min(1, world.bannerTime);
      ctx.fillText(world.banner, VIEW_W / 2, HUD_H + 120);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
    if (screen === SCREEN_TITLE) drawTitle(world, time, mouse, best);
    else if (screen === SCREEN_CAUGHT) drawCaught(world, time, mouse);
    else if (screen === SCREEN_ESCAPED) drawEscaped(world, time, mouse);
    else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8, 6, 18, 0.7)';
      ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'bold 44px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW_W / 2, 360);
      ctx.font = '19px Trebuchet MS, sans-serif';
      ctx.fillText('Press P to keep running', VIEW_W / 2, 400);
      ctx.textAlign = 'left';
    }
  }

  return { draw, burst, updateParticles, ui };
}

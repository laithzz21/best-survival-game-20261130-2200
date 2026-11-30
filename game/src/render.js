// Everything the eye sees: sky, sun and moon, hills, the vale floor, trees and rocks, the
// survivor and the wolves, firelight, and the HUD — health and hunger, the day clock, the
// inventory, and the hints. The playfield is a fixed 1280x720 logical area scaled to the window.
import { FIELD, FONT, PALETTE, PLAYER, WIN_DAY, WOLF, WORLD_WIDTH } from './config.js';
import { groundYAt, isNight, phaseName } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** Sky stops through one day: [timeOfDay, top, bottom]. */
const SKY = [
  [0.0, '#f7b267', '#ffd9a0'],
  [0.12, '#6fb7ef', '#cfeefb'],
  [0.45, '#7ec8f7', '#dff3fd'],
  [0.52, '#ff9a5c', '#ffd9a0'],
  [0.6, '#141a33', '#2c3a5e'],
  [0.95, '#1a1430', '#3a2a4d'],
  [1.0, '#f7b267', '#ffd9a0'],
];

function hexRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * t)}, ${Math.round(ca[1] + (cb[1] - ca[1]) * t)}, ${Math.round(ca[2] + (cb[2] - ca[2]) * t)})`;
}

function skyAt(t) {
  for (let i = 0; i < SKY.length - 1; i += 1) {
    const [t0, top0, bot0] = SKY[i];
    const [t1, top1, bot1] = SKY[i + 1];
    if (t >= t0 && t <= t1) {
      const k = (t - t0) / Math.max(0.0001, t1 - t0);
      return { top: mix(top0, top1, k), bottom: mix(bot0, bot1, k) };
    }
  }
  return { top: SKY[0][1], bottom: SKY[0][2] };
}

/** 0 in full daylight, 1 in the dead of night. */
function darkness(world) {
  const t = world.timeOfDay;
  if (t < 0.5) return 0;
  if (t < 0.58) return (t - 0.5) / 0.08;
  if (t < 0.9) return 1;
  return 1 - (t - 0.9) / 0.05;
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

function bar(ctx, x, y, w, h, frac, fill, back) {
  roundRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = back;
  ctx.fill();
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, Math.max(8, (w - 4) * frac), h - 4, 4);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 6);
  ctx.stroke();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = FIELD.width;
    canvas.height = FIELD.height;
    canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  }
  fit();
  window.addEventListener('resize', fit);

  function drawSky(world) {
    const sky = skyAt(world.timeOfDay);
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, sky.top);
    grad.addColorStop(0.75, sky.bottom);
    grad.addColorStop(1, sky.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Sun by day, moon by night, along their arcs.
    const t = world.timeOfDay;
    if (t < 0.55) {
      const k = t / 0.55;
      const sx = 120 + k * 1040;
      const sy = 430 - Math.sin(k * Math.PI) * 330;
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(sx, sy, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
      ctx.beginPath();
      ctx.arc(sx, sy, 52, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t >= 0.5) {
      const k = Math.min(1, (t - 0.5) / 0.45);
      const mx = 1160 - k * 1040;
      const my = 400 - Math.sin(k * Math.PI) * 300;
      ctx.fillStyle = '#e8e4d2';
      ctx.beginPath();
      ctx.arc(mx, my, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c9c4ae';
      ctx.beginPath();
      ctx.arc(mx - 8, my - 5, 6, 0, Math.PI * 2);
      ctx.arc(mx + 7, my + 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stars fade in with the dark.
    const night = darkness(world);
    if (night > 0.05) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * night})`;
      for (let i = 0; i < 70; i += 1) {
        const sx = (i * 173 + 41) % FIELD.width;
        const sy = ((i * 97 + 13) % 300) + 10;
        const s = 1 + (i % 3) * 0.6;
        ctx.fillRect(sx, sy, s, s);
      }
    }
    // Slow clouds, dimmed at night.
    ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * (1 - night * 0.7)})`;
    for (let i = 0; i < 5; i += 1) {
      const cx = ((i * 340 + world.time * 12) % (FIELD.width + 260)) - 130;
      const cy = 60 + i * 34;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34, cy + 6, 44, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHills(world) {
    const cam = world.cameraX;
    // Far ridge, slow parallax.
    ctx.fillStyle = '#5d7a52';
    ctx.beginPath();
    ctx.moveTo(0, 560);
    for (let sx = 0; sx <= FIELD.width; sx += 16) {
      const wx = sx + cam * 0.35;
      ctx.lineTo(sx, 470 + 34 * Math.sin(wx * 0.0021 + 0.8));
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.lineTo(0, FIELD.height);
    ctx.closePath();
    ctx.fill();
    // Distant pines on the ridge.
    ctx.fillStyle = '#48603f';
    for (let i = 0; i < 26; i += 1) {
      const wx = i * 137 + 60;
      const sx = wx - cam * 0.35;
      if (sx < -40 || sx > FIELD.width + 40) continue;
      const y = 470 + 34 * Math.sin(wx * 0.0021 + 0.8);
      ctx.beginPath();
      ctx.moveTo(sx, y - 52);
      ctx.lineTo(sx - 13, y);
      ctx.lineTo(sx + 13, y);
      ctx.closePath();
      ctx.fill();
    }
    // Near ridge.
    ctx.fillStyle = '#47663f';
    ctx.beginPath();
    ctx.moveTo(0, 600);
    for (let sx = 0; sx <= FIELD.width; sx += 16) {
      const wx = sx + cam * 0.6;
      ctx.lineTo(sx, 540 + 22 * Math.sin(wx * 0.003 + 2.2));
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.lineTo(0, FIELD.height);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround(world) {
    const cam = world.cameraX;
    const startX = Math.max(0, Math.floor(cam) - 40);
    const endX = Math.min(WORLD_WIDTH, cam + FIELD.width + 40);
    ctx.beginPath();
    ctx.moveTo(startX - cam, FIELD.height);
    for (let wx = startX; wx <= endX; wx += 16) {
      ctx.lineTo(wx - cam, groundYAt(wx));
    }
    ctx.lineTo(endX - cam, FIELD.height);
    ctx.closePath();
    ctx.fillStyle = '#6b4a2f';
    ctx.fill();
    // Grass on top of the dirt.
    ctx.beginPath();
    for (let wx = startX; wx <= endX; wx += 16) {
      const y = groundYAt(wx);
      if (wx === startX) ctx.moveTo(wx - cam, y);
      else ctx.lineTo(wx - cam, y);
    }
    for (let wx = endX; wx >= startX; wx -= 16) {
      ctx.lineTo(wx - cam, groundYAt(wx) + 12);
    }
    ctx.closePath();
    ctx.fillStyle = '#4d7a35';
    ctx.fill();
    // Grass tufts.
    ctx.strokeStyle = '#5d8a3c';
    ctx.lineWidth = 2;
    for (let i = 0; i < 40; i += 1) {
      const wx = Math.floor(cam / 90) * 90 + i * 37;
      if (wx < cam - 20 || wx > cam + FIELD.width + 20) continue;
      const y = groundYAt(wx);
      ctx.beginPath();
      ctx.moveTo(wx - cam, y);
      ctx.lineTo(wx - cam - 4, y - 9);
      ctx.moveTo(wx - cam, y);
      ctx.lineTo(wx - cam + 4, y - 10);
      ctx.stroke();
    }
  }

  function drawTree(tree, time) {
    const sway = Math.sin(time * 0.9 + tree.sway) * 3;
    const s = tree.size;
    ctx.save();
    ctx.translate(tree.x, tree.y);
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(-7 * s, -64 * s, 14 * s, 64 * s);
    ctx.fillStyle = '#2f6b34';
    for (let layer = 0; layer < 3; layer += 1) {
      const w = (58 - layer * 14) * s;
      const y0 = -58 * s - layer * 34 * s;
      ctx.beginPath();
      ctx.moveTo(sway * (layer + 1) * 0.4, y0 - 44 * s);
      ctx.lineTo(-w / 2, y0);
      ctx.lineTo(w / 2, y0);
      ctx.closePath();
      ctx.fill();
    }
    if (tree.hp <= 0) {
      // A felled tree leaves its stump.
      ctx.fillStyle = '#8a6a45';
      ctx.fillRect(-11 * s, -12 * s, 22 * s, 12 * s);
      ctx.fillStyle = '#c9a06a';
      ctx.beginPath();
      ctx.ellipse(0, -12 * s, 11 * s, 4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (tree.hp < tree.maxHp) {
      // Chop marks where the axe has bitten.
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6 * s, -26 * s);
      ctx.lineTo(4 * s, -18 * s);
      ctx.moveTo(5 * s, -28 * s);
      ctx.lineTo(-3 * s, -16 * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRock(rock) {
    const s = rock.size;
    ctx.fillStyle = rock.hp <= 0 ? '#7d838a' : '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(-26 * s, 0);
    ctx.lineTo(-18 * s, -26 * s);
    ctx.lineTo(6 * s, -32 * s);
    ctx.lineTo(26 * s, -10 * s);
    ctx.lineTo(20 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c3c9d1';
    ctx.beginPath();
    ctx.moveTo(-18 * s, -26 * s);
    ctx.lineTo(6 * s, -32 * s);
    ctx.lineTo(2 * s, -12 * s);
    ctx.lineTo(-12 * s, -12 * s);
    ctx.closePath();
    ctx.fill();
    if (rock.hp < rock.maxHp && rock.hp > 0) {
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6 * s, -28 * s);
      ctx.lineTo(8 * s, -8 * s);
      ctx.stroke();
    }
  }

  function drawBush(bush) {
    const s = bush.size;
    ctx.fillStyle = '#3c7a2e';
    ctx.beginPath();
    ctx.arc(-12 * s, -12 * s, 16 * s, 0, Math.PI * 2);
    ctx.arc(10 * s, -16 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(2 * s, -6 * s, 16 * s, 0, Math.PI * 2);
    ctx.fill();
    if (bush.hp > 0) {
      ctx.fillStyle = '#d94f6a';
      for (const [bx, by] of [[-14, -18], [8, -24], [16, -10], [-2, -26], [0, -8]]) {
        ctx.beginPath();
        ctx.arc(bx * s, by * s, 4.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCampfire(fire) {
    const flick = 0.85 + Math.sin(fire.flame * 11) * 0.1 + Math.sin(fire.flame * 23) * 0.05;
    ctx.fillStyle = '#8a8f96';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 20, -4 + Math.sin(a) * 4, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-16, -6);
    ctx.lineTo(16, -12);
    ctx.moveTo(16, -6);
    ctx.lineTo(-16, -12);
    ctx.stroke();
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath();
    ctx.moveTo(0, -52 * flick);
    ctx.quadraticCurveTo(14 * flick, -22, 8, -8);
    ctx.quadraticCurveTo(0, -16, -8, -8);
    ctx.quadraticCurveTo(-14 * flick, -22, 0, -52 * flick);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(0, -34 * flick);
    ctx.quadraticCurveTo(8 * flick, -14, 4, -6);
    ctx.quadraticCurveTo(0, -10, -4, -6);
    ctx.quadraticCurveTo(-8 * flick, -14, 0, -34 * flick);
    ctx.fill();
  }

  function drawShelter(s) {
    // A lean-to: two upright posts, a sloped thatch roof, and a bedroll tucked underneath.
    ctx.strokeStyle = '#5d3d22';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-52, 0);
    ctx.lineTo(-52, -52);
    ctx.moveTo(38, 0);
    ctx.lineTo(38, -58);
    ctx.stroke();
    ctx.fillStyle = '#a87c3f';
    ctx.beginPath();
    ctx.moveTo(-62, -8);
    ctx.lineTo(30, -72);
    ctx.lineTo(52, -52);
    ctx.lineTo(-40, 0);
    ctx.closePath();
    ctx.fill();
    // Thatch strokes across the roof so it reads as a roof, not a plank.
    ctx.strokeStyle = '#7d5a2e';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const t = i / 3;
      const x0 = -58 + t * 82;
      const y0 = -12 - t * 56;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + 14, y0 - 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a6a45';
    ctx.beginPath();
    ctx.moveTo(-62, -8);
    ctx.lineTo(30, -72);
    ctx.lineTo(38, -66);
    ctx.lineTo(-54, -2);
    ctx.closePath();
    ctx.fill();
    // A bedroll tucked underneath.
    ctx.fillStyle = '#4a6b8a';
    roundRect(ctx, -40, -12, 40, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#d94f6a';
    ctx.fillRect(-40, -12, 9, 10);
  }

  function drawWolf(wolf, night) {
    const bob = Math.sin(wolf.walkPhase) * 2;
    ctx.save();
    ctx.translate(wolf.x, wolf.y);
    ctx.scale(wolf.facing, 1);
    ctx.fillStyle = '#6f757e';
    // Tail, body, head, ears, legs.
    ctx.beginPath();
    ctx.moveTo(-26, -34);
    ctx.quadraticCurveTo(-44, -44 + bob, -40, -26);
    ctx.quadraticCurveTo(-32, -30, -26, -28);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -32, 30, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(22, -52);
    ctx.lineTo(28, -64);
    ctx.lineTo(34, -50);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(28, -40, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(38, -42);
    ctx.lineTo(50, -38);
    ctx.lineTo(38, -32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = night ? '#ff3b30' : '#3a1d1d';
    ctx.beginPath();
    ctx.arc(30, -43, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a6068';
    const legSwing = Math.sin(wolf.walkPhase) * 5;
    ctx.fillRect(-20, -20, 7, 20 + legSwing * 0.3);
    ctx.fillRect(-6, -20, 7, 20 - legSwing * 0.3);
    ctx.fillRect(8, -20, 7, 20 + legSwing * 0.3);
    ctx.fillRect(20, -20, 7, 20 - legSwing * 0.3);
    ctx.restore();
    // Danger mark and a health bar once it has been hit.
    if (night) {
      ctx.fillStyle = '#ff3b30';
      ctx.font = 'bold 26px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('!', wolf.x, wolf.y - 78 + Math.sin(wolf.walkPhase * 0.5) * 3);
    }
    if (wolf.hp < WOLF.hp) {
      bar(ctx, wolf.x - 26, wolf.y - 72, 52, 7, wolf.hp / WOLF.hp, '#e5534b', '#3a1d1d');
    }
  }

  function drawPlayer(p, time) {
    const bob = p.vx !== 0 && p.onGround ? Math.abs(Math.sin(p.walkPhase)) * 3 : 0;
    const blink = p.hurt > 0 && Math.floor(time * 14) % 2 === 0;
    ctx.save();
    ctx.translate(p.x, p.y - bob);
    ctx.scale(p.facing, 1);
    if (blink) ctx.globalAlpha = 0.45;
    // Legs.
    const legSwing = p.vx !== 0 && p.onGround ? Math.sin(p.walkPhase) * 7 : 0;
    ctx.fillStyle = '#3a2e26';
    ctx.fillRect(-8, -20, 7, 20 + legSwing * 0.4);
    ctx.fillRect(2, -20, 7, 20 - legSwing * 0.4);
    // Cloak and hood.
    ctx.fillStyle = '#2e7d6b';
    ctx.beginPath();
    ctx.moveTo(-11, -52);
    ctx.quadraticCurveTo(-14, -22, -9, -18);
    ctx.lineTo(9, -18);
    ctx.quadraticCurveTo(14, -22, 11, -52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#256b5c';
    ctx.beginPath();
    ctx.arc(0, -52, 11, 0, Math.PI * 2);
    ctx.fill();
    // Face in the hood's shadow.
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath();
    ctx.arc(3, -51, 6, 0, Math.PI * 2);
    ctx.fill();
    // Backpack.
    ctx.fillStyle = '#8a6a45';
    roundRect(ctx, -17, -48, 9, 18, 3);
    ctx.fill();
    // The axe: at rest on the shoulder, mid-swing when attacking.
    ctx.save();
    ctx.translate(8, -40);
    if (p.swing > 0) {
      const k = 1 - p.swing / PLAYER.swingSeconds;
      ctx.rotate(-1.9 + k * 2.6);
    } else {
      ctx.rotate(0.5);
    }
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -26);
    ctx.stroke();
    ctx.fillStyle = '#c3c9d1';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(12, -20);
    ctx.lineTo(12, -12);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawWorld(world, screen) {
    const cam = world.cameraX;
    drawSky(world);
    drawHills(world);
    drawGround(world);
    ctx.save();
    ctx.translate(-cam, 0);
    for (const tree of world.trees) drawTree(tree, world.time);
    for (const rock of world.rocks) drawRock(rock);
    for (const bush of world.bushes) drawBush(bush);
    for (const s of world.shelters) {
      ctx.save();
      ctx.translate(s.x, s.y);
      drawShelter(s);
      ctx.restore();
    }
    for (const fire of world.campfires) {
      ctx.save();
      ctx.translate(fire.x, fire.y);
      drawCampfire(fire);
      ctx.restore();
    }
    for (const wolf of world.wolves) drawWolf(wolf, isNight(world));
    drawPlayer(world.player, world.time);
    // Particles and floating words.
    for (const pt of world.particles) {
      ctx.globalAlpha = Math.max(0, pt.life * 1.6);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'center';
    for (const f of world.floats) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Night falls over the vale; firelight pushes it back.
    const night = darkness(world);
    if (night > 0) {
      ctx.fillStyle = `rgba(10, 14, 40, ${0.42 * night})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      for (const fire of world.campfires) {
        const fx = fire.x - cam;
        const fy = fire.y - 30;
        const glow = ctx.createRadialGradient(fx, fy, 10, fx, fy, 210);
        glow.addColorStop(0, 'rgba(255, 170, 60, 0.5)');
        glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(fx - 210, fy - 210, 420, 420);
      }
      // Fireflies drift through the dark.
      ctx.fillStyle = 'rgba(190, 255, 120, 0.85)';
      for (let i = 0; i < 14; i += 1) {
        const fx = ((i * 211 + world.time * 22) % (FIELD.width + 80)) - 40;
        const fy = 420 + ((i * 67) % 140) + Math.sin(world.time * 1.7 + i) * 14;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(8, 10, 18, 0.45)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function drawHud(world, best) {
    const p = world.player;
    // Top-left: health and hunger.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 16, 14, 300, 74, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 16, 14, 300, 74, 10);
    ctx.stroke();
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('♥ HEALTH', 28, 34);
    bar(ctx, 110, 22, 190, 14, p.hp / PLAYER.maxHp, PALETTE.health, PALETTE.healthBack);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText(`${Math.ceil(p.hp)}`, 304 - 24, 34);
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('🍗 HUNGER', 28, 62);
    bar(ctx, 110, 50, 190, 14, p.hunger / PLAYER.maxHunger, PALETTE.hunger, PALETTE.hungerBack);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText(`${Math.ceil(p.hunger)}`, 304 - 24, 62);

    // Top-centre: the day clock.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 490, 14, 300, 56, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    roundRect(ctx, 490, 14, 300, 56, 10);
    ctx.stroke();
    const phase = phaseName(world);
    const icon = isNight(world) ? '☾' : '☀';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 26px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(icon, 522, 52);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 19px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(`DAY ${world.day} — ${phase}`, 546, 40);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px ' + FONT;
    const clock = Math.round(world.timeOfDay * 24) % 24;
    ctx.fillText(`Survive to dawn of day ${WIN_DAY}  •  ${String(clock).padStart(2, '0')}:00`, 546, 60);

    // Top-right: score.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 1000, 14, 264, 56, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    roundRect(ctx, 1000, 14, 264, 56, 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 17px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE  ${world.score}`, 1248, 38);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px ' + FONT;
    ctx.fillText(`BEST  ${best}   •   WOLVES  ${world.wolvesSlain}`, 1248, 58);

    // Bottom-left: the inventory.
    const slots = [
      ['🪵', 'WOOD', world.inv.wood, PALETTE.wood],
      ['🪨', 'STONE', world.inv.stone, PALETTE.stone],
      ['🫐', 'BERRIES', world.inv.berries, PALETTE.berry],
      ['🍖', 'MEAT', world.inv.meat, PALETTE.meat],
    ];
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 16, 626, 380, 78, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    roundRect(ctx, 16, 626, 380, 78, 10);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText('INVENTORY', 30, 646);
    slots.forEach(([icon, label, count], i) => {
      const x = 30 + i * 92;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, x, 652, 80, 40, 8);
      ctx.fill();
      ctx.font = '18px ' + FONT;
      ctx.fillText(icon, x + 8, 679);
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 16px ' + FONT;
      ctx.fillText(String(count), x + 36, 678);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '9px ' + FONT;
      ctx.fillText(label, x + 36, 688);
    });

    // Bottom-centre: what to do next.
    const target = world.player && nearestHintTarget(world);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 420, 660, 540, 34, 9);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '13px ' + FONT;
    ctx.textAlign = 'center';
    const hint = target
      ? `E — gather the ${target.kind}   •   Q — eat   •   1 campfire   •   2 shelter   •   SPACE swing`
      : 'A/D move  •  W jump  •  E gather  •  Q eat  •  1 campfire  •  2 shelter  •  SPACE swing';
    ctx.fillText(hint, 690, 682);

    // Wolves on the prowl: a warning strip.
    if (world.wolves.length > 0 && isNight(world)) {
      ctx.fillStyle = 'rgba(180, 30, 30, 0.85)';
      roundRect(ctx, 490, 82, 300, 32, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px ' + FONT;
      ctx.fillText(`⚠ ${world.wolves.length === 1 ? 'A WOLF IS HUNTING' : `${world.wolves.length} WOLVES ARE HUNTING`}`, 640, 104);
    }

    // Messages and banners.
    if (world.messageTime > 0) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = '15px ' + FONT;
      ctx.fillText(world.message, 640, 132);
    }
    if (world.bannerTime > 0) {
      ctx.fillStyle = 'rgba(16, 20, 28, 0.8)';
      roundRect(ctx, 340, 180, 600, 64, 12);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      roundRect(ctx, 340, 180, 600, 64, 12);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 26px ' + FONT;
      ctx.fillText(world.banner, 640, 221);
    }
  }

  function nearestHintTarget(world) {
    // Reuse the world's own gather search so the hint never lies.
    const p = world.player;
    let best = null;
    let bestD = PLAYER.gatherRange;
    for (const list of [world.trees, world.rocks, world.bushes]) {
      for (const r of list) {
        if (r.hp <= 0) continue;
        const d = Math.abs(r.x - p.x);
        if (d < bestD) { bestD = d; best = r; }
      }
    }
    return best;
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 58px ' + FONT;
    ctx.fillText(title, 640, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '19px ' + FONT;
    lines.forEach((line, i) => {
      ctx.fillText(line, 640, 300 + i * 32);
    });
  }

  return {
    draw(world, screen, best) {
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      drawWorld(world, screen);
      if (screen === SCREEN_TITLE) {
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.gold;
        ctx.font = 'bold 72px ' + FONT;
        ctx.fillText('EMBERFALL VALE', 640, 210);
        ctx.fillStyle = PALETTE.text;
        ctx.font = '22px ' + FONT;
        ctx.fillText('A lone traveler. Three days. One hungry night after another.', 640, 252);
        ctx.font = '17px ' + FONT;
        ctx.fillStyle = PALETTE.muted;
        ctx.fillText('Gather wood, stone and berries  •  Build a campfire and a shelter  •  Keep the wolves at bay', 640, 300);
        ctx.fillText('A / D move   •   W jump   •   E gather   •   Q eat   •   1 campfire   •   2 shelter   •   SPACE swing axe', 640, 332);
        ctx.fillStyle = PALETTE.text;
        ctx.font = 'bold 20px ' + FONT;
        ctx.fillText('Press SPACE or click to begin', 640, 400);
        if (best > 0) {
          ctx.fillStyle = PALETTE.gold;
          ctx.font = '17px ' + FONT;
          ctx.fillText(`Best score: ${best}`, 640, 436);
        }
        return;
      }
      drawHud(world, best);
      if (screen === SCREEN_PAUSED) {
        overlay('PAUSED', ['The vale waits for you.', 'Press P to carry on.'], PALETTE.text);
      } else if (screen === SCREEN_OVER) {
        overlay('THE VALE CLAIMS YOU', [
          `You lasted ${world.day - 1} day${world.day - 1 === 1 ? '' : 's'} and gathered ${world.gathered} things.`,
          `Score ${world.score}  •  Best ${best}`,
          'Press SPACE or click to try again.',
        ], '#e5534b');
      } else if (screen === SCREEN_WIN) {
        overlay('YOU SURVIVED THE VALE!', [
          `Three dawns, ${world.gathered} things gathered, ${world.wolvesSlain} wolves driven off.`,
          `Score ${world.score}  •  Best ${best}`,
          'Press SPACE or click to play again.',
        ], PALETTE.gold);
      }
    },
  };
}

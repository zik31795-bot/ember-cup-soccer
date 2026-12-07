// The crowd: coloured spectators packed into the stands around the pitch,
// bobbing and waving when a goal goes in, plus confetti that bursts over
// the goal that was just scored.

import { PITCH } from './config.js';
import { makeRng } from './random.js';

const CROWD_COLOURS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e5e7eb', '#a78bfa', '#fb923c'];
const CONFETTI_COLOURS = ['#f97316', '#0d9488', '#fbbf24', '#f8fafc', '#f472b6', '#34d399'];

/** Scatter spectators into the stands: bands left, right, top and bottom. */
export function createCrowd(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const fans = [];
  const bands = [
    { x0: 6, x1: PITCH.x - 10, y0: PITCH.y + 8, y1: PITCH.y + PITCH.h - 8, step: 11 },
    { x0: PITCH.x + PITCH.w + 10, x1: 1274, y0: PITCH.y + 8, y1: PITCH.y + PITCH.h - 8, step: 11 },
    { x0: PITCH.x + 8, x1: PITCH.x + PITCH.w - 8, y0: 78, y1: PITCH.y - 8, step: 12 },
    { x0: PITCH.x + 8, x1: PITCH.x + PITCH.w - 8, y0: PITCH.y + PITCH.h + 10, y1: 792, step: 12 },
  ];
  for (const band of bands) {
    for (let y = band.y0; y < band.y1; y += band.step) {
      for (let x = band.x0; x < band.x1; x += band.step) {
        if (rng() < 0.12) continue; // a few empty seats
        fans.push({
          x: x + (rng() * 2 - 1) * 3,
          y: y + (rng() * 2 - 1) * 3,
          colour: CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)],
          phase: rng() * Math.PI * 2,
          speed: 6 + rng() * 5,
        });
      }
    }
  }
  return { fans, cheer: 0, confetti: [] };
}

/** Cheer fades back to a murmur after a goal; confetti falls and fades. */
export function stepCrowd(crowd, dt) {
  crowd.cheer = Math.max(0, crowd.cheer - dt * 0.25);
  for (const piece of crowd.confetti) {
    piece.vy += 260 * dt;
    piece.vx *= 0.99;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.rot += piece.spin * dt;
    piece.life -= dt;
  }
  crowd.confetti = crowd.confetti.filter((p) => p.life > 0 && p.y < 820);
}

/** Burst confetti over the goal mouth at (x, y). */
export function spawnConfetti(crowd, x, y) {
  for (let i = 0; i < 160; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 260;
    crowd.confetti.push({
      x: x + (Math.random() * 2 - 1) * 50,
      y: y + (Math.random() * 2 - 1) * 30,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 160,
      rot: Math.random() * Math.PI,
      spin: (Math.random() * 2 - 1) * 9,
      size: 4 + Math.random() * 5,
      colour: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
      life: 2.2 + Math.random() * 1.2,
    });
  }
}

/** Draw the stands, the crowd (bobbing harder the louder the cheer) and confetti. */
export function drawCrowd(ctx, crowd, time) {
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 1280, 800);
  for (const fan of crowd.fans) {
    const bob = crowd.cheer > 0.05
      ? Math.abs(Math.sin(time * fan.speed + fan.phase)) * 7 * crowd.cheer
      : Math.sin(time * 1.4 + fan.phase) * 0.8;
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bob, 3.4, 0, Math.PI * 2);
    ctx.fill();
    if (crowd.cheer > 0.4) {
      // Waving arms when the crowd is on its feet.
      ctx.strokeStyle = fan.colour;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fan.x - 3, fan.y - bob - 1);
      ctx.lineTo(fan.x - 6, fan.y - bob - 8);
      ctx.moveTo(fan.x + 3, fan.y - bob - 1);
      ctx.lineTo(fan.x + 6, fan.y - bob - 8);
      ctx.stroke();
    }
  }
  for (const piece of crowd.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.globalAlpha = Math.min(1, piece.life);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

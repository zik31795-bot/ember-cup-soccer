// Pitch geometry and drawing: striped mowing, marked areas (touchlines,
// halfway line, centre circle and spot, penalty boxes, penalty spots,
// corner arcs), goals with nets, and floodlights at the corners.

import { GOAL_DEPTH, GOAL_HALF, PALETTE, PITCH } from './config.js';

/** Centre of the pitch in canvas pixels. */
export function pitchCentre() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
}

/** The goal line a team attacks: +1 right, -1 left. Returns line x and centre y. */
export function attackGoal(attack) {
  const c = pitchCentre();
  return { x: attack > 0 ? PITCH.x + PITCH.w : PITCH.x, y: c.y };
}

/** The goal line a team defends. */
export function defendGoal(attack) {
  return attackGoal(-attack);
}

/** Clamp a point inside the pitch (with a small margin for player radius). */
export function clampToPitch(x, y, margin) {
  return {
    x: Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, x)),
    y: Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, y)),
  };
}

/** True when a point is inside the goal mouth of the goal at line x. */
export function inGoalMouth(x, y, goalX) {
  const c = pitchCentre();
  return Math.abs(y - c.y) < GOAL_HALF;
}

/** Draw the striped grass and every painted marking. */
export function drawPitch(ctx) {
  const stripeW = PITCH.w / 12;
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.h);
  }

  ctx.strokeStyle = PALETTE.line;
  ctx.fillStyle = PALETTE.line;
  ctx.lineWidth = 3;

  // Touchlines and halfway line.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  const c = pitchCentre();
  ctx.beginPath();
  ctx.moveTo(c.x, PITCH.y);
  ctx.lineTo(c.x, PITCH.y + PITCH.h);
  ctx.stroke();
  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(c.x, c.y, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, penalty spots and corner arcs, both ends.
  for (const side of [-1, 1]) {
    const lineX = side < 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = -side; // boxes extend into the pitch
    const boxW = 150;
    const boxH = 330;
    const sixW = 62;
    const sixH = 190;
    ctx.strokeRect(
      side < 0 ? lineX : lineX - boxW,
      c.y - boxH / 2,
      boxW,
      boxH,
    );
    ctx.strokeRect(
      side < 0 ? lineX : lineX - sixW,
      c.y - sixH / 2,
      sixW,
      sixH,
    );
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(lineX + dir * 108, c.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc outside the box.
    ctx.beginPath();
    ctx.arc(lineX + dir * 108, c.y, 78, side < 0 ? -Math.PI / 3.1 : Math.PI - Math.PI / 3.1, side < 0 ? Math.PI / 3.1 : Math.PI + Math.PI / 3.1);
    ctx.stroke();
  }

  // Corner arcs: a quarter circle inside the pitch at each corner.
  const cornerAngles = [
    [PITCH.x, PITCH.y, 0, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2, 0],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, (Math.PI * 3) / 2],
  ];
  for (const [cx, cy, a0, a1] of cornerAngles) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a1);
    ctx.stroke();
  }
}

/** Draw one goal: posts, crossbar shadow and a net behind the line. */
export function drawGoal(ctx, attack) {
  const goal = attackGoal(attack);
  const top = goal.y - GOAL_HALF;
  const out = attack > 0 ? GOAL_DEPTH : -GOAL_DEPTH;
  ctx.save();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  // Net: faint grid behind the goal line.
  ctx.strokeStyle = PALETTE.net;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i += 1) {
    const y = top + (i * GOAL_HALF * 2) / 6;
    ctx.beginPath();
    ctx.moveTo(goal.x, y);
    ctx.lineTo(goal.x + out, y);
    ctx.stroke();
  }
  for (let i = 0; i <= 3; i += 1) {
    const x = goal.x + (out * i) / 3;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + GOAL_HALF * 2);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(goal.x, top);
  ctx.lineTo(goal.x, top + GOAL_HALF * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(goal.x, top);
  ctx.lineTo(goal.x + out, top);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(goal.x, top + GOAL_HALF * 2);
  ctx.lineTo(goal.x + out, top + GOAL_HALF * 2);
  ctx.stroke();
  ctx.restore();
}

/** Draw the four corner floodlight poles with a soft glow. */
export function drawFloodlights(ctx, time) {
  const corners = [
    [PITCH.x - 26, PITCH.y - 26],
    [PITCH.x + PITCH.w + 26, PITCH.y - 26],
    [PITCH.x - 26, PITCH.y + PITCH.h + 26],
    [PITCH.x + PITCH.w + 26, PITCH.y + PITCH.h + 26],
  ];
  for (const [x, y] of corners) {
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 46);
    glow.addColorStop(0, 'rgba(255,244,180,0.85)');
    glow.addColorStop(1, 'rgba(255,244,180,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(x - 9, y - 6, 18, 12);
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(x - 2, y + 6, 4, 18);
  }
}

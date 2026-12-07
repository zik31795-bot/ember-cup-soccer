// The ball: position, height (z) for rising shots, velocity, friction,
// gravity, bounces off the pitch boundary except through a goal mouth,
// and the goal test itself.

import { BALL_FRICTION, BALL_GRAVITY, BALL_R, GOAL_HALF, PITCH } from './config.js';
import { inGoalMouth, pitchCentre } from './pitch.js';

export function createBall() {
  const c = pitchCentre();
  return { x: c.x, y: c.y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, receiver: null, lastTouch: null };
}

/**
 * Kick the ball from (x, y) toward (tx, ty) at `speed`, with an optional
 * lift (vz) so a shot rises. The ball becomes free.
 */
export function kickBall(ball, tx, ty, speed, lift) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = lift || 0;
  ball.owner = null;
}

/** Glue the ball to its owner's feet, a touch ahead of their facing. */
export function carryBall(ball, owner) {
  ball.x = owner.x + owner.faceX * 16;
  ball.y = owner.y + owner.faceY * 16;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}

/**
 * Step a free ball: friction, gravity, ground bounce, and the boundary.
 * Returns 'home' or 'away' when the ball crosses a goal line inside the
 * mouth (the team that scored), otherwise null.
 */
export function stepBall(ball, dt) {
  if (ball.owner) return null;
  const decay = Math.max(0, 1 - BALL_FRICTION * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL_GRAVITY * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const c = pitchCentre();
  // Top and bottom touchlines: bounce back in.
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.6;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.6;
  }
  // Goal lines: through the mouth is a goal, anywhere else bounces back.
  if (ball.x < PITCH.x + BALL_R) {
    if (inGoalMouth(ball.x, ball.y, PITCH.x) && ball.vx < 0) return 'away';
    ball.x = PITCH.x + BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.6;
  }
  if (ball.x > PITCH.x + PITCH.w - BALL_R) {
    if (inGoalMouth(ball.x, ball.y, PITCH.x + PITCH.w) && ball.vx > 0) return 'home';
    ball.x = PITCH.x + PITCH.w - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.6;
  }
  // A slow ball near the ground can be trapped by nobody; stop dead.
  if (Math.hypot(ball.vx, ball.vy) < 6 && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
  }
  return null;
}

/** True when the ball is on the ground and moving slowly enough to trap. */
export function ballIsTrappable(ball) {
  return ball.z < 14 && Math.hypot(ball.vx, ball.vy) < 420;
}

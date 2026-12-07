// Players: creation, movement, stamina, passing, shooting, tackling and
// the AI — pressing, marking, making runs, and a goalkeeper that tracks the
// ball and dives at shots. The human plays the Foxes; the Rovers are AI,
// and the Foxes' off-ball teammates run the same AI.

import {
  BALL_R,
  DRIBBLE_FACTOR,
  FORMATION,
  GOAL_HALF,
  MATCH_SECONDS,
  PASS_SPEED,
  PITCH,
  PLAYER_R,
  SHOT_SPEED,
  SPRINT_DRAIN,
  SPRINT_SPEED,
  STAMINA_MAX,
  STAMINA_REGEN,
  TEAMS,
  WALK_SPEED,
} from './config.js';
import { ballIsTrappable, carryBall, kickBall } from './ball.js';
import { attackGoal, clampToPitch, defendGoal, pitchCentre } from './pitch.js';
import { jitter } from './random.js';

const AI_THINK_EVERY = 0.15; // seconds between AI decisions
const TACKLE_RANGE = 26;
const TACKLE_COOLDOWN = 0.9;
const TRAP_RANGE = 24;

/** Build both teams: 5 a side, goalkeeper + 2 defenders + midfielder + forward. */
export function createPlayers(rng) {
  const players = [];
  for (const side of ['home', 'away']) {
    const team = TEAMS[side];
    FORMATION.forEach((slot, i) => {
      const fx = side === 'home' ? slot.x : 1 - slot.x;
      const fy = slot.y;
      players.push({
        id: `${side}-${i}`,
        team: side,
        role: slot.role,
        number: i + 1,
        homeX: PITCH.x + fx * PITCH.w,
        homeY: PITCH.y + fy * PITCH.h,
        x: PITCH.x + fx * PITCH.w + jitter(rng, 8),
        y: PITCH.y + fy * PITCH.h + jitter(rng, 8),
        vx: 0,
        vy: 0,
        faceX: team.attack,
        faceY: 0,
        stamina: STAMINA_MAX,
        sprinting: false,
        controlled: false,
        moveTarget: null,
        aiTarget: null,
        aiThink: rng() * AI_THINK_EVERY,
        tackleCooldown: 0,
        kickCooldown: 0,
      });
    });
  }
  return players;
}

export function teamPlayers(players, team) {
  return players.filter((p) => p.team === team);
}

export function nearestPlayer(players, x, y, team) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (team && p.team !== team) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** The human controls the Fox nearest the ball (re-picked when possession changes). */
export function pickControlled(players, ball) {
  const foxes = teamPlayers(players, 'home');
  const anchor = ball.owner && ball.owner.team === 'away' ? ball.owner : ball;
  let best = foxes[0];
  let bestDist = Infinity;
  for (const p of foxes) {
    const d = Math.hypot(p.x - anchor.x, p.y - anchor.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  for (const p of foxes) p.controlled = p === best;
  return best;
}

/** Move a player toward (tx, ty) at up to `speed`, with smooth accel. */
export function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const want = Math.min(speed, dist * 6);
  const txv = (dx / dist) * want;
  const tyv = (dy / dist) * want;
  player.vx += (txv - player.vx) * Math.min(1, dt * 10);
  player.vy += (tyv - player.vy) * Math.min(1, dt * 10);
  player.faceX = dx / dist;
  player.faceY = dy / dist;
}

/** Sprint costs stamina; walking or standing still recovers it. */
export function stepStamina(player, dt) {
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - SPRINT_DRAIN * dt);
  } else {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt);
  }
}

/** Speed available to a player right now (tired legs are slower). */
export function playerSpeed(player, sprinting) {
  const base = sprinting && player.stamina > 1 ? SPRINT_SPEED : WALK_SPEED;
  const tired = 0.72 + (0.28 * player.stamina) / STAMINA_MAX;
  return base * tired;
}

/**
 * Pass from the carrier to `target`: the ball travels with visible pace and
 * the receiver is marked so the AI (and the control switch) expect it.
 */
export function passBall(world, carrier, target) {
  const { ball } = world;
  if (!target || target === carrier) return false;
  kickBall(ball, target.x + target.vx * 0.25, target.y + target.vy * 0.25, PASS_SPEED, 40);
  ball.receiver = target;
  ball.lastTouch = carrier;
  world.match.stats.passes[carrier.team] += 1;
  world.sfx.kick();
  return true;
}

/** Pick the best pass target: open, forward, and roughly where the player aims. */
export function choosePassTarget(world, carrier, aimX, aimY) {
  const mates = teamPlayers(world.players, carrier.team).filter((p) => p !== carrier);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    // How well the mate lines up with the aim direction.
    const aimLen = Math.hypot(aimX, aimY) || 1;
    const align = (dx * aimX + dy * aimY) / (dist * aimLen);
    // How open the mate is: nearest opponent distance.
    let nearestOpp = Infinity;
    for (const opp of teamPlayers(world.players, carrier.team === 'home' ? 'away' : 'home')) {
      nearestOpp = Math.min(nearestOpp, Math.hypot(opp.x - mate.x, opp.y - mate.y));
    }
    // Prefer forward progress toward the goal the carrier attacks.
    const goal = attackGoal(TEAMS[carrier.team].attack);
    const forward = carrier.team === 'home'
      ? (mate.x - carrier.x) / PITCH.w
      : (carrier.x - mate.x) / PITCH.w;
    const score = align * 2 + Math.min(nearestOpp, 200) / 100 + forward * 1.2 - dist / 600;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Shoot at the goal the carrier attacks, picking a corner with spread. */
export function shootBall(world, carrier) {
  const { ball, rng } = world;
  const goal = attackGoal(TEAMS[carrier.team].attack);
  const c = pitchCentre();
  const corner = rng() < 0.5 ? -1 : 1;
  const aimY = c.y + corner * (GOAL_HALF - 18) + (rng() * 2 - 1) * 14;
  const aimX = goal.x + TEAMS[carrier.team].attack * 30;
  kickBall(ball, aimX, aimY, SHOT_SPEED + rng() * 60, 170 + rng() * 140);
  ball.receiver = null;
  ball.lastTouch = carrier;
  world.match.stats.shots[carrier.team] += 1;
  world.sfx.shoot();
}

/** A defender close to the carrier can win the ball with a tackle. */
export function tryTackle(world, defender, dt) {
  const { ball } = world;
  if (!ball.owner || ball.owner.team === defender.team) return;
  if (defender.tackleCooldown > 0) return;
  const d = Math.hypot(defender.x - ball.owner.x, defender.y - ball.owner.y);
  if (d > TACKLE_RANGE) return;
  defender.tackleCooldown = TACKLE_COOLDOWN;
  // A standing tackle usually wins it; a sprinting one sometimes fouls through.
  if (world.rng() < 0.62) {
    ball.owner = defender;
    ball.receiver = null;
    ball.lastTouch = defender;
    carryBall(ball, defender);
    world.match.stats.tackles[defender.team] += 1;
    world.sfx.tackle();
    pickControlled(world.players, ball);
  }
}

/** Give the ball to a player standing on it (trap a loose or passed ball). */
export function tryTrapBall(world, player) {
  const { ball } = world;
  if (ball.owner || !ballIsTrappable(ball)) return false;
  if (Math.hypot(player.x - ball.x, player.y - ball.y) > TRAP_RANGE) return false;
  // While the ball is still travelling, only the intended receiver may take
  // it; once it has slowed to a stop, anyone standing on it traps it, so a
  // pass that falls short never leaves a dead ball nobody can pick up.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (ball.receiver && ball.receiver !== player && ballSpeed > 120) return false;
  ball.owner = player;
  ball.receiver = null;
  ball.lastTouch = player;
  carryBall(ball, player);
  pickControlled(world.players, ball);
  return true;
}

/** Where an off-ball AI player should stand: formation, shifted toward the ball. */
function supportSpot(player, world) {
  const { ball } = world;
  const attack = TEAMS[player.team].attack;
  const shift = (ball.x - pitchCentre().x) * 0.32;
  let x = player.homeX + shift * attack * 0.4 + (ball.x - player.homeX) * 0.12;
  let y = player.homeY + (ball.y - player.homeY) * 0.3;
  // A forward makes a run in behind when their team has the ball.
  if (player.role === 'FW' && ball.owner && ball.owner.team === player.team) {
    x += attack * 90;
    y += (ball.y - y) * 0.2;
  }
  // Fall goal-side when the other team has it.
  if (ball.owner && ball.owner.team !== player.team) {
    const goal = defendGoal(attack);
    x = player.homeX + (goal.x - player.homeX) * 0.18;
  }
  return clampToPitch(x, y, PLAYER_R + 4);
}

/** Goalkeeper positioning: on the line tracking the ball, rushing a close ball. */
function keeperSpot(player, world) {
  const { ball } = world;
  const goal = defendGoal(TEAMS[player.team].attack);
  const c = pitchCentre();
  const rush = Math.hypot(ball.x - goal.x, ball.y - c.y) < 170 ? 46 : 14;
  const y = c.y + Math.max(-GOAL_HALF + 6, Math.min(GOAL_HALF - 6, (ball.y - c.y) * 0.55));
  // Stand just inside the defended line: home defends the left line.
  const x = goal.x + (TEAMS[player.team].attack > 0 ? rush : -rush);
  return { x, y };
}

/** One AI decision for a player: set aiTarget and whether they shoot/pass. */
function aiDecide(world, player) {
  const { ball, rng } = world;
  const attack = TEAMS[player.team].attack;
  const goal = attackGoal(attack);
  const distToGoal = Math.hypot(player.x - goal.x, player.y - goal.y);

  if (player.role === 'GK') {
    player.aiTarget = keeperSpot(player, world);
    return;
  }
  // I have the ball: dribble at goal, shoot in range, pass when pressed.
  if (ball.owner === player) {
    const nearestOpp = nearestPlayer(world.players, player.x, player.y, player.team === 'home' ? 'away' : 'home');
    const oppDist = nearestOpp ? Math.hypot(nearestOpp.x - player.x, nearestOpp.y - player.y) : 999;
    if (distToGoal < 300 && rng() < 0.5) {
      shootBall(world, player);
      return;
    }
    if (oppDist < 46 && rng() < 0.55) {
      const target = choosePassTarget(world, player, goal.x - player.x, goal.y - player.y);
      if (target) passBall(world, player, target);
      return;
    }
    player.aiTarget = { x: goal.x - attack * 60, y: pitchCentre().y + (player.y - pitchCentre().y) * 0.4 };
    return;
  }
  // My team has the ball: make a run into space.
  if (ball.owner && ball.owner.team === player.team) {
    player.aiTarget = supportSpot(player, world);
    return;
  }
  // Loose ball: the nearest of my team chases it.
  if (!ball.owner) {
    const nearestMate = nearestPlayer(teamPlayers(world.players, player.team), ball.x, ball.y);
    player.aiTarget = nearestMate === player ? { x: ball.x, y: ball.y } : supportSpot(player, world);
    return;
  }
  // They have the ball: the two nearest press, the rest fall back.
  const mates = teamPlayers(world.players, player.team)
    .filter((p) => p.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  const pressing = mates.slice(0, 2).includes(player);
  player.aiTarget = pressing
    ? { x: ball.owner.x, y: ball.owner.y }
    : supportSpot(player, world);
}

/** Step every player for dt: human input, AI, stamina, tackling, trapping. */
export function stepPlayers(world, dt) {
  const { ball, input, players } = world;
  const controlled = players.find((p) => p.controlled);

  for (const player of players) {
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
    player.kickCooldown = Math.max(0, player.kickCooldown - dt);
    const carrying = ball.owner === player;

    if (player.controlled && controlled === player) {
      // Human: WASD/arrows or a clicked move target.
      let mx = input.move.x;
      let my = input.move.y;
      if (player.moveTarget) {
        const dx = player.moveTarget.x - player.x;
        const dy = player.moveTarget.y - player.y;
        const d = Math.hypot(dx, dy);
        if (d < 10) player.moveTarget = null;
        else {
          mx = dx / d;
          my = dy / d;
        }
      }
      const moving = Math.hypot(mx, my) > 0.1;
      player.sprinting = input.sprint && moving && player.stamina > 1;
      const speed = playerSpeed(player, player.sprinting) * (carrying ? DRIBBLE_FACTOR : 1);
      if (moving) {
        const len = Math.hypot(mx, my) || 1;
        player.vx += ((mx / len) * speed - player.vx) * Math.min(1, dt * 12);
        player.vy += ((my / len) * speed - player.vy) * Math.min(1, dt * 12);
        player.faceX = mx / len;
        player.faceY = my / len;
      } else {
        player.vx *= 0.82;
        player.vy *= 0.82;
      }
      // Human pass / shoot on a fresh key press.
      if (carrying && player.kickCooldown <= 0) {
        if (input.passPressed) {
          const target = input.passTarget || choosePassTarget(world, player, player.faceX, player.faceY);
          if (target && passBall(world, player, target)) player.kickCooldown = 0.35;
        } else if (input.shootPressed) {
          shootBall(world, player);
          player.kickCooldown = 0.5;
        }
      }
    } else {
      // AI: rethink on a timer, then run to the target.
      player.aiThink -= dt;
      if (player.aiThink <= 0) {
        player.aiThink = AI_THINK_EVERY;
        aiDecide(world, player);
      }
      const target = player.aiTarget || supportSpot(player, world);
      const chasing = !ball.owner || (ball.owner && ball.owner.team !== player.team);
      player.sprinting = chasing && Math.hypot(target.x - player.x, target.y - player.y) > 160 && player.stamina > 20;
      const speed = playerSpeed(player, player.sprinting) * (carrying ? DRIBBLE_FACTOR : 1);
      moveToward(player, target.x, target.y, speed, dt);
    }

    stepStamina(player, dt);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    const clamped = clampToPitch(player.x, player.y, PLAYER_R + 2);
    player.x = clamped.x;
    player.y = clamped.y;

    tryTackle(world, player, dt);
    tryTrapBall(world, player);
  }

  if (ball.owner) carryBall(ball, ball.owner);
}

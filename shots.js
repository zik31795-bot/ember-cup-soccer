// Deterministic screenshot staging: ?shot=play|goal|end|shot&seed=1 sets the
// match up from the real rules (formation spots, seeded jitter, real ball
// physics state) so the same URL always renders the same frame.

import { GOAL_HALF, PITCH, SHOT_SPEED } from './config.js';
import { carryBall, kickBall } from './ball.js';
import { awardGoal, clockText, resetKickoff, startMatch } from './match.js';
import { pitchCentre } from './pitch.js';
import { pickControlled, teamPlayers } from './players.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { jitter } from './random.js';

/** Place a team on its formation spots with seeded jitter. */
function spreadTeam(world, team, attackShift) {
  const c = pitchCentre();
  for (const player of teamPlayers(world.players, team)) {
    player.x = player.homeX + attackShift + jitter(world.rng, 14);
    player.y = player.homeY + jitter(world.rng, 16);
    player.vx = 0;
    player.vy = 0;
    player.faceX = team === 'home' ? 1 : -1;
    player.faceY = 0;
  }
}

/** Put the ball at a player's feet and hand it to them. */
function giveBall(world, player) {
  world.ball.receiver = null;
  world.ball.owner = player;
  world.ball.lastTouch = player;
  carryBall(world.ball, player);
}

/**
 * Set the world to the named scene and return the screen to draw over it.
 * Unknown names stage the title screen.
 */
export function stageShot(name, world) {
  const { ball, rng } = world;
  const c = pitchCentre();
  // NOTE: startMatch() replaces world.match, so always read it fresh via
  // world.match below — never hold a destructured copy across that call.

  if (name === 'play') {
    // Mid-match, Foxes 1-0 up, 1:35 left: the Foxes midfielder carries the
    // ball through the centre with Rovers pressing and a forward running in.
    startMatch(world);
    world.match.score.home = 1;
    world.match.score.away = 0;
    world.match.timeLeft = 95;
    world.match.stats.shots.home = 5;
    world.match.stats.shots.away = 3;
    world.match.stats.passes.home = 18;
    world.match.stats.passes.away = 14;
    world.match.stats.tackles.home = 4;
    world.match.stats.tackles.away = 6;
    world.match.stats.possessionTicks.home = 1200;
    world.match.stats.possessionTicks.away = 900;
    spreadTeam(world, 'home', 60);
    spreadTeam(world, 'away', -40);
    const carrier = teamPlayers(world.players, 'home').find((p) => p.role === 'MF');
    carrier.x = c.x - 40;
    carrier.y = c.y + 30;
    giveBall(world, carrier);
    const forward = teamPlayers(world.players, 'home').find((p) => p.role === 'FW');
    forward.x = c.x + 260;
    forward.y = c.y - 90;
    const presser = teamPlayers(world.players, 'away').find((p) => p.role === 'MF');
    presser.x = carrier.x - 70;
    presser.y = carrier.y - 40;
    pickControlled(world.players, ball);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'goal') {
    // Just scored: Foxes 2-1, 0:48 left, GOAL! banner, confetti, crowd up.
    startMatch(world);
    world.match.score.home = 1;
    world.match.score.away = 1;
    world.match.timeLeft = 48;
    world.match.stats.shots.home = 8;
    world.match.stats.shots.away = 6;
    world.match.stats.passes.home = 24;
    world.match.stats.passes.away = 21;
    world.match.stats.possessionTicks.home = 1500;
    world.match.stats.possessionTicks.away = 1300;
    spreadTeam(world, 'home', 180);
    spreadTeam(world, 'away', -60);
    const scorer = teamPlayers(world.players, 'home').find((p) => p.role === 'FW');
    scorer.x = PITCH.x + PITCH.w - 190;
    scorer.y = c.y - 60;
    ball.x = PITCH.x + PITCH.w - 40;
    ball.y = c.y + 10;
    ball.z = 0;
    ball.vx = 120;
    ball.vy = 40;
    ball.owner = null;
    awardGoal(world, 'home');
    pickControlled(world.players, ball);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'shot') {
    // A rising shot on goal: Foxes forward has just struck it, the ball is
    // in the air arcing for the top corner, the keeper dives. 1-1, 0:32 left.
    startMatch(world);
    world.match.score.home = 1;
    world.match.score.away = 1;
    world.match.timeLeft = 32;
    world.match.stats.shots.home = 9;
    world.match.stats.shots.away = 7;
    world.match.stats.passes.home = 27;
    world.match.stats.passes.away = 22;
    world.match.stats.possessionTicks.home = 1700;
    world.match.stats.possessionTicks.away = 1500;
    spreadTeam(world, 'home', 220);
    spreadTeam(world, 'away', -20);
    const shooter = teamPlayers(world.players, 'home').find((p) => p.role === 'FW');
    shooter.x = PITCH.x + PITCH.w - 330;
    shooter.y = c.y + 40;
    shooter.faceX = 1;
    const keeper = teamPlayers(world.players, 'away').find((p) => p.role === 'GK');
    keeper.x = PITCH.x + PITCH.w - 60;
    keeper.y = c.y - 30;
    keeper.vx = -140;
    keeper.vy = -90;
    ball.x = shooter.x + 30;
    ball.y = shooter.y - 10;
    ball.z = 26;
    ball.vz = 120;
    ball.owner = null;
    ball.receiver = null;
    ball.lastTouch = shooter;
    kickBall(ball, PITCH.x + PITCH.w + 20, c.y - GOAL_HALF + 22, SHOT_SPEED, 200);
    ball.x = shooter.x + 90;
    ball.y = shooter.y - 30;
    pickControlled(world.players, ball);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'end') {
    // Full time: Foxes win 3-2, stats filled in, results screen up.
    startMatch(world);
    world.match.score.home = 3;
    world.match.score.away = 2;
    world.match.timeLeft = 0;
    world.match.stats.shots.home = 11;
    world.match.stats.shots.away = 9;
    world.match.stats.passes.home = 34;
    world.match.stats.passes.away = 29;
    world.match.stats.tackles.home = 9;
    world.match.stats.tackles.away = 11;
    world.match.stats.possessionTicks.home = 2400;
    world.match.stats.possessionTicks.away = 1900;
    world.match.phase = 'over';
    spreadTeam(world, 'home', 40);
    spreadTeam(world, 'away', -30);
    ball.x = c.x + 120;
    ball.y = c.y - 60;
    ball.owner = null;
    return { screen: SCREEN_OVER };
  }

  // Default: the title screen over a fresh pitch.
  resetKickoff(world, 'home');
  return { screen: SCREEN_TITLE };
}

// Re-exported so the play-test can read the clock without importing match.
export { clockText };

// Match state: the clock, the score, kickoffs, goal celebrations, the
// full-time whistle, and the stats shown on the results screen.

import { CELEBRATE_SECONDS, MATCH_SECONDS, PITCH } from './config.js';
import { carryBall, createBall } from './ball.js';
import { spawnConfetti } from './crowd.js';
import { pitchCentre } from './pitch.js';
import { createPlayers, pickControlled, teamPlayers } from './players.js';

export function createMatch() {
  return {
    phase: 'title', // title | play | celebrate | over
    timeLeft: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    scorer: null, // team that just scored, during celebrate
    celebrateLeft: 0,
    kickoffTeam: 'home',
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      tackles: { home: 0, away: 0 },
      possessionTicks: { home: 0, away: 0 },
    },
    goalFlash: 0,
  };
}

/** Put both teams on their formation spots and give the kickoff to a team. */
export function resetKickoff(world, kickoffTeam) {
  const { ball, players } = world;
  for (const player of players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.moveTarget = null;
    player.aiTarget = null;
    player.stamina = 100;
  }
  const c = pitchCentre();
  ball.x = c.x;
  ball.y = c.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.receiver = null;
  const forward = teamPlayers(players, kickoffTeam).find((p) => p.role === 'FW');
  ball.owner = forward;
  ball.lastTouch = forward;
  carryBall(ball, forward);
  world.match.kickoffTeam = kickoffTeam;
  pickControlled(players, ball);
}

/** Start a fresh match from the title screen. */
export function startMatch(world) {
  world.match = createMatch();
  world.match.phase = 'play';
  resetKickoff(world, 'home');
  world.sfx.whistle();
}

/** A goal for `team`: score it, celebrate, then kick off to the other side. */
export function awardGoal(world, team) {
  const { match } = world;
  match.score[team] += 1;
  match.scorer = team;
  match.phase = 'celebrate';
  match.celebrateLeft = CELEBRATE_SECONDS;
  match.goalFlash = 1;
  world.crowd.cheer = 1;
  spawnConfetti(world.crowd, team === 'home' ? PITCH.x + PITCH.w - 60 : PITCH.x + 60, pitchCentre().y);
  world.sfx.goal();
}

/** Step the clock and the celebration timer; blow full time at 0:00. */
export function stepMatch(world, dt) {
  const { ball, match } = world;
  if (match.phase === 'play') {
    match.timeLeft = Math.max(0, match.timeLeft - dt);
    if (ball.owner) match.stats.possessionTicks[ball.owner.team] += 1;
    if (match.timeLeft <= 0) {
      match.phase = 'over';
      world.sfx.whistle();
    }
  } else if (match.phase === 'celebrate') {
    match.celebrateLeft -= dt;
    match.goalFlash = Math.max(0, match.goalFlash - dt * 0.4);
    if (match.celebrateLeft <= 0) {
      match.phase = 'play';
      // Kickoff goes to the team that conceded.
      const conceded = match.scorer === 'home' ? 'away' : 'home';
      match.scorer = null;
      resetKickoff(world, conceded);
    }
  }
}

/** Clock as "M:SS". */
export function clockText(timeLeft) {
  const total = Math.max(0, Math.ceil(timeLeft));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Possession share (0..1) for a team, from counted ticks. */
export function possessionShare(match, team) {
  const total = match.stats.possessionTicks.home + match.stats.possessionTicks.away;
  if (total === 0) return 0.5;
  return match.stats.possessionTicks[team] / total;
}

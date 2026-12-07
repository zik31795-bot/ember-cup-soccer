// Boot + fixed-step loop + screens. Creates the world, stages a ?shot=
// scene when one is requested (for screenshots), and drives play: title,
// play, goal celebration, full time, pause, restart. Exposes a small debug
// hook (window.__game) the headless play-test reads, and sets
// window.__shotReady once a staged scene has rendered.

import { STEP, VIEW_H, VIEW_W } from './config.js';
import { createBall, stepBall } from './ball.js';
import { createCrowd, stepCrowd } from './crowd.js';
import { createSfx } from './audio.js';
import { bindInput, clearPresses, clickIsShot, createInput } from './input.js';
import { awardGoal, createMatch, resetKickoff, startMatch, stepMatch } from './match.js';
import { createPlayers, passBall, pickControlled, shootBall, stepPlayers, teamPlayers } from './players.js';
import { drawWorld, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { makeRng } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');

const world = {
  rng: makeRng(seed),
  players: null,
  ball: createBall(),
  match: createMatch(),
  crowd: createCrowd(seed),
  input: createInput(),
  sfx: createSfx(),
  time: 0,
  paused: false,
  screen: SCREEN_TITLE,
};

world.players = createPlayers(world.rng);
resetKickoff(world, 'home');
bindInput(world.input, canvas);
window.addEventListener('pointerdown', () => world.sfx.unlock(), { once: true });
window.addEventListener('keydown', () => world.sfx.unlock(), { once: true });

if (shotName) {
  const staged = stageShot(shotName, world);
  world.screen = staged.screen;
}

/** Handle one mouse click: pass to a clicked teammate, shoot at a clicked goal, else run there. */
function handleClick(world) {
  const { ball, input, players } = world;
  const click = input.click;
  if (!click || world.match.phase !== 'play' || world.paused) return;
  const controlled = players.find((p) => p.controlled);
  if (!controlled) return;
  // Clicked a teammate: pass to them.
  if (ball.owner === controlled) {
    let clickedMate = null;
    let bestDist = 34;
    for (const mate of teamPlayers(players, 'home')) {
      if (mate === controlled) continue;
      const d = Math.hypot(mate.x - click.x, mate.y - click.y);
      if (d < bestDist) {
        bestDist = d;
        clickedMate = mate;
      }
    }
    if (clickedMate) {
      if (passBall(world, controlled, clickedMate)) controlled.kickCooldown = 0.35;
      return;
    }
    // Clicked the goal the Foxes attack: shoot at it.
    if (clickIsShot(click)) {
      shootBall(world, controlled);
      controlled.kickCooldown = 0.5;
      return;
    }
  }
  // Otherwise: run to the clicked spot.
  controlled.moveTarget = { x: click.x, y: click.y };
}

/** One fixed step of the simulation. */
function step(world, dt) {
  world.time += dt;
  const { input, match } = world;

  if (input.pausePressed && match.phase === 'play') world.paused = !world.paused;
  if (input.restartPressed && match.phase !== 'title') {
    startMatch(world);
    world.screen = SCREEN_PLAY;
    world.paused = false;
  }
  if (match.phase === 'title' && input.startPressed) {
    startMatch(world);
    world.screen = SCREEN_PLAY;
  }
  if (match.phase === 'over' && input.startPressed) {
    startMatch(world);
    world.screen = SCREEN_PLAY;
  }
  handleClick(world);

  if (!world.paused && match.phase !== 'title') {
    if (match.phase === 'play') {
      stepPlayers(world, dt);
      const scorer = stepBall(world.ball, dt);
      if (scorer) awardGoal(world, scorer);
    } else if (match.phase === 'celebrate') {
      // The ball rolls into the net behind the banner; it cannot score twice.
      stepBall(world.ball, dt);
    }
    stepMatch(world, dt);
    if (match.phase === 'over') world.screen = SCREEN_OVER;
  }
  stepCrowd(world.crowd, dt);
  clearPresses(input);
}

let last = performance.now();
let accumulator = 0;
let framesRendered = 0;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    step(world, STEP);
    accumulator -= STEP;
  }
  drawWorld(ctx, world, world.screen);
  framesRendered += 1;
  if (shotName && framesRendered >= 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}

drawWorld(ctx, world, world.screen);
requestAnimationFrame(frame);

// Debug hook for the headless play-test: score, clock, phase, stamina,
// ball position and who has it. Harmless in normal play.
window.__game = {
  get state() {
    const controlled = world.players.find((p) => p.controlled);
    return {
      phase: world.match.phase,
      screen: world.screen,
      paused: world.paused,
      score: { ...world.match.score },
      timeLeft: world.match.timeLeft,
      ball: { x: world.ball.x, y: world.ball.y, z: world.ball.z, owner: world.ball.owner ? world.ball.owner.id : null },
      controlled: controlled ? { id: controlled.id, x: controlled.x, y: controlled.y, stamina: controlled.stamina } : null,
      stats: JSON.parse(JSON.stringify(world.match.stats)),
    };
  },
  start() {
    startMatch(world);
    world.screen = SCREEN_PLAY;
  },
  fastForward(seconds) {
    // Advance the match clock without rendering: used by the play-test to
    // reach full time quickly.
    const steps = Math.floor(seconds / STEP);
    for (let i = 0; i < steps; i += 1) step(world, STEP);
  },
};

window.addEventListener('error', (event) => {
  window.__shotError = String(event.message || event.error || 'page error');
});

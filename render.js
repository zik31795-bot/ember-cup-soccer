// All canvas drawing: the stadium, pitch, goals, players, the ball with its
// shadow and rising arc, the scoreboard and clock, the goal banner, and the
// title / pause / full-time screens.

import {
  BALL_R,
  GAME_SUBTITLE,
  GAME_TITLE,
  PALETTE,
  PITCH,
  PLAYER_R,
  STADIUM,
  STAMINA_MAX,
  TEAMS,
  VIEW_H,
  VIEW_W,
} from './config.js';
import { drawCrowd } from './crowd.js';
import { clockText, possessionShare } from './match.js';
import { drawFloodlights, drawGoal, drawPitch } from './pitch.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Draw the whole frame for the current screen. */
export function drawWorld(ctx, world, screen) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawCrowd(ctx, world.crowd, world.time);
  drawFloodlights(ctx, world.time);
  drawPitch(ctx);
  drawGoal(ctx, 1);
  drawGoal(ctx, -1);
  drawMoveTarget(ctx, world);
  drawPlayers(ctx, world);
  drawBall(ctx, world.ball);
  drawScoreboard(ctx, world);
  if (world.match.phase === 'celebrate') drawGoalBanner(ctx, world);
  if (screen === SCREEN_TITLE) drawTitleScreen(ctx, world);
  if (world.paused) drawPauseScreen(ctx);
  if (screen === SCREEN_OVER) drawFullTimeScreen(ctx, world);
}

/** The clicked move-to marker and the pass-target ring. */
function drawMoveTarget(ctx, world) {
  const controlled = world.players.find((p) => p.controlled);
  if (!controlled || !controlled.moveTarget) return;
  const t = controlled.moveTarget;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(t.x, t.y, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(t.x - 5, t.y);
  ctx.lineTo(t.x + 5, t.y);
  ctx.moveTo(t.x, t.y - 5);
  ctx.lineTo(t.x, t.y + 5);
  ctx.stroke();
}

/** Every player: kit circle, number, facing tick, control ring + stamina. */
function drawPlayers(ctx, world) {
  for (const player of world.players) {
    const team = TEAMS[player.team];
    const x = player.x;
    const y = player.y;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + PLAYER_R - 2, PLAYER_R, PLAYER_R * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit.
    ctx.fillStyle = team.kit;
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Facing tick: a short sock-coloured dash showing where they run.
    ctx.strokeStyle = team.sock;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + player.faceX * (PLAYER_R - 2), y + player.faceY * (PLAYER_R - 2));
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), x, y + 0.5);
    // Controlled player: white ring, stamina arc and a marker above.
    if (player.controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, PLAYER_R + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = player.stamina < 30 ? '#ef4444' : '#4ade80';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, PLAYER_R + 9, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * player.stamina) / STAMINA_MAX);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x, y - PLAYER_R - 16);
      ctx.lineTo(x - 6, y - PLAYER_R - 24);
      ctx.lineTo(x + 6, y - PLAYER_R - 24);
      ctx.closePath();
      ctx.fill();
    }
    // Ball carrier: a small gold dot under the ring.
    if (world.ball.owner === player) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(x, y + PLAYER_R + 7, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The ball: ground shadow, a scale that grows as a shot rises, pentagon dots. */
function drawBall(ctx, ball) {
  const lift = ball.z;
  const scale = 1 + lift / 320;
  const groundY = ball.y;
  const airY = ball.y - lift;
  // Shadow stays on the grass and shrinks as the ball climbs.
  const shadowScale = Math.max(0.35, 1 - lift / 420);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, groundY + BALL_R - 2, BALL_R * shadowScale, BALL_R * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ball.
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, airY, BALL_R * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  const r = BALL_R * scale;
  ctx.beginPath();
  ctx.arc(ball.x, airY, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + 0.6;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.62, airY + Math.sin(a) * r * 0.62, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  // A fast ball gets a motion streak behind it.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 380 && !ball.owner) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, airY - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x - (ball.vx / speed) * 6, airY - (ball.vy / speed) * 6);
    ctx.stroke();
  }
}

/** Top-centre scoreboard: teams, score, clock, stadium, stamina bar. */
function drawScoreboard(ctx, world) {
  const { match } = world;
  const home = TEAMS.home;
  const away = TEAMS.away;
  const w = 560;
  const x = (VIEW_W - w) / 2;
  const y = 10;
  const h = 58;
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(home.name, x + 118, y + 20);
  ctx.fillText(away.name, x + w - 118, y + 20);
  // Kit dots beside each name.
  ctx.fillStyle = home.kit;
  ctx.beginPath();
  ctx.arc(x + 22, y + 20, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = away.kit;
  ctx.beginPath();
  ctx.arc(x + w - 22, y + 20, 8, 0, Math.PI * 2);
  ctx.fill();
  // Score.
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.score.home}  -  ${match.score.away}`, x + w / 2, y + 22);
  // Clock and stadium line.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(clockText(match.timeLeft), x + w / 2, y + 47);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(248,250,252,0.75)';
  ctx.fillText(`${STADIUM}  •  EMBER CUP`, x + 118, y + 47);
  const foxPoss = Math.round(possessionShare(match, 'home') * 100);
  ctx.fillText(`possession ${foxPoss}%`, x + w - 118, y + 47);

  // Stamina bar for the controlled player, bottom-left.
  const controlled = world.players.find((p) => p.controlled);
  if (controlled) {
    const bx = 24;
    const by = VIEW_H - 40;
    ctx.fillStyle = PALETTE.hudBg;
    roundRect(ctx, bx, by, 220, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`STAMINA  #${controlled.number}`, bx + 10, by + 13);
    ctx.fillStyle = '#334155';
    roundRect(ctx, bx + 108, by + 8, 100, 10, 5);
    ctx.fill();
    ctx.fillStyle = controlled.stamina < 30 ? '#ef4444' : '#4ade80';
    roundRect(ctx, bx + 108, by + 8, Math.max(4, 100 * (controlled.stamina / STAMINA_MAX)), 10, 5);
    ctx.fill();
  }
  // Controls hint, bottom-right.
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, VIEW_W - 344, VIEW_H - 40, 320, 26, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(248,250,252,0.9)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move  •  Space pass  •  K shoot  •  L sprint  •  P pause', VIEW_W - 334, VIEW_H - 27);
}

/** Big GOAL! banner with the scorer while the crowd goes wild. */
function drawGoalBanner(ctx, world) {
  const { match } = world;
  const team = TEAMS[match.scorer || 'home'];
  const pulse = 1 + Math.sin(world.time * 8) * 0.04;
  ctx.save();
  ctx.translate(VIEW_W / 2, 300);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('GOAL!', 0, 0);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${team.name}  ${match.score.home} - ${match.score.away}`, 0, 66);
  ctx.restore();
}

/** Title screen over a live pitch: name, fixture, controls, kick-off prompt. */
function drawTitleScreen(ctx, world) {
  ctx.fillStyle = 'rgba(5,8,14,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(GAME_TITLE, VIEW_W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(GAME_SUBTITLE, VIEW_W / 2, 322);
  ctx.fillStyle = 'rgba(248,250,252,0.85)';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`${STADIUM}  •  3:00 match  •  first to the final whistle wins`, VIEW_W / 2, 366);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — move     Space / J — pass     K / Shift — shoot     L — sprint', VIEW_W / 2, 430);
  ctx.fillText('Click a teammate to pass to them  •  click open pitch to run there  •  click the goal to shoot', VIEW_W / 2, 462);
  const blink = Math.sin(world.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press SPACE to kick off', VIEW_W / 2, 540);
  }
}

/** Pause overlay. */
function drawPauseScreen(ctx) {
  ctx.fillStyle = 'rgba(5,8,14,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press P to resume  •  R to restart', VIEW_W / 2, VIEW_H / 2 + 30);
}

/** Full-time results: final score, stats table, restart prompt. */
function drawFullTimeScreen(ctx, world) {
  const { match } = world;
  ctx.fillStyle = 'rgba(5,8,14,0.68)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const panelW = 620;
  const panelH = 420;
  const px = (VIEW_W - panelW) / 2;
  const py = 170;
  ctx.fillStyle = 'rgba(10,14,20,0.94)';
  roundRect(ctx, px, py, panelW, panelH, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1;
  roundRect(ctx, px, py, panelW, panelH, 16);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const homeWon = match.score.home > match.score.away;
  const drew = match.score.home === match.score.away;
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW_W / 2, py + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.name}  ${match.score.home} - ${match.score.away}  ${TEAMS.away.name}`, VIEW_W / 2, py + 116);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = homeWon ? '#4ade80' : drew ? '#fbbf24' : '#f87171';
  ctx.fillText(
    homeWon ? 'The Foxes take it at Lantern Field!' : drew ? 'Honours even at Lantern Field.' : 'The Rovers steal it at Lantern Field.',
    VIEW_W / 2,
    py + 156,
  );

  // Stats rows.
  const rows = [
    ['Shots', match.stats.shots.home, match.stats.shots.away],
    ['Passes', match.stats.passes.home, match.stats.passes.away],
    ['Tackles', match.stats.tackles.home, match.stats.tackles.away],
    ['Possession', `${Math.round(possessionShare(match, 'home') * 100)}%`, `${Math.round(possessionShare(match, 'away') * 100)}%`],
  ];
  ctx.font = '18px system-ui, sans-serif';
  rows.forEach(([label, h, a], i) => {
    const y = py + 210 + i * 34;
    ctx.fillStyle = 'rgba(248,250,252,0.8)';
    ctx.fillText(label, VIEW_W / 2, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(h), VIEW_W / 2 - 130, y);
    ctx.textAlign = 'left';
    ctx.fillText(String(a), VIEW_W / 2 + 130, y);
    ctx.textAlign = 'center';
  });
  const blink = Math.sin(world.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press R to play again', VIEW_W / 2, py + panelH - 32);
  }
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

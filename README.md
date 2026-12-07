# Ember Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/zik31795-bot/ember-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/zik31795-bot/ember-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![license MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Ember Cup** — a complete 2D arcade soccer match: the **Ember Foxes** (orange)
host the **Tide Rovers** (teal) at **Lantern Field** for a 3:00 match under the
floodlights. Five-a-side, real passing, pressing, shooting and stamina — shape
a move instead of chasing the ball.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open
http://localhost:8080). No network, no build step, no install.

You play the Foxes (orange, attacking right). The white ring marks the player
you control — it switches to the Fox nearest the ball.

| Input | Action |
|---|---|
| WASD / arrow keys | Move the controlled player |
| Space / J | Pass to the best teammate in your direction |
| K / Shift | Shoot at the Rovers' goal (the ball rises) |
| L (hold) | Sprint — drains stamina, which recovers when you ease off |
| Click a teammate | Pass straight to them |
| Click open pitch | Run the controlled player to that spot |
| Click the Rovers' goal | Shoot at it |
| P | Pause |
| R | Restart the match |

The Rovers press the carrier, tackle, intercept and shoot when they get
close; your Fox teammates make runs into space. The goalkeeper tracks the
ball along the line and rushes out at close shots. Score, and the crowd gets
on its feet, confetti falls and a GOAL! banner goes up; after the kickoff the
match resumes. At 0:00 the whistle blows and the full-time screen shows the
score and the match stats.

## Files

- `game/` — the game itself, plain canvas 2D, no engine, no external assets:
  `src/config.js` (tuning, teams, pitch), `src/pitch.js` (markings, goals,
  floodlights), `src/ball.js` (physics, rising shots), `src/players.js`
  (movement, stamina, passing, shooting, tackling, AI), `src/match.js`
  (clock, goals, kickoffs, full time), `src/crowd.js` (spectators, confetti),
  `src/render.js` (all drawing, scoreboard, screens), `src/input.js`,
  `src/audio.js` (synthesised whistles and kicks), `src/shots.js`
  (deterministic screenshot staging), `src/main.js` (boot + game loop).
- `screenshots/` — 1-play (cover), 2-goal, 3-shot, 4-end, real renders of the
  game's own code at `?shot=…&seed=1`.
- `main.ts` — the make.fun hand-in program (Node 22, stdlib only).
- `serve.ts` — tiny local static server for play-testing (port 8080).

## Bounty

Built for the make.fun bounty
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600)
(`best-soccer-game-20261207-1600`), $100 total, 50 paid places. All teams,
names, colours and the stadium are invented for this game.

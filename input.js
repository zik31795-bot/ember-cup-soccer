// Keyboard + mouse input. WASD/arrows move, Space/J passes, K/Shift
// shoots, L sprints (stamina drains), P pauses, R restarts. Clicking a
// teammate passes to them; clicking open pitch sends the controlled player
// there; clicking inside the goal the Foxes attack shoots at it.

import { PITCH, VIEW_H, VIEW_W } from './config.js';

const KEY_DIRS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput() {
  return {
    keys: new Set(),
    move: { x: 0, y: 0 },
    sprint: false,
    passPressed: false,
    shootPressed: false,
    passTarget: null, // teammate clicked with the mouse, to pass to
    startPressed: false,
    restartPressed: false,
    pausePressed: false,
    click: null, // {x, y} in canvas coords, consumed by main.js
    mouse: { x: VIEW_W / 2, y: VIEW_H / 2 },
  };
}

/** Recompute the movement vector from the keys currently held. */
function refreshMove(input) {
  let x = 0;
  let y = 0;
  for (const key of input.keys) {
    const dir = KEY_DIRS[key];
    if (dir) {
      x += dir[0];
      y += dir[1];
    }
  }
  const len = Math.hypot(x, y) || 1;
  input.move.x = x / len;
  input.move.y = y / len;
  input.sprint = input.keys.has('KeyL');
}

/** Attach listeners to the window; call once at boot. */
export function bindInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(event.code);
    refreshMove(input);
    if (event.code === 'Space' || event.code === 'KeyJ') input.passPressed = true;
    if (event.code === 'KeyK' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.shootPressed = true;
    if (event.code === 'Enter' || event.code === 'Space') input.startPressed = true;
    if (event.code === 'KeyR') input.restartPressed = true;
    if (event.code === 'KeyP') input.pausePressed = true;
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
    refreshMove(input);
  });
  canvas.addEventListener('mousemove', (event) => {
    input.mouse = toCanvasCoords(canvas, event.clientX, event.clientY);
  });
  canvas.addEventListener('mousedown', (event) => {
    const pos = toCanvasCoords(canvas, event.clientX, event.clientY);
    input.mouse = pos;
    input.click = pos;
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    refreshMove(input);
  });
}

/** Convert a browser mouse position into canvas pixels (the canvas scales). */
export function toCanvasCoords(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW_W,
    y: ((clientY - rect.top) / rect.height) * VIEW_H,
  };
}

/** Clear the one-shot presses after the frame has consumed them. */
export function clearPresses(input) {
  input.passPressed = false;
  input.shootPressed = false;
  input.passTarget = null;
  input.startPressed = false;
  input.restartPressed = false;
  input.pausePressed = false;
  input.click = null;
}

/** True when a click landed inside the goal the Foxes attack (a mouse shot). */
export function clickIsShot(click) {
  if (!click) return false;
  const goalX = PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  return click.x > goalX - 130 && Math.abs(click.y - cy) < 95;
}

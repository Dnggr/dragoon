// Keyboard (WASD or arrows) -> the direction the dragon should turn toward.
// Mouse -> cursor position (for aim and camera pan) and the held left button (fire).
// Right click (held) = cast the missile. E (held) = cast the equipped skill (Wing Boost). One skill is equipped, so there is
// nothing for Q or the wheel to cycle yet. Cards arrive in Phase 7.
const KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

import { TOUCH } from './touch.js';

export function createInput(isActive) {
  const held = new Set();
  let mouse = null;                   // { x, y } in CSS pixels (the canvas fills the window), null until the mouse moves
  let firing = false;
  let casting = false;
  let skilling = false;
  let touch = { angle: undefined, aim: null, cast: false, skill: false };   // from touch.js: steering angle, the aim stick { held, x, y, power } or null, the two buttons
  const input = {
    reset() { held.clear(); firing = false; casting = false; skilling = false; },
    // Screen-space angle in radians (W = up, D = right, diagonals by combining keys).
    // undefined when no direction is held, so the dragon keeps its heading.
    angle() {
      if (touch.angle !== undefined) return touch.angle;
      const dx = Number(held.has('right')) - Number(held.has('left'));
      const dy = Number(held.has('down')) - Number(held.has('up'));
      return dx || dy ? Math.atan2(dy, dx) : undefined;
    },
    // On a phone there is no cursor: while the aim stick is held, a point pulled from the screen center stands in for it (the camera looks that way).
    mouse() { return touch.aim ? { x: innerWidth / 2 + (touch.aim.x ?? 0) * touch.aim.power * 140, y: innerHeight / 2 + (touch.aim.y ?? 0) * touch.aim.power * 140 } : mouse; },
    firing() { return firing || !!touch.aim; },                // holding the aim stick shoots
    casting() { return casting || touch.cast; },
    skilling() { return skilling || touch.skill; },
    touchAim() { return touch.aim; },
    setTouch(t) { touch = { ...touch, ...t }; },
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && isActive()) skilling = true;
    const key = KEYS[e.code];
    if (!key || !isActive()) return;
    e.preventDefault();               // stop arrow keys from scrolling the page
    held.add(key);
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyE') skilling = false;
    const key = KEYS[e.code];
    if (key) held.delete(key);
  });
  window.addEventListener('mousemove', (e) => { if (!TOUCH) mouse = { x: e.clientX, y: e.clientY }; });   // a tap also fires a fake mouse move: ignored on phones
  // Only a press on the canvas fires, so the Leave / Respawn / Menu buttons never shoot.
  window.addEventListener('mousedown', (e) => {
    if (!isActive() || e.target.id !== 'canvas') return;
    if (e.button === 0) firing = true;
    if (e.button === 2) casting = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) firing = false;
    if (e.button === 2) casting = false;
  });
  window.addEventListener('contextmenu', (e) => { if (isActive() && e.target.id === 'canvas') e.preventDefault(); });   // no browser menu over the game
  window.addEventListener('blur', () => { held.clear(); firing = false; casting = false; skilling = false; });   // no stuck keys or stuck trigger when the tab loses focus
  return input;
}

const KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

import { TOUCH } from './touch.js';

export function createInput(isActive) {
  const held = new Set();
  let mouse = null;
  let firing = false;
  let casting = false;
  let skilling = false;
  let touch = { angle: undefined, aim: null, cast: false, skill: false };
  const input = {
    reset() { held.clear(); firing = false; casting = false; skilling = false; },
    angle() {
      if (touch.angle !== undefined) return touch.angle;
      const dx = Number(held.has('right')) - Number(held.has('left'));
      const dy = Number(held.has('down')) - Number(held.has('up'));
      return dx || dy ? Math.atan2(dy, dx) : undefined;
    },
    mouse() { return touch.aim ? { x: innerWidth / 2 + (touch.aim.x ?? 0) * touch.aim.power * 140, y: innerHeight / 2 + (touch.aim.y ?? 0) * touch.aim.power * 140 } : mouse; },
    firing() { return firing || !!touch.aim; },
    casting() { return casting || touch.cast; },
    skilling() { return skilling || touch.skill; },
    touchAim() { return touch.aim; },
    setTouch(t) { touch = { ...touch, ...t }; },
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && isActive()) skilling = true;
    const key = KEYS[e.code];
    if (!key || !isActive()) return;
    e.preventDefault();
    held.add(key);
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyE') skilling = false;
    const key = KEYS[e.code];
    if (key) held.delete(key);
  });
  window.addEventListener('mousemove', (e) => { if (!TOUCH) mouse = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('mousedown', (e) => {
    if (!isActive() || e.target.id !== 'canvas') return;
    if (e.button === 0) firing = true;
    if (e.button === 2) casting = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) firing = false;
    if (e.button === 2) casting = false;
  });
  window.addEventListener('contextmenu', (e) => { if (isActive() && e.target.id === 'canvas') e.preventDefault(); });
  window.addEventListener('blur', () => { held.clear(); firing = false; casting = false; skilling = false; });
  return input;
}

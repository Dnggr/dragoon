export const TOUCH = matchMedia('(pointer: coarse)').matches;

const R = 52;
const DEAD = 10;

const make = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  parent.append(e);
  return e;
};

function stick(game, side, label, onChange) {
  const zone = make('div', `touch-zone ${side}`, game);
  const ghost = make('div', `stick ghost ${side}`, game, label);
  const ring = make('div', 'stick live', game);
  const knob = make('i', 'knob', ring);
  ring.hidden = true;
  let id = null, ox = 0, oy = 0;
  const move = (e) => {
    const dx = e.clientX - ox, dy = e.clientY - oy, len = Math.hypot(dx, dy), k = len > R ? R / len : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    onChange(len < DEAD ? { held: true, power: 0 } : { held: true, x: dx / len, y: dy / len, power: Math.min(1, len / R) });
  };
  zone.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId;
    zone.setPointerCapture(id);
    ox = e.clientX; oy = e.clientY;
    ring.style.left = `${ox}px`; ring.style.top = `${oy}px`;
    ring.hidden = false; ghost.hidden = true;
    move(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null; ring.hidden = true; ghost.hidden = false;
    onChange(null);
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
}

function hold(el, onChange) {
  let id = null;
  el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); el.classList.add('down'); onChange(true); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; el.classList.remove('down'); onChange(false); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

export function attachTouch(game, input) {
  if (!TOUCH) return;
  document.body.classList.add('touch');
  stick(game, 'left', 'STEER', (s) => input.setTouch({ angle: s && s.x !== undefined ? Math.atan2(s.y, s.x) : undefined }));
  stick(game, 'right', 'AIM + FIRE', (s) => input.setTouch({ aim: s }));
  hold(document.getElementById('w-missile'), (on) => input.setTouch({ cast: on }));
  hold(document.getElementById('w-skill'), (on) => input.setTouch({ skill: on }));
  make('div', 'rotate-hint', game, 'Turn your phone sideways for a bigger view');
}

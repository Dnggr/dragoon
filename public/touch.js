export const TOUCH = matchMedia('(pointer: coarse)').matches;

const R = 52;
const DEAD = 10;
const ctl = {};
let scale = 1;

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
    const r = R * scale, dx = e.clientX - ox, dy = e.clientY - oy, len = Math.hypot(dx, dy), k = len > r ? r / len : 1;
    knob.style.transform = `translate(${(dx * k) / scale}px, ${(dy * k) / scale}px)`;
    onChange(len < DEAD * scale ? { held: true, power: 0 } : { held: true, x: dx / len, y: dy / len, power: Math.min(1, len / r) });
  };
  zone.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId;
    zone.setPointerCapture(id);
    const g = ghost.getBoundingClientRect(), cx = g.left + g.width / 2, cy = g.top + g.height / 2;
    [ox, oy] = Math.hypot(e.clientX - cx, e.clientY - cy) < g.width * 0.9 ? [cx, cy] : [e.clientX, e.clientY];
    ring.style.left = `${ox}px`; ring.style.top = `${oy}px`;
    ring.style.scale = scale;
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
  return ghost;
}

function hold(el, onChange) {
  let id = null;
  el.addEventListener('pointerdown', (e) => { if (id !== null || document.body.classList.contains('edit-controls')) return; id = e.pointerId; el.setPointerCapture(id); el.classList.add('down'); onChange(true); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; el.classList.remove('down'); onChange(false); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

function place(el, pos) {
  Object.assign(el.style, pos
    ? { position: 'fixed', left: `${pos[0] * 100}vw`, top: `${pos[1] * 100}vh`, right: 'auto', bottom: 'auto', transform: 'translate(-50%, -50%)', scale }
    : { position: '', left: '', top: '', right: '', bottom: '', transform: '', scale });
}

export function uiScale() {
  const lo = Math.min(innerWidth, innerHeight), hi = Math.max(innerWidth, innerHeight);
  return TOUCH ? Math.min(1, Math.max(0.68, Math.min(lo / 390, hi / 800))) : 1;
}

let last = {};
export function applyControls(settings) {
  if (!TOUCH) return;
  last = settings;
  const ui = uiScale();
  scale = (settings.ctlSize ?? 1) * ui;
  document.body.style.setProperty('--ui', ui);
  document.body.style.setProperty('--ctl-op', settings.ctlOpacity ?? 0.85);
  for (const [key, el] of Object.entries(ctl)) place(el, settings.ctlPos?.[key]);
}

let onDrop = null;
export function editControls(on, save) {
  document.body.classList.toggle('edit-controls', on);
  onDrop = on ? save : null;
}

function draggable(key, el) {
  ctl[key] = el;
  let id = null;
  el.addEventListener('pointerdown', (e) => {
    if (!onDrop || id !== null) return;
    e.stopPropagation();
    id = e.pointerId;
    el.setPointerCapture(id);
  }, true);
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    place(el, [e.clientX / innerWidth, e.clientY / innerHeight]);
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    onDrop?.(key, [Math.min(0.97, Math.max(0.03, e.clientX / innerWidth)), Math.min(0.97, Math.max(0.03, e.clientY / innerHeight))]);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

export function attachTouch(game, input) {
  if (!TOUCH) return;
  document.body.classList.add('touch');
  draggable('steer', stick(game, 'left', 'STEER', (s) => input.setTouch({ angle: s && s.x !== undefined ? Math.atan2(s.y, s.x) : undefined })));
  draggable('aim', stick(game, 'right', 'AIM + FIRE', (s) => input.setTouch({ aim: s })));
  for (const [key, id, field] of [['missile', 'w-missile', 'cast'], ['skill', 'w-skill', 'skill']]) {
    const el = document.getElementById(id);
    hold(el, (on) => input.setTouch({ [field]: on }));
    draggable(key, el);
  }
  const emotes = document.getElementById('emotes');
  const toggle = make('button', 'emote-toggle', emotes, 'Chat');
  emotes.prepend(toggle);
  emotes.addEventListener('click', (e) => { if (!document.body.classList.contains('edit-controls')) emotes.classList.toggle('open', e.target === toggle && !emotes.classList.contains('open')); });
  draggable('emotes', emotes);
  make('div', 'rotate-hint', game, 'Turn your phone sideways for a bigger view');
  addEventListener('resize', () => applyControls(last));
}

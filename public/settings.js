import { TOUCH } from './touch.js';
const KEY = 'dragoon.settings';
const DEFAULTS = { name: 'Player', color: '#e8453c', glow: !TOUCH, sound: true, music: true, skin: 'classic', gun: 'cannon', bullet: 'classic', missile: 'classic', gfx: 'auto', ctlOpacity: 0.85, ctlSize: 1, ctlPos: {}, predict: true };

export function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
  }
}

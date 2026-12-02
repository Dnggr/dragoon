import { TOUCH } from './touch.js';
const KEY = 'dragoon.settings';
const DEFAULTS = { name: 'Player', color: '#e8453c', glow: !TOUCH, skin: 'classic', gun: 'cannon', bullet: 'classic', missile: 'classic', skill: 'boost', bots: { easy: 1, medium: 1, hard: 1 }, battle: true };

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

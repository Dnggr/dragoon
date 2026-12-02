// Guest settings saved in the browser. No login, nothing leaves the device.
import { TOUCH } from './touch.js';
const KEY = 'dragoon.settings';      // glow is the costliest effect: its default is off on phones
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
    // ponytail: storage blocked (private mode), settings just last this session
  }
}

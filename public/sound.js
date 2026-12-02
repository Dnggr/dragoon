let ac, out, noiseBuf, muted = false;
const last = {};
const GAP = { shot: 0.05, hit: 0.04, mark: 0.05, ping: 0.07, pickup: 0.05, scrape: 0.12, boom: 0.06 };

export function initSound(on) {
  muted = !on;
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    out = ac.createGain();
    out.gain.value = 0.55;
    out.connect(comp).connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  ac.resume?.();
}

export const setMuted = (m) => { muted = m; };
export const audio = () => (ac ? { ac, out, noiseBuf } : null);

function env(g, t, vol, attack, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function tone(type, f0, f1, dur, vol, delay = 0) {
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, vol, 0.005, dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol, f0, f1, delay = 0, type = 'lowpass') {
  const t = ac.currentTime + delay, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf;
  f.type = type;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, vol, 0.004, dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

const SOUNDS = {
  shot: (v) => { noise(0.07, 0.25 * v, 4000, 600, 0, 'bandpass'); tone('square', 520, 160, 0.06, 0.06 * v); },
  hit: (v) => noise(0.05, 0.25 * v, 3000, 1200, 0, 'highpass'),
  mark: (v) => { tone('triangle', 1400, 1100, 0.05, 0.18 * v); noise(0.04, 0.15 * v, 5000, 2500, 0, 'highpass'); },
  hurt: (v) => { tone('sine', 180, 70, 0.16, 0.5 * v); noise(0.1, 0.25 * v, 900, 200); },
  ping: (v) => noise(0.05, 0.12 * v, 2500, 900, 0, 'bandpass'),
  boom: (v) => { noise(0.7, 0.7 * v, 1400, 60); tone('sine', 110, 35, 0.5, 0.55 * v); },
  death: (v) => { noise(1.2, 0.9 * v, 1800, 50); tone('sine', 90, 28, 0.9, 0.7 * v); tone('sawtooth', 300, 60, 0.4, 0.08 * v, 0.05); },
  pickup: (v) => tone('sine', 900, 1500, 0.07, 0.12 * v),
  orb: (v) => { tone('triangle', 660, 660, 0.09, 0.22 * v); tone('triangle', 990, 990, 0.12, 0.22 * v, 0.07); },
  level: (v) => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.16, 0.25 * v, i * 0.07)),
  capture: (v) => { [392, 523, 659, 784].forEach((f, i) => tone('square', f, f, 0.22, 0.09 * v, i * 0.09)); tone('triangle', 1047, 1047, 0.5, 0.22 * v, 0.36); },
  kill: (v) => { tone('triangle', 880, 880, 0.08, 0.3 * v); tone('triangle', 1320, 1320, 0.2, 0.3 * v, 0.08); },
  skill: (v) => { noise(0.35, 0.3 * v, 300, 3000, 0, 'bandpass'); tone('sine', 200, 600, 0.3, 0.12 * v); },
  scrape: (v) => noise(0.12, 0.08 * v, 1800, 700, 0, 'bandpass'),
  streak: (v) => { [440, 554, 659, 880].forEach((f, i) => tone('square', f, f, 0.12, 0.1 * v, i * 0.06)); tone('sawtooth', 110, 220, 0.35, 0.12 * v); },
  bounty: (v) => { [988, 784, 988, 784].forEach((f, i) => tone('triangle', f, f, 0.1, 0.22 * v, i * 0.11)); },
  drop: (v) => { tone('sine', 1200, 300, 0.9, 0.12 * v); noise(0.9, 0.12 * v, 300, 2500, 0, 'bandpass'); },
  roar: (v) => { tone('sawtooth', 90, 45, 1.2, 0.35 * v); tone('square', 140, 60, 1, 0.12 * v, 0.05); noise(1.2, 0.4 * v, 600, 120); },
  unlock: (v) => [659, 784, 988, 1319].forEach((f, i) => tone('triangle', f, f, 0.22, 0.25 * v, i * 0.09)),
};

export function sfx(name, vol = 1) {
  if (!ac || muted || vol < 0.04 || ac.state !== 'running') return;
  const t = ac.currentTime;
  if (t - (last[name] ?? -1) < (GAP[name] ?? 0)) return;
  last[name] = t;
  SOUNDS[name]?.(Math.min(1, vol));
}

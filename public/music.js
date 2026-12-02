import { audio } from './sound.js';

const BPM = 112;
const STEP = 60 / BPM / 4;
const STEPS = 128;
const VOLUME = 0.5;
const CHORDS = [
  { bass: 45, tones: [57, 60, 64], lead: [76, 74, 72, 69] },
  { bass: 41, tones: [53, 57, 60], lead: [72, 69, 72, 77] },
  { bass: 36, tones: [55, 60, 64], lead: [79, 76, 72, 76] },
  { bass: 43, tones: [55, 59, 62], lead: [74, 71, 67, 71] },
];
const LEAD_STEPS = [0, 6, 10, 12, 16, 22, 26, 28];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

let a, bus, echo, timer = 0, step = 0, nextT = 0, level = 0;

function setup() {
  if (bus) return true;
  a = audio();
  if (!a) return false;
  bus = a.ac.createGain();
  bus.gain.value = 0;
  echo = a.ac.createDelay(1);
  echo.delayTime.value = STEP * 3;
  const fb = a.ac.createGain(), wet = a.ac.createGain();
  fb.gain.value = 0.35;
  wet.gain.value = 0.3;
  echo.connect(fb).connect(echo);
  echo.connect(wet).connect(bus);
  bus.connect(a.out);
  return true;
}

function note(type, midi, t, dur, vol, cutoff, attack = 0.01, toEcho = false) {
  const { ac } = a, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = type;
  o.frequency.value = hz(midi);
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(bus);
  if (toEcho) g.connect(echo);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function hit(t, dur, vol, freq, type) {
  const { ac, noiseBuf } = a, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf;
  f.type = type;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(bus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

function kick(t) {
  const { ac } = a, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + 0.35);
}

function play(s, t) {
  const bar = Math.floor(s / 16), beat = s % 16, chord = CHORDS[Math.floor(bar / 2) % 4], inChord = s % 32;
  if (inChord === 0) chord.tones.forEach((m) => note('triangle', m, t, STEP * 31, 0.05, 1400, 0.4));
  if ([0, 3, 6, 8, 10, 14].includes(beat)) note('sawtooth', chord.bass + (beat === 10 ? 12 : 0), t, STEP * 1.8, 0.16, 520);
  if (beat % 2 === 0 || level >= 2) hit(t, beat % 4 === 2 ? 0.09 : 0.04, level >= 2 ? 0.07 : 0.05, 8000, 'highpass');
  if (level >= 1) {
    if (beat === 0 || beat === 8 || (beat === 10 && bar % 2 === 1)) kick(t);
    if (beat === 4 || beat === 12) hit(t, 0.18, 0.28, 1800, 'bandpass');
    const arp = [...chord.tones, chord.tones[0] + 12];
    note('square', arp[s % 4] + 12, t, STEP * 0.9, 0.035, 2600, 0.005, true);
  }
  if (level >= 2) {
    const i = LEAD_STEPS.indexOf(inChord);
    if (i >= 0) note('sawtooth', chord.lead[i % 4], t, STEP * (i % 2 ? 3 : 5), 0.05, 3200, 0.02, true);
  }
}

function schedule() {
  const now = a.ac.currentTime;
  if (nextT < now - 0.05) nextT = now + 0.05;
  while (nextT < now + 0.15) {
    play(step, nextT);
    nextT += STEP;
    step = (step + 1) % STEPS;
  }
}

export function startMusic() {
  if (timer || !setup()) return;
  const now = a.ac.currentTime;
  bus.gain.cancelScheduledValues(now);
  bus.gain.setTargetAtTime(VOLUME, now, 0.6);
  step = 0;
  nextT = now + 0.1;
  timer = setInterval(schedule, 25);
}

export function stopMusic() {
  if (!timer) return;
  clearInterval(timer);
  timer = 0;
  bus.gain.setTargetAtTime(0, a.ac.currentTime, 0.25);
}

export const setIntensity = (n) => { level = n; };

// Petits sons générés avec l'API Web Audio (aucun fichier à charger).
let ctx = null;
const SOUND_KEY = 'percepto.effets';

export function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function beep({ freq = 880, dur = 0.06, at = 0, gain = 0.25, type = 'sine' } = {}) {
  const a = audioCtx();
  if (!a) return;
  const t = a.currentTime + Math.max(0, at);
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.03);
}

export const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function playNote(midi, dur = 0.6, at = 0) {
  beep({ freq: midiToFreq(midi), dur, at, gain: 0.2, type: 'triangle' });
}

/* ---------- Effets sonores (désactivables) ---------- */

export function effectsOn() {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setEffects(on) {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    /* réglage non mémorisé */
  }
}

// Une cloche douce : fondamentale + octave légère.
function bell(midi, at, gain = 0.14, dur = 0.5) {
  beep({ freq: midiToFreq(midi), dur, at, gain, type: 'sine' });
  beep({ freq: midiToFreq(midi + 12), dur: dur * 0.6, at, gain: gain * 0.25, type: 'sine' });
}

// Mélodie selon la réussite : plus c'est juste, plus elle monte.
export function chime(score) {
  if (!effectsOn()) return;
  if (score >= 90) [72, 76, 79, 84].forEach((m, i) => bell(m, i * 0.07));
  else if (score >= 80) [72, 76, 79].forEach((m, i) => bell(m, i * 0.08));
  else if (score >= 55) [72, 76].forEach((m, i) => bell(m, i * 0.09));
  else if (score >= 30) bell(69, 0, 0.12);
  else bell(62, 0, 0.1, 0.35);
}

export function tick() {
  if (!effectsOn()) return;
  beep({ freq: 1800, dur: 0.018, gain: 0.035, type: 'sine' });
}

export function fanfare() {
  if (!effectsOn()) return;
  [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => bell(m, i * 0.09, 0.12, 0.7));
}

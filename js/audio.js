// Petits sons générés avec l'API Web Audio (aucun fichier à charger).
let ctx = null;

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

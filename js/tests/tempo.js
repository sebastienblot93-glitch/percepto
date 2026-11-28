import { C, circle, line, text, legend } from '../board.js';
import { beep, audioCtx } from '../audio.js';
import { iois, mean, sd, fmt } from './util.js';

export default {
  id: 'tempo',
  name: 'Tempo',
  family: 'Temps',
  tagline: 'Garder un tempo après la fin des flashs',
  brief: 'Quatre flashs réguliers donnent un tempo.\nEnsuite, continue seul : touche l’écran 8 fois au même tempo, sans accélérer ni ralentir.',
  tolerance: 45,
  format: (v) => `${fmt(v)} ms`,
  labels: { neg: 'trop rapide', pos: 'trop lent', personaNeg: 'Le Pressé', personaPos: 'Le Flegmatique' },

  generate(rng, L) {
    return { ioi: rng.int(Math.round(520 - L * 80), Math.round(760 - L * 120)), beats: 4, taps: 8 };
  },

  run(ctx, t) {
    const g = ctx.g;
    audioCtx();
    const lead = 400;
    for (let k = 0; k < t.beats; k++) beep({ freq: k === 0 ? 1046 : 880, dur: 0.07, at: (lead + k * t.ioi) / 1000 });
    ctx.hint('Regarde les flashs…');
    const taps = [];
    let phase = 'listen';
    let lastTap = -1e9;
    return new Promise((resolve) => {
      ctx.taps((now) => {
        if (phase !== 'tap') return;
        taps.push(now);
        lastTap = now;
      });
      ctx.animate((el, now) => {
        const since = el - lead;
        const k = Math.floor(since / t.ioi);
        const beatOn = since >= 0 && k < t.beats && since - k * t.ioi < 110;
        if (phase === 'listen' && since > (t.beats - 1) * t.ioi + 120) {
          phase = 'tap';
          ctx.hint(`À toi : touche l’écran ${t.taps} fois au même tempo.`);
        }
        const tapOn = now - lastTap < 110;
        ctx.board.clear();
        circle(g, 500, 470, beatOn || tapOn ? 150 : 120, beatOn ? C.blanc : tapOn ? C.toi : null, C.trait, 6);
        const label = phase === 'listen' ? (since >= 0 ? `${Math.min(k + 1, t.beats)}` : '') : `${taps.length} / ${t.taps}`;
        text(g, label, 500, 790, { size: 44, color: C.trait });
        if (taps.length >= t.taps) {
          resolve(taps.slice());
          return false;
        }
      });
    });
  },

  error: (a, t) => mean(iois(a)) - t.ioi,
  magnitude(a, t) {
    const d = iois(a);
    const m = mean(d) - t.ioi;
    return Math.sqrt(m * m + (0.5 * sd(d)) ** 2);
  },
  describe: (t, a) =>
    fmt(mean(iois(a))) === fmt(t.ioi)
      ? `Tu as gardé exactement le tempo : un temps toutes les ${t.ioi} ms.`
      : `Tempo montré : un temps toutes les ${t.ioi} ms. Le tien : ${fmt(mean(iois(a)))} ms en moyenne.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    const span = Math.max(t.ioi * 7, a[a.length - 1] - a[0]);
    const X = (ms) => 90 + (ms / span) * 820;
    text(g, 'Tempo exact', 90, 360, { size: 28, color: C.verite, align: 'left' });
    text(g, 'Tes frappes', 90, 560, { size: 28, color: C.toi, align: 'left' });
    line(g, 90, 430, 910, 430, C.dim, 2);
    line(g, 90, 630, 910, 630, C.dim, 2);
    for (let k = 0; k < t.taps; k++) line(g, X(k * t.ioi), 400, X(k * t.ioi), 460, C.verite, 6);
    for (const ts of a) line(g, X(ts - a[0]), 600, X(ts - a[0]), 660, C.toi, 6);
    legend(g);
  },
};

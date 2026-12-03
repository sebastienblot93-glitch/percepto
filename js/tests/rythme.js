import { C, circle, line, text, legend } from '../board.js';
import { iois, mean, fmt } from './util.js';

const PATTERNS = [
  [2, 1, 1, 2],
  [1, 1, 2, 2],
  [2, 1, 2, 1],
  [1, 2, 1, 1, 2],
  [3, 1, 2, 2],
  [1, 1, 1, 3],
  [2, 2, 1, 1, 2],
];

export default {
  id: 'rythme',
  name: 'Rythme vu',
  family: 'Temps',
  tagline: 'Reproduire un rythme montré par une lumière, sans aucun son',
  brief: 'Une lumière va clignoter en suivant un rythme.\nMémorise-le, puis reproduis-le en touchant l’écran, avec les mêmes écarts entre les flashs.',
  tolerance: 80,
  format: (v) => `${fmt(v)} ms`,
  labels: { neg: 'trop rapide', pos: 'trop lent', personaNeg: 'Le Pressé', personaPos: 'Le Flegmatique' },

  generate(rng, L) {
    const pat = rng.pick(L < 0.5 ? PATTERNS.slice(0, 4) : PATTERNS);
    const u = rng.int(Math.round(230 - L * 50), Math.round(300 - L * 60));
    const ivs = pat.map((m) => m * u);
    return { ivs, n: ivs.length + 1 };
  },

  run(ctx, t) {
    const g = ctx.g;
    const lead = 700;
    const times = [0];
    for (const v of t.ivs) times.push(times[times.length - 1] + v);
    const end = times[times.length - 1];
    ctx.hint('Regarde le rythme…');
    const taps = [];
    let phase = 'watch';
    let lastTap = -1e9;
    return new Promise((resolve) => {
      ctx.taps((now) => {
        if (phase !== 'tap') return;
        taps.push(now);
        lastTap = now;
      });
      ctx.animate((el, now) => {
        const s = el - lead;
        const on = times.some((x) => s >= x && s - x < 90);
        if (phase === 'watch' && s > end + 400) {
          phase = 'tap';
          ctx.hint(`À toi : touche l’écran ${t.n} fois pour reproduire le rythme.`);
        }
        const tapOn = now - lastTap < 100;
        ctx.board.clear();
        circle(g, 500, 450, 130, on ? C.blanc : tapOn ? C.toi : null, C.trait, 6);
        if (phase === 'tap') {
          for (let i = 0; i < t.n; i++) {
            const x = 500 + (i - (t.n - 1) / 2) * 50;
            circle(g, x, 760, 12, i < taps.length ? C.toi : null, C.dim, 3);
          }
        }
        if (taps.length >= t.n) {
          resolve(taps.slice());
          return false;
        }
      });
    });
  },

  error: (a, t) => mean(iois(a).map((v, i) => v - t.ivs[i])),
  magnitude: (a, t) => mean(iois(a).map((v, i) => Math.abs(v - t.ivs[i]))),
  describe(t, a, exact) {
    const total = t.ivs.reduce((s, v) => s + v, 0);
    const mine = a[a.length - 1] - a[0];
    if (exact) return `Ton rythme a exactement la bonne durée : ${fmt(total / 1000, 2)} s.`;
    return `Du premier au dernier flash, le rythme durait ${fmt(total / 1000, 2)} s ; le tien, ${fmt(mine / 1000, 2)} s.`;
  },

  reveal(ctx, t, a) {
    const g = ctx.g;
    const times = [0];
    for (const v of t.ivs) times.push(times[times.length - 1] + v);
    const span = Math.max(times[times.length - 1], a[a.length - 1] - a[0]);
    const X = (ms) => 90 + (ms / span) * 820;
    text(g, 'Rythme montré', 90, 360, { size: 28, color: C.verite, align: 'left' });
    text(g, 'Tes frappes', 90, 560, { size: 28, color: C.toi, align: 'left' });
    line(g, 90, 430, 910, 430, C.dim, 2);
    line(g, 90, 630, 910, 630, C.dim, 2);
    for (const x of times) line(g, X(x), 400, X(x), 460, C.verite, 6);
    for (const ts of a) line(g, X(ts - a[0]), 600, X(ts - a[0]), 660, C.toi, 6);
    legend(g);
  },
};

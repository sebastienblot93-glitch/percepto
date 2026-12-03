import { C, circle, text } from '../board.js';
import { fmt } from './util.js';

export default {
  id: 'battements',
  name: 'Battements',
  family: 'Ensemble',
  tagline: 'Estimer le nombre de flashs d’une lumière qui clignote très vite',
  brief: 'Une lumière va clignoter très vite, trop vite pour compter un par un.\nEstime combien de flashs tu as vus.',
  tolerance: 19,
  format: (v) => `${fmt(v)} %`,
  labels: { neg: 'sous-estimé', pos: 'surestimé', personaNeg: 'Le Sobre', personaPos: "L'Optimiste" },

  generate(rng, L) {
    const n = rng.int(Math.round(7 + L * 4), Math.round(15 + L * 10));
    const base = rng.int(Math.round(170 - L * 45), Math.round(220 - L * 55));
    const times = [];
    let t = 0;
    for (let i = 0; i < n; i++) {
      times.push(t);
      t += base * rng.float(0.8, 1.2);
    }
    return { n, times, end: t };
  },

  async run(ctx, t) {
    const g = ctx.g;
    const lamp = (on) => {
      ctx.board.clear();
      circle(g, 500, 470, 150, on ? C.blanc : '#26334A', C.trait, 6);
    };
    lamp(false);
    ctx.hint('Regarde la lumière…');
    await ctx.wait(900);
    await new Promise((resolve) => {
      ctx.animate((el) => {
        lamp(t.times.some((x) => el >= x && el - x < 70));
        if (el > t.end + 200) {
          resolve();
          return false;
        }
      });
    });
    lamp(false);
    ctx.hint('Combien de flashs ?');
    const s = ctx.slider({ min: 1, max: 40, label: 'Nombre de flashs', format: (v) => `${v} flashs` });
    const btn = ctx.button('Valider', { disabled: true });
    s.onFirst(() => (btn.disabled = false));
    await ctx.clicked(btn);
    return s.value;
  },

  error: (a, t) => ((a - t.n) / t.n) * 100,
  describe: (t, a, exact) => (exact ? `La lumière a clignoté exactement ${t.n} fois.` : `La lumière a clignoté ${t.n} fois, tu as dit ${a}.`),

  reveal(ctx, t, a) {
    const g = ctx.g;
    const perRow = 10;
    for (let i = 0; i < t.n; i++) {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const inRow = Math.min(perRow, t.n - row * perRow);
      circle(g, 500 + (col - (inRow - 1) / 2) * 70, 380 + row * 80, 22, C.verite);
    }
    text(g, `${t.n} flashs`, 500, 200, { size: 46, color: C.verite });
    text(g, `toi : ${a}`, 500, 760, { size: 36, color: C.toi });
  },
};

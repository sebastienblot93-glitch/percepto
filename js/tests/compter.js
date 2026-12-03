import { C, circle, text } from '../board.js';
import { scatter, fmt } from './util.js';

export default {
  id: 'compter',
  name: 'Compter',
  family: 'Ensemble',
  tagline: 'Estimer un nuage de points aperçu un instant',
  brief: 'Un nuage de points va s’afficher un court instant.\nEstime combien il y en a. Tu n’auras pas le temps de les compter un par un.',
  tolerance: 19,
  format: (v) => `${fmt(v)} %`,
  labels: { neg: 'sous-estimé', pos: 'surestimé', personaNeg: 'Le Sobre', personaPos: "L'Optimiste" },

  generate(rng, L) {
    const n = rng.int(Math.round(40 + L * 25), Math.round(70 + L * 50));
    const pts = scatter(rng, n, 410, 30);
    return { pts, n: pts.length, flash: Math.round(3000 - L * 1000), start: rng.int(60, 140) };
  },

  async run(ctx, t) {
    ctx.board.clear();
    ctx.hint('Regarde…');
    await ctx.wait(900);
    for (const p of t.pts) circle(ctx.g, p.x, p.y, 11, C.blanc);
    await ctx.wait(t.flash);
    ctx.board.clear();
    ctx.hint('Combien de points as-tu vus ?');
    const s = ctx.slider({ min: 10, max: 200, label: 'Nombre de points', format: (v) => `${v} points` });
    const btn = ctx.button('Valider', { disabled: true });
    s.onFirst(() => (btn.disabled = false));
    await ctx.clicked(btn);
    return s.value;
  },

  error: (a, t) => ((a - t.n) / t.n) * 100,
  describe: (t, a, exact) => (exact ? `Il y avait exactement ${t.n} points.` : `Tu as dit ${a}, il y en avait ${t.n}.`),

  reveal(ctx, t, a) {
    for (const p of t.pts) circle(ctx.g, p.x, p.y, 11, C.verite);
    text(ctx.g, `${t.n} points`, 500, 50, { color: C.verite, size: 38 });
    text(ctx.g, `toi : ${a}`, 500, 955, { color: C.toi, size: 32 });
  },
};

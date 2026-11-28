import { C, circle, text } from '../board.js';
import { scatter, fmt } from './util.js';

export default {
  id: 'proportion',
  name: 'Proportion',
  family: 'Ensemble',
  tagline: 'Estimer la part d’une couleur dans un mélange',
  brief: 'Un mélange de points corail et lavande va s’afficher un instant. Estime la part de points corail.',
  tolerance: 7,
  format: (v) => `${fmt(v)} %`,
  labels: { neg: 'sous-estimé', pos: 'surestimé', personaNeg: 'Le Sobre', personaPos: "L'Optimiste" },

  generate(rng, L) {
    const pts = scatter(rng, rng.int(70, 120), 410, 26);
    const k = Math.round(rng.float(0.15, 0.85) * pts.length);
    const coral = new Set(rng.shuffle(pts.map((_, i) => i)).slice(0, k));
    return {
      pts: pts.map((q, i) => ({ ...q, c: coral.has(i) })),
      pct: (k / pts.length) * 100,
      flash: Math.round(1300 - L * 700),
      start: rng.int(30, 70),
    };
  },

  draw(ctx, t) {
    for (const p of t.pts) circle(ctx.g, p.x, p.y, 10, p.c ? C.corail : C.lavande);
  },

  async run(ctx, t) {
    ctx.board.clear();
    ctx.hint('Regarde…');
    await ctx.wait(600);
    this.draw(ctx, t);
    await ctx.wait(t.flash);
    ctx.board.clear();
    ctx.hint('Quelle part de points corail ?');
    const s = ctx.slider({ min: 0, max: 100, value: t.start, label: 'Pourcentage de points corail', format: (v) => `${v} % de corail` });
    await ctx.waitButton('Valider');
    return s.value;
  },

  error: (a, t) => a - t.pct,
  describe: (t, a) => `Tu as dit ${a} %, il y avait ${fmt(t.pct)} % de corail.`,

  reveal(ctx, t) {
    this.draw(ctx, t);
    text(ctx.g, `${fmt(t.pct)} % de corail`, 500, 50, { color: C.verite, size: 38 });
  },
};

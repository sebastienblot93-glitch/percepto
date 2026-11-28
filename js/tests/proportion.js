import { C, circle, text } from '../board.js';
import { scatter, fmt } from './util.js';

// Couples de couleurs faciles à nommer et à distinguer.
const PAIRS = [
  [
    { nom: 'rouges', c: '#F2675A' },
    { nom: 'bleus', c: '#5B9BF0' },
  ],
  [
    { nom: 'verts', c: '#5CCB8A' },
    { nom: 'violets', c: '#B08CF5' },
  ],
  [
    { nom: 'orange', c: '#F59E42' },
    { nom: 'bleus', c: '#5B9BF0' },
  ],
];

export default {
  id: 'proportion',
  name: 'Proportion',
  family: 'Ensemble',
  tagline: 'Estimer la part d’une couleur dans un mélange',
  brief: 'Des points de deux couleurs vont s’afficher un instant.\nEnsuite, on te demandera quel pourcentage des points avait l’une des deux couleurs.',
  tolerance: 10,
  format: (v) => `${fmt(v)} %`,
  labels: { neg: 'sous-estimé', pos: 'surestimé', personaNeg: 'Le Sobre', personaPos: "L'Optimiste" },

  generate(rng, L) {
    const pair = rng.pick(PAIRS);
    const asked = rng.int(0, 1);
    const pts = scatter(rng, rng.int(60, 110), 410, 28);
    const k = Math.round(rng.float(0.15, 0.85) * pts.length);
    const first = new Set(rng.shuffle(pts.map((_, i) => i)).slice(0, k));
    const shares = [k / pts.length, 1 - k / pts.length];
    return {
      pair,
      asked,
      pts: pts.map((q, i) => ({ ...q, s: first.has(i) ? 0 : 1 })),
      pct: shares[asked] * 100,
      flash: Math.round(2400 - L * 900),
      start: rng.int(30, 70),
    };
  },

  draw(ctx, t) {
    for (const p of t.pts) circle(ctx.g, p.x, p.y, 11, t.pair[p.s].c);
  },

  async run(ctx, t) {
    const col = t.pair[t.asked];
    ctx.board.clear();
    ctx.hint('Regarde…');
    await ctx.wait(900);
    this.draw(ctx, t);
    await ctx.wait(t.flash);
    ctx.board.clear();
    circle(ctx.g, 500, 430, 46, col.c);
    text(ctx.g, `Quelle part de points ${col.nom} ?`, 500, 560, { size: 40, color: C.blanc });
    ctx.hint(`Quelle part de points ${col.nom} ?`);
    const s = ctx.slider({ min: 0, max: 100, label: `Pourcentage de points ${col.nom}`, format: (v) => `${v} % de ${col.nom}` });
    const btn = ctx.button('Valider', { disabled: true });
    s.onFirst(() => (btn.disabled = false));
    await ctx.clicked(btn);
    return s.value;
  },

  error: (a, t) => a - t.pct,
  describe: (t, a) =>
    String(a) === fmt(t.pct)
      ? `Il y avait exactement ${a} % de points ${t.pair[t.asked].nom}.`
      : `Tu as dit ${a} %, il y avait ${fmt(t.pct)} % de points ${t.pair[t.asked].nom}.`,

  reveal(ctx, t) {
    this.draw(ctx, t);
    text(ctx.g, `${fmt(t.pct)} % de ${t.pair[t.asked].nom}`, 500, 50, { color: C.verite, size: 38 });
  },
};

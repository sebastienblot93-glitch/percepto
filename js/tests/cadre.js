import { C, line, legend } from '../board.js';
import { clamp, fmt } from './util.js';

function scene(ctx, t, rod, color = C.toi) {
  const g = ctx.g;
  ctx.board.clear();
  g.save();
  g.translate(500, 500);
  g.rotate((t.frame * Math.PI) / 180);
  g.strokeStyle = C.trait;
  g.lineWidth = 10;
  g.strokeRect(-280, -280, 560, 560);
  g.restore();
  g.save();
  g.translate(500, 500);
  g.rotate((rod * Math.PI) / 180);
  line(g, 0, -210, 0, 210, color, 10);
  g.restore();
}

export default {
  id: 'cadre',
  name: 'Cadre penché',
  family: 'Illusion',
  tagline: 'Redresser un trait à l’intérieur d’un cadre incliné',
  brief: 'Redresse le trait pour qu’il soit parfaitement vertical. Attention, le cadre penche.',
  tolerance: 3.5,
  format: (v) => `${fmt(v, 1)}°`,
  labels: { neg: 'penché à l’opposé du cadre', pos: 'penché comme le cadre', personaNeg: "L'Indépendant", personaPos: "L'Influençable" },

  generate(rng, L) {
    return { frame: rng.sign() * rng.float(12 + L * 4, 26 + L * 6), rod0: rng.sign() * rng.float(6, 18) };
  },

  async run(ctx, t) {
    let rod = t.rod0;
    let lastX = null;
    scene(ctx, t, rod);
    ctx.hint('Fais glisser de gauche à droite pour tourner le trait (flèches ← → pour affiner).');
    const set = (v) => {
      rod = clamp(v, -45, 45);
      scene(ctx, t, rod);
    };
    ctx.pointer({
      down: (p) => (lastX = p.x),
      move: (p, active) => {
        if (!active || lastX === null) return;
        set(rod + (p.x - lastX) * 0.08);
        lastX = p.x;
      },
    });
    ctx.keys((e) => {
      if (e.key === 'ArrowLeft') set(rod - 0.25), e.preventDefault();
      if (e.key === 'ArrowRight') set(rod + 0.25), e.preventDefault();
    });
    await ctx.waitButton('Valider');
    return rod;
  },

  error: (a, t) => Math.sign(t.frame) * a,
  magnitude: (a) => Math.abs(a),
  describe: (t, a) => `Ton trait penchait de ${fmt(Math.abs(a), 1)}° vers la ${a > 0 ? 'droite' : 'gauche'}.`,

  reveal(ctx, t, a) {
    scene(ctx, t, a);
    line(ctx.g, 500, 80, 500, 920, C.verite, 4, [14, 10]);
    legend(ctx.g, [['Ton trait', C.toi], ['Vraie verticale', C.verite]]);
  },
};

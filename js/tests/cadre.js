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
  if (rod === null) return;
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
  brief: 'Trace un trait parfaitement vertical, comme un fil à plomb.\nLe cadre autour est penché exprès pour tromper ton œil : ne te fie pas à lui.',
  tolerance: 4.5,
  format: (v) => `${fmt(v, 1)}°`,
  labels: { neg: 'penché à l’opposé du cadre', pos: 'penché comme le cadre', personaNeg: "L'Indépendant", personaPos: "L'Influençable" },

  generate(rng, L) {
    return { frame: rng.sign() * rng.float(12 + L * 4, 26 + L * 6), rod0: rng.sign() * rng.float(6, 18) };
  },

  async run(ctx, t) {
    let rod = null;
    scene(ctx, t, rod);
    const btn = ctx.button('Valider', { disabled: true });
    ctx.hint('Touche le plateau loin du centre pour orienter le trait, ajuste en glissant (flèches ← → pour affiner).');
    const set = (v) => {
      rod = clamp(v, -89, 89);
      btn.disabled = false;
      scene(ctx, t, rod);
    };
    // Le trait passe par le centre et pointe vers le doigt.
    const fromPoint = (p) => {
      const dx = p.x - 500;
      const dy = p.y - 500;
      if (Math.hypot(dx, dy) < 40) return;
      let a = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (a > 90) a -= 180;
      if (a < -90) a += 180;
      set(a);
    };
    ctx.pointer({ down: fromPoint, move: (p, active) => active && fromPoint(p) });
    ctx.keys((e) => {
      if (e.key === 'ArrowLeft') set((rod ?? 0) - 0.25), e.preventDefault();
      if (e.key === 'ArrowRight') set((rod ?? 0) + 0.25), e.preventDefault();
    });
    await ctx.clicked(btn);
    return rod;
  },

  error: (a, t) => Math.sign(t.frame) * a,
  magnitude: (a) => Math.abs(a),
  describe: (t, a) =>
    fmt(Math.abs(a), 1) === '0,0'
      ? 'Ton trait est parfaitement vertical.'
      : `Ton trait penchait de ${fmt(Math.abs(a), 1)}° vers la ${a > 0 ? 'droite' : 'gauche'}.`,

  reveal(ctx, t, a) {
    scene(ctx, t, a);
    line(ctx.g, 500, 80, 500, 920, C.verite, 4, [14, 10]);
    legend(ctx.g, [['Ton trait', C.toi], ['Vraie verticale', C.verite]]);
  },
};

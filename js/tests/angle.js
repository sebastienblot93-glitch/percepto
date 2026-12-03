import { C, circle, line, text, legend } from '../board.js';
import { angleOf, polar, wrap180, fmt } from './util.js';

const R = 390;

function arc(g, deg1, deg2, r, color, lw = 3) {
  g.beginPath();
  g.arc(500, 500, r, (-deg1 * Math.PI) / 180, (-deg2 * Math.PI) / 180, deg2 > deg1);
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.stroke();
}

export default {
  id: 'angle',
  name: 'Angle',
  family: 'Espace',
  tagline: 'Former un angle donné, sans rapporteur',
  brief: (t) => `Trace un trait qui forme un angle de ${t.target}° avec le pointillé.\nTourne dans le sens de la petite flèche, c’est-à-dire dans le sens inverse des aiguilles d’une montre.`,
  tolerance: 8.5,
  format: (v) => `${fmt(v)}°`,
  labels: { neg: 'trop fermé', pos: 'trop ouvert', personaNeg: 'Le Minimaliste', personaPos: 'Le Généreux' },

  generate(rng, L) {
    let target;
    do target = L < 0.5 ? rng.int(20, 160) : rng.int(20, 340);
    while (Math.abs(target - 180) < 12);
    return { ref: rng.float(0, 360), target };
  },

  drawBase(ctx, t) {
    const g = ctx.g;
    const a = polar(t.ref, R);
    line(g, 500, 500, a.x, a.y, C.trait, 5, [14, 12]);
    arc(g, t.ref + 8, t.ref + 44, 80, C.dim, 3);
    const tip = polar(t.ref + 44, 80);
    circle(g, tip.x, tip.y, 6, C.dim);
  },

  async run(ctx, t) {
    let dir = null;
    const draw = () => {
      ctx.board.clear();
      this.drawBase(ctx, t);
      if (dir !== null) {
        // L'arc montre l'angle ouvert depuis le pointillé, dans le sens demandé.
        const open = (((dir - t.ref) % 360) + 360) % 360;
        if (open > 1) arc(ctx.g, t.ref, t.ref + open, 120, C.dim, 4);
        const b = polar(dir, R);
        line(ctx.g, 500, 500, b.x, b.y, C.toi, 7);
      }
      circle(ctx.g, 500, 500, 10, C.blanc);
      text(ctx.g, `${t.target}°`, 500, 52, { size: 44, color: C.blanc });
    };
    draw();
    ctx.hint('Touche le plateau dans la direction voulue, puis ajuste en glissant (flèches ← → pour affiner).');
    const btn = ctx.button('Valider', { disabled: true });
    const set = (d) => {
      dir = d;
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: (p) => set(angleOf(p)), move: (p, active) => active && set(angleOf(p)) });
    ctx.keys((e) => {
      if (e.key === 'ArrowLeft') set((dir ?? t.ref) + 0.5), e.preventDefault();
      if (e.key === 'ArrowRight') set((dir ?? t.ref) - 0.5), e.preventDefault();
    });
    await ctx.clicked(btn);
    return (((dir - t.ref) % 360) + 360) % 360;
  },

  error: (a, t) => wrap180(a - t.target),
  describe: (t, a, exact) => (exact ? `Ton trait fait exactement ${t.target}°.` : `Ton angle mesurait ${fmt(a)}° au lieu de ${t.target}°.`),

  reveal(ctx, t, a) {
    const g = ctx.g;
    this.drawBase(ctx, t);
    const tv = polar(t.ref + t.target, R);
    const av = polar(t.ref + a, R);
    line(g, 500, 500, tv.x, tv.y, C.verite, 7);
    line(g, 500, 500, av.x, av.y, C.toi, 7);
    const d = wrap180(a - t.target);
    if (Math.abs(d) > 0.5) {
      const from = t.ref + t.target;
      arc(g, Math.min(from, from + d), Math.max(from, from + d), R + 30, C.blanc, 3);
      const mid = polar(from + d / 2, R + 70);
      text(g, `${fmt(Math.abs(d))}°`, mid.x, mid.y, { size: 30, color: C.blanc });
    }
    circle(g, 500, 500, 10, C.blanc);
    legend(g);
  },
};

import { C, circle, line, text, legend, roundRect } from '../board.js';
import { fmt } from './util.js';

const XL = 110; // début du trait visible
const B0 = 440; // bord gauche de la bande
const B1 = 620; // bord droit de la bande (où l'on touche)

export default {
  id: 'traitcache',
  name: 'Le trait caché',
  family: 'Illusion',
  tagline: 'Retrouver où ressort un trait passé derrière une bande',
  brief: 'Un trait oblique passe derrière une bande grise. Touche le bord droit de la bande à l’endroit exact où le trait ressortirait s’il continuait tout droit.',
  tolerance: 20,
  format: (v) => `${fmt(v)} px`,
  labels: { neg: 'trop bas', pos: 'trop haut' },

  generate(rng, L) {
    const ang = rng.sign() * rng.float(18, 40 - L * 8); // pente en degrés
    const y0 = rng.float(300, 700);
    const slope = -Math.tan((ang * Math.PI) / 180); // y écran
    const yb = y0 + slope * (B0 - XL);
    const yt = y0 + slope * (B1 - XL);
    if (yb < 130 || yb > 870 || yt < 130 || yt > 870) return { y0: 500, slope: -0.5, yb: 500 - 0.5 * (B0 - XL), yt: 500 - 0.5 * (B1 - XL) };
    return { y0, slope, yb, yt };
  },

  base(ctx, t) {
    const g = ctx.g;
    line(g, XL, t.y0, B0, t.yb, C.blanc, 8);
    roundRect(g, B0, 80, B1 - B0, 840, 6, '#56637A');
    line(g, B1, 80, B1, 920, C.trait, 3, [10, 10]);
  },

  async run(ctx, t) {
    let y = null;
    const draw = () => {
      ctx.board.clear();
      this.base(ctx, t);
      if (y !== null) circle(ctx.g, B1, y, 14, C.toi);
    };
    draw();
    ctx.hint('Touche le pointillé à droite de la bande, ajuste en glissant.');
    const btn = ctx.button('Valider', { disabled: true });
    const set = (p) => {
      y = Math.max(80, Math.min(920, p.y));
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: set, move: (p, active) => active && set(p) });
    await ctx.clicked(btn);
    return y;
  },

  error: (a, t) => t.yt - a,
  magnitude: (a, t) => Math.abs(a - t.yt),

  reveal(ctx, t, a) {
    const g = ctx.g;
    this.base(ctx, t);
    g.save();
    g.globalAlpha = 0.5;
    line(g, B0, t.yb, B1, t.yt, C.verite, 6, [12, 10]);
    g.restore();
    line(g, B1, t.yt, 920, t.yt + t.slope * (920 - B1), C.verite, 8);
    circle(g, B1, t.yt, 14, C.verite);
    circle(g, B1, a, 14, C.toi);
    text(g, 'le trait continuait ici', B1 + 20, t.yt - 40, { size: 24, color: C.verite, align: 'left' });
    legend(g, [['Ton point', C.toi], ['Vraie sortie', C.verite]]);
  },
};

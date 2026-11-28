import { C, circle, line, text, legend } from '../board.js';
import { polar, fmt } from './util.js';

export default {
  id: 'compas',
  name: 'Le compas',
  family: 'Espace',
  tagline: 'Reporter une longueur dans une autre direction',
  brief: 'Trace sur le pointillé un segment aussi long que le segment blanc.\nTon segment part du début du pointillé : touche l’endroit où il doit s’arrêter.',
  tolerance: 8,
  format: (v) => `${fmt(v)} %`,
  labels: { neg: 'trop court', pos: 'trop long', personaNeg: 'Le Prudent', personaPos: 'Le Généreux' },

  generate(rng, L) {
    const len = rng.float(200, 320);
    const horiz = rng.next() < 0.5;
    // Le segment et le pointillé ne sont jamais dans le même sens : c'est là que l'œil se trompe.
    const angA = horiz ? rng.float(-12, 12) : 90 + rng.float(-12, 12);
    const angB = horiz ? 90 + rng.float(-25, 25) * L : rng.float(-25, 25) * L;
    return {
      len,
      // le segment modèle et le pointillé ne se croisent jamais
      a: { x: horiz ? 110 : 170, y: horiz ? 170 : 660, ang: angA },
      b: { x: horiz ? 690 : 400, y: horiz ? 890 : 780, ang: angB },
    };
  },

  base(ctx, t) {
    const g = ctx.g;
    const e = polar(t.a.ang, t.len, t.a.x, t.a.y);
    line(g, t.a.x, t.a.y, e.x, e.y, C.blanc, 10);
    const r = polar(t.b.ang, 760, t.b.x, t.b.y);
    line(g, t.b.x, t.b.y, r.x, r.y, C.dim, 4, [12, 12]);
    circle(g, t.b.x, t.b.y, 14, C.toi);
  },

  // Projette le toucher sur le pointillé et renvoie la longueur obtenue.
  project(t, p) {
    const a = (t.b.ang * Math.PI) / 180;
    const ux = Math.cos(a);
    const uy = -Math.sin(a);
    return Math.max(10, (p.x - t.b.x) * ux + (p.y - t.b.y) * uy);
  },

  async run(ctx, t) {
    let len = null;
    const draw = () => {
      ctx.board.clear();
      this.base(ctx, t);
      if (len !== null) {
        const e = polar(t.b.ang, len, t.b.x, t.b.y);
        line(ctx.g, t.b.x, t.b.y, e.x, e.y, C.toi, 10);
      }
    };
    draw();
    ctx.hint('Touche le pointillé là où ton segment doit s’arrêter, ajuste en glissant.');
    const btn = ctx.button('Valider', { disabled: true });
    const set = (p) => {
      len = this.project(t, p);
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: set, move: (p, active) => active && set(p) });
    await ctx.clicked(btn);
    return len;
  },

  error: (a, t) => ((a - t.len) / t.len) * 100,
  describe: (t, a) =>
    fmt((a / t.len) * 100) === '100' ? 'Ton segment a exactement la longueur du blanc.' : `Ton segment mesurait ${fmt((a / t.len) * 100)} % du segment blanc.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    this.base(ctx, t);
    const e1 = polar(t.b.ang, t.len, t.b.x, t.b.y);
    const e2 = polar(t.b.ang, a, t.b.x, t.b.y);
    line(g, t.b.x, t.b.y, e2.x, e2.y, C.toi, 10);
    circle(g, e1.x, e1.y, 14, C.verite);
    text(g, 'bonne longueur', e1.x + 30, e1.y, { size: 24, color: C.verite, align: 'left' });
    legend(g, [['Ton segment', C.toi], ['Bonne longueur', C.verite]]);
  },
};

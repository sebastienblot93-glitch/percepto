import { C, circle, line, caliper, legend } from '../board.js';
import { polar, fmt } from './util.js';

function cross(g) {
  line(g, 470, 500, 530, 500, C.blanc, 5);
  line(g, 500, 470, 500, 530, C.blanc, 5);
}

export default {
  id: 'peripherie',
  name: 'Périphérie',
  family: 'Vision',
  tagline: 'Situer un éclair vu du coin de l’œil',
  brief: 'Garde les yeux sur la croix centrale. Un point va flasher sur le côté : retrouve sa position.',
  tolerance: 50,
  format: (v) => `${fmt(v)} px`,
  labels: { neg: 'trop près du centre', pos: 'trop près du bord', personaNeg: 'Le Casanier', personaPos: "L'Explorateur" },

  generate(rng, L) {
    const r = rng.float(260, 430);
    const p = polar(rng.float(0, 360), r);
    return { ...p, r, delay: rng.int(800, 1800), dur: Math.round(300 - L * 140), size: Math.round(20 - L * 6) };
  },

  async run(ctx, t) {
    const g = ctx.g;
    ctx.board.clear();
    cross(g);
    ctx.hint('Fixe la croix…');
    await ctx.wait(t.delay);
    circle(g, t.x, t.y, t.size, C.blanc);
    await ctx.wait(t.dur);
    ctx.board.clear();
    cross(g);
    ctx.hint('Clique à l’endroit où le point est apparu.');
    const btn = ctx.button('Valider', { disabled: true });
    let ans = null;
    ctx.pointer({
      down: (p) => {
        ans = p;
        btn.disabled = false;
        ctx.board.clear();
        cross(g);
        circle(g, p.x, p.y, 14, C.toi);
      },
    });
    await ctx.clicked(btn);
    return ans;
  },

  error: (a, t) => Math.hypot(a.x - 500, a.y - 500) - t.r,
  magnitude: (a, t) => Math.hypot(a.x - t.x, a.y - t.y),

  reveal(ctx, t, a) {
    const g = ctx.g;
    cross(g);
    if (Math.hypot(a.x - t.x, a.y - t.y) > 30) caliper(g, a.x, a.y, t.x, t.y, '', 0);
    circle(g, t.x, t.y, 14, C.verite);
    circle(g, a.x, a.y, 14, C.toi);
    legend(g);
  },
};

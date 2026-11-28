import { C, circle, line, text, legend } from '../board.js';
import { fmt } from './util.js';

function reflect(p, th) {
  // miroir passant par le centre, d'angle th (degrés, sens antihoraire)
  const a = (th * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = -Math.sin(a);
  const dx = p.x - 500;
  const dy = p.y - 500;
  const d = dx * ux + dy * uy;
  return { x: 500 + 2 * d * ux - dx, y: 500 + 2 * d * uy - dy };
}

function mirror(g, th) {
  const a = (th * Math.PI) / 180;
  const ux = Math.cos(a) * 700;
  const uy = -Math.sin(a) * 700;
  g.save();
  g.shadowColor = 'rgba(200,220,255,0.6)';
  g.shadowBlur = 14;
  line(g, 500 - ux, 500 - uy, 500 + ux, 500 + uy, '#C9D8EE', 8);
  g.restore();
}

export default {
  id: 'miroir',
  name: 'Le miroir',
  family: 'Espace',
  tagline: 'Placer le reflet d’un point dans un miroir penché',
  brief: 'Le trait est un miroir. Où apparaît le reflet du point blanc ?\nTouche cet endroit : de l’autre côté du miroir, à la même distance que le point.',
  tolerance: 40,
  format: (v) => `${fmt(v)} px`,
  labels: null,

  generate(rng, L) {
    for (let i = 0; i < 40; i++) {
      const th = L < 0.4 ? rng.pick([30, 45, 60, 120, 135, 150]) + rng.float(-4, 4) : rng.float(10, 170);
      if (Math.abs(th - 90) < 8) continue;
      const p = { x: rng.float(120, 880), y: rng.float(120, 880) };
      const q = reflect(p, th);
      const dist = Math.hypot(p.x - q.x, p.y - q.y) / 2;
      if (dist < 110 || dist > 340 || q.x < 100 || q.x > 900 || q.y < 100 || q.y > 900) continue;
      return { th, p, q };
    }
    return { th: 45, p: { x: 300, y: 250 }, q: reflect({ x: 300, y: 250 }, 45) };
  },

  async run(ctx, t) {
    let a = null;
    const draw = () => {
      ctx.board.clear();
      mirror(ctx.g, t.th);
      circle(ctx.g, t.p.x, t.p.y, 16, C.blanc);
      if (a) circle(ctx.g, a.x, a.y, 14, C.toi);
    };
    draw();
    ctx.hint('Touche l’endroit du reflet, ajuste en glissant.');
    const btn = ctx.button('Valider', { disabled: true });
    const set = (p) => {
      a = p;
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: set, move: (p, active) => active && set(p) });
    await ctx.clicked(btn);
    return a;
  },

  error: (a, t) => Math.hypot(a.x - t.q.x, a.y - t.q.y),

  reveal(ctx, t, a) {
    const g = ctx.g;
    mirror(g, t.th);
    line(g, t.p.x, t.p.y, t.q.x, t.q.y, C.trait, 3, [10, 10]);
    circle(g, t.p.x, t.p.y, 16, C.blanc);
    circle(g, t.q.x, t.q.y, 16, C.verite);
    circle(g, a.x, a.y, 14, C.toi);
    text(g, 'le pointillé croise le miroir à angle droit', 500, 50, { size: 22, color: C.trait, weight: 400 });
    legend(g, [['Ton reflet', C.toi], ['Vrai reflet', C.verite]]);
  },
};

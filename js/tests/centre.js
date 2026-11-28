import { C, circle, line, legend } from '../board.js';
import { fmt } from './util.js';

// Centre de gravité (centroïde) d'un polygone.
function centroid(pts) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const c = p.x * q.y - q.x * p.y;
    a += c;
    cx += (p.x + q.x) * c;
    cy += (p.y + q.y) * c;
  });
  a /= 2;
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

function poly(g, pts, fill) {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

export default {
  id: 'centre',
  name: 'Le point d’équilibre',
  family: 'Espace',
  tagline: 'Trouver où une forme tiendrait en équilibre sur un doigt',
  brief: 'Voici une plaque découpée dans un carton. Touche le point exact où elle tiendrait en équilibre sur la pointe d’un crayon (son centre de gravité).',
  tolerance: 28,
  format: (v) => `${fmt(v)} px`,
  labels: null,

  generate(rng, L) {
    const n = rng.int(6, 9);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng.float(-0.25, 0.25);
      const r = rng.float(170 - L * 40, 400);
      pts.push({ x: 500 + Math.cos(a) * r * 1.05, y: 500 + Math.sin(a) * r });
    }
    return { pts, c: centroid(pts) };
  },

  async run(ctx, t) {
    let p0 = null;
    const draw = () => {
      ctx.board.clear();
      poly(ctx.g, t.pts, '#D9C29A');
      if (p0) circle(ctx.g, p0.x, p0.y, 14, C.toi);
    };
    draw();
    ctx.hint('Touche le point d’équilibre, ajuste en glissant.');
    const btn = ctx.button('Valider', { disabled: true });
    const set = (p) => {
      p0 = p;
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: set, move: (p, active) => active && set(p) });
    await ctx.clicked(btn);
    return p0;
  },

  error: (a, t) => Math.hypot(a.x - t.c.x, a.y - t.c.y),

  reveal(ctx, t, a) {
    const g = ctx.g;
    poly(g, t.pts, '#D9C29A');
    if (Math.hypot(a.x - t.c.x, a.y - t.c.y) > 20) line(g, a.x, a.y, t.c.x, t.c.y, '#3A2A1A', 3, [8, 8]);
    circle(g, t.c.x, t.c.y, 16, C.verite);
    circle(g, a.x, a.y, 14, C.toi);
    legend(g, [['Ton point', C.toi], ['Équilibre', C.verite]]);
  },
};

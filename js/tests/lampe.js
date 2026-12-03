import { C, circle, line, legend } from '../board.js';
import { scatter, angleOf, polar, wrap180, fmt } from './util.js';

const RING = 455;

function lamp(g, p, color) {
  circle(g, p.x, p.y, 34, color + '33');
  circle(g, p.x, p.y, 20, color);
}

export default {
  id: 'lampe',
  name: 'La lampe',
  family: 'Physique intuitive',
  tagline: 'Retrouver une source de lumière d’après les ombres',
  brief: 'Des piquets projettent leurs ombres. D’où vient la lumière ?\nPlace la lampe sur le cercle pointillé, à l’endroit qui donnerait ces ombres.',
  tolerance: 5.5,
  format: (v) => `${fmt(v)}°`,
  labels: { neg: 'décalé dans le sens horaire', pos: 'décalé dans le sens antihoraire' },

  generate(rng, L) {
    const theta = rng.float(0, 360);
    const src = polar(theta, RING);
    const k = 0.3 - L * 0.13;
    const posts = scatter(rng, L < 0.5 ? 3 : 4, 230, 130).map((p) => {
      const dx = p.x - src.x;
      const dy = p.y - src.y;
      const d = Math.hypot(dx, dy);
      return { ...p, ux: dx / d, uy: dy / d, len: d * k };
    });
    return { theta, posts };
  },

  drawScene(ctx, t) {
    const g = ctx.g;
    g.save();
    g.setLineDash([6, 14]);
    circle(g, 500, 500, RING, null, C.dim, 2);
    g.restore();
    for (const p of t.posts) {
      const ex = p.x + p.ux * p.len;
      const ey = p.y + p.uy * p.len;
      const nx = -p.uy;
      const ny = p.ux;
      g.beginPath();
      g.moveTo(p.x + nx * 15, p.y + ny * 15);
      g.lineTo(ex + nx * 9, ey + ny * 9);
      g.lineTo(ex - nx * 9, ey - ny * 9);
      g.lineTo(p.x - nx * 15, p.y - ny * 15);
      g.closePath();
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fill();
      circle(g, p.x, p.y, 16, C.trait);
    }
  },

  async run(ctx, t) {
    let ang = null;
    const draw = () => {
      ctx.board.clear();
      this.drawScene(ctx, t);
      if (ang !== null) lamp(ctx.g, polar(ang, RING), C.toi);
    };
    draw();
    ctx.hint('Fais glisser pour placer la lampe sur le cercle pointillé.');
    const btn = ctx.button('Valider', { disabled: true });
    const set = (a) => {
      ang = a;
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: (p) => set(angleOf(p)), move: (p, active) => active && set(angleOf(p)) });
    ctx.keys((e) => {
      if (ang === null) return;
      if (e.key === 'ArrowLeft') set(ang + 1), e.preventDefault();
      if (e.key === 'ArrowRight') set(ang - 1), e.preventDefault();
    });
    await ctx.clicked(btn);
    return ang;
  },

  error: (a, t) => wrap180(a - t.theta),

  reveal(ctx, t, a) {
    const g = ctx.g;
    const src = polar(t.theta, RING);
    for (const p of t.posts) line(g, src.x, src.y, p.x + p.ux * p.len, p.y + p.uy * p.len, C.verite + '88', 2, [8, 10]);
    this.drawScene(ctx, t);
    lamp(g, src, C.verite);
    lamp(g, polar(a, RING), C.toi);
    legend(g);
  },
};

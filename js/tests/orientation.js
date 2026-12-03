import { C, circle, line, text, legend } from '../board.js';
import { scatter, angleOf, polar, wrap90, fmt } from './util.js';

function seg(g, x, y, o, half, color, lw) {
  const a = polar(o, half, x, y);
  const b = polar(o + 180, half, x, y);
  line(g, a.x, a.y, b.x, b.y, color, lw);
}

export default {
  id: 'orientation',
  name: 'Orientation moyenne',
  family: 'Ensemble',
  tagline: 'Trouver l’inclinaison moyenne d’un groupe de traits',
  brief: 'Des traits penchés vont s’afficher un instant.\nEnsuite, trace un seul trait qui a leur inclinaison moyenne.',
  tolerance: 7.5,
  format: (v) => `${fmt(v)}°`,
  labels: { neg: 'tourné dans le sens des aiguilles d’une montre', pos: 'tourné dans le sens inverse des aiguilles d’une montre' },

  generate(rng, L) {
    const mu = rng.float(0, 180);
    const sigma = 10 + L * 16;
    const lines = scatter(rng, Math.round(12 + L * 6), 380, 100).map((p) => {
      const z = (rng.next() + rng.next() + rng.next() - 1.5) * 2;
      return { ...p, o: mu + z * sigma };
    });
    let sx = 0;
    let sy = 0;
    for (const l of lines) {
      const a = (2 * l.o * Math.PI) / 180;
      sx += Math.cos(a);
      sy += Math.sin(a);
    }
    const mean = ((((Math.atan2(sy, sx) * 180) / Math.PI) / 2) % 180 + 180) % 180;
    return { lines, mean, flash: Math.round(2600 - L * 1000), start: rng.float(0, 180) };
  },

  async run(ctx, t) {
    const g = ctx.g;
    ctx.board.clear();
    ctx.hint('Regarde…');
    await ctx.wait(900);
    for (const l of t.lines) seg(g, l.x, l.y, l.o, 38, C.blanc, 7);
    await ctx.wait(t.flash);
    let o = null;
    const draw = () => {
      ctx.board.clear();
      if (o !== null) seg(g, 500, 500, o, 320, C.toi, 8);
      circle(g, 500, 500, 10, C.blanc);
    };
    draw();
    ctx.hint('Touche le plateau pour tracer l’inclinaison moyenne, puis ajuste en glissant.');
    const btn = ctx.button('Valider', { disabled: true });
    const set = (v) => {
      o = ((v % 180) + 180) % 180;
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: (p) => set(angleOf(p)), move: (p, active) => active && set(angleOf(p)) });
    ctx.keys((e) => {
      if (e.key === 'ArrowLeft') set((o ?? 90) + 0.5), e.preventDefault();
      if (e.key === 'ArrowRight') set((o ?? 90) - 0.5), e.preventDefault();
    });
    await ctx.clicked(btn);
    return o;
  },

  error: (a, t) => wrap90(a - t.mean),

  reveal(ctx, t, a) {
    const g = ctx.g;
    for (const l of t.lines) seg(g, l.x, l.y, l.o, 38, C.dim, 6);
    seg(g, 500, 500, t.mean, 320, C.verite, 8);
    seg(g, 500, 500, a, 320, C.toi, 8);
    circle(g, 500, 500, 10, C.blanc);
    text(g, `écart ${fmt(Math.abs(wrap90(a - t.mean)))}°`, 500, 52, { size: 32, color: C.blanc });
    legend(g);
  },
};

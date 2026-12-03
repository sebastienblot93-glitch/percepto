import { C, circle, roundRect, text, legend } from '../board.js';
import { fmt, secs } from './util.js';

const Y = 500;

function positions(t, ms) {
  const m = Math.min(ms, t.tc);
  return { a: t.xc - t.r - t.vA * (t.tc - m), b: t.xc + t.r + t.vB * (t.tc - m) };
}

export default {
  id: 'collision',
  name: 'Collision',
  family: 'Physique intuitive',
  tagline: 'Prédire l’instant d’un choc caché',
  brief: 'Deux disques avancent l’un vers l’autre, puis passent derrière un cache.\nTouche l’écran à l’instant où ils se percutent. Garde bien leur vitesse en tête.',
  tolerance: 110,
  format: (v) => `${fmt(v)} ms`,
  labels: { neg: 'trop tôt', pos: 'trop tard', personaNeg: 'Le Pressé', personaPos: 'Le Flegmatique' },

  generate(rng, L) {
    const r = 26;
    const xc = rng.float(420, 580);
    const tc = rng.int(1800, 2500);
    const H = 500 + L * 600;
    const maxA = (xc - r - 40) / tc;
    const maxB = (960 - xc - r) / tc;
    const vA = rng.float(maxA * 0.45, maxA);
    const vB = rng.float(maxB * 0.45, maxB);
    const hA = Math.min(H * rng.float(0.85, 1.15), tc - 500);
    const hB = Math.min(H * rng.float(0.85, 1.15), tc - 500);
    return { r, xc, tc, vA, vB, coverL: xc - r - vA * hA, coverR: xc + r + vB * hB };
  },

  draw(ctx, t, ms, alpha = 1) {
    const g = ctx.g;
    const p = positions(t, ms);
    ctx.board.clear();
    circle(g, p.a, Y, t.r, C.blanc);
    circle(g, p.b, Y, t.r, C.lavande);
    g.save();
    g.globalAlpha = alpha;
    roundRect(g, t.coverL, 370, t.coverR - t.coverL, 260, 18, C.cache, C.dim, 3);
    g.restore();
  },

  run(ctx, t) {
    ctx.hint('Touche l’écran n’importe où au moment du choc.');
    return new Promise((resolve) => {
      let t0 = null;
      let tapAt = null;
      ctx.taps((now) => {
        if (t0 !== null && tapAt === null) tapAt = now - t0;
      });
      ctx.animate((el, now) => {
        if (t0 === null) t0 = now;
        const ms = now - t0;
        this.draw(ctx, t, ms);
        if (tapAt !== null) {
          resolve(tapAt);
          return false;
        }
        if (ms > t.tc + 2500) {
          resolve(ms);
          return false;
        }
      });
    });
  },

  error: (a, t) => a - t.tc,
  describe: (t, a, exact) =>
    exact
      ? `Tu as touché pile au moment du choc, à ${fmt(t.tc / 1000, 2)} s.`
      : ((s) => `Le choc avait lieu à ${s[0]} s, tu as touché à ${s[1]} s.`)(secs(t.tc, a)),

  reveal(ctx, t, a) {
    const g = ctx.g;
    this.draw(ctx, t, t.tc, 0.35);
    const c = positions(t, t.tc);
    circle(g, c.a, Y, t.r, null, C.verite, 5);
    circle(g, c.b, Y, t.r, null, C.verite, 5);
    if (a < t.tc) {
      const p = positions(t, a);
      circle(g, p.a, Y, t.r, null, C.toi, 5);
      circle(g, p.b, Y, t.r, null, C.toi, 5);
    }
    text(g, a < t.tc ? 'Les disques au moment de ta frappe' : 'Tu as tapé après le choc', 500, 300, { size: 30, color: C.toi });
    text(g, 'Le choc', 500, 700, { size: 30, color: C.verite });
    legend(g);
  },
};

import { C, circle, text } from '../board.js';
import { fmt } from './util.js';

const LIMIT = 30000;
const PENALTY = 1500;
const R = 20;

function positions(t, ms) {
  return t.dots.map((d) => {
    // rebonds sur les bords, calculés directement à partir du temps
    const fold = (p0, v, lo, hi) => {
      const span = hi - lo;
      let p = (((p0 - lo + v * ms) % (2 * span)) + 2 * span) % (2 * span);
      return lo + (p > span ? 2 * span - p : p);
    };
    return { x: fold(d.x, d.vx, 60, 940), y: fold(d.y, d.vy, 60, 940) };
  });
}

export default {
  id: 'foule',
  name: 'La foule',
  family: 'Attention',
  tagline: 'Repérer le seul point plus lent que les autres',
  brief: 'Des points se déplacent tous à la même vitesse, sauf un, nettement plus lent. Touche ce point le plus vite possible. Chaque erreur coûte 1,5 s.',
  tolerance: 7000,
  format: (v) => `${fmt(v / 1000, 1)} s`,
  labels: null,

  generate(rng, L) {
    const n = Math.round(12 + L * 10);
    const speed = 0.2 + L * 0.06; // unités par ms
    const slow = rng.int(0, n - 1);
    const ratio = 0.55 + L * 0.15;
    const dots = Array.from({ length: n }, (_, i) => {
      const a = rng.float(0, Math.PI * 2);
      const v = speed * (i === slow ? ratio : 1);
      return { x: rng.float(100, 900), y: rng.float(100, 900), vx: Math.cos(a) * v, vy: Math.sin(a) * v };
    });
    return { dots, slow };
  },

  run(ctx, t) {
    ctx.hint('Touche le point le plus lent.');
    return new Promise((resolve) => {
      let t0 = null;
      let ms = 0;
      let penalty = 0;
      const wrong = [];
      ctx.pointer({
        down: (p) => {
          if (t0 === null) return;
          const pos = positions(t, ms);
          let hit = -1;
          let best = 60;
          pos.forEach((q, i) => {
            const d = Math.hypot(q.x - p.x, q.y - p.y);
            if (d < best) (best = d), (hit = i);
          });
          if (hit === t.slow) resolve({ time: Math.min(LIMIT, ms + penalty), at: ms });
          else {
            penalty += PENALTY;
            wrong.push({ ...p, until: ms + 600 });
          }
        },
      });
      ctx.animate((el, now) => {
        if (t0 === null) t0 = now;
        ms = el;
        ctx.board.clear();
        for (const q of positions(t, ms)) circle(ctx.g, q.x, q.y, R, C.blanc);
        for (const w of wrong) if (w.until > ms) text(ctx.g, '✕', w.x, w.y, { size: 54, color: C.erreur });
        if (ms + penalty > LIMIT) {
          resolve({ time: LIMIT, at: ms });
          return false;
        }
      });
    });
  },

  error: (a) => a.time,
  gapText: (a) => (a.time >= LIMIT ? 'Pas trouvé à temps.' : `Trouvé en ${fmt(a.time / 1000, 1)} s.`),
  describe: () => 'Moins de 2 secondes vaut presque 100.',

  reveal(ctx, t, a) {
    const g = ctx.g;
    const pos = positions(t, a.at);
    pos.forEach((q, i) => circle(g, q.x, q.y, R, i === t.slow ? C.verite : C.dim));
    const s = pos[t.slow];
    circle(g, s.x, s.y, R + 22, null, C.verite, 5);
    text(g, 'le plus lent', s.x, s.y + (s.y > 800 ? -70 : 70), { size: 28, color: C.verite });
  },
};

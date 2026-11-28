import { C, line, legend } from '../board.js';
import { clamp, fmt } from './util.js';

const TOP = 60;
const BOT = 940;
const Y_UP = 350;
const Y_LOW = 790;

function scene(ctx, t, len) {
  const g = ctx.g;
  ctx.board.clear();
  // traverses, de plus en plus serrées vers l'horizon
  for (let i = 1; i <= 12; i++) {
    const k = 1 - Math.pow(i / 13, 1.6);
    const y = TOP + (BOT - TOP) * k;
    const half = (t.w * (y - TOP)) / (BOT - TOP);
    line(g, 500 - half * 1.08, y, 500 + half * 1.08, y, C.cache, 6);
  }
  line(g, 500 - t.w, BOT, 496, TOP, C.trait, 6);
  line(g, 500 + t.w, BOT, 504, TOP, C.trait, 6);
  const upLen = t.upperAdj ? len : t.ref;
  const lowLen = t.upperAdj ? t.ref : len;
  line(g, 500 - upLen / 2, Y_UP, 500 + upLen / 2, Y_UP, t.upperAdj ? C.toi : C.blanc, 16);
  line(g, 500 - lowLen / 2, Y_LOW, 500 + lowLen / 2, Y_LOW, t.upperAdj ? C.blanc : C.toi, 16);
}

export default {
  id: 'rails',
  name: 'Les rails',
  family: 'Illusion',
  tagline: 'Égaliser deux barres malgré la perspective',
  brief: 'Règle la barre bleue pour qu’elle ait exactement la même longueur à l’écran que la barre blanche.',
  tolerance: 6,
  format: (v) => `${fmt(v, 1)} %`,
  labels: { neg: 'à contre-courant de l’illusion', pos: 'dans le sens de l’illusion', personaNeg: 'Le Sceptique', personaPos: 'Le Rêveur' },

  generate(rng, L) {
    const ref = rng.float(150, 200);
    return { w: 300 + L * 90, ref, upperAdj: rng.next() < 0.5, start: ref * rng.sign() * rng.float(0.12, 0.28) + ref };
  },

  async run(ctx, t) {
    let len = t.start;
    let lastX = null;
    scene(ctx, t, len);
    ctx.hint('Fais glisser de gauche à droite pour régler la barre bleue (flèches ← → pour affiner).');
    const set = (v) => {
      len = clamp(v, 60, 420);
      scene(ctx, t, len);
    };
    ctx.pointer({
      down: (p) => (lastX = p.x),
      move: (p, active) => {
        if (!active || lastX === null) return;
        set(len + (p.x - lastX) * 0.25);
        lastX = p.x;
      },
    });
    ctx.keys((e) => {
      if (e.key === 'ArrowLeft') set(len - 1), e.preventDefault();
      if (e.key === 'ArrowRight') set(len + 1), e.preventDefault();
    });
    await ctx.waitButton('Valider');
    return len;
  },

  error: (a, t) => (t.upperAdj ? (t.ref - a) / t.ref : (a - t.ref) / t.ref) * 100,
  magnitude: (a, t) => (Math.abs(a - t.ref) / t.ref) * 100,
  describe: (t, a) => `Ta barre mesurait ${fmt((a / t.ref) * 100)} % de la barre blanche.`,

  reveal(ctx, t, a) {
    scene(ctx, t, a);
    const y = (t.upperAdj ? Y_UP : Y_LOW) - 34;
    line(ctx.g, 500 - t.ref / 2, y, 500 + t.ref / 2, y, C.verite, 8);
    legend(ctx.g, [['Ta barre', C.toi], ['Bonne longueur', C.verite]]);
  },
};

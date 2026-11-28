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
  const bar = (l, y, adj) => {
    if (!adj) return line(g, 500 - l / 2, y, 500 + l / 2, y, C.blanc, 16);
    if (l !== null) return line(g, 500 - l / 2, y, 500 + l / 2, y, C.toi, 16);
    // Pas encore de barre : un simple repère montre où la tracer.
    g.save();
    g.beginPath();
    g.arc(500, y, 9, 0, Math.PI * 2);
    g.fillStyle = C.trait;
    g.fill();
    g.restore();
  };
  bar(upLen, Y_UP, t.upperAdj);
  bar(lowLen, Y_LOW, !t.upperAdj);
}

export default {
  id: 'rails',
  name: 'Les rails',
  family: 'Illusion',
  tagline: 'Égaliser deux barres malgré la perspective',
  brief: 'Trace une barre aussi longue que la barre blanche.\nTa barre se place au point gris, entre deux rails qui fuient au loin : la perspective va te tromper.',
  tolerance: 7,
  format: (v) => `${fmt(v, 1)} %`,
  labels: { neg: 'à contre-courant de l’illusion', pos: 'dans le sens de l’illusion', personaNeg: 'Le Sceptique', personaPos: 'Le Rêveur' },

  generate(rng, L) {
    const ref = rng.float(150, 200);
    return { w: 300 + L * 90, ref, upperAdj: rng.next() < 0.5, start: ref * rng.sign() * rng.float(0.12, 0.28) + ref };
  },

  async run(ctx, t) {
    let len = null;
    scene(ctx, t, len);
    const btn = ctx.button('Valider', { disabled: true });
    ctx.hint('Touche le plateau pour fixer le bout de ta barre (elle part du centre), ajuste en glissant.');
    const set = (v) => {
      len = clamp(v, 30, 460);
      btn.disabled = false;
      scene(ctx, t, len);
    };
    const fromPoint = (p) => set(2 * Math.abs(p.x - 500));
    ctx.pointer({ down: fromPoint, move: (p, active) => active && fromPoint(p) });
    ctx.keys((e) => {
      if (e.key === 'ArrowLeft') set((len ?? t.ref) - 1), e.preventDefault();
      if (e.key === 'ArrowRight') set((len ?? t.ref) + 1), e.preventDefault();
    });
    await ctx.clicked(btn);
    return len;
  },

  error: (a, t) => (t.upperAdj ? (t.ref - a) / t.ref : (a - t.ref) / t.ref) * 100,
  magnitude: (a, t) => (Math.abs(a - t.ref) / t.ref) * 100,
  describe: (t, a) =>
    fmt((a / t.ref) * 100) === '100' ? 'Ta barre a exactement la longueur de la barre blanche.' : `Ta barre mesurait ${fmt((a / t.ref) * 100)} % de la barre blanche.`,

  reveal(ctx, t, a) {
    scene(ctx, t, a);
    const y = (t.upperAdj ? Y_UP : Y_LOW) - 34;
    line(ctx.g, 500 - t.ref / 2, y, 500 + t.ref / 2, y, C.verite, 8);
    legend(ctx.g, [['Ta barre', C.toi], ['Bonne longueur', C.verite]]);
  },
};

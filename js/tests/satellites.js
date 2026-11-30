import { C, circle, line, legend, text } from '../board.js';
import { fmt } from './util.js';

const CY = 470;
const DISC = '#F2A65A';

// Disque central entouré de « satellites » grands ou petits (illusion d'Ebbinghaus).
function ring(g, cx, ref, big, L) {
  const n = big ? 6 : 8;
  // plus c'est difficile, plus le contraste entre grands et petits satellites est fort
  const r = big ? ref * (1.25 + 0.6 * L) : ref * (0.55 - 0.2 * L);
  const d = ref + r + (big ? 26 : 16);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / 2;
    circle(g, cx + Math.cos(a) * d, CY + Math.sin(a) * d, r, '#56637A');
  }
}

function scene(ctx, t, r) {
  const g = ctx.g;
  ctx.board.clear();
  const xRef = t.refLeft ? 255 : 745;
  const xYou = t.refLeft ? 745 : 255;
  ring(g, xRef, t.ref, t.refBig, t.L);
  ring(g, xYou, t.ref, !t.refBig, t.L);
  circle(g, xRef, CY, t.ref, DISC);
  if (r === null) circle(g, xYou, CY, 9, C.trait);
  else circle(g, xYou, CY, r, C.toi);
  text(g, 'modèle', xRef, 120, { size: 28, color: C.trait, weight: 400 });
  text(g, 'le tien', xYou, 120, { size: 28, color: C.trait, weight: 400 });
}

export default {
  id: 'satellites',
  name: 'Les satellites',
  family: 'Illusion',
  tagline: 'Égaliser deux disques malgré leur entourage',
  brief: 'Règle ton disque pour qu’il ait la même taille que le disque orange.\nL’un est entouré de grands cercles, l’autre de petits : c’est l’illusion d’Ebbinghaus.',
  tolerance: 6,
  format: (v) => `${fmt(v, 1)} %`,
  labels: { neg: 'trop petit', pos: 'trop grand', personaNeg: 'Le Sceptique', personaPos: 'Le Rêveur' },

  generate(rng, L) {
    return { ref: rng.float(40, 50), refLeft: rng.next() < 0.5, refBig: rng.next() < 0.5, L };
  },

  async run(ctx, t) {
    let r = null;
    scene(ctx, t, r);
    ctx.hint('Fais glisser le curseur pour régler la taille de ton disque.');
    const s = ctx.slider({ min: 15, max: 95, step: 0.25, label: 'Taille de ton disque', format: () => 'Taille de ton disque' });
    const btn = ctx.button('Valider', { disabled: true });
    s.onFirst(() => (btn.disabled = false));
    ctx.on(s.el, 'input', () => {
      r = s.value;
      scene(ctx, t, r);
    });
    await ctx.clicked(btn);
    return r;
  },

  error: (a, t) => ((a - t.ref) / t.ref) * 100,
  describe: (t, a) =>
    fmt((a / t.ref) * 100) === '100' ? 'Ton disque a exactement la taille du modèle.' : `Ton disque mesurait ${fmt((a / t.ref) * 100)} % du modèle (en diamètre).`,

  reveal(ctx, t, a) {
    scene(ctx, t, a);
    const xYou = t.refLeft ? 745 : 255;
    circle(ctx.g, xYou, CY, t.ref, null, C.verite, 5);
    legend(ctx.g, [['Ton disque', C.toi], ['Bonne taille', C.verite]]);
  },
};

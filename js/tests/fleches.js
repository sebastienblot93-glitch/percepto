import { C, line, legend, text } from '../board.js';
import { clamp, fmt } from './util.js';

const Y_REF = 330;
const Y_YOU = 650;

// Un segment avec des pointes : vers l'extérieur (<—>) ou vers l'intérieur (>—<).
function arrowSeg(g, len, y, outward, color, fin) {
  const x1 = 500 - len / 2;
  const x2 = 500 + len / 2;
  line(g, x1, y, x2, y, color, 10);
  const dx = fin * Math.cos(Math.PI / 5);
  const dy = fin * Math.sin(Math.PI / 5);
  const s = outward ? 1 : -1;
  for (const [x, dir] of [[x1, -1], [x2, 1]]) {
    line(g, x, y, x - dir * s * -dx, y - dy, color, 7);
    line(g, x, y, x - dir * s * -dx, y + dy, color, 7);
  }
}

function scene(ctx, t, len) {
  const g = ctx.g;
  ctx.board.clear();
  arrowSeg(g, t.ref, Y_REF, t.refOut, C.blanc, t.fin);
  text(g, 'modèle', 500, Y_REF - 110, { size: 28, color: C.trait, weight: 400 });
  if (len === null) {
    g.beginPath();
    g.arc(500, Y_YOU, 9, 0, Math.PI * 2);
    g.fillStyle = C.trait;
    g.fill();
  } else arrowSeg(g, len, Y_YOU, !t.refOut, C.toi, t.fin);
  text(g, 'le tien', 500, Y_YOU + 120, { size: 28, color: C.trait, weight: 400 });
}

export default {
  id: 'fleches',
  name: 'Les flèches',
  family: 'Illusion',
  tagline: 'Égaliser deux traits malgré leurs pointes',
  brief: 'Trace un trait aussi long que le trait blanc, sans compter les pointes.\nTes pointes sont tournées dans l’autre sens : c’est l’illusion de Müller-Lyer, elle va te tromper.',
  tolerance: 7,
  format: (v) => `${fmt(v, 1)} %`,
  labels: { neg: 'trop court', pos: 'trop long', personaNeg: 'Le Sceptique', personaPos: 'Le Rêveur' },

  generate(rng, L) {
    return { ref: rng.float(260, 380), refOut: rng.next() < 0.5, fin: 45 + L * 35 };
  },

  async run(ctx, t) {
    let len = null;
    scene(ctx, t, len);
    const btn = ctx.button('Valider', { disabled: true });
    ctx.hint('Touche le plateau pour fixer le bout de ton trait (il part du centre), ajuste en glissant.');
    const set = (v) => {
      len = clamp(v, 40, 760);
      btn.disabled = false;
      scene(ctx, t, len);
    };
    const fromPoint = (p) => set(2 * Math.abs(p.x - 500));
    ctx.pointer({ down: fromPoint, move: (p, active) => active && fromPoint(p) });
    ctx.keys((e) => {
      if (len === null) return;
      if (e.key === 'ArrowLeft') set(len - 2), e.preventDefault();
      if (e.key === 'ArrowRight') set(len + 2), e.preventDefault();
    });
    await ctx.clicked(btn);
    return len;
  },

  error: (a, t) => ((a - t.ref) / t.ref) * 100,
  describe: (t, a) =>
    fmt((a / t.ref) * 100) === '100' ? 'Ton trait a exactement la longueur du modèle.' : `Ton trait mesurait ${fmt((a / t.ref) * 100)} % du modèle.`,

  reveal(ctx, t, a) {
    scene(ctx, t, a);
    const y = Y_YOU - 70;
    line(ctx.g, 500 - t.ref / 2, y, 500 + t.ref / 2, y, C.verite, 8);
    legend(ctx.g, [['Ton trait', C.toi], ['Bonne longueur', C.verite]]);
  },
};

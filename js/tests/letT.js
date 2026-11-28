import { C, line, legend } from '../board.js';
import { clamp, fmt } from './util.js';

const BASE = 800;

function scene(ctx, t, v) {
  const g = ctx.g;
  ctx.board.clear();
  // t.vert : le joueur règle la barre verticale ; sinon la barre horizontale.
  const h = t.vert ? v : t.ref;
  const w = t.vert ? t.ref : v;
  if (w !== null) line(g, 500 - w / 2, BASE, 500 + w / 2, BASE, t.vert ? C.blanc : C.toi, 14);
  if (h !== null) line(g, 500, BASE, 500, BASE - h, t.vert ? C.toi : C.blanc, 14);
  if (v === null) {
    g.beginPath();
    g.arc(500, BASE, 10, 0, Math.PI * 2);
    g.fillStyle = C.trait;
    g.fill();
  }
}

export default {
  id: 'letT',
  name: 'Le T renversé',
  family: 'Illusion',
  tagline: 'Comparer une barre debout et une barre couchée',
  brief: (t) =>
    t.vert
      ? 'Trace la barre verticale aussi longue que la barre horizontale.\nLes barres verticales paraissent plus longues qu’elles ne le sont : méfie-toi.'
      : 'Trace la barre horizontale aussi longue que la barre verticale.\nLes barres verticales paraissent plus longues qu’elles ne le sont : méfie-toi.',
  tolerance: 7,
  seuil: false, // pas de niveau de difficulté réglable
  format: (v) => `${fmt(v, 1)} %`,
  labels: { neg: 'trop court', pos: 'trop long', personaNeg: 'Le Sceptique', personaPos: 'Le Rêveur' },

  generate(rng) {
    return { ref: rng.float(300, 460), vert: rng.next() < 0.5 };
  },

  async run(ctx, t) {
    let v = null;
    scene(ctx, t, v);
    const btn = ctx.button('Valider', { disabled: true });
    ctx.hint(
      t.vert
        ? 'Touche le plateau pour fixer le haut de ta barre, ajuste en glissant.'
        : 'Touche le plateau pour fixer le bout de ta barre (elle part du centre), ajuste en glissant.',
    );
    const set = (x) => {
      v = clamp(x, 40, 740);
      btn.disabled = false;
      scene(ctx, t, v);
    };
    const fromPoint = (p) => set(t.vert ? BASE - p.y : 2 * Math.abs(p.x - 500));
    ctx.pointer({ down: fromPoint, move: (p, active) => active && fromPoint(p) });
    ctx.keys((e) => {
      if (v === null) return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') set(v + 2), e.preventDefault();
      if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') set(v - 2), e.preventDefault();
    });
    await ctx.clicked(btn);
    return v;
  },

  error: (a, t) => ((a - t.ref) / t.ref) * 100,
  describe: (t, a) =>
    fmt((a / t.ref) * 100) === '100'
      ? 'Tes deux barres ont exactement la même longueur.'
      : `Ta barre mesurait ${fmt((a / t.ref) * 100)} % de l’autre.`,

  reveal(ctx, t, a) {
    scene(ctx, t, a);
    const g = ctx.g;
    if (t.vert) line(g, 540, BASE, 540, BASE - t.ref, C.verite, 8);
    else line(g, 500 - t.ref / 2, BASE + 40, 500 + t.ref / 2, BASE + 40, C.verite, 8);
    legend(g, [['Ta barre', C.toi], ['Bonne longueur', C.verite]]);
  },
};

import { C, circle, text, legend } from '../board.js';
import { fmt } from './util.js';

const SX = 270; // centre de la forme de gauche
const CX = 745; // centre du cercle à tracer
const Y = 520;

function shape(g, t, color) {
  g.save();
  g.fillStyle = color;
  g.beginPath();
  if (t.kind === 'carré') {
    const s = Math.sqrt(t.area);
    g.rect(SX - s / 2, Y - s / 2, s, s);
  } else if (t.kind === 'rectangle') {
    const w = Math.sqrt(t.area * 2.6);
    const h = t.area / w;
    g.rect(SX - w / 2, Y - h / 2, w, h);
  } else {
    const s = Math.sqrt((4 * t.area) / Math.sqrt(3));
    const h = (s * Math.sqrt(3)) / 2;
    g.moveTo(SX, Y - (2 * h) / 3);
    g.lineTo(SX + s / 2, Y + h / 3);
    g.lineTo(SX - s / 2, Y + h / 3);
    g.closePath();
  }
  g.fill();
  g.restore();
}

export default {
  id: 'surface',
  name: 'Même surface',
  family: 'Espace',
  tagline: 'Tracer un cercle de même surface qu’une forme',
  brief: 'Trace un cercle qui a la même surface que la forme blanche.\nLe cercle est centré sur le point bleu : touche l’endroit où doit passer son bord.',
  tolerance: 16,
  format: (v) => `${fmt(v)} %`,
  labels: { neg: 'cercle trop petit', pos: 'cercle trop grand', personaNeg: 'Le Sobre', personaPos: "L'Optimiste" },

  generate(rng, L = 0.5) {
    // plus c'est difficile, plus la forme s'éloigne du cercle
    const kind = rng.pick(L < 0.34 ? ['carré', 'rectangle'] : L < 0.67 ? ['carré', 'triangle', 'rectangle'] : ['triangle', 'rectangle']);
    const r = rng.float(90, kind === 'carré' ? 165 : 140);
    return { kind, area: Math.PI * r * r, r };
  },

  async run(ctx, t) {
    let r = null;
    const draw = () => {
      ctx.board.clear();
      shape(ctx.g, t, C.blanc);
      if (r !== null) circle(ctx.g, CX, Y, r, 'rgba(88,198,230,0.35)', C.toi, 5);
      circle(ctx.g, CX, Y, 9, C.toi);
    };
    draw();
    ctx.hint('Touche le plateau à droite pour fixer le bord du cercle, ajuste en glissant.');
    const btn = ctx.button('Valider', { disabled: true });
    const set = (p) => {
      r = Math.max(10, Math.min(250, Math.hypot(p.x - CX, p.y - Y)));
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: set, move: (p, active) => active && set(p) });
    await ctx.clicked(btn);
    return r;
  },

  error: (a, t) => ((Math.PI * a * a) / t.area - 1) * 100,
  describe: (t, a) =>
    fmt(((Math.PI * a * a) / t.area) * 100) === '100'
      ? `Ton cercle a exactement la surface du ${t.kind}.`
      : `La surface de ton cercle valait ${fmt(((Math.PI * a * a) / t.area) * 100)} % de celle du ${t.kind}.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    shape(g, t, C.blanc);
    circle(g, CX, Y, a, 'rgba(88,198,230,0.35)', C.toi, 5);
    circle(g, CX, Y, t.r, null, C.verite, 5);
    text(g, `même surface que le ${t.kind}`, 500, 860, { size: 28, color: C.verite });
    legend(g, [['Ton cercle', C.toi], ['Bon cercle', C.verite]]);
  },
};

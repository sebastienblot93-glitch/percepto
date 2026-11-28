import { C, circle, line, text, caliper, legend } from '../board.js';
import { playNote, audioCtx } from '../audio.js';
import { clamp, fmt } from './util.js';

const STEP = 380 / 12; // hauteur d'un demi-ton sur l'échelle
const yOf = (semi) => 500 - semi * STEP;

function scale(g) {
  line(g, 500, 70, 500, 930, C.dim, 3);
  for (let s = -13; s <= 13; s++) {
    const w = s % 12 === 0 ? 40 : 14;
    line(g, 500 - w, yOf(s), 500 + w, yOf(s), s % 12 === 0 ? C.trait : C.dim, s % 12 === 0 ? 4 : 2);
  }
  text(g, '+1 octave', 560, yOf(12), { size: 26, color: C.dim, align: 'left', weight: 400 });
  text(g, '−1 octave', 560, yOf(-12), { size: 26, color: C.dim, align: 'left', weight: 400 });
  text(g, '↑ plus aigu', 500, 40, { size: 26, color: C.trait, weight: 400 });
  text(g, '↓ plus grave', 500, 962, { size: 26, color: C.trait, weight: 400 });
  circle(g, 500, 500, 16, C.blanc);
  text(g, '1re note', 440, 500, { size: 28, color: C.blanc, align: 'right' });
}

export default {
  id: 'notes',
  name: 'Intervalle',
  family: 'Son',
  tagline: 'Situer une note par rapport à une autre',
  brief: 'Deux notes vont jouer. La première est au centre de l’échelle : place la seconde plus haut si elle est plus aiguë, plus bas si elle est plus grave.',
  tolerance: 2.2,
  format: (v) => `${fmt(v, 1)} demi-ton${Math.abs(v) >= 2 ? 's' : ''}`,
  labels: { neg: 'intervalle trop petit', pos: 'intervalle trop grand', personaNeg: 'Le Discret', personaPos: 'Le Lyrique' },

  generate(rng, L) {
    const pool = [];
    for (let k = L < 0.5 ? 2 : 1; k <= (L < 0.5 ? 9 : 12); k++) pool.push(k, -k);
    return { m0: rng.int(55, 67), k: rng.pick(pool) };
  },

  play(t) {
    audioCtx();
    playNote(t.m0, 0.55, 0.05);
    playNote(t.m0 + t.k, 0.55, 0.8);
  },

  async run(ctx, t) {
    let ans = null;
    const draw = () => {
      ctx.board.clear();
      scale(ctx.g);
      if (ans !== null) {
        circle(ctx.g, 500, yOf(ans), 16, C.toi);
        text(ctx.g, '2e note', 440, yOf(ans), { size: 28, color: C.toi, align: 'right' });
      }
    };
    draw();
    ctx.hint('Écoute, puis fais glisser sur l’échelle pour placer la 2e note.');
    this.play(t);
    const again = ctx.button('Réécouter', { primary: false });
    ctx.on(again, 'click', () => this.play(t));
    const btn = ctx.button('Valider', { disabled: true });
    const set = (p) => {
      ans = clamp((500 - p.y) / STEP, -13, 13);
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: set, move: (p, active) => active && set(p) });
    await ctx.clicked(btn);
    return ans;
  },

  error: (a, t) => Math.sign(t.k) * (a - t.k),
  magnitude: (a, t) => Math.abs(a - t.k),
  describe: (t) => `La 2e note était ${Math.abs(t.k)} demi-ton${Math.abs(t.k) > 1 ? 's' : ''} plus ${t.k > 0 ? 'haut' : 'bas'}.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    scale(g);
    if (Math.abs(a - t.k) > 0.3) caliper(g, 620, yOf(a), 620, yOf(t.k), '', 0);
    circle(g, 500, yOf(t.k), 16, C.verite);
    circle(g, 500, yOf(a), 16, C.toi);
    legend(g);
  },
};

import { C, circle, line, text, legend } from '../board.js';
import { clamp, fmt } from './util.js';

const X0 = 60;
const X1 = 940;
const G0 = 160; // départ chronométré
const G1 = 840; // arrivée
const Y = 520;

function track(g, labels = true) {
  line(g, X0, Y, X1, Y, C.dim, 4);
  for (const [x, lab] of [[G0, 'départ'], [G1, 'arrivée']]) {
    line(g, x, Y - 90, x, Y + 90, C.trait, 3, [10, 10]);
    if (labels) text(g, lab, x, Y - 120, { size: 26, color: C.trait, weight: 400 });
  }
}

export default {
  id: 'vitesse',
  name: 'Vitesse',
  family: 'Temps',
  tagline: 'Reproduire la vitesse d’un curseur au doigt',
  brief: 'Un curseur va traverser l’écran de gauche à droite. Ensuite, fais glisser ton curseur de gauche à droite à la même vitesse, du départ jusqu’à l’arrivée.',
  tolerance: 15,
  format: (v) => `${fmt((Math.exp(Math.abs(v) / 100) - 1) * 100)} %`,
  labels: { neg: 'trop lent', pos: 'trop rapide', personaNeg: 'Le Flegmatique', personaPos: 'Le Pressé' },

  generate(rng, L) {
    const dur = rng.int(Math.round(800 + (1 - L) * 300), Math.round(2600 - L * 600));
    return { dur, v: (G1 - G0) / dur };
  },

  async run(ctx, t) {
    const g = ctx.g;
    ctx.board.clear();
    track(g);
    ctx.hint('Regarde la vitesse du curseur…');
    await ctx.wait(800);
    await new Promise((resolve) => {
      ctx.animate((el) => {
        const x = X0 + t.v * el;
        ctx.board.clear();
        track(g);
        circle(g, Math.min(x, X1), Y, 26, C.blanc);
        if (x >= X1) {
          resolve();
          return false;
        }
      });
    });
    await ctx.wait(500);

    // À toi : un curseur qui suit le doigt, chronométré entre le départ et l'arrivée.
    let x = X0;
    let t0 = null;
    let samples = [];
    let dragging = false;
    const draw = () => {
      ctx.board.clear();
      track(g);
      circle(g, x, Y, 26, dragging || t0 !== null ? C.toi : C.trait);
    };
    draw();
    ctx.hint('Pose le doigt à gauche du départ, puis glisse jusqu’à l’arrivée à la même vitesse.');
    return new Promise((resolve) => {
      ctx.pointer({
        down: (p) => {
          if (p.x > G0 - 10) {
            ctx.hint('Commence à gauche du trait « départ ».');
            return;
          }
          dragging = true;
          x = clamp(p.x, X0, X1);
          t0 = null;
          samples = [];
          draw();
        },
        move: (p, active) => {
          if (!active || !dragging) return;
          const now = performance.now();
          const nx = clamp(p.x, X0, X1);
          if (t0 === null && nx >= G0) t0 = now; // franchissement du départ
          x = nx;
          if (t0 !== null) samples.push({ t: now - t0, x });
          draw();
          if (x >= G1 && t0 !== null) {
            dragging = false;
            const dur = now - t0;
            resolve({ speed: (G1 - G0) / dur, dur, samples });
          }
        },
        up: () => {
          if (!dragging) return;
          dragging = false;
          x = X0;
          t0 = null;
          draw();
          ctx.hint('Recommence : garde le doigt appuyé jusqu’à l’arrivée.');
        },
      });
    });
  },

  error: (a, t) => Math.log(a.speed / t.v) * 100,
  describe: (t, a) => `Le curseur mettait ${fmt(t.dur / 1000, 2)} s pour aller du départ à l’arrivée, toi ${fmt(a.dur / 1000, 2)} s.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    track(g, false);
    text(g, 'Vitesse montrée', X0, 380, { size: 28, color: C.verite, align: 'left' });
    text(g, 'Ta vitesse', X0, 680, { size: 28, color: C.toi, align: 'left' });
    // un point toutes les 100 ms : plus ils sont espacés, plus c'est rapide
    for (let ms = 0; G0 + t.v * ms <= G1; ms += 100) circle(g, G0 + t.v * ms, 440, 9, C.verite);
    let k = 0;
    for (let ms = 0; ms <= a.dur; ms += 100) {
      while (k < a.samples.length - 1 && a.samples[k + 1].t < ms) k++;
      circle(g, a.samples[k]?.x ?? G0, 600, 9, C.toi);
    }
    legend(g, [['Ta vitesse', C.toi], ['Vitesse montrée', C.verite]]);
  },
};

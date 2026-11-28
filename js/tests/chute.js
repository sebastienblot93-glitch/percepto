import { C, circle, line, text, legend, roundRect } from '../board.js';
import { fmt } from './util.js';

const TOP = 150;
const GROUND = 850;
const R = 28;

export default {
  id: 'chute',
  name: 'La chute',
  family: 'Physique intuitive',
  tagline: 'Prédire l’instant où une balle qui accélère touche le sol',
  brief: 'Une balle va tomber et disparaître derrière un nuage.\nTouche l’écran à l’instant exact où elle touche le sol. Attention : elle accélère en tombant.',
  tolerance: 140,
  format: (v) => `${fmt(v)} ms`,
  labels: { neg: 'trop tôt', pos: 'trop tard', personaNeg: 'Le Pressé', personaPos: 'Le Flegmatique' },

  generate(rng, L) {
    const T = rng.int(1150, 1900); // durée de la chute en ms
    const acc = (2 * (GROUND - R - TOP)) / (T * T);
    const hideFrac = rng.float(0.42 - L * 0.17, 0.55 - L * 0.17); // part du trajet visible
    return { T, acc, hideY: TOP + hideFrac * (GROUND - R - TOP) };
  },

  yAt: (t, ms) => Math.min(GROUND - R, TOP + 0.5 * t.acc * ms * ms),

  scene(g, t, y, cover = 1) {
    if (y !== null) circle(g, 500, y, R, '#F2A65A');
    // le nuage descend sous le sol : la balle n'est jamais visible à l'arrivée
    g.save();
    g.globalAlpha = cover;
    roundRect(g, 330, t.hideY, 340, GROUND - t.hideY + 60, 40, '#3A4A64');
    g.restore();
    line(g, 200, GROUND, 800, GROUND, C.trait, 6);
  },

  async run(ctx, t) {
    const g = ctx.g;
    ctx.board.clear();
    this.scene(g, t, TOP);
    ctx.hint('Attention…');
    await ctx.wait(900);
    ctx.hint('Touche l’écran quand la balle touche le sol.');
    return new Promise((resolve) => {
      let t0 = null;
      let tap = null;
      ctx.taps((now) => {
        if (t0 !== null && tap === null) tap = now - t0;
      });
      ctx.animate((el, now) => {
        if (t0 === null) t0 = now;
        const ms = now - t0;
        ctx.board.clear();
        this.scene(g, t, this.yAt(t, ms));
        if (tap !== null || ms > t.T * 2.2) {
          resolve(tap ?? ms);
          return false;
        }
      });
    });
  },

  error: (a, t) => a - t.T,
  describe: (t, a) =>
    fmt(a / 1000, 2) === fmt(t.T / 1000, 2)
      ? `Tu as touché pile à l’impact, à ${fmt(t.T / 1000, 2)} s.`
      : `La balle touchait le sol à ${fmt(t.T / 1000, 2)} s, tu as touché à ${fmt(a / 1000, 2)} s.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    this.scene(g, t, null, 0.25);
    // une balle toutes les 100 ms : l'écart grandit, la balle accélère
    for (let ms = 0; ms <= t.T; ms += 100) circle(g, 500, this.yAt(t, ms), 12, 'rgba(244,194,71,0.75)');
    circle(g, 500, GROUND - R, R, null, C.verite, 5);
    if (a < t.T) {
      const y = this.yAt(t, a);
      circle(g, 500, y, R, null, C.toi, 6);
      text(g, 'la balle à ta frappe', 560, y, { size: 26, color: C.toi, align: 'left' });
    } else text(g, 'tu as touché après l’impact', 500, 100, { size: 28, color: C.toi });
    text(g, 'une position toutes les 0,1 s', 300, 400, { size: 22, color: C.trait, align: 'right', weight: 400 });
    legend(g, [['Ta frappe', C.toi], ['Impact', C.verite]]);
  },
};

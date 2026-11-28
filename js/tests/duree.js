import { C, circle, roundRect, text, legend } from '../board.js';
import { beep, audioCtx } from '../audio.js';
import { fmt } from './util.js';

export default {
  id: 'duree',
  name: 'Durée remplie',
  family: 'Temps',
  tagline: 'Reproduire une pause malgré des clignotements trompeurs',
  brief: 'Deux flashs encadrent une pause : mémorise sa durée.\nEnsuite, garde le doigt appuyé exactement aussi longtemps, puis relâche. Pendant l’appui, la lampe clignote pour te tromper.',
  tolerance: 17,
  seuil: false, // pas de niveau de difficulté réglable
  format: (v) => `${fmt(v)} %`,
  labels: { neg: 'trop court', pos: 'trop long', personaNeg: "L'Impatient", personaPos: 'Le Contemplatif' },

  generate(rng) {
    return { d: rng.int(700, 1700), gap: rng.int(900, 1300) };
  },

  lamp(ctx, on, color = C.blanc) {
    ctx.board.clear();
    circle(ctx.g, 500, 450, 110, on ? color : null, C.trait, 6);
  },

  async run(ctx, t) {
    audioCtx();
    this.lamp(ctx, false);
    ctx.hint('Regarde la pause entre les deux flashs…');
    await ctx.wait(700);
    beep({ freq: 660, dur: 0.08 });
    this.lamp(ctx, true);
    await ctx.wait(100);
    this.lamp(ctx, false);
    await ctx.wait(t.d - 100);
    beep({ freq: 660, dur: 0.08 });
    this.lamp(ctx, true);
    await ctx.wait(100);
    this.lamp(ctx, false);
    await ctx.wait(t.gap);
    ctx.hint('Garde le doigt appuyé n’importe où aussi longtemps que cet intervalle, puis relâche.');
    return new Promise((resolve) => {
      let start = null;
      let ticks = 0;
      ctx.hold(
        (now) => {
          start = now;
        },
        (now) => {
          if (start === null) return;
          resolve(now - start);
        },
      );
      ctx.animate((el, now) => {
        if (start === null) return;
        const held = now - start;
        const k = Math.floor(held / 90);
        if (k > ticks) {
          ticks = k;
          beep({ freq: 1400, dur: 0.02, gain: 0.1 });
        }
        this.lamp(ctx, held % 90 < 30, C.toi);
        for (let i = 0; i < Math.min(ticks, 40); i++) circle(ctx.g, 120 + i * 19.5, 760, 6, C.toi);
      });
    });
  },

  error: (a, t) => ((a - t.d) / t.d) * 100,
  describe: (t, a) =>
    fmt(a / 1000, 2) === fmt(t.d / 1000, 2)
      ? `Ton appui a duré exactement autant que la pause : ${fmt(t.d / 1000, 2)} s.`
      : `La pause durait ${fmt(t.d / 1000, 2)} s, ton appui ${fmt(a / 1000, 2)} s.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    const scale = 760 / Math.max(t.d, a, 1);
    text(g, 'Silence', 120, 360, { size: 28, color: C.verite, align: 'left' });
    roundRect(g, 120, 390, t.d * scale, 50, 10, C.verite);
    text(g, 'Ton appui', 120, 540, { size: 28, color: C.toi, align: 'left' });
    roundRect(g, 120, 570, a * scale, 50, 10, C.toi);
    legend(g);
  },
};

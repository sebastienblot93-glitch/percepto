import { C, text, roundRect } from '../board.js';
import { fmt, mean } from './util.js';

const TRIALS = 3;

function panel(ctx, color, title, sub) {
  ctx.board.clear();
  roundRect(ctx.g, 40, 40, 920, 920, 40, color);
  text(ctx.g, title, 500, 470, { size: 72, color: '#FFFFFF' });
  if (sub) text(ctx.g, sub, 500, 560, { size: 32, color: 'rgba(255,255,255,0.85)', weight: 400 });
}

export default {
  id: 'reflexe',
  name: 'Réflexe',
  family: 'Réflexes',
  tagline: 'Réagir le plus vite possible au passage au vert',
  brief: `Le plateau devient rouge : attends. Dès qu’il passe au vert, touche l’écran n’importe où le plus vite possible. Trois essais, on garde ta moyenne. Toucher trop tôt fait recommencer l’essai.`,
  tolerance: 120,
  format: (v) => `${fmt(v)} ms`,
  labels: null,

  generate(rng) {
    return { delays: Array.from({ length: 12 }, () => rng.int(1300, 3800)) };
  },

  run(ctx, t) {
    const times = [];
    let k = 0; // index du délai utilisé
    let phase = 'wait';
    let greenAt = 0;
    let timer = null;
    const arm = () => {
      phase = 'wait';
      panel(ctx, '#B83A33', 'Attends…', `Essai ${times.length + 1} sur ${TRIALS}`);
      ctx.hint('Attends le vert, puis touche l’écran.');
      clearTimeout(timer);
      timer = setTimeout(() => {
        phase = 'go';
        greenAt = performance.now();
        panel(ctx, '#2C9A5C', 'Touche !');
      }, t.delays[k++ % t.delays.length]);
    };
    return new Promise((resolve) => {
      ctx.taps((now) => {
        if (phase === 'wait') {
          clearTimeout(timer);
          phase = 'pause';
          panel(ctx, '#56637A', 'Trop tôt !', 'On recommence cet essai');
          setTimeout(arm, 1100);
        } else if (phase === 'go') {
          phase = 'pause';
          const ms = now - greenAt;
          times.push(ms);
          panel(ctx, '#2A3850', `${fmt(ms)} ms`, times.length < TRIALS ? 'Essai suivant…' : '');
          if (times.length >= TRIALS) setTimeout(() => resolve(times), 700);
          else setTimeout(arm, 1100);
        }
      });
      arm();
    });
  },

  error: (a) => Math.max(0, mean(a) - 180),
  gapText: (a) => `Temps de réaction moyen : ${fmt(mean(a))} ms.`,
  describe: (t, a) => `Tes essais : ${a.map((x) => fmt(x)).join(', ')} ms. Moins de 200 ms vaut 100.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    text(g, `${fmt(mean(a))} ms`, 500, 260, { size: 90, color: C.toi });
    text(g, 'en moyenne', 500, 340, { size: 30, color: C.trait, weight: 400 });
    const top = Math.max(600, ...a);
    a.forEach((ms, i) => {
      const w = Math.max(20, (ms / top) * 580);
      roundRect(g, 120, 470 + i * 110, w, 60, 16, C.toi);
      text(g, `${fmt(ms)} ms`, 140 + w, 500 + i * 110, { size: 30, color: C.blanc, align: 'left' });
    });
  },
};

import { C, circle, line, text, legend } from '../board.js';
import { fmt } from './util.js';

// Piste du modèle (en haut) et piste de ta bille (en bas, plus courte et décalée).
const A0 = 60;
const A1 = 940;
const B0 = 200;
const B1 = 800;
const YA = 360;
const YB = 640;

// Curseur logarithmique : la même plage quelle que soit la vitesse à trouver.
const V_MIN = 0.08;
const V_MAX = 1.5;
const speedOf = (s) => V_MIN * Math.pow(V_MAX / V_MIN, s / 1000);

function lanes(g) {
  line(g, A0, YA, A1, YA, C.dim, 4);
  line(g, B0, YB, B1, YB, C.dim, 4);
  text(g, 'Modèle', A0, YA - 70, { size: 28, color: C.verite, align: 'left' });
  text(g, 'Ta bille', B0, YB - 70, { size: 28, color: C.toi, align: 'left' });
}

const loop = (start, len, v, ms, offset = 0) => start + ((((v * ms + offset) % len) + len) % len);

export default {
  id: 'vitesse',
  name: 'Vitesse',
  family: 'Temps',
  tagline: 'Régler une bille à la même vitesse qu’une autre',
  brief: 'Une bille modèle va traverser l’écran une seule fois : mémorise sa vitesse.\nEnsuite, règle avec le curseur ta propre bille pour qu’elle aille aussi vite.',
  tolerance: 18,
  format: (v) => `${fmt((Math.exp(Math.abs(v) / 100) - 1) * 100)} %`,
  labels: { neg: 'trop lente', pos: 'trop rapide', personaNeg: 'Le Flegmatique', personaPos: 'Le Pressé' },

  generate(rng, L) {
    // durée pour traverser la piste du haut
    const dur = rng.int(Math.round(1000 + (1 - L) * 300), Math.round(2800 - L * 700));
    return { v: (A1 - A0) / dur, offset: rng.float(0, B1 - B0) };
  },

  async run(ctx, t) {
    const g = ctx.g;
    // 1. La bille modèle traverse une seule fois.
    ctx.board.clear();
    lanes(g);
    ctx.hint('Regarde bien la bille modèle…');
    await ctx.wait(700);
    await new Promise((resolve) => {
      ctx.animate((el) => {
        const x = A0 + t.v * el;
        ctx.board.clear();
        lanes(g);
        if (x <= A1) circle(g, x, YA, 24, C.verite);
        if (x > A1) {
          resolve();
          return false;
        }
      });
    });
    // 2. Ta bille tourne en boucle, à la vitesse du curseur.
    let u = null; // vitesse de ta bille : aucune tant que le curseur n'a pas été touché
    let mine = 0; // distance parcourue par ta bille
    let last = null;
    ctx.hint('Fais glisser le curseur pour régler la vitesse de ta bille.');
    const s = ctx.slider({ min: 0, max: 1000, label: 'Vitesse de ta bille', format: () => 'Vitesse de ta bille' });
    const ends = document.createElement('div');
    ends.className = 'slider-ends';
    ends.innerHTML = '<span>plus lente</span><span>plus rapide</span>';
    s.el.parentElement.append(ends);
    const btn = ctx.button('Valider', { disabled: true });
    s.onFirst(() => (btn.disabled = false));
    ctx.on(s.el, 'input', () => (u = speedOf(s.value)));
    ctx.animate((el, now) => {
      const dt = last === null ? 0 : now - last;
      last = now;
      if (u !== null) mine += u * dt;
      ctx.board.clear();
      lanes(g);
      circle(g, loop(B0, B1 - B0, 1, mine, t.offset), YB, 24, u === null ? C.trait : C.toi);
    });
    await ctx.clicked(btn);
    return u;
  },

  error: (a, t) => Math.log(a / t.v) * 100,
  describe: (t, a) =>
    fmt((a / t.v) * 100) === '100'
      ? 'Ta bille roule exactement à la vitesse du modèle.'
      : `Ta bille allait à ${fmt((a / t.v) * 100)} % de la vitesse du modèle.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    // la distance parcourue en une seconde par chaque bille
    const w = (v) => Math.min(v * 1000, 880);
    text(g, 'Distance parcourue en 1 seconde', 500, 220, { size: 30, color: C.blanc });
    text(g, 'Modèle', 60, 360, { size: 28, color: C.verite, align: 'left' });
    line(g, 60, 420, 60 + w(t.v), 420, C.verite, 22);
    text(g, 'Ta bille', 60, 560, { size: 28, color: C.toi, align: 'left' });
    line(g, 60, 620, 60 + w(a), 620, C.toi, 22);
    legend(g, [['Ta bille', C.toi], ['Modèle', C.verite]]);
  },
};

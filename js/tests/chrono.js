import { C, circle, line, text, legend } from '../board.js';
import { beep } from '../audio.js';
import { polar, fmt } from './util.js';

const CX = 500;
const CY = 470;
const R = 300;
const TURN = 10; // un tour de cadran = 10 secondes

const handAngle = (s) => 90 - (s / TURN) * 360; // 0 s en haut, sens horaire

function face(g) {
  circle(g, CX, CY, R + 24, '#26334A');
  circle(g, CX, CY, R + 24, null, C.trait, 6);
  for (let i = 0; i < 50; i++) {
    const a = 90 - (i / 50) * 360;
    const big = i % 5 === 0;
    const p1 = polar(a, R - (big ? 34 : 16), CX, CY);
    const p2 = polar(a, R, CX, CY);
    line(g, p1.x, p1.y, p2.x, p2.y, big ? C.trait : C.dim, big ? 5 : 3);
  }
  for (let s = 0; s < 10; s++) {
    const p = polar(90 - (s / 10) * 360, R - 70, CX, CY);
    text(g, String(s), p.x, p.y, { size: 34, color: C.trait });
  }
  circle(g, CX, CY - R - 44, 18, C.trait);
}

function hand(g, s, color) {
  const p = polar(handAngle(s), R - 20, CX, CY);
  line(g, CX, CY, p.x, p.y, color, 8);
  circle(g, CX, CY, 14, color);
}

export default {
  id: 'chrono',
  name: 'Chrono caché',
  family: 'Temps',
  tagline: 'Arrêter un chronomètre devenu invisible',
  brief: (t) => `Arrête le chrono à ${t.target},00 s pile.\nIl démarre sous tes yeux puis devient invisible : continue de compter dans ta tête et touche l’écran au bon moment.`,
  tolerance: 7,
  format: (v) => `${fmt(v, 1)} %`,
  labels: { neg: 'trop tôt', pos: 'trop tard', personaNeg: 'Le Pressé', personaPos: 'Le Flegmatique' },

  generate(rng, L) {
    return { target: rng.pick(L < 0.5 ? [3, 4, 5, 6] : [5, 6, 7, 8, 9]), visible: Math.round(1800 - L * 600) };
  },

  run(ctx, t) {
    const g = ctx.g;
    ctx.hint('Le chrono démarre…');
    beep({ freq: 880, dur: 0.08, gain: 0.2 });
    return new Promise((resolve) => {
      let start = null;
      let stopAt = null;
      ctx.taps((now) => {
        if (start !== null && stopAt === null) stopAt = now;
      });
      ctx.animate((el, now) => {
        if (start === null) start = now;
        const s = (now - start) / 1000;
        ctx.board.clear();
        face(g);
        if (s * 1000 < t.visible) {
          hand(g, s, C.blanc);
          text(g, `${fmt(s, 2)} s`, CX, CY + R + 90, { size: 44, color: C.blanc });
        } else {
          circle(g, CX, CY, R - 4, 'rgba(20,28,40,0.92)');
          text(g, '?', CX, CY, { size: 160, color: C.dim });
          text(g, '?,?? s', CX, CY + R + 90, { size: 44, color: C.dim });
          ctx.hint(`Le chrono tourne en secret : touche l’écran à ${t.target},00 s.`);
        }
        if (stopAt !== null || s > t.target * 2.5) {
          resolve(((stopAt ?? now) - start) / 1000);
          return false;
        }
      });
    });
  },

  error: (a, t) => ((a - t.target) / t.target) * 100,
  describe: (t, a) =>
    fmt(a, 2) === `${t.target},00` ? `Tu as arrêté le chrono pile à ${t.target},00 s.` : `Tu as arrêté le chrono à ${fmt(a, 2)} s pour ${t.target},00 s.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    face(g);
    hand(g, t.target, C.verite);
    hand(g, a, C.toi);
    text(g, `${fmt(a, 2)} s`, CX, CY + R + 90, { size: 44, color: C.toi });
    legend(g, [['Ton arrêt', C.toi], ['Cible', C.verite]]);
  },
};

import { C, circle, line, text, roundRect } from '../board.js';
import { fmt, clamp } from './util.js';

const DUR = 10000;
const ZONE = 75;
const Y = 520;

export default {
  id: 'funambule',
  name: 'Le funambule',
  family: 'Réflexes',
  tagline: 'Garder un point en équilibre pendant 10 secondes',
  brief: 'Garde le point dans la zone verte pendant 10 secondes.\nIl dérive tout seul, de plus en plus fort. Garde le doigt appuyé et glisse à gauche ou à droite pour le ramener.',
  tolerance: 32,
  seuil: false, // pas de niveau de difficulté réglable
  format: (v) => `${fmt(v)} % hors zone`,
  labels: null,

  generate(rng) {
    return {
      w1: rng.float(0.7, 1.2),
      w2: rng.float(1.6, 2.4),
      p1: rng.float(0, 6.3),
      p2: rng.float(0, 6.3),
      sign: rng.sign(),
    };
  },

  drift(t, ms) {
    const s = ms / 1000;
    const amp = 160 + (s / 10) * 260;
    return t.sign * amp * (0.62 * Math.sin(s * t.w1 + t.p1) + 0.38 * Math.sin(s * t.w2 + t.p2) - (0.62 * Math.sin(t.p1) + 0.38 * Math.sin(t.p2)));
  },

  run(ctx, t) {
    const g = ctx.g;
    let fingerX0 = null;
    let offset = 0;
    let base = 0;
    let start = null;
    let inZone = 0;
    let last = null;
    const draw = (x, ms) => {
      ctx.board.clear();
      roundRect(g, 500 - ZONE, Y - 110, ZONE * 2, 220, 20, 'rgba(47,154,98,0.28)', 'rgba(47,154,98,0.9)', 3);
      line(g, 80, Y, 920, Y, C.dim, 6);
      const ok = Math.abs(x - 500) <= ZONE;
      circle(g, x, Y, 30, ok ? C.toi : C.erreur);
      const k = ms === null ? 0 : ms / DUR;
      roundRect(g, 120, 820, 760, 18, 9, 'rgba(255,255,255,0.12)');
      roundRect(g, 120, 820, 760 * k, 18, 9, C.blanc);
      text(g, ms === null ? 'Pose le doigt pour commencer' : `${fmt(Math.max(0, (DUR - ms) / 1000), 1)} s`, 500, 260, { size: 40, color: C.blanc });
    };
    draw(500, null);
    ctx.hint('Pose le doigt n’importe où sur le plateau pour démarrer.');
    return new Promise((resolve) => {
      ctx.pointer({
        down: (p) => {
          fingerX0 = p.x;
          base = offset;
          if (start === null) ctx.hint('Garde le point dans la zone verte !');
        },
        move: (p, active) => {
          if (active && fingerX0 !== null) offset = base + (p.x - fingerX0);
        },
      });
      ctx.animate((el, now) => {
        if (fingerX0 === null) return;
        if (start === null) start = now;
        const ms = now - start;
        const x = clamp(500 + this.drift(t, ms) + offset, 60, 940);
        if (last !== null && Math.abs(x - 500) <= ZONE) inZone += now - last;
        last = now;
        draw(x, Math.min(ms, DUR));
        if (ms >= DUR) {
          resolve(clamp((inZone / DUR) * 100, 0, 100));
          return false;
        }
      });
    });
  },

  error: (a) => 100 - a,
  gapText: (a) => `Le point est resté ${fmt(a)} % du temps dans la zone.`,
  describe: () => '100 % du temps dans la zone vaut 100.',

  reveal(ctx, t, a) {
    const g = ctx.g;
    text(g, `${fmt(a)} %`, 500, 380, { size: 110, color: C.toi });
    text(g, 'du temps dans la zone', 500, 470, { size: 34, color: C.trait, weight: 400 });
    roundRect(g, 120, 600, 760, 40, 20, 'rgba(255,255,255,0.12)');
    roundRect(g, 120, 600, (760 * a) / 100, 40, 20, C.toi);
  },
};

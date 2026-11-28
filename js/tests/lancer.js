import { C, circle, line, text, legend, roundRect } from '../board.js';
import { fmt, clamp } from './util.js';

const GROUND = 840;
const R = 22;
const X0 = 120;
const BALL = '#F2A65A';

export default {
  id: 'lancer',
  name: 'Le lancer',
  family: 'Physique intuitive',
  tagline: 'Deviner où retombe une balle lancée en l’air',
  brief: 'Une balle va être lancée en l’air vers l’avant, puis disparaître en plein vol.\nDevine où elle retombe : touche le sol à l’endroit de l’atterrissage, ajuste en glissant, puis valide.',
  tolerance: 40,
  format: (v) => `${fmt(v)} px`,
  labels: { neg: 'trop court', pos: 'trop long', personaNeg: 'Le Prudent', personaPos: 'Le Lanceur' },

  generate(rng, L) {
    const h = rng.next() < 0.5 ? 0 : rng.float(80, 220); // hauteur du muret de départ
    const y0 = GROUND - R - h;
    const H = rng.float(170, Math.min(420, y0 - 150)); // montée au-dessus du point de départ
    const T = rng.int(1300, 1900); // durée du vol en ms
    const acc = ((Math.sqrt(2 * H) + Math.sqrt(2 * (H + h))) / T) ** 2;
    const vy = Math.sqrt(2 * acc * H);
    const land = rng.float(470, 900);
    const vx = (land - X0) / T;
    const frac = rng.float(0.4 - L * 0.12, 0.55 - L * 0.12); // part du vol visible
    return { h, y0, acc, vy, vx, T, land, hideAt: frac * T };
  },

  pos(t, ms) {
    const k = Math.min(ms, t.T);
    return { x: X0 + t.vx * k, y: Math.min(GROUND - R, t.y0 - t.vy * k + 0.5 * t.acc * k * k) };
  },

  scene(g, t) {
    if (t.h > 0) roundRect(g, X0 - 55, t.y0 + R, 110, t.h + 4, 8, '#3A4A64');
    line(g, 50, GROUND, 950, GROUND, C.trait, 6);
  },

  marker(g, x, color) {
    line(g, x, GROUND - 70, x, GROUND, color, 5);
    g.beginPath();
    g.moveTo(x, GROUND - 70);
    g.lineTo(x + 38, GROUND - 57);
    g.lineTo(x, GROUND - 44);
    g.closePath();
    g.fillStyle = color;
    g.fill();
    circle(g, x, GROUND, 9, color);
  },

  async run(ctx, t) {
    const g = ctx.g;
    const still = () => {
      ctx.board.clear();
      this.scene(g, t);
    };
    still();
    circle(g, X0, t.y0, R, BALL);
    ctx.hint('Attention…');
    await ctx.wait(900);
    ctx.hint('Regarde la balle…');
    const FADE = 140;
    await new Promise((resolve) => {
      ctx.animate((el) => {
        still();
        const p = this.pos(t, el);
        const k = el < t.hideAt ? 1 : 1 - (el - t.hideAt) / FADE;
        if (k > 0) {
          g.save();
          g.globalAlpha = k;
          circle(g, p.x, p.y, R * (1 + (1 - k) * 0.4), BALL);
          g.restore();
        }
        if (el >= t.hideAt + FADE) {
          resolve();
          return false;
        }
      });
    });
    let x = null;
    const draw = () => {
      still();
      if (x !== null) this.marker(g, x, C.toi);
    };
    draw();
    ctx.hint('Touche le sol là où la balle va atterrir, ajuste en glissant.');
    const btn = ctx.button('Valider', { disabled: true });
    const set = (v) => {
      x = clamp(v, 60, 940);
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: (p) => set(p.x), move: (p, active) => active && set(p.x) });
    ctx.keys((e) => {
      if (x === null) return;
      if (e.key === 'ArrowLeft') set(x - 2), e.preventDefault();
      if (e.key === 'ArrowRight') set(x + 2), e.preventDefault();
    });
    await ctx.clicked(btn);
    return x;
  },

  error: (a, t) => a - t.land,
  describe: (t, a) => {
    const d = Math.abs(a - t.land);
    return fmt(d) === '0'
      ? 'Ton repère est pile au point d’atterrissage.'
      : `La balle a atterri ${fmt(d)} px ${a < t.land ? 'après' : 'avant'} ton repère.`;
  },

  reveal(ctx, t, a) {
    const g = ctx.g;
    this.scene(g, t);
    // une position toutes les 80 ms : vue en blanc, cachée en jaune
    for (let ms = 0; ms <= t.T; ms += 80) {
      const p = this.pos(t, ms);
      circle(g, p.x, p.y, 9, ms <= t.hideAt ? 'rgba(243,245,248,0.7)' : 'rgba(244,194,71,0.8)');
    }
    const h = this.pos(t, t.hideAt);
    circle(g, h.x, h.y, R, null, C.blanc, 3);
    text(g, 'disparition', h.x, h.y - 46, { size: 24, color: C.blanc, weight: 400 });
    circle(g, t.land, GROUND - R, R, null, C.verite, 5);
    this.marker(g, a, C.toi);
    legend(g, [['Ton repère', C.toi], ['Atterrissage', C.verite]]);
  },
};

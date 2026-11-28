import { C, line, text, legend } from '../board.js';
import { fmt } from './util.js';

const SHAPES = {
  cone: (h, p) => p.a + (p.b - p.a) * h,
  vase: (h, p) => p.b - (p.b - p.a) * h,
  bulbe: (h, p) => p.a + (p.b - p.a) * Math.sin(Math.PI * h),
  flute: (h, p) => p.a + (p.b - p.a) * h * h,
  sablier: (h, p) => p.b - (p.b - p.a) * Math.sin(Math.PI * h),
};
const N = 200;
const BOTTOM = 840;
const HEIGHT = 640;

function volumeToHeight(t, f) {
  if (f <= 0) return 0;
  if (f >= 1) return 1;
  let i = 1;
  while (i < N && t.cum[i] < f) i++;
  return (i - 1 + (f - t.cum[i - 1]) / (t.cum[i] - t.cum[i - 1])) / N;
}

export default {
  id: 'remplissage',
  name: 'Remplissage',
  family: 'Physique intuitive',
  tagline: 'Juger le volume d’un verre de forme étrange',
  brief: (t) => `Le verre va se remplir tout seul. Arrête-le quand il contient ${t.label} de son volume.\nTouche l’écran n’importe où pour arrêter. Attention : sa forme est trompeuse.`,
  tolerance: 9,
  format: (v) => `${fmt(v)} % du volume`,
  labels: { neg: 'arrêté trop tôt', pos: 'arrêté trop tard', personaNeg: 'Le Prudent', personaPos: 'Le Gourmand' },

  generate(rng, L) {
    const kind = rng.pick(Object.keys(SHAPES));
    const p = { a: rng.float(55, 90), b: rng.float(180, 230) };
    const targets =
      L < 0.35
        ? [[0.5, 'la moitié']]
        : [[0.5, 'la moitié'], [1 / 3, 'un tiers'], [2 / 3, 'deux tiers'], [0.25, 'un quart'], [0.75, 'trois quarts']];
    const [target, label] = rng.pick(targets);
    const cum = [0];
    for (let i = 1; i <= N; i++) {
      const r = SHAPES[kind]((i - 0.5) / N, p);
      cum.push(cum[i - 1] + r * r);
    }
    const tot = cum[N];
    return { kind, p, target, label, cum: cum.map((v) => v / tot), dur: Math.round(9000 - L * 2500) };
  },

  radius(t, h) {
    return SHAPES[t.kind](h, t.p);
  },

  draw(ctx, t, f) {
    const g = ctx.g;
    ctx.board.clear();
    const level = volumeToHeight(t, f);
    if (level > 0) {
      g.beginPath();
      for (let i = 0; i <= N * level; i++) {
        const h = i / N;
        g.lineTo(500 - this.radius(t, h), BOTTOM - h * HEIGHT);
      }
      g.lineTo(500 - this.radius(t, level), BOTTOM - level * HEIGHT);
      g.lineTo(500 + this.radius(t, level), BOTTOM - level * HEIGHT);
      for (let i = Math.floor(N * level); i >= 0; i--) {
        const h = i / N;
        g.lineTo(500 + this.radius(t, h), BOTTOM - h * HEIGHT);
      }
      g.closePath();
      g.fillStyle = C.liquide;
      g.fill();
    }
    g.beginPath();
    for (let i = N; i >= 0; i--) g.lineTo(500 - this.radius(t, i / N), BOTTOM - (i / N) * HEIGHT);
    for (let i = 0; i <= N; i++) g.lineTo(500 + this.radius(t, i / N), BOTTOM - (i / N) * HEIGHT);
    g.strokeStyle = C.trait;
    g.lineWidth = 6;
    g.lineJoin = 'round';
    g.stroke();
    return level;
  },

  async run(ctx, t) {
    this.draw(ctx, t, 0);
    ctx.hint('Prépare-toi…');
    await ctx.wait(800);
    ctx.hint(`Touche l’écran n’importe où pour arrêter à ${t.label} du volume.`);
    return new Promise((resolve) => {
      let stopAt = null;
      ctx.taps(() => {
        if (stopAt === null) stopAt = true;
      });
      ctx.animate((el) => {
        const f = Math.min(1, el / t.dur);
        this.draw(ctx, t, f);
        if (stopAt || f >= 1) {
          resolve(f);
          return false;
        }
      });
    });
  },

  error: (a, t) => (a - t.target) * 100,
  describe: (t, a) =>
    fmt(a * 100) === fmt(t.target * 100)
      ? `Tu as arrêté pile à ${t.label} du volume.`
      : `Tu as arrêté à ${fmt(a * 100)} % du volume, au lieu de ${fmt(t.target * 100)} %.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    const lv = this.draw(ctx, t, a);
    const tv = volumeToHeight(t, t.target);
    const ya = BOTTOM - lv * HEIGHT;
    const yt = BOTTOM - tv * HEIGHT;
    line(g, 120, yt, 880, yt, C.verite, 5, [16, 10]);
    line(g, 120, ya, 880, ya, C.toi, 5);
    const above = yt <= ya;
    text(g, t.label, 880, yt + (above ? -30 : 30), { size: 28, color: C.verite, align: 'right' });
    legend(g);
  },
};

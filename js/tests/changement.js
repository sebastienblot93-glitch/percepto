import { C, circle, line, text } from '../board.js';
import { fmt } from './util.js';

const COLORS = [C.corail, C.lavande, C.menthe, C.blanc, C.rose];
const SHAPES = ['rond', 'carré', 'triangle'];
const LIMIT = 40000;
const PENALTY = 1500;

function shape(g, it) {
  if (it.gone) return;
  g.fillStyle = it.color;
  const s = it.s;
  if (it.shape === 'rond') circle(g, it.x, it.y, s, it.color);
  else if (it.shape === 'carré') g.fillRect(it.x - s * 0.88, it.y - s * 0.88, s * 1.76, s * 1.76);
  else {
    g.beginPath();
    g.moveTo(it.x, it.y - s * 1.05);
    g.lineTo(it.x + s, it.y + s * 0.8);
    g.lineTo(it.x - s, it.y + s * 0.8);
    g.closePath();
    g.fill();
  }
}

const CHANGE_TEXT = { couleur: 'a changé de couleur', forme: 'a changé de forme', disparition: 'disparaissait' };

export default {
  id: 'changement',
  name: 'Le changement',
  family: 'Attention',
  tagline: 'Repérer ce qui change entre deux images',
  brief: 'Deux images presque identiques alternent, séparées par un bref flash.\nUne seule forme change : couleur, forme ou disparition. Touche-la au plus vite. Chaque erreur coûte 1,5 s.',
  tolerance: 8000,
  format: (v) => `${fmt(v / 1000, 1)} s`,
  labels: null,

  generate(rng, L) {
    const cols = L < 0.5 ? 5 : 6;
    const rows = L < 0.5 ? 4 : 5;
    const cw = 840 / cols;
    const ch = 840 / rows;
    const items = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        items.push({
          x: 80 + cw * (c + 0.5) + rng.float(-cw, cw) * 0.16,
          y: 80 + ch * (r + 0.5) + rng.float(-ch, ch) * 0.16,
          s: rng.float(26, 38),
          shape: rng.pick(SHAPES),
          color: rng.pick(COLORS),
        });
    const idx = rng.int(0, items.length - 1);
    const kind = rng.pick(['couleur', 'forme', 'disparition']);
    const b = { ...items[idx] };
    if (kind === 'couleur') b.color = rng.pick(COLORS.filter((c) => c !== b.color));
    else if (kind === 'forme') b.shape = rng.pick(SHAPES.filter((s) => s !== b.shape));
    else b.gone = true;
    return { items, idx, b, kind };
  },

  draw(ctx, t, version) {
    t.items.forEach((it, i) => shape(ctx.g, version === 'B' && i === t.idx ? t.b : it));
  },

  run(ctx, t) {
    ctx.hint('Clique sur ce qui change.');
    return new Promise((resolve) => {
      let t0 = null;
      let penalty = 0;
      const wrong = [];
      const target = t.items[t.idx];
      ctx.pointer({
        down: (p) => {
          if (t0 === null) return;
          if (Math.hypot(p.x - target.x, p.y - target.y) < Math.max(target.s + 22, 52)) {
            resolve(Math.min(LIMIT, performance.now() - t0 + penalty));
          } else {
            penalty += PENALTY;
            wrong.push({ ...p, at: performance.now() });
          }
        },
      });
      ctx.animate((el, now) => {
        if (t0 === null) t0 = now;
        const ph = el % 1900;
        ctx.board.clear();
        if (ph < 800) this.draw(ctx, t, 'A');
        else if (ph >= 950 && ph < 1750) this.draw(ctx, t, 'B');
        for (const w of wrong) {
          if (now - w.at > 700) continue;
          line(ctx.g, w.x - 22, w.y - 22, w.x + 22, w.y + 22, C.erreur, 7);
          line(ctx.g, w.x + 22, w.y - 22, w.x - 22, w.y + 22, C.erreur, 7);
        }
        if (el + penalty > LIMIT) {
          resolve(LIMIT);
          return false;
        }
      });
    });
  },

  error: (a) => a,
  gapText: (a) => (a >= LIMIT ? 'Pas trouvé à temps.' : `Trouvé en ${fmt(a / 1000, 1)} s.`),
  describe: (t) => `La forme entourée ${CHANGE_TEXT[t.kind]}. Chaque clic raté coûte 1,5 s.`,

  reveal(ctx, t) {
    this.draw(ctx, t, 'A');
    const it = t.items[t.idx];
    circle(ctx.g, it.x, it.y, it.s + 26, null, C.verite, 6);
    text(ctx.g, 'Ici', it.x, it.y - it.s - 50 < 30 ? it.y + it.s + 50 : it.y - it.s - 50, { size: 30, color: C.verite });
  },
};

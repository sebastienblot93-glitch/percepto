import { C, text } from '../board.js';
import { fmt } from './util.js';

/* ---------- Conversions de couleur et écart perçu (CIEDE2000) ---------- */

function hslToRgb(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

function rgbToLab([r, g, b]) {
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (841 / 108) * t + 4 / 29);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}

export function deltaE2000([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const h = (b, a) => (b === 0 && a === 0 ? 0 : ((Math.atan2(b, a) / rad) + 360) % 360);
  const h1p = h(b1, a1p);
  const h2p = h(b2, a2p);
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lm = (L1 + L2) / 2;
  const Cmp = (C1p + C2p) / 2;
  let hm = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) > 180) hm += h1p + h2p < 360 ? 360 : -360;
    hm /= 2;
  }
  const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hm - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cmp ** 7 / (Cmp ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2);
  const Sc = 1 + 0.045 * Cmp;
  const Sh = 1 + 0.015 * Cmp * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  return Math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh));
}

const css = ({ h, s, l }) => `hsl(${h.toFixed(1)} ${s.toFixed(1)}% ${l.toFixed(1)}%)`;
const lab = (c) => rgbToLab(hslToRgb(c.h, c.s, c.l));

/* ---------- Dessin ---------- */

function swatch(g, x, y, w, h, fill) {
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, 36);
  g.fillStyle = fill;
  g.shadowColor = 'rgba(0,0,0,0.35)';
  g.shadowBlur = 30;
  g.shadowOffsetY = 10;
  g.fill();
  g.restore();
}

function empty(g) {
  g.save();
  g.setLineDash([18, 14]);
  g.beginPath();
  g.roundRect(200, 40, 600, 560, 36);
  g.strokeStyle = C.dim;
  g.lineWidth = 5;
  g.stroke();
  g.restore();
  text(g, '?', 500, 320, { size: 120, color: C.dim });
}

/* ---------- Curseurs à piste colorée ---------- */

function colorSlider(ctx, label, max, onInput) {
  const wrap = document.createElement('label');
  wrap.className = 'color-slider untouched';
  const name = document.createElement('span');
  name.textContent = label;
  const input = document.createElement('input');
  Object.assign(input, { type: 'range', min: 0, max, step: 0.5, value: max / 2 });
  input.setAttribute('aria-label', label);
  wrap.append(name, input);
  ctx.on(input, 'input', () => {
    wrap.classList.remove('untouched');
    onInput();
  });
  return { wrap, input, get value() { return Number(input.value); }, track: (bg) => input.style.setProperty('--track', bg) };
}

export default {
  id: 'couleur',
  name: 'La couleur',
  family: 'Vision',
  tagline: 'Mémoriser une couleur et la recréer',
  brief: 'Mémorise la couleur qui va s’afficher.\nEnsuite, elle disparaît : recrée-la avec trois curseurs (teinte, saturation et luminosité).',
  tolerance: 10,
  format: (v) => `${fmt(v, 1)} unités`,
  // écart de couleur perçu (CIEDE2000) : sous 2, l'œil ne voit presque plus la différence
  gapText: (a, t) => `Écart de couleur : ${fmt(deltaE2000(lab(t.c), lab(a)), 1)} (sous 2, l’œil ne voit presque plus la différence).`,
  labels: { neg: 'trop foncée', pos: 'trop claire', personaNeg: 'Le Ténébreux', personaPos: 'Le Lumineux' },

  generate(rng, L) {
    return {
      c: { h: rng.float(0, 360), s: rng.float(45, 90), l: rng.float(35, 68) },
      show: Math.round(3200 - L * 1200),
    };
  },

  async run(ctx, t) {
    const g = ctx.g;
    ctx.board.clear();
    ctx.hint('Mémorise cette couleur…');
    swatch(g, 150, 150, 700, 700, css(t.c));
    // compte à rebours discret sous la couleur
    await new Promise((resolve) => {
      ctx.animate((el) => {
        const k = Math.min(1, el / t.show);
        ctx.board.clear();
        swatch(g, 150, 150, 700, 700, css(t.c));
        g.fillStyle = 'rgba(255,255,255,0.15)';
        g.fillRect(150, 890, 700, 10);
        g.fillStyle = C.blanc;
        g.fillRect(150, 890, 700 * (1 - k), 10);
        if (k >= 1) {
          resolve();
          return false;
        }
      });
    });
    ctx.board.clear();
    empty(g);
    ctx.hint('Recrée la couleur : teinte, saturation, luminosité.');

    const box = document.createElement('div');
    box.className = 'color-sliders';
    let touched = false;
    const btn = document.createElement('button');
    const update = () => {
      const c = { h: hue.value, s: sat.value, l: lum.value };
      hue.track(`linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 360].map((x) => `hsl(${x} ${c.s}% ${c.l}%)`).join(', ')})`);
      sat.track(`linear-gradient(90deg, hsl(${c.h} 0% ${c.l}%), hsl(${c.h} 100% ${c.l}%))`);
      lum.track(`linear-gradient(90deg, hsl(${c.h} ${c.s}% 0%), hsl(${c.h} ${c.s}% 50%), hsl(${c.h} ${c.s}% 100%))`);
      if (touched) {
        ctx.board.clear();
        swatch(g, 200, 40, 600, 560, css(c));
      }
    };
    const onInput = () => {
      touched = true;
      btn.disabled = false;
      update();
    };
    const hue = colorSlider(ctx, 'Teinte', 360, onInput);
    const sat = colorSlider(ctx, 'Saturation', 100, onInput);
    const lum = colorSlider(ctx, 'Luminosité', 100, onInput);
    box.append(hue.wrap, sat.wrap, lum.wrap);
    ctx.boardUi(box);
    // pistes neutres et vives tant que rien n'est touché
    hue.track(`linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 360].map((x) => `hsl(${x} 80% 55%)`).join(', ')})`);
    sat.track('linear-gradient(90deg, hsl(0 0% 55%), hsl(0 0% 75%))');
    lum.track('linear-gradient(90deg, #000, #888, #fff)');
    Object.assign(btn, { type: 'button', className: 'btn btn-primary', textContent: 'Valider', disabled: true });
    ctx.stage.controls.append(btn);
    await ctx.clicked(btn);
    return { h: hue.value, s: sat.value, l: lum.value };
  },

  error: (a, t) => (lab(a)[0] - lab(t.c)[0]) / 2,
  magnitude: (a, t) => deltaE2000(lab(t.c), lab(a)),

  reveal(ctx, t, a) {
    const g = ctx.g;
    swatch(g, 90, 200, 400, 560, css(t.c));
    swatch(g, 510, 200, 400, 560, css(a));
    text(g, 'Couleur montrée', 290, 150, { size: 32, color: C.verite });
    text(g, 'Ta couleur', 710, 150, { size: 32, color: C.toi });
    text(g, `Écart perçu : ${fmt(deltaE2000(lab(t.c), lab(a)), 1)}`, 500, 840, { size: 34, color: C.blanc });
    text(g, 'moins de 2 : quasi invisible, plus de 10 : nettement différent', 500, 890, { size: 22, color: C.trait, weight: 400 });
  },
};

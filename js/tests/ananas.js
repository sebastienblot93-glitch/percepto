import { C, line, text, caliper, legend } from '../board.js';
import { beep } from '../audio.js';
import { clamp, fmt } from './util.js';

// L'ananas est debout sur une planche, couronne en haut. On coupe une tranche en partant du bas.
const CX = 420;
const YB = 806; // base du fruit
const YT = 340; // haut du fruit (départ de la couronne)
const H = YB - YT;
const N = 300;
const U_MAX = 0.93; // base et sommet légèrement aplatis
const BOARD_Y = YB + 2;

const yOf = (h) => YB - h * H;
const hOf = (y) => (YB - y) / H;

function radius(t, h) {
  const u = (2 * h - 1) * U_MAX;
  return t.R * (1 + t.egg * (0.5 - h)) * Math.pow(1 - Math.pow(Math.abs(u), t.p), 1 / t.p);
}

// Part du fruit (en volume) située sous la hauteur h, de 0 à 1.
function share(t, h) {
  const k = clamp(h, 0, 1) * N;
  const i = Math.floor(k);
  if (i >= N) return 1;
  return t.cum[i] + (t.cum[i + 1] - t.cum[i]) * (k - i);
}

function hForShare(t, f) {
  let i = 0;
  while (i < N && t.cum[i + 1] < f) i++;
  return (i + (f - t.cum[i]) / (t.cum[i + 1] - t.cum[i] || 1)) / N;
}

function bodyPath(g, t) {
  g.beginPath();
  for (let i = 0; i <= 120; i++) {
    const h = i / 120;
    g.lineTo(CX - radius(t, h), yOf(h));
  }
  for (let i = 120; i >= 0; i--) {
    const h = i / 120;
    g.lineTo(CX + radius(t, h), yOf(h));
  }
  g.closePath();
}

const mix = (a, b, k) => {
  const pa = a.match(/\w\w/g).map((x) => parseInt(x, 16));
  const pb = b.match(/\w\w/g).map((x) => parseInt(x, 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(',')})`;
};

function drawBody(g, t) {
  g.save();
  bodyPath(g, t);
  g.fillStyle = '#6E4210';
  g.fill();
  g.clip();

  // Les « yeux » de l'ananas, posés sur un cylindre : plus étroits sur les bords.
  const rowGap = 30;
  const step = 21;
  let row = 0;
  for (let y = YB + 10; y > YT - 20; y -= rowGap, row++) {
    const r = radius(t, clamp(hOf(y), 0, 1));
    if (r < 4) continue;
    for (let a = -90 + (row % 2) * (step / 2); a <= 90; a += step) {
      const th = (a * Math.PI) / 180;
      const c = Math.cos(th);
      if (c < 0.08) continue;
      const ex = CX + r * Math.sin(th);
      const ey = y + r * 0.13 * c;
      const w = 33 * c;
      const hh = 29;
      const light = clamp(0.25 + 0.75 * Math.cos(th + 0.45), 0, 1);
      g.beginPath();
      g.moveTo(ex, ey - hh / 2);
      g.quadraticCurveTo(ex + w * 0.5, ey - hh * 0.32, ex + w / 2, ey);
      g.quadraticCurveTo(ex + w * 0.5, ey + hh * 0.32, ex, ey + hh / 2);
      g.quadraticCurveTo(ex - w * 0.5, ey + hh * 0.32, ex - w / 2, ey);
      g.quadraticCurveTo(ex - w * 0.5, ey - hh * 0.32, ex, ey - hh / 2);
      g.fillStyle = mix('a8661a', 'f6c65a', light);
      g.fill();
      if (w > 9) {
        // creux central et petite épine
        g.beginPath();
        g.ellipse(ex, ey + hh * 0.08, w * 0.2, hh * 0.18, 0, 0, Math.PI * 2);
        g.fillStyle = mix('5a3510', '9a6a24', light);
        g.fill();
        g.strokeStyle = 'rgba(60,35,10,0.8)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(ex, ey + hh * 0.05);
        g.lineTo(ex + w * 0.08, ey - hh * 0.28);
        g.stroke();
      }
    }
  }

  // Volume : ombre à droite, reflet à gauche.
  const sh = g.createLinearGradient(CX - t.R * 1.1, 0, CX + t.R * 1.1, 0);
  sh.addColorStop(0, 'rgba(40,20,0,0.35)');
  sh.addColorStop(0.28, 'rgba(255,240,200,0.14)');
  sh.addColorStop(0.55, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(30,15,0,0.55)');
  g.fillStyle = sh;
  g.fillRect(CX - t.R * 1.3, YT - 30, t.R * 2.6, H + 60);
  g.restore();

  g.save();
  bodyPath(g, t);
  g.strokeStyle = 'rgba(60,35,10,0.7)';
  g.lineWidth = 3;
  g.stroke();
  g.restore();
}

function drawCrown(g, t) {
  const bx = CX;
  const by = YT + 14;
  for (const lf of t.leaves) {
    const a = (lf.a * Math.PI) / 180;
    const dx = Math.sin(a);
    const dy = -Math.cos(a);
    const tipx = bx + dx * lf.len;
    const tipy = by + dy * lf.len;
    const px = -dy;
    const py = dx;
    const mx = bx + dx * lf.len * 0.5 + px * lf.bend;
    const my = by + dy * lf.len * 0.5 + py * lf.bend;
    const grad = g.createLinearGradient(bx, by, tipx, tipy);
    grad.addColorStop(0, lf.dark);
    grad.addColorStop(1, lf.light);
    g.beginPath();
    g.moveTo(bx + px * lf.w, by + py * lf.w);
    g.quadraticCurveTo(mx + px * lf.w * 0.8, my + py * lf.w * 0.8, tipx, tipy);
    g.quadraticCurveTo(mx - px * lf.w * 0.8, my - py * lf.w * 0.8, bx - px * lf.w, by - py * lf.w);
    g.closePath();
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(20,60,30,0.5)';
    g.lineWidth = 2;
    g.stroke();
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo(mx, my, tipx, tipy);
    g.strokeStyle = 'rgba(210,240,190,0.35)';
    g.lineWidth = 2;
    g.stroke();
  }
}

function drawBoard(g, t) {
  g.save();
  g.beginPath();
  g.roundRect(150, BOARD_Y, 560, 44, 14);
  const wood = g.createLinearGradient(0, BOARD_Y, 0, BOARD_Y + 44);
  wood.addColorStop(0, '#D7A06B');
  wood.addColorStop(1, '#9C6436');
  g.fillStyle = wood;
  g.fill();
  g.strokeStyle = 'rgba(80,45,20,0.25)';
  g.lineWidth = 2;
  for (const y of [BOARD_Y + 14, BOARD_Y + 27, BOARD_Y + 36]) {
    g.beginPath();
    g.moveTo(170, y);
    g.bezierCurveTo(330, y - 4, 520, y + 4, 690, y - 2);
    g.stroke();
  }
  g.beginPath();
  g.ellipse(CX, BOARD_Y + 2, radius(t, 0) * 1.15, 10, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(40,20,5,0.35)';
  g.fill();
  g.restore();
}

// L'ananas entier rendu une fois dans un calque, pour des animations fluides.
function prerender(t, board) {
  const c = document.createElement('canvas');
  c.width = board.canvas.width;
  c.height = board.canvas.height;
  const g = c.getContext('2d');
  const k = c.width / 1000;
  g.setTransform(k, 0, 0, k, 0, 0);
  drawCrown(g, t);
  drawBody(g, t);
  return c;
}

// Dessine la partie du calque comprise entre y0 et y1 (coordonnées logiques).
function drawPart(g, layer, y0, y1) {
  g.save();
  g.beginPath();
  g.rect(0, y0, 1000, y1 - y0);
  g.clip();
  g.drawImage(layer, 0, 0, 1000, 1000);
  g.restore();
}

function cutFace(g, t, y) {
  const r = radius(t, hOf(y));
  g.save();
  g.beginPath();
  g.ellipse(CX, y, r, r * 0.22, 0, 0, Math.PI * 2);
  const fl = g.createRadialGradient(CX, y, 0, CX, y, r);
  fl.addColorStop(0, '#FFF3C4');
  fl.addColorStop(0.7, '#F9DD7E');
  fl.addColorStop(1, '#EDBE4E');
  g.fillStyle = fl;
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = '#B87522';
  g.stroke();
  g.clip();
  g.strokeStyle = 'rgba(214,160,60,0.45)';
  g.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.beginPath();
    g.moveTo(CX + Math.cos(a) * r * 0.18, y + Math.sin(a) * r * 0.04);
    g.lineTo(CX + Math.cos(a) * r, y + Math.sin(a) * r * 0.22);
    g.stroke();
  }
  g.beginPath();
  g.ellipse(CX, y, r * 0.18, r * 0.045, 0, 0, Math.PI * 2);
  g.fillStyle = '#F6E9B8';
  g.fill();
  g.restore();
}

function drawKnife(g, x0, y) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.35)';
  g.shadowBlur = 10;
  g.shadowOffsetY = 4;
  const blade = g.createLinearGradient(0, y - 34, 0, y + 6);
  blade.addColorStop(0, '#F5F8FB');
  blade.addColorStop(1, '#A9B4C1');
  g.beginPath();
  g.moveTo(x0, y);
  g.quadraticCurveTo(x0 + 20, y - 30, x0 + 60, y - 34);
  g.lineTo(x0 + 210, y - 34);
  g.lineTo(x0 + 210, y + 4);
  g.lineTo(x0 + 40, y + 4);
  g.closePath();
  g.fillStyle = blade;
  g.fill();
  g.shadowColor = 'transparent';
  line(g, x0 + 4, y, x0 + 210, y + 2, 'rgba(255,255,255,0.9)', 2);
  g.beginPath();
  g.roundRect(x0 + 206, y - 32, 96, 32, 9);
  g.fillStyle = '#3A2A22';
  g.fill();
  for (const dx of [232, 262, 290]) {
    g.beginPath();
    g.arc(x0 + dx, y - 16, 4, 0, Math.PI * 2);
    g.fillStyle = '#C9CED6';
    g.fill();
  }
  g.restore();
}

function guide(g, t, y, color, dash) {
  const r = radius(t, hOf(y));
  line(g, CX - r - 34, y, CX + r + 34, y, color, 5, dash);
}

// Jauge verticale : la part réelle du fruit, de 0 à 100 %.
function gauge(g, pct, target) {
  const x = 850;
  const y0 = 780;
  const y1 = 300;
  const yp = (p) => y0 - (clamp(p, 0, 100) / 100) * (y0 - y1);
  g.save();
  g.beginPath();
  g.roundRect(x - 18, y1, 36, y0 - y1, 18);
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fill();
  g.beginPath();
  g.roundRect(x - 18, yp(pct), 36, y0 - yp(pct), 18);
  g.fillStyle = C.toi;
  g.shadowColor = C.toi;
  g.shadowBlur = 18;
  g.fill();
  g.restore();
  for (let p = 0; p <= 100; p += 25) line(g, x + 26, yp(p), x + 36, yp(p), C.dim, 3);
  line(g, x - 32, yp(target), x + 32, yp(target), C.verite, 6);
  text(g, `${fmt(pct)} %`, x, y1 - 40, { size: 34, color: C.blanc });
  text(g, 'du fruit', x, y1 - 10, { size: 22, color: C.trait, weight: 400 });
}

export default {
  id: 'ananas',
  name: 'L’ananas',
  family: 'Physique intuitive',
  tagline: 'Couper une tranche qui fait la bonne part du fruit',
  brief: (t) => `Coupe une tranche qui contient ${t.target} % du fruit.\nLa tranche part du bas de l’ananas. La couronne de feuilles ne compte pas.`,
  tolerance: 8,
  format: (v) => `${fmt(v)} %`,
  labels: { neg: 'tranche trop petite', pos: 'tranche trop grosse', personaNeg: 'Le Frugal', personaPos: "L'Affamé" },

  generate(rng, L) {
    const target = L < 0.4 ? rng.pick([20, 25, 30, 40, 50]) : rng.int(12, 65);
    const t = { target, R: rng.float(165, 190), p: rng.float(2.2, 2.8), egg: rng.float(0, 0.12), start: rng.float(0.35, 0.65) };
    const cum = [0];
    for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + radius(t, (i - 0.5) / N) ** 2);
    t.cum = cum.map((v) => v / cum[N]);
    const leaves = [];
    for (let i = 0; i < 17; i++) {
      const a = -74 + (148 * i) / 16 + rng.float(-4, 4);
      const center = 1 - Math.abs(a) / 82;
      leaves.push({
        a,
        len: 105 + 135 * center + rng.float(-14, 14),
        w: 12 + 6 * center,
        bend: (a < 0 ? -1 : 1) * rng.float(8, 26),
        dark: center > 0.5 ? '#2F7A3E' : '#245F32',
        light: center > 0.5 ? '#8FD27A' : '#5FAE5C',
      });
    }
    t.leaves = leaves.sort((p, q) => Math.abs(q.a) - Math.abs(p.a));
    return t;
  },

  async run(ctx, t) {
    const g = ctx.g;
    const layer = prerender(t, ctx.board);
    let y = null;
    const draw = () => {
      ctx.board.clear();
      drawBoard(g, t);
      g.drawImage(layer, 0, 0, 1000, 1000);
      if (y !== null) {
        // La tranche comptée (de la base au couteau) est teintée en bleu.
        g.save();
        bodyPath(g, t);
        g.clip();
        g.fillStyle = 'rgba(88,198,230,0.32)';
        g.fillRect(0, y, 1000, YB - y + 4);
        g.restore();
        guide(g, t, y, C.toi, [16, 12]);
        drawKnife(g, CX + radius(t, hOf(y)) + 40, y);
      }
      text(g, `${t.target} %`, 60, 70, { size: 46, color: C.blanc, align: 'left' });
      text(g, 'du fruit, depuis la base', 60, 112, { size: 24, color: C.trait, align: 'left', weight: 400 });
    };
    draw();
    ctx.hint('Touche l’ananas à la hauteur où couper, ajuste en glissant, puis coupe.');
    const btn = ctx.button('Couper', { disabled: true });
    const set = (v) => {
      y = clamp(v, YT + 8, YB - 8);
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: (p) => set(p.y), move: (p, active) => active && set(p.y) });
    ctx.keys((e) => {
      if (e.key === 'ArrowUp') set((y ?? yOf(0.5)) - 2), e.preventDefault();
      if (e.key === 'ArrowDown') set((y ?? yOf(0.5)) + 2), e.preventDefault();
    });
    await ctx.clicked(btn);
    ctx.clearControls();
    ctx.hint('');

    // Le couteau traverse, puis le haut se soulève et révèle la tranche.
    const r = radius(t, hOf(y));
    const startX = CX + r + 40;
    const endX = CX - r - 260;
    const drops = Array.from({ length: 18 }, () => ({
      x: CX + ctx.rng.float(-1, 1) * r,
      y,
      vx: ctx.rng.float(-3, 3),
      vy: ctx.rng.float(-8, -2),
      s: ctx.rng.float(4, 8),
    }));
    let sounded = false;
    await new Promise((resolve) => {
      ctx.animate((el) => {
        const kk = Math.min(1, el / 320);
        const lift = clamp((el - 300) / 520, 0, 1);
        const e = 1 - (1 - lift) ** 3;
        if (!sounded && el > 120) {
          sounded = true;
          beep({ freq: 150, dur: 0.07, gain: 0.3, type: 'square' });
          beep({ freq: 2600, dur: 0.05, at: 0.02, gain: 0.05, type: 'triangle' });
        }
        ctx.board.clear();
        drawBoard(g, t);
        drawPart(g, layer, y, 1000);
        if (lift > 0) cutFace(g, t, y);
        g.save();
        g.translate(CX, y);
        g.rotate(-0.07 * e);
        g.translate(-CX, -y - 60 * e);
        drawPart(g, layer, 0, y);
        g.restore();
        if (lift > 0) {
          for (const d of drops) {
            d.x += d.vx;
            d.y += d.vy;
            d.vy += 0.55;
            g.globalAlpha = 1 - lift;
            g.beginPath();
            g.arc(d.x, d.y, d.s, 0, Math.PI * 2);
            g.fillStyle = '#F9DD7E';
            g.fill();
            g.globalAlpha = 1;
          }
        }
        if (kk < 1) drawKnife(g, startX + (endX - startX) * kk, y);
        if (el > 900) {
          resolve();
          return false;
        }
      });
    });
    return share(t, hOf(y)) * 100;
  },

  error: (a, t) => a - t.target,
  describe: (t, a) =>
    fmt(a) === String(t.target) ? `Ta tranche contient exactement ${t.target} % du fruit.` : `Ta tranche contenait ${fmt(a)} % du fruit, la cible était ${t.target} %.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    drawBoard(g, t);
    g.drawImage(prerender(t, ctx.board), 0, 0, 1000, 1000);
    const ya = yOf(hForShare(t, a / 100));
    const yt = yOf(hForShare(t, t.target / 100));
    guide(g, t, yt, C.verite, [16, 12]);
    guide(g, t, ya, C.toi);
    const xc = CX - t.R - 70;
    if (Math.abs(ya - yt) > 10) caliper(g, xc, ya, xc, yt, '', 0);
    gauge(g, a, t.target);
    legend(g, [['Ta coupe', C.toi], ['Bonne coupe', C.verite]]);
  },
};

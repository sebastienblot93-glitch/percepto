import { C, line, text, caliper, legend } from '../board.js';
import { beep } from '../audio.js';
import { clamp, fmt } from './util.js';

// L'ananas est couché, la couronne à droite. On coupe une tranche à partir du bout gauche.
const CY = 420;
const XL = 120;
const XR = 700;
const N = 300;
const U_MAX = 0.96; // les bouts sont légèrement aplatis

const FLESH = '#F6DD86';
const SKIN_A = '#E3A23C';
const SKIN_B = '#B97A26';
const SCALE = '#8A5A1E';

function radius(t, x) {
  const u = ((x - XL) / (XR - XL)) * 2 * U_MAX - U_MAX;
  return t.R * Math.pow(1 - Math.pow(Math.abs(u), t.p), 1 / t.p);
}

// Part du volume située à gauche de x (de 0 à 1).
function share(t, x) {
  const k = clamp((x - XL) / (XR - XL), 0, 1) * N;
  const i = Math.floor(k);
  if (i >= N) return 1;
  return (t.cum[i] + (t.cum[i + 1] - t.cum[i]) * (k - i));
}

function xForShare(t, f) {
  let i = 0;
  while (i < N && t.cum[i + 1] < f) i++;
  const k = i + (f - t.cum[i]) / (t.cum[i + 1] - t.cum[i] || 1);
  return XL + (k / N) * (XR - XL);
}

function bodyPath(g, t, x0, x1) {
  g.beginPath();
  for (let x = x0; x <= x1; x += 4) g.lineTo(x, CY - radius(t, x));
  g.lineTo(x1, CY - radius(t, x1));
  for (let x = x1; x >= x0; x -= 4) g.lineTo(x, CY + radius(t, x));
  g.lineTo(x0, CY + radius(t, x0));
  g.closePath();
}

function drawBody(g, t, x0, x1) {
  g.save();
  bodyPath(g, t, x0, x1);
  const grad = g.createLinearGradient(0, CY - t.R, 0, CY + t.R);
  grad.addColorStop(0, '#F2BC55');
  grad.addColorStop(0.45, SKIN_A);
  grad.addColorStop(1, SKIN_B);
  g.fillStyle = grad;
  g.fill();
  g.clip();
  // écailles en losanges
  g.strokeStyle = 'rgba(110, 66, 18, 0.55)';
  g.lineWidth = 3;
  for (let d = -800; d < 1400; d += 46) {
    g.beginPath();
    g.moveTo(d, CY - 300);
    g.lineTo(d + 600, CY + 300);
    g.moveTo(d + 600, CY - 300);
    g.lineTo(d, CY + 300);
    g.stroke();
  }
  g.fillStyle = 'rgba(90, 52, 12, 0.6)';
  for (let x = XL; x < XR; x += 46) for (let y = CY - t.R; y < CY + t.R; y += 46) {
    g.beginPath();
    g.arc(x + 23, y + 23 * ((Math.round((x - XL) / 46) % 2) ? 1 : 0), 4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function cutFace(g, t, x) {
  const r = radius(t, x);
  g.save();
  g.beginPath();
  g.ellipse(x, CY, r * 0.2, r, 0, 0, Math.PI * 2);
  g.fillStyle = FLESH;
  g.fill();
  g.strokeStyle = SKIN_B;
  g.lineWidth = 4;
  g.stroke();
  g.beginPath();
  g.ellipse(x, CY, r * 0.06, r * 0.3, 0, 0, Math.PI * 2);
  g.fillStyle = '#EAC66A';
  g.fill();
  g.restore();
}

function crown(g, t) {
  const bx = XR - 6;
  const leaves = [-62, -40, -20, 0, 20, 40, 62];
  leaves.forEach((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const len = 150 + (i % 3) * 38 - Math.abs(deg) * 0.6;
    const tipx = bx + Math.cos(a) * len;
    const tipy = CY + Math.sin(a) * len;
    const nx = -Math.sin(a) * 16;
    const ny = Math.cos(a) * 16;
    g.beginPath();
    g.moveTo(bx + nx, CY + ny);
    g.quadraticCurveTo(bx + Math.cos(a) * len * 0.5 + nx, CY + Math.sin(a) * len * 0.5 + ny, tipx, tipy);
    g.quadraticCurveTo(bx + Math.cos(a) * len * 0.5 - nx, CY + Math.sin(a) * len * 0.5 - ny, bx - nx, CY - ny);
    g.closePath();
    g.fillStyle = i % 2 ? '#3E9A52' : '#56B868';
    g.fill();
  });
}

function pineapple(g, t) {
  crown(g, t);
  drawBody(g, t, XL, XR);
}

function knife(g, x, color = C.toi) {
  line(g, x, CY - 260, x, CY + 260, color, 5, [16, 12]);
}

// La balance : un cadran de 0 à 100 %, la cible en jaune, l'aiguille sur la vraie part.
function gauge(g, pct, target) {
  const cx = 500;
  const cy = 860;
  const r = 150;
  const ang = (p) => Math.PI + (p / 100) * Math.PI;
  g.save();
  g.lineCap = 'round';
  g.beginPath();
  g.arc(cx, cy, r, Math.PI, 2 * Math.PI);
  g.strokeStyle = C.dim;
  g.lineWidth = 14;
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, r, ang(Math.max(0, target - 1)), ang(Math.min(100, target + 1)));
  g.strokeStyle = C.verite;
  g.shadowColor = C.verite;
  g.shadowBlur = 16;
  g.lineWidth = 22;
  g.stroke();
  g.restore();
  for (let p = 0; p <= 100; p += 10) {
    const a = ang(p);
    line(g, cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22), cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12), C.trait, 3);
  }
  const a = ang(clamp(pct, 0, 100));
  line(g, cx, cy, cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8), C.toi, 7);
  text(g, `${fmt(pct)} %`, cx, cy + 52, { size: 40, color: C.blanc });
}

export default {
  id: 'ananas',
  name: 'L’ananas',
  family: 'Physique intuitive',
  tagline: 'Couper une tranche qui fait la bonne part du fruit',
  brief: (t) => `Coupe une tranche qui contient ${t.target} % de l’ananas, à partir du bout gauche. La couronne ne compte pas.`,
  tolerance: 6,
  format: (v) => `${fmt(v)} %`,
  labels: { neg: 'tranche trop petite', pos: 'tranche trop grosse', personaNeg: 'Le Frugal', personaPos: "L'Affamé" },

  generate(rng, L) {
    const target = L < 0.4 ? rng.pick([20, 25, 30, 40, 50]) : rng.int(12, 65);
    const t = { target, R: rng.float(150, 175), p: rng.float(2.1, 2.9), start: rng.float(0.3, 0.6) };
    const cum = [0];
    for (let i = 1; i <= N; i++) {
      const x = XL + ((i - 0.5) / N) * (XR - XL);
      cum.push(cum[i - 1] + radius(t, x) ** 2);
    }
    t.cum = cum.map((v) => v / cum[N]);
    return t;
  },

  async run(ctx, t) {
    const g = ctx.g;
    let x = XL + t.start * (XR - XL);
    const draw = () => {
      ctx.board.clear();
      pineapple(g, t);
      knife(g, x);
      text(g, `Cible : ${t.target} %`, 500, 60, { size: 40, color: C.blanc });
    };
    draw();
    ctx.hint('Fais glisser pour placer le couteau, puis coupe.');
    const set = (v) => {
      x = clamp(v, XL + 6, XR - 6);
      draw();
    };
    ctx.pointer({ down: (p) => set(p.x), move: (p, active) => active && set(p.x) });
    ctx.keys((e) => {
      if (e.key === 'ArrowLeft') set(x - 2), e.preventDefault();
      if (e.key === 'ArrowRight') set(x + 2), e.preventDefault();
    });
    await ctx.waitButton('Couper');
    ctx.clearControls();
    ctx.hint('');

    // La tranche se détache, avec quelques gouttes de jus.
    beep({ freq: 140, dur: 0.07, gain: 0.3, type: 'square' });
    beep({ freq: 2400, dur: 0.05, at: 0.02, gain: 0.05, type: 'triangle' });
    const drops = Array.from({ length: 16 }, () => ({
      x,
      y: CY + ctx.rng.float(-0.6, 0.6) * radius(t, x),
      vx: ctx.rng.float(-4, 4),
      vy: ctx.rng.float(-9, -2),
    }));
    await new Promise((resolve) => {
      ctx.animate((el) => {
        const k = Math.min(1, el / 650);
        ctx.board.clear();
        crown(g, t);
        drawBody(g, t, x, XR);
        cutFace(g, t, x);
        g.save();
        g.translate(-70 * k, 40 * k * k);
        g.rotate(-0.06 * k);
        drawBody(g, t, XL, x);
        cutFace(g, t, x);
        g.restore();
        for (const d of drops) {
          d.x += d.vx;
          d.y += d.vy;
          d.vy += 0.6;
          g.globalAlpha = 1 - k;
          g.beginPath();
          g.arc(d.x, d.y, 6, 0, Math.PI * 2);
          g.fillStyle = FLESH;
          g.fill();
          g.globalAlpha = 1;
        }
        if (k >= 1) {
          resolve();
          return false;
        }
      });
    });
    return share(t, x) * 100;
  },

  error: (a, t) => a - t.target,
  describe: (t, a) => `Ta tranche contenait ${fmt(a)} % de l’ananas, la cible était ${t.target} %.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    pineapple(g, t);
    const xa = xForShare(t, a / 100);
    const xt = xForShare(t, t.target / 100);
    knife(g, xt, C.verite);
    knife(g, xa, C.toi);
    if (Math.abs(xa - xt) > 12) caliper(g, xa, CY - 290, xt, CY - 290, '', 0);
    gauge(g, a, t.target);
    legend(g, [['Ta coupe', C.toi], ['Bonne coupe', C.verite]]);
  },
};

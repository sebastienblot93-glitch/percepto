import { C, circle, line, text, legend } from '../board.js';
import { beep } from '../audio.js';
import { angleOf, fmt } from './util.js';

const T = { x0: 70, y0: 150, x1: 930, y1: 850 }; // tapis (intérieur des bandes)
const R = 18; // rayon de la bille
const HOLE = 24; // rayon de la cible
const STEP = 4;

// Simule un coup : la bille rebondit sur les bandes et sur le muret, puis s'arrête.
function simulate(t, angDeg) {
  const a = (angDeg * Math.PI) / 180;
  let x = t.ball.x;
  let y = t.ball.y;
  let dx = Math.cos(a);
  let dy = -Math.sin(a);
  const pts = [{ x, y }];
  let min = Math.hypot(x - t.hole.x, y - t.hole.y);
  const W = t.wall;
  for (let d = 0; d < t.D; d += STEP) {
    const px = x;
    const py = y;
    x += dx * STEP;
    y += dy * STEP;
    if (x < T.x0 + R) (x = 2 * (T.x0 + R) - x), (dx = -dx);
    if (x > T.x1 - R) (x = 2 * (T.x1 - R) - x), (dx = -dx);
    if (y < T.y0 + R) (y = 2 * (T.y0 + R) - y), (dy = -dy);
    if (y > T.y1 - R) (y = 2 * (T.y1 - R) - y), (dy = -dy);
    if (x > W.x0 - R && x < W.x1 + R && y > W.y0 - R && y < W.y1 + R) {
      if (px <= W.x0 - R || px >= W.x1 + R) (dx = -dx), (x = px);
      else (dy = -dy), (y = py);
    }
    pts.push({ x, y });
    const dist = Math.hypot(x - t.hole.x, y - t.hole.y);
    if (dist < min) min = dist;
    if (dist < HOLE - 4) break; // dans la cible
  }
  return { pts, min };
}

function table(g, t) {
  g.save();
  g.beginPath();
  g.roundRect(T.x0 - 34, T.y0 - 34, T.x1 - T.x0 + 68, T.y1 - T.y0 + 68, 28);
  g.fillStyle = '#5B3A22';
  g.fill();
  const felt = g.createRadialGradient(500, 500, 60, 500, 500, 620);
  felt.addColorStop(0, '#2F8A57');
  felt.addColorStop(1, '#1F6340');
  g.fillStyle = felt;
  g.fillRect(T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0);
  g.beginPath();
  g.roundRect(t.wall.x0, t.wall.y0, t.wall.x1 - t.wall.x0, t.wall.y1 - t.wall.y0, 8);
  g.fillStyle = '#6E4A2C';
  g.fill();
  g.restore();
  circle(g, t.hole.x, t.hole.y, HOLE, '#0E1A14');
  circle(g, t.hole.x, t.hole.y, HOLE + 8, null, C.verite, 4);
}

function path(g, pts, color, dash) {
  g.save();
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  if (dash) g.setLineDash(dash);
  g.strokeStyle = color;
  g.lineWidth = 4;
  g.lineJoin = 'round';
  g.stroke();
  g.restore();
}

export default {
  id: 'billard',
  name: 'Le billard',
  family: 'Physique intuitive',
  tagline: 'Viser une cible cachée en jouant les bandes',
  brief: 'Envoie la bille blanche dans le trou cerclé de jaune.\nUn muret bloque le chemin direct : vise un bord pour que la bille rebondisse. Un seul tir, plus elle passe près du trou, mieux c’est.',
  tolerance: 40,
  format: (v) => `${fmt(v)} px`,
  labels: null,

  generate(rng, L) {
    for (let tries = 0; tries < 30; tries++) {
      const top = rng.next() < 0.5;
      const len = 430 + L * 150;
      const wall = { x0: 480, x1: 520, y0: top ? T.y0 : T.y1 - len, y1: top ? T.y0 + len : T.y1 };
      const t = {
        wall,
        ball: { x: rng.float(150, 380), y: rng.float(220, 780) },
        hole: { x: rng.float(620, 860), y: rng.float(220, 780) },
        D: 1900,
      };
      // On cherche un coup gagnant, montré à la révélation.
      let best = { ang: 0, min: Infinity };
      for (let a = 0; a < 360; a += 0.25) {
        const s = simulate(t, a);
        if (s.min < best.min) best = { ang: a, min: s.min };
      }
      if (best.min < HOLE - 6) return { ...t, best: best.ang };
    }
    return { wall: { x0: 480, x1: 520, y0: T.y0, y1: T.y0 + 300 }, ball: { x: 250, y: 600 }, hole: { x: 750, y: 600 }, D: 1900, best: 0 };
  },

  async run(ctx, t) {
    const g = ctx.g;
    let ang = null;
    const draw = (ball = t.ball, trail = null) => {
      ctx.board.clear();
      table(g, t);
      if (trail) path(g, trail, 'rgba(88,198,230,0.6)');
      if (ang !== null && !trail) {
        const a = (ang * Math.PI) / 180;
        line(g, t.ball.x, t.ball.y, t.ball.x + Math.cos(a) * 120, t.ball.y - Math.sin(a) * 120, C.toi, 6);
      }
      circle(g, ball.x, ball.y, R, '#F7F7F2');
    };
    draw();
    ctx.hint('Touche le tapis dans la direction du tir, ajuste en glissant, puis tire.');
    const btn = ctx.button('Tirer', { disabled: true });
    const set = (a) => {
      ang = a;
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: (p) => set(angleOf(p, t.ball.x, t.ball.y)), move: (p, active) => active && set(angleOf(p, t.ball.x, t.ball.y)) });
    ctx.keys((e) => {
      if (e.key === 'ArrowLeft') set((ang ?? 0) + 0.25), e.preventDefault();
      if (e.key === 'ArrowRight') set((ang ?? 0) - 0.25), e.preventDefault();
    });
    await ctx.clicked(btn);
    ctx.clearControls();
    ctx.hint('');
    beep({ freq: 420, dur: 0.05, gain: 0.25, type: 'triangle' });
    const shot = simulate(t, ang);
    const dur = 900 + shot.pts.length * 2.2;
    await new Promise((resolve) => {
      ctx.animate((el) => {
        const k = Math.min(1, el / dur);
        const i = Math.round((1 - (1 - k) ** 2) * (shot.pts.length - 1));
        draw(shot.pts[i], shot.pts.slice(0, i + 1));
        if (k >= 1) {
          resolve();
          return false;
        }
      });
    });
    if (shot.min < HOLE - 4) beep({ freq: 220, dur: 0.12, gain: 0.3, type: 'sine' });
    return { ang, min: shot.min, pts: shot.pts };
  },

  error: (a) => Math.max(0, a.min - (HOLE - 4)),
  gapText: (a) => (a.min < HOLE - 4 ? 'Dans la cible !' : `La bille est passée à ${fmt(a.min)} px de la cible.`),
  describe: () => 'Le trait jaune montre un coup gagnant.',

  reveal(ctx, t, a) {
    const g = ctx.g;
    table(g, t);
    path(g, simulate(t, t.best).pts, C.verite, [14, 10]);
    path(g, a.pts, C.toi);
    const end = a.pts[a.pts.length - 1];
    circle(g, end.x, end.y, R, '#F7F7F2');
    circle(g, t.ball.x, t.ball.y, 8, C.blanc);
    text(g, 'départ', t.ball.x, t.ball.y + 40, { size: 24, color: C.blanc, weight: 400 });
    legend(g, [['Ton coup', C.toi], ['Un coup gagnant', C.verite]]);
  },
};

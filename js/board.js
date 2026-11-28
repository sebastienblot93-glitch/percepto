// Le plateau : un canvas carré en coordonnées logiques 0 à 1000, quelle que soit sa taille à l'écran.

export const C = {
  plateau: '#1E2939',
  cache: '#2E3B52',
  trait: '#C3CCD8',
  dim: '#56637A',
  blanc: '#F3F5F8',
  toi: '#58C6E6',
  verite: '#F4C247',
  corail: '#F07C6B',
  lavande: '#A3A9F7',
  menthe: '#7FD1AE',
  rose: '#E9A6D8',
  liquide: '#3F79C9',
  erreur: '#E5644E',
};

const FONT = '"Atkinson Hyperlegible", system-ui, sans-serif';

export function createBoard(canvas) {
  const css = canvas.getBoundingClientRect().width || 520;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = canvas.height = Math.round(css * dpr);
  const g = canvas.getContext('2d');
  const k = canvas.width / 1000;
  g.setTransform(k, 0, 0, k, 0, 0);
  return {
    canvas,
    g,
    clear() {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.restore();
    },
    point(ev) {
      const r = canvas.getBoundingClientRect();
      return { x: ((ev.clientX - r.left) / r.width) * 1000, y: ((ev.clientY - r.top) / r.height) * 1000 };
    },
  };
}

// Halo autour des deux couleurs qui portent le sens : toi et la vérité.
const GLOW = new Set(['#58C6E6', '#F4C247']);

function glow(g, color, blur) {
  if (GLOW.has(color)) {
    g.shadowColor = color;
    g.shadowBlur = blur;
  }
}

export function circle(g, x, y, r, fill, stroke, lw = 4) {
  g.save();
  glow(g, fill || stroke, 26);
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
  g.restore();
}

export function line(g, x1, y1, x2, y2, color, lw = 4, dash) {
  g.save();
  glow(g, color, 16);
  g.beginPath();
  if (dash) g.setLineDash(dash);
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.stroke();
  g.restore();
}

export function text(g, str, x, y, { size = 34, color = C.trait, align = 'center', weight = 700 } = {}) {
  g.save();
  g.font = `${weight} ${size}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
  g.restore();
}

export function roundRect(g, x, y, w, h, r, fill, stroke, lw = 3) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
}

// Le pied à coulisse : le trait qui mesure l'écart entre ta réponse et la vérité.
export function caliper(g, x1, y1, x2, y2, label, offset = 0) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const ax = x1 + nx * offset, ay = y1 + ny * offset;
  const bx = x2 + nx * offset, by = y2 + ny * offset;
  line(g, ax, ay, bx, by, C.blanc, 3);
  const t = 14;
  line(g, ax - nx * t, ay - ny * t, ax + nx * t, ay + ny * t, C.blanc, 3);
  line(g, bx - nx * t, by - ny * t, bx + nx * t, by + ny * t, C.blanc, 3);
  if (label) {
    const side = offset >= 0 ? 1 : -1;
    text(g, label, (ax + bx) / 2 + nx * 34 * side, (ay + by) / 2 + ny * 34 * side, { size: 28, color: C.blanc });
  }
}

// Dessin de la réponse d'un autre joueur (duel) : autre couleur, autre nom dans la légende.
let otherName = null;
export function drawAs(name, color, fn) {
  const keep = C.toi;
  C.toi = color;
  otherName = name;
  try {
    fn();
  } finally {
    C.toi = keep;
    otherName = null;
  }
}

export function legend(g, items = [['Toi', C.toi], ['Vérité', C.verite]]) {
  let x = 40;
  if (otherName) items = items.map(([label, color]) => [color === C.toi ? otherName : label, color]);
  for (const [label, color] of items) {
    circle(g, x, 960, 11, color);
    text(g, label, x + 22, 961, { size: 26, color: C.trait, align: 'left', weight: 400 });
    x += 44 + label.length * 15;
  }
}

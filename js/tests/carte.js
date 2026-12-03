import { C, circle, line, text, legend } from '../board.js';
import { fmt } from './util.js';

// Contour simplifié de la France métropolitaine (longitude, latitude).
const FRANCE = [
  [2.37, 51.04], [1.85, 50.95], [1.61, 50.73], [1.56, 50.4], [1.37, 50.06], [1.08, 49.93], [0.37, 49.76], [0.1, 49.49],
  [0.23, 49.42], [0.07, 49.36], [-0.25, 49.29], [-1.05, 49.39], [-1.26, 49.67], [-1.62, 49.65], [-1.94, 49.72],
  [-1.8, 49.37], [-1.6, 48.84], [-1.51, 48.64], [-1.85, 48.68], [-2.03, 48.65], [-2.75, 48.52], [-3.45, 48.82],
  [-3.98, 48.73], [-4.77, 48.33], [-4.55, 48.25], [-4.73, 48.04], [-4.37, 47.8], [-3.92, 47.87], [-3.37, 47.73],
  [-3.12, 47.48], [-2.75, 47.55], [-2.51, 47.29], [-2.2, 47.27], [-2.1, 47.11], [-2.25, 46.95], [-1.94, 46.7],
  [-1.78, 46.5], [-1.15, 46.16], [-1.03, 45.62], [-1.13, 45.51], [-1.2, 45.0], [-1.25, 44.65], [-1.29, 44.2],
  [-1.45, 43.65], [-1.56, 43.48], [-1.78, 43.37], [-1.42, 43.07], [-0.75, 42.95], [0.0, 42.7], [0.7, 42.85],
  [1.45, 42.6], [1.73, 42.5], [2.5, 42.4], [3.17, 42.43], [3.05, 42.55], [3.04, 42.7], [3.05, 42.92], [3.17, 43.17],
  [3.47, 43.28], [3.7, 43.4], [3.93, 43.53], [4.14, 43.53], [4.43, 43.45], [4.95, 43.43], [5.33, 43.33], [5.54, 43.21],
  [5.93, 43.1], [6.13, 43.08], [6.65, 43.25], [6.77, 43.42], [7.02, 43.54], [7.27, 43.69], [7.51, 43.78], [7.66, 44.1],
  [7.0, 44.24], [6.9, 44.5], [7.05, 44.75], [6.63, 45.1], [7.13, 45.25], [6.8, 45.75], [7.04, 45.93], [6.8, 46.13],
  [6.85, 46.4], [6.59, 46.4], [6.48, 46.38], [6.15, 46.2], [5.97, 46.2], [6.13, 46.58], [6.45, 46.95], [6.95, 47.3],
  [7.05, 47.5], [7.59, 47.58], [7.52, 47.9], [7.65, 48.3], [7.8, 48.6], [8.23, 48.97], [7.55, 49.05], [7.03, 49.17],
  [6.73, 49.17], [6.37, 49.47], [5.82, 49.55], [5.43, 49.5], [4.85, 49.8], [4.85, 50.15], [4.15, 49.98], [4.0, 50.35],
  [3.65, 50.42], [3.25, 50.7], [2.85, 50.7], [2.55, 51.08],
];
const CORSE = [
  [8.73, 42.57], [9.04, 42.71], [9.35, 43.0], [9.45, 42.7], [9.53, 42.1], [9.4, 41.85], [9.28, 41.58], [9.15, 41.39],
  [8.8, 41.55], [8.72, 41.92], [8.6, 42.12], [8.55, 42.38],
];

// Grandes villes (latitude, longitude). Les communes de la petite couronne et de La Réunion sont écartées.
const VILLES = [
  ['Marseille', 43.296, 5.37], ['Lyon', 45.764, 4.836], ['Toulouse', 43.605, 1.444], ['Nice', 43.71, 7.262],
  ['Nantes', 47.218, -1.554], ['Montpellier', 43.611, 3.877], ['Strasbourg', 48.573, 7.752], ['Bordeaux', 44.838, -0.579],
  ['Lille', 50.629, 3.057], ['Rennes', 48.117, -1.678], ['Toulon', 43.124, 5.928], ['Reims', 49.258, 4.032],
  ['Saint-Étienne', 45.44, 4.387], ['Le Havre', 49.494, 0.108], ['Dijon', 47.322, 5.041], ['Angers', 47.478, -0.563],
  ['Grenoble', 45.188, 5.724], ['Nîmes', 43.837, 4.36], ['Clermont-Ferrand', 45.778, 3.087], ['Le Mans', 48.006, 0.199],
  ['Brest', 48.39, -4.486], ['Tours', 47.394, 0.685], ['Amiens', 49.894, 2.296], ['Annecy', 45.899, 6.129],
  ['Limoges', 45.834, 1.262], ['Metz', 49.12, 6.176], ['Perpignan', 42.699, 2.896], ['Besançon', 47.238, 6.024],
  ['Rouen', 49.443, 1.1], ['Orléans', 47.903, 1.909], ['Caen', 49.183, -0.371], ['Mulhouse', 47.75, 7.336],
  ['Nancy', 48.692, 6.184], ['Poitiers', 46.58, 0.34], ['Pau', 43.295, -0.37], ['Ajaccio', 41.919, 8.738],
];
const PARIS = [48.857, 2.352];

const K = 85;
const COS = Math.cos((46.5 * Math.PI) / 180);
const X = (lon) => 70 + (lon + 5) * COS * K;
const Y = (lat) => 70 + (51.2 - lat) * K;
const toLonLat = (p) => ({ lon: (p.x - 70) / (COS * K) - 5, lat: 51.2 - (p.y - 70) / K });

function km(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

function map(g) {
  for (const shape of [FRANCE, CORSE]) {
    g.beginPath();
    shape.forEach(([lon, lat], i) => (i ? g.lineTo(X(lon), Y(lat)) : g.moveTo(X(lon), Y(lat))));
    g.closePath();
    g.fillStyle = '#34445E';
    g.fill();
    g.strokeStyle = C.trait;
    g.lineWidth = 3;
    g.stroke();
  }
  circle(g, X(PARIS[1]), Y(PARIS[0]), 9, C.blanc);
  text(g, 'Paris', X(PARIS[1]) + 16, Y(PARIS[0]) - 18, { size: 24, color: C.blanc, align: 'left' });
}

export default {
  id: 'carte',
  name: 'Où est-ce ?',
  family: 'Géographie',
  tagline: 'Placer une ville sur la carte de France',
  brief: (t) => `Où se trouve ${t.name} ?\nTouche son emplacement sur la carte de France. Paris est indiquée pour te repérer.`,
  tolerance: 65,
  format: (v) => `${fmt(v)} km`,
  labels: null,

  generate(rng, L) {
    const [name, lat, lon] = rng.pick(L < 0.4 ? VILLES.slice(0, 16) : VILLES);
    return { name, lat, lon };
  },

  async run(ctx, t) {
    let p0 = null;
    const draw = () => {
      ctx.board.clear();
      map(ctx.g);
      text(ctx.g, `Où est ${t.name} ?`, 40, 40, { size: 38, color: C.blanc, align: 'left' });
      if (p0) circle(ctx.g, p0.x, p0.y, 13, C.toi);
    };
    draw();
    ctx.hint(`Touche la carte là où se trouve ${t.name}, ajuste en glissant.`);
    const btn = ctx.button('Valider', { disabled: true });
    const set = (p) => {
      p0 = p;
      btn.disabled = false;
      draw();
    };
    ctx.pointer({ down: set, move: (p, active) => active && set(p) });
    await ctx.clicked(btn);
    return p0;
  },

  error(a, t) {
    const q = toLonLat(a);
    return km(t.lat, t.lon, q.lat, q.lon);
  },
  describe: (t) => `${t.name} est indiquée en jaune.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    map(g);
    const tx = X(t.lon);
    const ty = Y(t.lat);
    line(g, a.x, a.y, tx, ty, C.blanc, 3, [8, 8]);
    circle(g, tx, ty, 14, C.verite);
    circle(g, a.x, a.y, 12, C.toi);
    text(g, t.name, tx + (tx > 700 ? -20 : 20), ty + 30, { size: 28, color: C.verite, align: tx > 700 ? 'right' : 'left' });
    legend(g, [['Ta réponse', C.toi], [t.name, C.verite]]);
  },
};

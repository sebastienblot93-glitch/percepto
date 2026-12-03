// Outils partagés par les tests.

// Place n points sans chevauchement dans un disque.
export function scatter(rng, n, radius, minDist, cx = 500, cy = 500) {
  const pts = [];
  let tries = 0;
  while (pts.length < n && tries < n * 400) {
    tries++;
    const a = rng.float(0, Math.PI * 2);
    const r = radius * Math.sqrt(rng.next());
    const p = { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
    if (pts.every((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 >= minDist * minDist)) pts.push(p);
  }
  return pts;
}

export const wrap180 = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
export const wrap90 = (d) => ((((d + 90) % 180) + 180) % 180) - 90;

export const fmt = (v, digits = 0) =>
  Number(v).toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: digits });

// Un rapport en % : une décimale près de 100 %, pour ne jamais afficher « 100 % » si ce n'est pas exact.
export const pct = (r) => fmt(r, Math.abs(r - 100) < 1 ? 1 : 0);

// Deux durées en secondes, avec assez de décimales pour qu'elles diffèrent à l'affichage.
export function secs(a, b) {
  for (const d of [2, 3]) if (fmt(a / 1000, d) !== fmt(b / 1000, d)) return [fmt(a / 1000, d), fmt(b / 1000, d)];
  return [fmt(a / 1000, 3), fmt(b / 1000, 3)];
}

// Angles « mathématiques » : 0° à droite, sens antihoraire positif (l'axe y de l'écran descend).
export const angleOf = (p, cx = 500, cy = 500) => (Math.atan2(-(p.y - cy), p.x - cx) * 180) / Math.PI;

export function polar(deg, r, cx = 500, cy = 500) {
  const a = (deg * Math.PI) / 180;
  return { x: cx + Math.cos(a) * r, y: cy - Math.sin(a) * r };
}

export const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
export const sd = (a) => {
  const m = mean(a);
  return Math.sqrt(mean(a.map((v) => (v - m) ** 2)));
};
export const iois = (ts) => ts.slice(1).map((t, i) => t - ts[i]);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

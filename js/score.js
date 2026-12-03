// Score d'un test. x = erreur / tolérance : 0 → 100, 0,25 → 98, 0,5 → 88, 0,75 → 72, 1 → 56, 2 → 18, 3 → 8.
// Un presque-juste rapporte beaucoup, une grosse erreur peu.
// Chaque tolérance est calée sur l'écart typique d'un joueur attentif (environ 60 points).
export function precisionScore(mag, tol) {
  const x = mag / tol;
  return Math.round(100 / (1 + (x / 1.1) ** 2.5));
}

export function title(total, max) {
  const r = total / max;
  if (r >= 0.88) return 'Œil de lynx';
  if (r >= 0.74) return 'Fin limier';
  if (r >= 0.58) return 'Bon pied, bon œil';
  if (r >= 0.4) return 'À peu près';
  return 'Au pif';
}

export const band = (score) => (score >= 80 ? 'a' : score >= 55 ? 'b' : score >= 30 ? 'c' : 'd');
export const square = (score) => ({ a: '🟩', b: '🟨', c: '🟧', d: '🟥' })[band(score)];

export function verdictWord(score) {
  if (score >= 100) return 'Parfait !';
  if (score >= 90) return 'Excellent !';
  if (score >= 80) return 'Très bien vu';
  if (score >= 55) return 'Bien joué';
  if (score >= 30) return 'Pas loin';
  return 'À retenter';
}

export function summarize(results, registry) {
  const total = results.reduce((s, r) => s + r.score, 0);

  // Profil du jour : le biais le plus marqué de la partie.
  let best = null;
  for (const r of results) {
    const t = registry[r.testId];
    if (!t?.labels?.personaNeg || Math.abs(r.norm) < 0.6) continue;
    if (!best || Math.abs(r.norm) > Math.abs(best.r.norm)) best = { r, t };
  }
  const persona = best
    ? {
        name: best.r.norm < 0 ? best.t.labels.personaNeg : best.t.labels.personaPos,
        why: `Ton erreur la plus marquée : ${best.t.name}, ${best.r.norm < 0 ? best.t.labels.neg : best.t.labels.pos}.`,
      }
    : { name: "L'Équilibré", why: "Aucune erreur n'a penché nettement d'un côté aujourd'hui." };

  return { total, max: results.length * 100, persona };
}

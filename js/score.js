// Les trois marges du pari de lucidité, exprimées en multiples de la tolérance du test.
export const MARGINS = [
  { id: 'fin', label: 'Au millimètre', factor: 0.5, points: 100 },
  { id: 'sur', label: 'Plutôt sûr', factor: 1, points: 60 },
  { id: 'large', label: 'Large', factor: 2, points: 30 },
];

// Courbe en cloche : 100 si l'erreur est nulle, 61 à une tolérance, 14 à deux.
export const precisionScore = (mag, tol) => Math.round(100 * Math.exp(-0.5 * (mag / tol) ** 2));

export function title(total, max) {
  const r = total / max;
  if (r >= 0.9) return 'Œil de lynx';
  if (r >= 0.75) return 'Fin limier';
  if (r >= 0.6) return 'Bon pied, bon œil';
  if (r >= 0.42) return 'À peu près';
  return 'Au pif';
}

export const band = (score) => (score >= 80 ? 'a' : score >= 50 ? 'b' : score >= 25 ? 'c' : 'd');
export const square = (score) => ({ a: '🟩', b: '🟨', c: '🟧', d: '🟥' })[band(score)];

export function summarize(results, registry) {
  const total = results.reduce((s, r) => s + r.score, 0);
  const bets = results.filter((r) => r.margin);
  const lucidite = bets.length ? Math.round(bets.reduce((s, r) => s + r.luc, 0) / bets.length) : null;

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

  return { total, max: results.length * 100, lucidite, persona };
}

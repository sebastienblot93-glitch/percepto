// Calibrage automatique des notes.
// Chaque jour, le serveur donne l'écart médian mesuré sur chaque jeu (toutes les réponses récentes).
// La tolérance visée fait obtenir environ 60 au joueur typique : tolérance ≈ 1,07 × écart médian.
// Avec peu de réponses, on reste proche de la tolérance de départ (fichier du jeu).
import { TESTS } from './tests/index.js';
import { getCalibration } from './api.js';
import { CALIBRAGE_AUTO } from './config.js';

const KEY = 'percepto.calib';
const PRIOR_WEIGHT = 12; // nombre de réponses à partir duquel la mesure pèse autant que le réglage de départ
const TARGET = 1.07;
const FIXED = new Set(['clavier', 'reflexe']); // barèmes fixés à la main (80 mots/min, 150 ms)

const prior = new Map(TESTS.map((t) => [t.id, t.tolerance]));

export function blend(id, n, median) {
  const p = prior.get(id);
  if (!p || !n || !(median > 0) || FIXED.has(id)) return p;
  const measured = median * TARGET;
  const t = (p * PRIOR_WEIGHT + measured * n) / (PRIOR_WEIGHT + n);
  // garde-fou : jamais moins de la moitié ni plus du double du réglage de départ
  return Math.round(Math.min(p * 2, Math.max(p * 0.5, t)) * 100) / 100;
}

function apply(table) {
  for (const t of TESTS) {
    const c = table?.[t.id];
    t.tolerance = c ? blend(t.id, c.n, c.mediane) : prior.get(t.id);
  }
}

// Au démarrage : on applique tout de suite le calibrage gardé en mémoire, puis on le met à jour une fois par jour.
export function initCalibration() {
  if (!CALIBRAGE_AUTO) return;
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(KEY));
  } catch {
    /* rien */
  }
  if (saved?.jeux) apply(saved.jeux);
  const today = new Date().toISOString().slice(0, 10);
  if (saved?.date === today) return;
  getCalibration()
    .then((c) => {
      if (!c?.jeux) return;
      apply(c.jeux);
      try {
        localStorage.setItem(KEY, JSON.stringify({ date: today, jeux: c.jeux }));
      } catch {
        /* rien */
      }
    })
    .catch(() => {});
}

export const calibrationInfo = () =>
  TESTS.map((t) => ({ id: t.id, name: t.name, depart: prior.get(t.id), actuelle: t.tolerance }));

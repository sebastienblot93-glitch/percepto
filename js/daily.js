import { makeRng } from './rng.js';

// Jour du défi n°1.
export const LAUNCH = '2026-11-27';
export const TESTS_PER_DAY = 10;

const pad = (n) => String(n).padStart(2, '0');

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function keyToUTC(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function utcToKey(t) {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export const puzzleNumber = (key) => Math.round((keyToUTC(key) - keyToUTC(LAUNCH)) / 864e5) + 1;
export const keyFromNumber = (n) => utcToKey(keyToUTC(LAUNCH) + (n - 1) * 864e5);
export const prevKey = (key) => utcToKey(keyToUTC(key) - 864e5);

export function formatDateFr(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

// Tire `count` tests au hasard (graine) et monte la difficulté du premier au dernier.
export function buildSet(seed, tests, count = TESTS_PER_DAY) {
  const rng = makeRng('serie:' + seed);
  return rng
    .shuffle(tests)
    .slice(0, count)
    .map((t, i) => ({ testId: t.id, level: count > 1 ? i / (count - 1) : 0.5, seed: `${seed}:${i}:${t.id}` }));
}

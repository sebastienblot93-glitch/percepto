import { prevKey } from './daily.js';

// Tout reste dans le navigateur (localStorage).
const KEY = 'percepto.v1';
let cache = null;

function load() {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    cache = {};
  }
  cache.days ??= {};
  cache.history ??= [];
  cache.unlimited ??= { games: 0, best: 0 };
  cache.survie ??= { games: 0, best: 0 };
  cache.seuil ??= {};
  cache.defis ??= {};
  cache.me ??= {};
  cache.multi ??= {};
  if (!cache.me.pid) {
    const a = new Uint8Array(12);
    crypto.getRandomValues(a);
    cache.me.pid = [...a].map((x) => (x % 36).toString(36)).join('') + Date.now().toString(36);
    try {
      localStorage.setItem(KEY, JSON.stringify(cache));
    } catch {
      /* sans stockage, un nouvel identifiant à chaque visite */
    }
  }
  return cache;
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(load()));
  } catch {
    /* stockage plein ou désactivé : on continue sans sauvegarder */
  }
}

export const getDay = (key) => load().days[key];

// Identité anonyme (pour le classement) et pseudo facultatif.
export const pid = () => load().me.pid;
export const pseudo = () => load().me.pseudo || '';
export function setPseudo(p) {
  load().me.pseudo = p;
  save();
}

// Multijoueur : quand chaque jeu a été joué pour la dernière fois (pour varier les parties).
export const multiRecent = () => load().multi;
export function markMulti(ids) {
  const now = Date.now();
  ids.forEach((id) => (load().multi[id] = now));
  save();
}

// Mode Seuil : dernière mesure et meilleur niveau, par jeu.
export const seuils = () => load().seuil;
export function recordSeuil(id, m) {
  const s = load().seuil;
  const prev = s[id];
  s[id] = { ...m, best: Math.max(prev?.best ?? 0, m.level), runs: (prev?.runs ?? 0) + 1 };
  save();
  return { record: !prev || m.level > (prev.best ?? 0), prev };
}

// Défi reçu d'un ami, rattaché à un défi du jour.
export const defiFor = (key) => load().defis[key];
export function setDefi(key, d) {
  load().defis[key] = d;
  save();
}

export function ensureDay(key, num) {
  const s = load();
  s.days[key] ??= { num, results: [], attempts: {}, done: false };
  return s.days[key];
}

export function pushHistory(entry) {
  const s = load();
  s.history.push(entry);
  if (s.history.length > 3000) s.history.splice(0, s.history.length - 3000);
  save();
}

export const history = () => load().history;

export function recordUnlimited(total) {
  const u = load().unlimited;
  u.games += 1;
  u.best = Math.max(u.best, total);
  save();
}

export function recordSurvie(count) {
  const s = load().survie;
  s.games += 1;
  const record = count > s.best;
  s.best = Math.max(s.best, count);
  save();
  return record;
}

export function stats(today) {
  const s = load();
  const done = Object.values(s.days).filter((d) => d.done);
  const totals = done.map((d) => d.total);
  const games = done.length;
  const onTime = (k) => s.days[k]?.done && s.days[k].finishedOn === k;
  let k = onTime(today) ? today : prevKey(today);
  let streak = 0;
  while (onTime(k)) {
    streak++;
    k = prevKey(k);
  }
  return {
    games,
    streak,
    best: games ? Math.max(...totals) : 0,
    avg: games ? Math.round(totals.reduce((a, b) => a + b, 0) / games) : 0,
    unlimited: s.unlimited,
    survie: s.survie,
  };
}

export function resetAll() {
  cache = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* rien à effacer */
  }
}

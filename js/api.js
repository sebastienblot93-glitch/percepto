// Échanges avec le serveur (réponses des autres joueurs, classement).
// Tout est facultatif : sans serveur, le jeu fonctionne normalement.
import { API } from './config.js';
import { pid } from './storage.js';

// Pour tester avec un autre serveur : localStorage['percepto.api'] = 'http://localhost:8791'
const BASE = (() => {
  try {
    return localStorage.getItem('percepto.api') ?? API;
  } catch {
    return API;
  }
})();

export const online = () => Boolean(BASE);

async function call(path, { body, timeout = 70000, signal } = {}) {
  if (!BASE) throw new Error('Pas de serveur');
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), timeout);
  signal?.addEventListener('abort', () => ctl.abort(), { once: true });
  try {
    const r = await fetch(BASE + path, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl.signal,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || `Erreur ${r.status}`), { status: r.status });
    return data;
  } finally {
    clearTimeout(id);
  }
}

// Le serveur gratuit s'endort : on le réveille dès l'arrivée sur le site.
export function wake() {
  if (BASE) call('/api/sante', { timeout: 90000 }).catch(() => {});
}

export const sendAnswer = (date, i, res) =>
  call('/api/reponse', { body: { date, i, pid: pid(), testId: res.testId, signed: res.signed, score: res.score } });
export const getCrowd = (date, i) => call(`/api/foule?date=${date}&i=${i}&pid=${pid()}`);
export const sendGame = (date, total, pseudo) => call('/api/partie', { body: { date, pid: pid(), total, pseudo } });
export const getRanking = (date) => call(`/api/classement?date=${date}&pid=${pid()}`);
export const savePseudo = (pseudo) => call('/api/pseudo', { body: { pid: pid(), pseudo } });

// Calibrage automatique : écart de chaque réponse (anonyme), et table du jour.
export const sendMeasure = (testId, mag, level) => call('/api/mesure', { body: { testId, mag, level }, timeout: 20000 });
export const getCalibration = () => call('/api/calibrage', { timeout: 90000 });

// Duel en direct (salle avec un code).
export const createRoom = (nom, recent) => call('/api/salle', { body: { pid: pid(), nom, recent } });
export const joinRoom = (code, nom, recent) => call('/api/salle/rejoindre', { body: { code, pid: pid(), nom, recent } });
export const pollRoom = (code, v, signal) => call(`/api/salle?code=${encodeURIComponent(code)}&pid=${pid()}&v=${v}`, { timeout: 40000, signal });
export const duelAnswer = (code, manche, i, res) =>
  call('/api/salle/reponse', {
    body: { code, pid: pid(), manche, i, testId: res.testId, score: res.score, answer: res.answer, gap: res.gap },
  });
export const rematch = (code) => call('/api/salle/revanche', { body: { code, pid: pid() } });
export const sendChat = (code, texte) => call('/api/salle/chat', { body: { code, pid: pid(), texte } });
export const launchRoom = (code) => call('/api/salle/lancer', { body: { code, pid: pid() } });

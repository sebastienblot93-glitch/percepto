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

async function call(path, { body, timeout = 70000 } = {}) {
  if (!BASE) throw new Error('Pas de serveur');
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(BASE + path, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl.signal,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || `Erreur ${r.status}`);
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

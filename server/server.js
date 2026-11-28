// Serveur Percepto : réponses des autres joueurs et classement du jour.
// Aucune dépendance : Node 20+, stockage Upstash Redis via son API REST.
//
// Variables d'environnement :
//   UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN  (obligatoires)
//   ALLOWED_ORIGIN  (facultatif, ex. https://percepto.onrender.com ; « * » par défaut)
//   PORT            (fourni par Render)
import http from 'node:http';
import { daySet } from '../js/sets.js';

const UP_URL = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const UP_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const PORT = Number(process.env.PORT) || 10000;
const KEEP = 400 * 86400; // on garde les données ~13 mois (archive)
const SAMPLE = 1500; // réponses renvoyées au plus pour un histogramme

/* ---------- Upstash ---------- */

async function redis(cmds) {
  if (!UP_URL || !UP_TOKEN) throw Object.assign(new Error('Stockage non configuré'), { status: 503 });
  const r = await fetch(`${UP_URL}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${UP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw Object.assign(new Error(`Upstash ${r.status}`), { status: 502 });
  const out = await r.json();
  return out.map((x) => {
    if (x.error) throw Object.assign(new Error(`Upstash : ${x.error}`), { status: 502 });
    return x.result;
  });
}

/* ---------- Validation ---------- */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PID_RE = /^[a-z0-9]{8,40}$/;
const day = (offset) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
// On n'enregistre que le défi du jour (avec une marge d'un jour pour les fuseaux horaires).
const writable = (d) => DATE_RE.test(d) && d >= day(-1) && d <= day(1);
const readable = (d) => DATE_RE.test(d) && d >= '2026-01-01' && d <= day(1);

function cleanName(s) {
  if (typeof s !== 'string') return null;
  const n = s.normalize('NFC').replace(/\s+/g, ' ').trim();
  return n.length >= 2 && n.length <= 20 && /^[\p{L}\p{N} _.'’-]+$/u.test(n) ? n : null;
}

const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

/* ---------- Données ---------- */

const kRep = (d, i) => `p:r:${d}:${i}`;
const kLb = (d) => `p:lb:${d}`;
const K_NOM = 'p:nom';

async function crowd(date, i, pid) {
  const [vals, mine] = await redis([['HVALS', kRep(date, i)], ['HGET', kRep(date, i), pid || '-']]);
  const parse = (v) => v.split('|').map(Number);
  let list = vals.map(parse);
  const n = list.length;
  if (n > SAMPLE) {
    for (let k = n - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [list[k], list[j]] = [list[j], list[k]];
    }
    list = list.slice(0, SAMPLE);
  }
  return { n, vals: list, me: mine ? parse(mine) : null };
}

async function ranking(date, pid) {
  const key = kLb(date);
  const [n, top, score] = await redis([['ZCARD', key], ['ZREVRANGE', key, 0, 9, 'WITHSCORES'], ['ZSCORE', key, pid || '-']]);
  const pairs = [];
  for (let k = 0; k < top.length; k += 2) pairs.push([top[k], Number(top[k + 1])]);
  const ids = pairs.map((p) => p[0]);
  const extra = [];
  if (score !== null) extra.push(['ZCOUNT', key, `(${score}`, '+inf'], ['ZCOUNT', key, '-inf', `(${score}`]);
  const [names, ...counts] = await redis([['HMGET', K_NOM, ...(ids.length ? ids : ['-'])], ...extra]);
  const topList = pairs.map(([id, total], k) => ({ rang: k + 1, nom: names[k] || 'Anonyme', total, moi: id === pid }));
  let me = null;
  if (score !== null) {
    const [above, below] = counts.map(Number);
    me = { total: Number(score), rang: above + 1, mieuxQue: n > 1 ? Math.round((below / (n - 1)) * 100) : 100 };
  }
  return { n: Number(n), top: topList, me };
}

/* ---------- Routes ---------- */

const routes = {
  'GET /api/sante': async () => ({ ok: true, stockage: Boolean(UP_URL && UP_TOKEN) }),

  // Une réponse à un test du défi du jour ; renvoie les réponses des autres joueurs.
  'POST /api/reponse': async (b) => {
    const { date, i, pid, testId } = b;
    const signed = Number(b.signed);
    const score = Number(b.score);
    if (!writable(date)) throw bad('Date hors du défi du jour');
    if (!PID_RE.test(pid || '')) throw bad('Identifiant invalide');
    if (!Number.isInteger(i) || i < 0 || i > 9) throw bad('Numéro de test invalide');
    if (daySet(date)[i]?.testId !== testId) throw bad('Ce test ne fait pas partie du défi');
    if (!Number.isFinite(signed) || Math.abs(signed) > 1e7) throw bad('Écart invalide');
    if (!Number.isInteger(score) || score < 0 || score > 100) throw bad('Score invalide');
    const key = kRep(date, i);
    await redis([['HSETNX', key, pid, `${Math.round(signed * 1000) / 1000}|${score}`], ['EXPIRE', key, KEEP]]);
    return crowd(date, i, pid);
  },

  'GET /api/foule': async (_, q) => {
    const i = Number(q.get('i'));
    if (!readable(q.get('date')) || !Number.isInteger(i) || i < 0 || i > 9) throw bad('Paramètres invalides');
    return crowd(q.get('date'), i, q.get('pid'));
  },

  // Score final du défi (seule la première partie compte).
  'POST /api/partie': async (b) => {
    const { date, pid } = b;
    const total = Number(b.total);
    if (!writable(date)) throw bad('Date hors du défi du jour');
    if (!PID_RE.test(pid || '')) throw bad('Identifiant invalide');
    if (!Number.isInteger(total) || total < 0 || total > 1000) throw bad('Score invalide');
    const cmds = [['ZADD', kLb(date), 'NX', total, pid], ['EXPIRE', kLb(date), KEEP]];
    const nom = cleanName(b.pseudo);
    if (nom) cmds.push(['HSET', K_NOM, pid, nom]);
    await redis(cmds);
    return ranking(date, pid);
  },

  'GET /api/classement': async (_, q) => {
    if (!readable(q.get('date'))) throw bad('Date invalide');
    return ranking(q.get('date'), q.get('pid'));
  },

  'POST /api/pseudo': async (b) => {
    if (!PID_RE.test(b.pid || '')) throw bad('Identifiant invalide');
    const nom = cleanName(b.pseudo);
    if (!nom) throw bad('Pseudo : 2 à 20 lettres, chiffres ou espaces');
    await redis([['HSET', K_NOM, b.pid, nom]]);
    return { pseudo: nom };
  },
};

/* ---------- HTTP ---------- */

// Limite simple : 120 requêtes par minute et par adresse.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 60_000) {
    hits.set(ip, { t: now, n: 1 });
    return false;
  }
  return ++h.n > 120;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, h] of hits) if (now - h.t > 60_000) hits.delete(ip);
}, 60_000).unref();

function send(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
  });
  res.end(status === 204 ? undefined : JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 4096) {
        reject(Object.assign(new Error('Requête trop grosse'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(bad('JSON invalide'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204);
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/' || url.pathname === '/healthz') return send(res, 200, { ok: true });
  const handler = routes[`${req.method} ${url.pathname}`];
  if (!handler) return send(res, 404, { error: 'Introuvable' });
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
  if (limited(ip)) return send(res, 429, { error: 'Trop de requêtes, réessaie dans une minute' });
  try {
    const body = req.method === 'POST' ? await readBody(req) : {};
    send(res, 200, await handler(body, url.searchParams));
  } catch (e) {
    if (!e.status || e.status >= 500) console.error(e);
    send(res, e.status || 500, { error: e.status && e.status < 500 ? e.message : 'Erreur du serveur' });
  }
});

server.listen(PORT, () => console.log(`Percepto API sur le port ${PORT}`));

// Serveur Percepto : réponses des autres joueurs et classement du jour.
// Aucune dépendance : Node 20+, stockage Upstash Redis via son API REST.
//
// Variables d'environnement :
//   UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN  (obligatoires)
//   ALLOWED_ORIGIN  (facultatif, ex. https://percepto.onrender.com ; « * » par défaut)
//   PORT            (fourni par Render)
import http from 'node:http';
import { daySet } from '../js/sets.js';
import { TESTS } from '../js/tests/index.js';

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

// Calibrage : dernières mesures d'écart par jeu ; table recalculée une fois par jour.
const MEASURES = 2000;
const kMes = (id) => `p:m:${id}`;
const TEST_IDS = new Set(TESTS.map((t) => t.id));
let calib = { date: null, data: null };
async function calibration() {
  const today = day(0);
  if (calib.date === today && calib.data) return calib.data;
  const ids = [...TEST_IDS];
  const lists = await redis(ids.map((id) => ['LRANGE', kMes(id), 0, MEASURES - 1]));
  const jeux = {};
  ids.forEach((id, k) => {
    const v = lists[k].map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    if (!v.length) return;
    const m = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
    jeux[id] = { n: v.length, mediane: Math.round(m * 1000) / 1000 };
  });
  calib = { date: today, data: { date: today, jeux } };
  return calib.data;
}

const routes = {
  'GET /api/sante': async () => ({ ok: true, stockage: Boolean(UP_URL && UP_TOKEN) }),

  // Écart d'une réponse (n'importe quel mode), anonyme : sert au calibrage automatique des notes.
  'POST /api/mesure': async (b) => {
    const mag = Number(b.mag);
    if (!TEST_IDS.has(b.testId)) throw bad('Jeu inconnu');
    if (!Number.isFinite(mag) || mag < 0 || mag > 1e7) throw bad('Écart invalide');
    await redis([['LPUSH', kMes(b.testId), String(Math.round(mag * 1000) / 1000)], ['LTRIM', kMes(b.testId), 0, MEASURES - 1]]);
    return { ok: true };
  },

  'GET /api/calibrage': async () => calibration(),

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

/* ---------- Salles multijoueur (en mémoire) ---------- */
// De 2 à 8 joueurs. Une salle vit au plus 3 heures. Elle n'est pas stockée dans Upstash :
// un redémarrage du serveur (mise à jour) interrompt les parties en cours.

const rooms = new Map();
const ROOM_TTL = 3 * 3600_000;
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ROUND = 10;
const MAX_PLAYERS = 8;
const AWAY = 45_000; // sans nouvelles depuis 45 s : joueur parti

const newCode = () => {
  for (;;) {
    let c = '';
    for (let k = 0; k < 4; k++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
};
const newSeed = () => `duel:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 8)}`;
const away = (p, now = Date.now()) => now - p.seen > AWAY;
// L'hôte : le premier joueur encore présent (si l'hôte part, le suivant prend le relais).
const hostOf = (room) => room.players.find((p) => !away(p)) || room.players[0];
const done = (room, p) => Object.keys(room.answers[p.pid] || {}).length;

function getRoom(code, pid) {
  const room = rooms.get(String(code || '').toUpperCase());
  if (!room) throw Object.assign(new Error('Salle introuvable : vérifie le code, ou elle a expiré.'), { status: 404 });
  if (pid !== undefined) {
    const me = room.players.find((p) => p.pid === pid);
    if (!me) throw Object.assign(new Error('Tu ne fais pas partie de cette salle.'), { status: 403 });
    me.seen = Date.now();
  }
  return room;
}

// Ce qu'un joueur voit : les réponses des autres seulement pour les jeux qu'il a lui-même terminés.
function view(room, pid) {
  const now = Date.now();
  const host = hostOf(room);
  const mine = room.answers[pid] || {};
  const reponses = {};
  for (const i of Object.keys(mine)) {
    reponses[i] = {
      moi: mine[i],
      autres: room.players
        .filter((p) => p.pid !== pid && room.answers[p.pid]?.[i])
        .map((p) => ({ k: p.k, ...room.answers[p.pid][i] })),
    };
  }
  return {
    code: room.code,
    seed: room.seed,
    manche: room.round,
    lancee: room.started,
    jeux: room.started ? room.games : [],
    v: room.v,
    max: MAX_PLAYERS,
    joueurs: room.players.map((p) => ({
      k: p.k,
      nom: p.nom,
      faits: done(room, p),
      // total de la manche en cours (scores seulement : rien sur les réponses elles-mêmes)
      total: Object.values(room.answers[p.pid] || {}).reduce((a, x) => a + x.score, 0),
      absent: away(p, now),
      moi: p.pid === pid,
      hote: p === host,
    })),
    reponses,
    chat: room.chat.slice(-60),
    // manches terminées : total de chaque joueur (par numéro de joueur)
    historique: room.history,
  };
}

function touch(room) {
  room.v++;
  room.updated = Date.now();
  const ws = room.waiters;
  room.waiters = [];
  for (const w of ws) {
    clearTimeout(w.timer);
    send(w.res, 200, view(room, w.pid));
  }
}

// Prévient les autres quand quelqu'un s'en va (pour ne pas l'attendre).
const lastAway = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.updated > ROOM_TTL) {
      rooms.delete(code);
      continue;
    }
    const n = room.players.filter((p) => away(p, now)).length;
    if (n !== (lastAway.get(code) ?? 0)) {
      lastAway.set(code, n);
      touch(room);
    }
  }
}, 5_000).unref();

const roomName = (n) => cleanName(n) || 'Anonyme';

// Historique multijoueur envoyé par un joueur : { idDuJeu: horodatage de sa dernière partie }.
function mergeRecent(room, recent) {
  if (!recent || typeof recent !== 'object') return;
  for (const t of TESTS) {
    const ts = Number(recent[t.id]);
    if (Number.isFinite(ts) && ts > (room.lastPlayed[t.id] ?? 0)) room.lastPlayed[t.id] = Math.min(ts, Date.now());
  }
}

// Les jeux joués le moins récemment par les joueurs de la salle passent en premier :
// on fait le tour de tout le catalogue avant de revoir un jeu.
function pickGames(room) {
  const ids = TESTS.map((t) => ({ id: t.id, ts: room.lastPlayed[t.id] ?? 0, r: Math.random() }))
    .sort((a, b) => a.ts - b.ts || a.r - b.r)
    .slice(0, ROUND)
    .map((x) => x.id);
  for (let k = ids.length - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1));
    [ids[k], ids[j]] = [ids[j], ids[k]];
  }
  const now = Date.now();
  ids.forEach((id) => (room.lastPlayed[id] = now));
  return ids;
}

Object.assign(routes, {
  'POST /api/salle': async (b) => {
    if (!PID_RE.test(b.pid || '')) throw bad('Identifiant invalide');
    if (rooms.size > 2000) throw Object.assign(new Error('Trop de salles ouvertes, réessaie plus tard'), { status: 503 });
    const code = newCode();
    const room = {
      code,
      seed: newSeed(),
      round: 1,
      started: false,
      v: 1,
      players: [{ pid: b.pid, nom: roomName(b.nom), seen: Date.now(), k: 0 }],
      nextK: 1,
      answers: {},
      waiters: [],
      updated: Date.now(),
      games: [],
      lastPlayed: {},
      chat: [],
      history: [],
    };
    mergeRecent(room, b.recent);
    rooms.set(code, room);
    return view(room, b.pid);
  },

  'POST /api/salle/rejoindre': async (b) => {
    if (!PID_RE.test(b.pid || '')) throw bad('Identifiant invalide');
    const room = getRoom(b.code);
    const me = room.players.find((p) => p.pid === b.pid);
    if (me) {
      me.seen = Date.now();
      touch(room);
    } else {
      if (room.started) throw Object.assign(new Error('La partie a déjà commencé. Attends la prochaine manche.'), { status: 409 });
      if (room.players.length >= MAX_PLAYERS) throw Object.assign(new Error(`Cette salle est complète (${MAX_PLAYERS} joueurs).`), { status: 409 });
      room.players.push({ pid: b.pid, nom: roomName(b.nom), seen: Date.now(), k: room.nextK++ });
      mergeRecent(room, b.recent);
      touch(room);
    }
    return view(room, b.pid);
  },

  // L'hôte lance la partie quand tout le monde est là.
  'POST /api/salle/lancer': async (b) => {
    const room = getRoom(b.code, b.pid);
    if (hostOf(room).pid !== b.pid) throw Object.assign(new Error('Seul l’hôte peut lancer la partie.'), { status: 403 });
    // on écarte ceux qui sont partis avant le début
    room.players = room.players.filter((p) => !away(p) || p.pid === b.pid);
    if (room.players.length < 2) throw bad('Il faut au moins 2 joueurs.');
    room.seed = newSeed();
    room.games = pickGames(room);
    room.started = true;
    touch(room);
    return view(room, b.pid);
  },

  // Attente longue : répond dès que la salle change (ou au bout de 25 s).
  'GET /api/salle': async (_, q, res) => {
    const pid = q.get('pid');
    const room = getRoom(q.get('code'), pid);
    const v = Number(q.get('v')) || 0;
    if (room.v !== v) return view(room, pid);
    return new Promise(() => {
      const w = { pid, res, timer: null };
      w.timer = setTimeout(() => {
        room.waiters = room.waiters.filter((x) => x !== w);
        send(res, 200, view(room, pid));
      }, 25_000);
      res.on('close', () => {
        clearTimeout(w.timer);
        room.waiters = room.waiters.filter((x) => x !== w);
      });
      room.waiters.push(w);
    });
  },

  'POST /api/salle/reponse': async (b) => {
    const room = getRoom(b.code, b.pid);
    const i = b.i;
    const score = Number(b.score);
    if (!room.started) throw bad('La partie n’a pas commencé');
    if (!Number.isInteger(i) || i < 0 || i >= ROUND) throw bad('Numéro de jeu invalide');
    if (b.manche !== room.round) throw bad('Cette manche est terminée');
    if (room.games[i] !== b.testId) throw bad('Ce jeu ne fait pas partie de la partie');
    if (!Number.isInteger(score) || score < 0 || score > 100) throw bad('Score invalide');
    const mine = (room.answers[b.pid] ||= {});
    if (!mine[i]) {
      mine[i] = { score, answer: b.answer ?? null, gap: String(b.gap || '').slice(0, 160) };
      touch(room);
    }
    return view(room, b.pid);
  },

  // Chat de la salle (tous les joueurs, à tout moment).
  'POST /api/salle/chat': async (b) => {
    const room = getRoom(b.code, b.pid);
    const me = room.players.find((p) => p.pid === b.pid);
    const text = String(b.texte || '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!text) throw bad('Message vide');
    const now = Date.now();
    if (me.lastChat && now - me.lastChat < 700) throw Object.assign(new Error('Doucement : un message à la fois.'), { status: 429 });
    me.lastChat = now;
    room.chat.push({ k: me.k, nom: me.nom, texte: text, t: now });
    if (room.chat.length > 200) room.chat.splice(0, room.chat.length - 200);
    touch(room);
    return view(room, b.pid);
  },

  // Nouvelle manche (l'hôte) : retour en salle d'attente, de nouveaux joueurs peuvent entrer.
  'POST /api/salle/revanche': async (b) => {
    const room = getRoom(b.code, b.pid);
    if (hostOf(room).pid !== b.pid) throw Object.assign(new Error('Seul l’hôte peut lancer une nouvelle manche.'), { status: 403 });
    const pending = room.players.filter((p) => !away(p) && done(room, p) < ROUND);
    if (room.started && pending.length) throw bad(`Attends que tout le monde ait fini (${pending.map((p) => p.nom).join(', ')}).`);
    if (room.started) {
      const totals = {};
      for (const p of room.players) totals[p.k] = Object.values(room.answers[p.pid] || {}).reduce((a, x) => a + x.score, 0);
      room.history.push({ manche: room.round, totals, noms: Object.fromEntries(room.players.map((p) => [p.k, p.nom])) });
    }
    room.round++;
    room.answers = {};
    room.started = false;
    room.players = room.players.filter((p) => !away(p) || p.pid === b.pid);
    touch(room);
    return view(room, b.pid);
  },
});

/* ---------- HTTP ---------- */

// Limite simple par adresse. Large : plusieurs joueurs sur le même Wi-Fi partagent une adresse,
// et une partie à 8 fait beaucoup d'allers-retours.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 60_000) {
    hits.set(ip, { t: now, n: 1 });
    return false;
  }
  return ++h.n > 900;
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
      if (size > 16384) {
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
    const out = await handler(body, url.searchParams, res);
    if (!res.headersSent) send(res, 200, out);
  } catch (e) {
    if (!e.status || e.status >= 500) console.error(e);
    send(res, e.status || 500, { error: e.status && e.status < 500 ? e.message : 'Erreur du serveur' });
  }
});

server.listen(PORT, () => console.log(`Percepto API sur le port ${PORT}`));

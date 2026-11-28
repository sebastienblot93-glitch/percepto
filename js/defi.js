// Défi entre amis : tout tient dans le lien (aucun serveur nécessaire).
// { v: 1, k: 'j' (défi du jour) | 's' (série), s: date ou graine, n: pseudo, i: [jeux], r: [scores] }

const toB64 = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (b64) => {
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

export function encodeDefi({ k, s, n, results }) {
  return toB64(JSON.stringify({ v: 1, k, s, n: (n || '').slice(0, 20), i: results.map((r) => r.testId), r: results.map((r) => r.score) }));
}

export function decodeDefi(code) {
  try {
    const d = JSON.parse(fromB64(code));
    const ok =
      d &&
      d.v === 1 &&
      (d.k === 'j' || d.k === 's') &&
      typeof d.s === 'string' &&
      d.s.length < 120 &&
      Array.isArray(d.r) &&
      Array.isArray(d.i) &&
      d.r.length === d.i.length &&
      d.r.length > 0 &&
      d.r.length <= 10 &&
      d.r.every((x) => Number.isInteger(x) && x >= 0 && x <= 100) &&
      d.i.every((x) => typeof x === 'string' && /^[a-zA-Z]+$/.test(x));
    if (!ok) return null;
    if (d.k === 'j' && !/^\d{4}-\d{2}-\d{2}$/.test(d.s)) return null;
    d.n = typeof d.n === 'string' ? d.n.slice(0, 20) : '';
    return d;
  } catch {
    return null;
  }
}

export const defiLink = (code) => `${location.origin}${location.pathname}#/defi/${code}`;

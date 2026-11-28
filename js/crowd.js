// « Les autres joueurs » : histogramme des réponses du jour, sous le verdict.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plural = (n, w) => `${n.toLocaleString('fr-FR')} ${w}${n > 1 ? 's' : ''}`;

export function crowdBox(parent) {
  const box = document.createElement('section');
  box.className = 'crowd';
  box.setAttribute('aria-live', 'polite');
  box.innerHTML = '<p class="crowd-wait">Chargement des réponses des autres joueurs…</p>';
  parent.append(box);
  return box;
}

export function crowdFail(box, msg = 'Les réponses des autres joueurs ne sont pas disponibles pour l’instant.') {
  box.innerHTML = `<p class="crowd-wait">${esc(msg)}</p>`;
}

function quantile(sorted, q) {
  if (!sorted.length) return 0;
  const k = (sorted.length - 1) * q;
  const lo = Math.floor(k);
  return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (k - lo);
}

// Barres SVG : bins = [{x0, x1, n}], marques = [{x, cls, label}]
function svgHist(bins, lo, hi, marks, axis) {
  const W = 320;
  const H = 96;
  const max = Math.max(1, ...bins.map((b) => b.n));
  const X = (v) => 10 + ((v - lo) / (hi - lo)) * (W - 20);
  const bars = bins
    .map((b) => {
      const h = b.n ? Math.max(3, (b.n / max) * (H - 26)) : 0;
      const x = X(b.x0) + 1;
      const w = Math.max(1, X(b.x1) - X(b.x0) - 2);
      return h ? `<rect class="crowd-bar" x="${x.toFixed(1)}" y="${(H - 16 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="2"/>` : '';
    })
    .join('');
  const lines = marks
    .map((m) => {
      const x = X(Math.max(lo, Math.min(hi, m.x))).toFixed(1);
      return `<line class="crowd-mark ${m.cls}" x1="${x}" x2="${x}" y1="4" y2="${H - 14}"/>`;
    })
    .join('');
  const ax = axis
    .map((a) => `<text class="crowd-axis" x="${X(a.x).toFixed(1)}" y="${H - 1}" text-anchor="${a.anchor || 'middle'}">${esc(a.label)}</text>`)
    .join('');
  return `<svg class="crowd-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Répartition des réponses des joueurs">${bars}${lines}${ax}</svg>`;
}

export function renderCrowd(box, test, result, data) {
  const vals = data.vals || [];
  const n = data.n || vals.length;
  const others = vals.filter((v, k) => !(data.me && k === vals.findIndex((w) => w[0] === data.me[0] && w[1] === data.me[1])));
  if (n <= 1 || !others.length) {
    box.innerHTML = `<p class="crowd-head">Les autres joueurs</p>
      <p class="crowd-text">Tu es parmi les premiers à faire ce test aujourd’hui. Repasse plus tard par l’archive pour comparer ta réponse à celles des autres.</p>`;
    return;
  }
  const better = others.filter((v) => v[1] < result.score).length;
  const equal = others.filter((v) => v[1] === result.score).length;
  const pct = Math.round(((better + equal / 2) / others.length) * 100);
  let svg;
  let lines;
  if (test.labels) {
    // Réponses : écart signé, centré sur la bonne réponse.
    const signed = vals.map((v) => v[0]);
    const sorted = [...signed].map(Math.abs).sort((a, b) => a - b);
    const span = Math.max(quantile(sorted, 0.95), Math.abs(result.signed) * 1.15, test.tolerance * 1.5);
    const B = 21;
    const bins = Array.from({ length: B }, (_, k) => ({ x0: -span + (k * 2 * span) / B, x1: -span + ((k + 1) * 2 * span) / B, n: 0 }));
    for (const s of signed) {
      const k = Math.max(0, Math.min(B - 1, Math.floor(((s + span) / (2 * span)) * B)));
      bins[k].n++;
    }
    const mean = signed.reduce((a, b) => a + b, 0) / signed.length;
    svg = svgHist(
      bins,
      -span,
      span,
      [
        { x: 0, cls: 'is-truth' },
        { x: mean, cls: 'is-mean' },
        { x: result.signed, cls: 'is-me' },
      ],
      [
        { x: -span, label: test.labels.neg, anchor: 'start' },
        { x: 0, label: 'juste' },
        { x: span, label: test.labels.pos, anchor: 'end' },
      ],
    );
    const meanTxt = test.format(Math.abs(mean));
    const meanDir = Math.abs(mean) < test.tolerance * 0.05 ? 'pile au centre' : mean < 0 ? test.labels.neg : test.labels.pos;
    const sameWay = Math.abs(mean) >= test.tolerance * 0.3 && Math.sign(mean) === Math.sign(result.signed);
    lines = [
      `En moyenne, les joueurs ont répondu avec un écart de ${meanTxt}, ${meanDir}.${sameWay ? ' Comme toi : l’illusion trompe tout le monde dans le même sens.' : ''}`,
      `Tu as fait mieux que ${pct} % d’entre eux.`,
    ];
  } else {
    const B = 10;
    const bins = Array.from({ length: B }, (_, k) => ({ x0: k * 10, x1: (k + 1) * 10, n: 0 }));
    for (const v of vals) bins[Math.min(B - 1, Math.floor(v[1] / 10))].n++;
    svg = svgHist(bins, 0, 100, [{ x: result.score, cls: 'is-me' }], [
      { x: 0, label: '0', anchor: 'start' },
      { x: 50, label: 'score' },
      { x: 100, label: '100', anchor: 'end' },
    ]);
    lines = [`Tu as fait mieux que ${pct} % d’entre eux.`];
  }
  box.innerHTML = `
    <p class="crowd-head">Les autres joueurs <span>${plural(n, 'joueur')}</span></p>
    ${svg}
    <p class="crowd-legend"><span class="lg is-me">toi</span>${test.labels ? '<span class="lg is-truth">bonne réponse</span><span class="lg is-mean">moyenne des joueurs</span>' : ''}</p>
    ${lines.map((l) => `<p class="crowd-text">${esc(l)}</p>`).join('')}`;
}

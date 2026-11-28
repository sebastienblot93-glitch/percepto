import { C, text } from '../board.js';
import { fmt } from './util.js';

// Phrases originales, sans difficulté d'orthographe particulière.
const PHRASES = [
  'Le petit chat gris dort au soleil sur le rebord de la fenêtre.',
  'Chaque matin, le boulanger ouvre sa boutique avant le lever du jour.',
  'Une tasse de café chaud suffit parfois à bien commencer la semaine.',
  'Le train pour Lyon partira avec dix minutes de retard ce soir.',
  "Les feuilles tombent doucement dans le jardin quand vient l'automne.",
  "Il faut toujours relire une lettre avant de l'envoyer à quelqu'un.",
  'La mer était calme et le ciel parfaitement bleu ce jour-là.',
  'Mon voisin joue du piano tous les dimanches après le déjeuner.',
  "Un bon livre et une couverture font une soirée d'hiver réussie.",
  'Les enfants courent dans la cour en attendant la cloche de midi.',
  'Le marché du samedi sent le fromage, les fruits et le pain chaud.',
  "On voit très bien les étoiles quand on s'éloigne des grandes villes.",
];

const REF_WPM = 80; // 80 mots par minute sans faute = 100
const FONT = '600 42px ui-monospace, "SF Mono", Menlo, Consolas, monospace';

// Les accents, la casse des apostrophes typographiques et les espaces multiples ne comptent pas.
const norm = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ');

function levenshtein(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return d[b.length];
}

// Découpe la phrase en lignes et renvoie la position de chaque caractère.
function layout(g, phrase) {
  g.save();
  g.font = FONT;
  const cw = g.measureText('M').width;
  g.restore();
  const maxChars = Math.floor(860 / cw);
  const lines = [];
  let cur = '';
  for (const w of phrase.split(' ')) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur + ' ');
      cur = w;
    } else cur = next;
  }
  lines.push(cur);
  const pos = [];
  const top = 500 - ((lines.length - 1) * 70) / 2;
  lines.forEach((ln, r) => {
    const x0 = 500 - (ln.trimEnd().length * cw) / 2;
    [...ln].forEach((ch, c) => pos.push({ ch, x: x0 + c * cw + cw / 2, y: top + r * 70 }));
  });
  return { pos, cw };
}

function drawPhrase(g, phrase, typed, showCursor = true) {
  const { pos, cw } = layout(g, phrase);
  g.save();
  g.font = FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  pos.forEach((p, i) => {
    let color = C.dim;
    if (i < typed.length) {
      const ok = norm(typed[i]) === norm(p.ch);
      color = ok ? C.blanc : C.erreur;
      if (!ok) {
        g.fillStyle = 'rgba(229,100,78,0.25)';
        g.fillRect(p.x - cw / 2, p.y - 28, cw, 56);
      }
    }
    g.fillStyle = color;
    g.fillText(p.ch, p.x, p.y);
  });
  if (showCursor && typed.length < pos.length) {
    const p = pos[typed.length];
    g.fillStyle = C.verite;
    g.fillRect(p.x - cw / 2, p.y + 26, cw, 5);
  }
  g.restore();
}

export default {
  id: 'clavier',
  name: 'Au clavier',
  family: 'Clavier',
  tagline: 'Recopier une phrase vite et sans faute',
  brief: 'Recopie au clavier la phrase affichée, vite et sans faute.\nLe chrono démarre à ta première touche. 80 mots par minute sans faute valent 100 points, et chaque faute en coûte.',
  tolerance: 30,
  seuil: false, // pas de niveau de difficulté réglable
  format: (v) => `${fmt(v)} points`,
  labels: null,

  generate(rng) {
    return { phrase: rng.pick(PHRASES) };
  },

  run(ctx, t) {
    const g = ctx.g;
    let typed = '';
    let start = null;
    ctx.board.clear();
    text(g, 'Recopie cette phrase', 500, 150, { size: 30, color: C.trait, weight: 400 });
    drawPhrase(g, t.phrase, typed);
    ctx.hint('Tape la phrase dans le champ ci-dessous.');
    const input = document.createElement('input');
    Object.assign(input, { type: 'text', className: 'type-input', autocomplete: 'off', spellcheck: false, placeholder: 'Commence à taper ici…' });
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('aria-label', 'Recopie la phrase ici');
    ctx.stage.controls.append(input);
    input.focus({ preventScroll: true });
    return new Promise((resolve) => {
      const finish = () => {
        if (!typed.length) return;
        input.disabled = true;
        resolve({ typed, ms: performance.now() - (start ?? performance.now()) });
      };
      ctx.on(input, 'input', () => {
        if (start === null) start = performance.now();
        typed = input.value;
        ctx.board.clear();
        text(g, 'Recopie cette phrase', 500, 150, { size: 30, color: C.trait, weight: 400 });
        drawPhrase(g, t.phrase, typed);
        if (typed.length >= t.phrase.length) finish();
      });
      ctx.on(input, 'keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          finish();
        }
      });
    });
  },

  stats(a, t) {
    const minutes = Math.max(a.ms, 1) / 60000;
    const wpm = Math.min(a.typed.length, t.phrase.length) / 5 / minutes;
    const faults = levenshtein(norm(a.typed), norm(t.phrase));
    return { wpm, faults };
  },
  error(a, t) {
    const { wpm, faults } = this.stats(a, t);
    return Math.max(0, ((REF_WPM - wpm) / REF_WPM) * 100) + faults * 6;
  },
  gapText(a, t) {
    const { wpm, faults } = this.stats(a, t);
    return `${fmt(wpm)} mots par minute, ${faults === 0 ? 'sans faute' : `${faults} faute${faults > 1 ? 's' : ''}`}.`;
  },
  describe: () => `${REF_WPM} mots par minute sans faute valent 100. Chaque faute coûte des points.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    const { wpm, faults } = this.stats(a, t);
    drawPhrase(g, t.phrase, a.typed, false);
    text(g, `${fmt(wpm)} mots/min`, 500, 160, { size: 52, color: C.toi });
    text(g, faults === 0 ? 'sans faute' : `${faults} faute${faults > 1 ? 's' : ''}`, 500, 830, { size: 40, color: faults ? C.erreur : C.verite });
  },
};

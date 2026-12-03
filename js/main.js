import { TESTS, REG } from './tests/index.js';
import { buildStage, setProgress, playTest, band } from './engine.js';
import { todayKey, puzzleNumber, keyFromNumber, formatDateFr, LAUNCH, TESTS_PER_DAY } from './daily.js';
import { daySet, seedSet, listSet, isIllusionDay } from './sets.js';
import * as api from './api.js';
import { crowdBox, crowdFail, renderCrowd } from './crowd.js';
import { encodeDefi, decodeDefi, defiLink } from './defi.js';
import { drawAs } from './board.js';
import { initCalibration } from './calib.js';
import { setMeasureHook } from './engine.js';
import * as store from './storage.js';
import { summarize, title } from './score.js';
import { chime, fanfare, effectsOn, setEffects } from './audio.js';
import { confetti } from './fx.js';
import { familyColor, familyIcon } from './families.js';
import { SURVIE_VIES, SURVIE_SEUIL } from './config.js';
import { makeRng } from './rng.js';
import { shareText, share } from './share.js';

const app = document.getElementById('app');
let controller = null;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const currentKey = () => {
  const k = todayKey();
  return k < LAUNCH ? LAUNCH : k;
};
const isAbort = (e) => e?.name === 'AbortError';
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

function freshSignal() {
  controller?.abort();
  controller = new AbortController();
  return controller.signal;
}

function historyEntry(res, mode, date) {
  return { t: res.testId, n: res.norm, s: res.score, d: date ?? todayKey(), mo: mode };
}

/* ---------- Navigation ---------- */

function setNav(hash) {
  const section = hash.startsWith('#/illimite')
    ? 'illimite'
    : hash.startsWith('#/survie')
      ? 'survie'
    : hash.startsWith('#/duel')
      ? 'duel'
      : hash.startsWith('#/entrainement') || hash.startsWith('#/seuil')
      ? 'entrainement'
      : hash.startsWith('#/archive')
        ? 'archive'
        : hash.startsWith('#/profil')
          ? 'profil'
          : 'accueil';
  document.querySelectorAll('[data-nav]').forEach((a) => {
    if (a.dataset.nav === section) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function route() {
  const h = location.hash || '#/';
  const signal = freshSignal();
  window.scrollTo(0, 0);
  document.body.classList.remove('mp-on');
  setNav(h);
  app.classList.remove('page-in');
  void app.offsetWidth;
  app.classList.add('page-in');
  let m;
  if (h === '#/' || h === '#') return home();
  if (h === '#/jouer') return playDay(currentKey(), signal);
  if (h === '#/illimite') return unlimited(signal);
  if (h === '#/survie') return survie(signal);
  if (h === '#/archive') return archive();
  if ((m = h.match(/^#\/archive\/(\d+)$/))) {
    const n = Number(m[1]);
    if (n < 1 || n > puzzleNumber(currentKey())) return (location.hash = '#/archive');
    return playDay(keyFromNumber(n), signal);
  }
  if (h === '#/entrainement') return practiceList();
  if ((m = h.match(/^#\/entrainement\/([a-zA-Z]+)$/)) && REG[m[1]]) return practiceTest(m[1], signal);
  if (h === '#/profil') return profile();
  if (h === '#/seuil') return seuilList();
  if ((m = h.match(/^#\/seuil\/([a-zA-Z]+)$/)) && REG[m[1]] && REG[m[1]].seuil !== false) return seuilRun(m[1], signal);
  if (h === '#/classement') return classement(currentKey());
  if ((m = h.match(/^#\/classement\/(\d+)$/))) {
    const n = Number(m[1]);
    if (n < 1 || n > puzzleNumber(currentKey())) return (location.hash = '#/classement');
    return classement(keyFromNumber(n));
  }
  if ((m = h.match(/^#\/defi\/([A-Za-z0-9_-]+)$/))) return defiPage(m[1], signal);
  if (h === '#/duel') return duelHome(signal);
  if ((m = h.match(/^#\/duel\/([A-Za-z0-9]{4})$/))) return duelHome(signal, m[1].toUpperCase());
  location.hash = '#/';
}

/* ---------- Accueil ---------- */

const heroSvg = `
<svg class="hero-svg" viewBox="0 0 420 140" role="img" aria-label="Ta réponse, la vérité, et l'écart mesuré entre les deux">
  <rect width="420" height="140" rx="18" fill="#1E2939"/>
  <line x1="32" y1="92" x2="388" y2="92" stroke="#56637A" stroke-width="2"/>
  <g stroke="#56637A" stroke-width="1.5">${Array.from({ length: 21 }, (_, i) => `<line x1="${40 + i * 17}" y1="92" x2="${40 + i * 17}" y2="${i % 5 ? 98 : 102}"/>`).join('')}</g>
  <g class="hero-cal">
    <path d="M150 50v16M150 58h112M262 50v16" stroke="#F3F5F8" stroke-width="2.5" fill="none"/>
    <text x="206" y="40" text-anchor="middle" fill="#F3F5F8" font-size="17" font-weight="700" font-family="Atkinson Hyperlegible, system-ui, sans-serif">112 ms trop tôt</text>
  </g>
  <circle cx="150" cy="92" r="11" fill="#58C6E6"/>
  <circle class="hero-truth" cx="262" cy="92" r="11" fill="#F4C247"/>
  <text x="150" y="124" text-anchor="middle" fill="#58C6E6" font-size="15" font-family="Atkinson Hyperlegible, system-ui, sans-serif">toi</text>
  <text x="262" y="124" text-anchor="middle" fill="#F4C247" font-size="15" font-family="Atkinson Hyperlegible, system-ui, sans-serif">vérité</text>
</svg>`;

function home() {
  const key = currentKey();
  const num = puzzleNumber(key);
  const day = store.getDay(key);
  const st = store.stats(key);
  let cta;
  if (day?.done) {
    const s = summarize(day.results, REG);
    cta = `<p class="today-score"><span class="big">${s.total}</span><span class="of">/1000</span></p>
      <p class="today-note">${esc(title(s.total, 1000))}. Le défi n°${num + 1} arrive demain.</p>
      <a class="btn btn-primary" href="#/archive/${num}">Voir mes résultats</a>`;
  } else if (day?.results?.length) {
    cta = `<a class="btn btn-primary btn-big" href="#/jouer">Reprendre au test ${day.results.length + 1} sur ${TESTS_PER_DAY}</a>`;
  } else {
    cta = `<a class="btn btn-primary btn-big" href="#/jouer">Commencer le défi</a>`;
  }
  const sunday = isIllusionDay(key);
  app.innerHTML = `
    <section class="hero">
      ${heroSvg}
      <h1>Ton cerveau estime. Percepto mesure l’écart.</h1>
      <p class="lede">Dix petits tests de perception, les mêmes pour tout le monde, chaque jour. Compte deux à trois minutes.</p>
    </section>
    <section class="today" aria-label="Défi du jour">
      <p class="today-label">Défi n°${num}, ${formatDateFr(key)}</p>
      ${
        sunday
          ? '<p class="illusion-day"><strong>Dimanche des illusions.</strong> Aujourd’hui, tous les jeux reposent sur une illusion d’optique ou de perception. Ton œil va te mentir : à toi de le corriger.</p>'
          : ''
      }
      ${cta}
      ${api.online() ? `<a class="today-link" href="#/classement">Voir le classement du jour</a>` : ''}
      <p class="today-sound">Tous les jeux se jouent sans le son : il n’est qu’un plus.</p>
    </section>
    ${
      st.games
        ? `<dl class="mini-stats">
            <div><dt>Série</dt><dd>${plural(st.streak, 'jour')}</dd></div>
            <div><dt>Défis joués</dt><dd>${st.games}</dd></div>
            <div><dt>Meilleur score</dt><dd>${st.best}</dd></div>
          </dl>`
        : ''
    }
    <section class="measures">
      <h2>Comment ça marche</h2>
      <ol class="steps">
        <li><strong>Lis la consigne, puis touche l’écran.</strong> Chaque jeu explique son but en une phrase et démarre quand tu es prêt.</li>
        <li><strong>Fie-toi à ton œil.</strong> Estimer un nuage de points, arrêter un verre à moitié plein, deviner où retombe une balle : tout se fait au jugé, sans rien mesurer.</li>
        <li><strong>Découvre l’écart.</strong> La bonne réponse s’affiche à côté de la tienne, avec une note sur 100. Dans le défi du jour, tu vois aussi où ont répondu les autres joueurs.</li>
      </ol>
      <p class="measures-note">Dix jeux par jour, les mêmes pour tout le monde, et des illusions d’optique chaque dimanche. Tu peux aussi jouer à plusieurs en multijoueur, t’entraîner, ou mesurer ta limite en mode Seuil.</p>
    </section>`;
}

/* ---------- Défi du jour et archive ---------- */

async function playDay(key, signal) {
  const num = puzzleNumber(key);
  const day = store.ensureDay(key, num);
  store.save();
  if (day.done) return showDayResults(key);
  const set = daySet(key);
  const stage = buildStage(app, { total: set.length });
  const live = key === currentKey();
  try {
    for (let i = day.results.length; i < set.length; i++) {
      const item = { ...set[i] };
      // Revenir sur un test commencé donne un nouveau tirage (pas de seconde chance sur le même).
      if (day.started === i) day.attempts[i] = (day.attempts[i] || 0) + 1;
      if (day.attempts[i]) item.seed += ':r' + day.attempts[i];
      setProgress(stage, day.results, i);
      await playTest(stage, REG[item.testId], item, {
        index: i,
        total: set.length,
        signal,
        onStart: () => {
          day.started = i;
          store.save();
        },
        onResult: (res) => {
          day.results.push(res);
          day.started = null;
          store.save();
          store.pushHistory(historyEntry(res, 'jour', key));
        },
        // Les autres joueurs : seulement sur le plateau commun (pas après un retour en arrière).
        extra: api.online()
          ? (parent, res, test) => {
              const box = crowdBox(parent);
              if (day.attempts[i]) return crowdFail(box, 'Tu as rejoué ce test sur un nouveau plateau : pas de comparaison possible avec les autres joueurs.');
              const req = live && !day.sent?.[i] ? api.sendAnswer(key, i, res) : api.getCrowd(key, i);
              req
                .then((data) => {
                  day.sent = { ...(day.sent || {}), [i]: true };
                  store.save();
                  renderCrowd(box, test, res, data);
                })
                .catch(() => crowdFail(box));
            }
          : null,
        nextLabel: i === set.length - 1 ? 'Voir les résultats' : 'Test suivant',
      });
    }
    day.done = true;
    day.finishedOn = todayKey();
    day.total = summarize(day.results, REG).total;
    store.save();
    showDayResults(key, true);
  } catch (e) {
    if (!isAbort(e)) throw e;
  }
}

function showDayResults(key, fresh = false) {
  const day = store.getDay(key);
  renderResults({
    results: day.results,
    heading: `Défi n°${day.num}, ${formatDateFr(key)}${isIllusionDay(key) ? ', dimanche des illusions' : ''}`,
    shareHead: `Percepto n°${day.num}`,
    fresh,
    ranking: { key, submit: key === currentKey() },
    defiSrc: { k: 'j', s: key },
    defi: store.defiFor(key),
    actions: `<a class="btn btn-primary" href="#/illimite">Jouer en illimité</a><a class="btn" href="#/profil">Voir mon profil</a>`,
  });
}

function archive() {
  const today = puzzleNumber(currentKey());
  const rows = [];
  for (let n = today; n >= 1; n--) {
    const key = keyFromNumber(n);
    const d = store.getDay(key);
    const status = d?.done
      ? `<span class="pill s-${band(Math.round(d.total / 10))}">${d.total}</span>`
      : d?.results?.length
        ? `<span class="a-status">En cours, ${d.results.length}/10</span>`
        : '<span class="a-status">À jouer</span>';
    rows.push(`<li><a href="#/archive/${n}"><span class="a-num">n°${n}</span><span class="a-date">${formatDateFr(key)}</span>${status}</a></li>`);
  }
  app.innerHTML = `
    <section class="page">
      <h1>Archive</h1>
      <p class="lede">Tous les défis depuis le n°1. Rattraper un défi compte dans tes statistiques, mais pas dans ta série.</p>
      <ol class="archive-list" reversed>${rows.join('')}</ol>
    </section>`;
}

/* ---------- Illimité ---------- */

async function unlimited(signal, defi = null) {
  const seed = defi ? defi.s : `illimite:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 8)}`;
  const set = seedSet(seed);
  const stage = buildStage(app, { total: set.length });
  const results = [];
  try {
    for (let i = 0; i < set.length; i++) {
      setProgress(stage, results, i);
      await playTest(stage, REG[set[i].testId], set[i], {
        index: i,
        total: set.length,
        signal,
        onResult: (res) => {
          results.push(res);
          store.pushHistory(historyEntry(res, 'illimite'));
        },
        nextLabel: i === set.length - 1 ? 'Voir les résultats' : 'Test suivant',
      });
    }
    const s = summarize(results, REG);
    if (!defi) store.recordUnlimited(s.total);
    renderResults({
      results,
      heading: defi ? `Défi de ${defi.n || 'ton ami'}` : `Série illimitée, ton record : ${store.stats(currentKey()).unlimited.best}`,
      shareHead: 'Percepto illimité',
      fresh: true,
      defiSrc: { k: 's', s: seed },
      defi,
      actions: `<button class="btn btn-primary" type="button" id="again">Nouvelle série</button><a class="btn" href="#/">Retour au défi</a>`,
    });
    document.getElementById('again').onclick = () => unlimited(freshSignal());
  } catch (e) {
    if (!isAbort(e)) throw e;
  }
}

/* ---------- Survie ---------- */

const hearts = (n) =>
  `<span class="hearts" aria-label="${n} vie${n > 1 ? 's' : ''}">${'<span class="heart"></span>'.repeat(n)}${'<span class="heart lost"></span>'.repeat(
    SURVIE_VIES - n,
  )}</span>`;

async function survie(signal) {
  const rng = makeRng(`survie:${Date.now()}:${Math.random()}`);
  const stage = buildStage(app, { total: 1 });
  let lives = SURVIE_VIES;
  const results = [];
  let last = null;
  try {
    while (lives > 0) {
      // jamais deux fois le même jeu d'affilée ; la difficulté monte avec les tests réussis
      let test;
      do test = rng.pick(TESTS);
      while (test.id === last);
      last = test.id;
      const n = results.length;
      const item = { testId: test.id, level: Math.min(1, n / 12), seed: `survie:${Date.now()}:${Math.random()}` };
      let lost = false;
      await playTest(stage, test, item, {
        signal,
        label: `Survie, test ${n + 1} ${hearts(lives)}`,
        onResult: (res) => {
          results.push(res);
          store.pushHistory(historyEntry(res, 'survie'));
          if (res.score < SURVIE_SEUIL) {
            lives -= 1;
            lost = true;
          }
          stage.count.innerHTML = `Survie, test ${n + 1} ${hearts(lives)}`;
          stage.hint.textContent = lost
            ? lives > 0
              ? `Moins de ${SURVIE_SEUIL} : tu perds une vie.`
              : 'Plus de vie : la partie est finie.'
            : `Au-dessus de ${SURVIE_SEUIL} : tu gardes tes vies.`;
        },
        nextLabel: 'Continuer',
      });
    }
    const passed = results.filter((r) => r.score >= SURVIE_SEUIL).length;
    const record = store.recordSurvie(passed);
    const best = store.stats(currentKey()).survie.best;
    window.scrollTo(0, 0);
    app.innerHTML = `
      <section class="results fresh">
        <div class="results-card">
          <p class="results-label">Survie terminée</p>
          <p class="results-total"><span class="big" id="total">${passed}</span><span class="of">test${passed > 1 ? 's' : ''} réussi${passed > 1 ? 's' : ''}</span></p>
          <p class="results-title">${record ? 'Nouveau record !' : `Ton record : ${best}`}</p>
          <div class="bars" aria-hidden="true">${results
            .map((r, i) => `<span class="bar s-${band(r.score)}" style="--h:${Math.max(4, r.score)}%;--i:${i}"></span>`)
            .join('')}</div>
        </div>
        <h2>Détail des tests</h2>
        <ol class="detail">${results
          .map(
            (r) =>
              `<li><span class="d-name">${esc(REG[r.testId]?.name ?? 'Jeu retiré')}</span><span class="d-gap">${esc(r.gap)}</span><span class="d-score s-${band(
                r.score,
              )}">${r.score}</span></li>`,
          )
          .join('')}</ol>
        <div class="actions"><button class="btn btn-primary" type="button" id="again">Rejouer</button><a class="btn" href="#/">Retour au défi</a></div>
      </section>`;
    if (record && passed > 0) {
      fanfare();
      confetti(document.getElementById('total'), 110);
    } else chime(passed >= 5 ? 85 : 40);
    document.getElementById('again').onclick = () => survie(freshSignal());
  } catch (e) {
    if (!isAbort(e)) throw e;
  }
}

/* ---------- Résultats ---------- */

function renderResults({ results, heading, shareHead, actions, fresh = false, ranking = null, defiSrc = null, defi = null }) {
  const s = summarize(results, REG);
  const anim = fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo(0, 0);
  app.innerHTML = `
    <section class="results${anim ? ' fresh' : ''}">
      <div class="results-card">
        <p class="results-label">${esc(heading)}</p>
        <p class="results-total"><span class="big" id="total">${anim ? 0 : s.total}</span><span class="of">/${s.max}</span></p>
        <p class="results-title">${esc(title(s.total, s.max))}</p>
        <div class="bars" aria-hidden="true">${results
          .map((r, i) => `<span class="bar s-${band(r.score)}" style="--h:${Math.max(4, r.score)}%;--i:${i}"></span>`)
          .join('')}</div>
        <div class="persona">
          <p class="persona-label">Profil du jour</p>
          <p class="persona-name">${esc(s.persona.name)}</p>
          <p class="persona-why">${esc(s.persona.why)}</p>
        </div>
      </div>
      ${defi ? compareHtml(defi, results) : ''}
      <div class="share-row">
        <button class="btn btn-primary" type="button" id="share">Partager mon score</button>
        ${defiSrc ? `<button class="btn" type="button" id="defier">${defi ? 'Renvoyer le défi' : 'Défier un ami'}</button>` : ''}
        <span class="share-status" aria-live="polite"></span>
      </div>
      ${defiSrc && !store.pseudo() ? '<p class="defi-tip">Astuce : choisis un pseudo dans <a href="#/profil">ton profil</a> pour que ton ami sache qui le défie.</p>' : ''}
      ${ranking && api.online() ? '<section class="rank" id="rank"><h2>Classement du jour</h2><p class="crowd-wait">Chargement du classement…</p></section>' : ''}
      <h2>Détail des tests</h2>
      <ol class="detail">${results
        .map(
          (r) =>
            `<li><span class="d-name">${esc(REG[r.testId]?.name ?? 'Jeu retiré')}</span><span class="d-gap">${esc(r.gap)}</span><span class="d-score s-${band(
              r.score,
            )}">${r.score}</span></li>`,
        )
        .join('')}</ol>
      <div class="actions">${actions}</div>
    </section>`;
  if (anim) {
    const el = document.getElementById('total');
    const t0 = performance.now();
    const dur = 1400;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      el.textContent = Math.round(s.total * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step);
      else if (s.total / s.max >= 0.74) {
        fanfare();
        confetti(el, 110);
      } else chime(Math.round((s.total / s.max) * 100));
    };
    requestAnimationFrame(step);
  }
  const status = (how) =>
    (app.querySelector('.share-status').textContent =
      how === 'partagé' ? 'Partagé.' : how === 'copié' ? 'Copié, il ne reste qu’à coller.' : 'Copie impossible sur ce navigateur.');
  document.getElementById('share').onclick = async () => {
    const rk = ranking ? store.getDay(ranking.key)?.rank : null;
    const txt = shareText({ head: shareHead, summary: s, results, url: location.origin + location.pathname, rank: rk });
    status(await share(txt));
  };
  if (defiSrc) {
    document.getElementById('defier').onclick = async () => {
      const code = encodeDefi({ ...defiSrc, n: store.pseudo(), results });
      const who = store.pseudo() ? `${store.pseudo()} te` : 'Je te';
      status(await share(`${who} défie sur Percepto : ${s.total}/${s.max}. Les mêmes ${results.length} tests, à toi de faire mieux !\n${defiLink(code)}`));
    };
  }
  if (ranking && api.online()) {
    const day = store.getDay(ranking.key);
    fillRanking(document.getElementById('rank'), ranking.key, ranking.submit && day?.done ? day.total : null);
  }
}

/* ---------- Défi entre amis ---------- */

function compareHtml(d, mine) {
  const who = esc(d.n || 'Ton ami');
  const col = esc(d.n || 'Ami');
  const rows = mine
    .map((r, k) => {
      const theirs = d.i[k] === r.testId ? d.r[k] : null;
      const cls = theirs === null ? '' : r.score > theirs ? ' win' : r.score < theirs ? ' lose' : ' tie';
      return `<li class="cmp-row${cls}"><span class="d-name">${esc(REG[r.testId]?.name ?? 'Jeu retiré')}</span><span class="cmp-me">${r.score}</span><span class="cmp-them">${theirs ?? '–'}</span></li>`;
    })
    .join('');
  const me = mine.reduce((a, r) => a + r.score, 0);
  const them = d.r.reduce((a, x) => a + x, 0);
  const verdict =
    me > them ? `Tu gagnes ${me} à ${them} !` : me < them ? `${who} gagne ${them} à ${me}.` : `Égalité parfaite : ${me} partout.`;
  return `<section class="compare">
      <h2>${d.n ? `Ton défi contre ${who}` : 'Ton défi entre amis'}</h2>
      <p class="cmp-verdict ${me >= them ? 'win' : 'lose'}">${verdict}</p>
      <ol class="cmp"><li class="cmp-row cmp-head"><span class="d-name">Jeu</span><span class="cmp-me">Toi</span><span class="cmp-them">${col}</span></li>${rows}</ol>
    </section>`;
}

function defiPage(code, signal) {
  const d = decodeDefi(code);
  if (!d) {
    app.innerHTML = `<section class="page"><h1>Lien de défi invalide</h1><p class="lede">Ce lien est incomplet ou abîmé. Demande à ton ami de te le renvoyer.</p><a class="btn btn-primary" href="#/">Aller au défi du jour</a></section>`;
    return;
  }
  const who = esc(d.n || 'Un ami');
  const total = d.r.reduce((a, x) => a + x, 0);
  let what;
  let go;
  if (d.k === 'j') {
    const num = puzzleNumber(d.s);
    if (d.s < LAUNCH || num > puzzleNumber(currentKey())) {
      app.innerHTML = `<section class="page"><h1>Défi introuvable</h1><p class="lede">Ce défi n’existe pas (encore).</p><a class="btn btn-primary" href="#/">Aller au défi du jour</a></section>`;
      return;
    }
    store.setDefi(d.s, d);
    if (store.getDay(d.s)?.done) return (location.hash = `#/archive/${num}`);
    what = `le défi n°${num} (${formatDateFr(d.s)})`;
    go = () => (location.hash = d.s === currentKey() ? '#/jouer' : `#/archive/${num}`);
  } else {
    what = `une série de ${d.r.length} tests`;
    go = () => unlimited(signal, d);
  }
  app.innerHTML = `
    <section class="page defi-intro">
      <p class="today-label">Défi entre amis</p>
      <h1>${who} te défie !</h1>
      <p class="defi-score"><span class="big">${total}</span><span class="of">/${d.r.length * 100}</span></p>
      <p class="lede">${who} a obtenu ce score sur ${esc(what)}. Tu vas jouer exactement les mêmes tests, avec les mêmes plateaux. À la fin, vos scores seront comparés jeu par jeu.</p>
      <button class="btn btn-primary btn-big" type="button" id="go">Relever le défi</button>
    </section>`;
  document.getElementById('go').onclick = go;
}

/* ---------- Classement ---------- */

function rankingHtml(data, key) {
  const pct = data.me && data.n === 1 ? '<p class="rank-me">Tu es le premier à terminer ce défi : <strong>1re place</strong> pour l’instant !</p>' : data.me ? `<p class="rank-me">Tu fais mieux que <strong>${data.me.mieuxQue} %</strong> des ${plural(data.n, 'joueur')} (${data.me.rang}${data.me.rang === 1 ? 're' : 'e'} place, ${data.me.total} points).</p>` : '';
  const list = data.top.length
    ? `<ol class="rank-top">${data.top
        .map((r) => `<li class="${r.moi ? 'me' : ''}"><span class="r-pos">${r.rang}</span><span class="r-name">${esc(r.nom)}${r.moi ? ' <em>(toi)</em>' : ''}</span><span class="r-total">${r.total}</span></li>`)
        .join('')}</ol>`
    : '<p>Personne n’a encore terminé ce défi. Sois le premier !</p>';
  const count = data.n ? `<p class="rank-n">${plural(data.n, 'joueur')} ${data.n > 1 ? 'ont' : 'a'} terminé le défi du ${formatDateFr(key)}.</p>` : '';
  const form = `<form class="pseudo-form" id="pseudo-form">
      <label for="pseudo">Ton pseudo dans le classement <small>(facultatif, sinon « Anonyme »)</small></label>
      <div><input id="pseudo" name="pseudo" maxlength="20" autocomplete="nickname" value="${esc(store.pseudo())}" placeholder="2 à 20 caractères"><button class="btn" type="submit">Enregistrer</button></div>
      <p class="pseudo-status" aria-live="polite"></p>
    </form>`;
  return `${pct}${list}${count}${form}`;
}

function bindPseudo(el, refresh) {
  const f = el.querySelector('#pseudo-form');
  if (!f) return;
  f.onsubmit = async (e) => {
    e.preventDefault();
    const st = f.querySelector('.pseudo-status');
    const nom = f.pseudo.value.normalize('NFC').replace(/\s+/g, ' ').trim();
    if (nom.length < 2 || nom.length > 20 || !/^[\p{L}\p{N} _.'’-]+$/u.test(nom)) {
      st.textContent = 'Pseudo : 2 à 20 lettres, chiffres ou espaces.';
      return;
    }
    store.setPseudo(nom);
    if (!api.online()) return (st.textContent = 'Pseudo enregistré.');
    st.textContent = 'Enregistrement…';
    try {
      await api.savePseudo(nom);
      st.textContent = 'Pseudo enregistré.';
      refresh?.();
    } catch {
      st.textContent = 'Pseudo enregistré sur cet appareil. Il sera envoyé au classement à ta prochaine partie.';
    }
  };
}

async function fillRanking(el, key, submitTotal) {
  if (!el) return;
  const head = el.querySelector('h2')?.outerHTML ?? '';
  try {
    const data = submitTotal !== null ? await api.sendGame(key, submitTotal, store.pseudo() || undefined) : await api.getRanking(key);
    const day = store.getDay(key);
    if (day && data.me) {
      day.rank = { mieuxQue: data.me.mieuxQue, n: data.n };
      store.save();
    }
    el.innerHTML = head + rankingHtml(data, key);
    bindPseudo(el, () => fillRanking(el, key, null));
  } catch {
    el.innerHTML = head + '<p class="crowd-wait">Le classement n’est pas disponible pour l’instant. Réessaie dans une minute.</p>';
  }
}

function classement(key) {
  const num = puzzleNumber(key);
  const today = puzzleNumber(currentKey());
  app.innerHTML = `
    <section class="page">
      <h1>Classement</h1>
      <nav class="rank-nav" aria-label="Choisir le défi">
        ${num > 1 ? `<a class="btn" href="#/classement/${num - 1}">Défi précédent</a>` : '<span></span>'}
        <span class="rank-day">Défi n°${num}${isIllusionDay(key) ? ', illusions' : ''}</span>
        ${num < today ? `<a class="btn" href="#/classement/${num + 1}">Défi suivant</a>` : '<span></span>'}
      </nav>
      <section class="rank" id="rank"><h2>${esc(formatDateFr(key))}</h2><p class="crowd-wait">Chargement du classement…</p></section>
      <p class="rank-note">Seule ta première partie de chaque défi compte. Le classement montre les dix meilleurs scores.</p>
    </section>`;
  if (!api.online()) {
    document.getElementById('rank').innerHTML = '<p>Le classement n’est pas activé sur ce site.</p>';
    return;
  }
  const day = store.getDay(key);
  fillRanking(document.getElementById('rank'), key, key === currentKey() && day?.done ? day.total : null);
}

/* ---------- Entraînement ---------- */

function practiceList() {
  const order = [...new Set(TESTS.map((t) => t.family))];
  const tests = [...TESTS].sort((a, b) => order.indexOf(a.family) - order.indexOf(b.family));
  app.innerHTML = `
    <section class="page">
      <h1>Entraînement</h1>
      <p class="lede">Chaque test, seul, autant de fois que tu veux, au niveau de ton choix.</p>
      <a class="seuil-callout" href="#/seuil">
        <strong>Mode Seuil : trouve ta limite</strong>
        <span>Huit essais sur un même jeu. La difficulté monte quand tu réussis et baisse quand tu rates, jusqu’à mesurer ton vrai niveau.</span>
      </a>
      <ul class="tiles">${tests
        .map(
          (t) => `<li><a class="tile" href="#/entrainement/${t.id}" style="--fc:${familyColor(t.family)}">
            <span class="tile-icon">${familyIcon(t.family)}</span>
            <strong>${esc(t.name)}</strong>
            <span>${esc(t.tagline)}</span>
          </a></li>`,
        )
        .join('')}</ul>
    </section>`;
}

function practiceTest(id, signal) {
  const test = REG[id];
  let level = 0.5;
  let local = null;
  app.innerHTML = `
    <div class="practice-bar">
      <a class="back" href="#/entrainement">Tous les tests</a>
      <div class="levels" role="group" aria-label="Difficulté">
        <button type="button" data-l="0">Facile</button>
        <button type="button" data-l="0.5" aria-pressed="true">Moyen</button>
        <button type="button" data-l="1">Difficile</button>
      </div>
    </div>
    <div id="practice-stage"></div>`;
  const holder = document.getElementById('practice-stage');
  const start = async () => {
    local?.abort();
    local = new AbortController();
    const sig = local.signal;
    signal.addEventListener('abort', () => local.abort(), { once: true });
    const stage = buildStage(holder, { total: 1 });
    try {
      while (!sig.aborted) {
        await playTest(stage, test, { testId: id, level, seed: `entrainement:${Date.now()}:${Math.random()}` }, {
          signal: sig,
          nextLabel: 'Rejouer',
          onResult: (res) => store.pushHistory(historyEntry(res, 'entrainement')),
        });
      }
    } catch (e) {
      if (!isAbort(e)) throw e;
    }
  };
  app.querySelectorAll('.levels button').forEach((b) =>
    b.addEventListener('click', () => {
      level = Number(b.dataset.l);
      app.querySelectorAll('.levels button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      start();
    }),
  );
  start();
}

/* ---------- Multijoueur (salle avec un code, de 2 à 8 joueurs) ---------- */

// Couleurs des autres joueurs (toi : bleu, comme partout ailleurs).
const PLAYER_COLORS = ['#FF8FB1', '#FFB35C', '#7BE0A0', '#C59BFF', '#F5E06B', '#FF7A7A', '#8FD3FF', '#E6A6FF'];
const pColor = (p) => (p.moi ? '#58C6E6' : PLAYER_COLORS[p.k % PLAYER_COLORS.length]);
const roomLink = (code) => `${location.origin}${location.pathname}#/duel/${code}`;
const rankWord = (r) => (r === 1 ? '1er' : `${r}e`);

function duelHome(signal, code = '') {
  if (!api.online()) {
    app.innerHTML = '<section class="page"><h1>Multijoueur</h1><p class="lede">Le multijoueur a besoin du serveur, qui n’est pas activé sur ce site.</p></section>';
    return;
  }
  app.innerHTML = `
    <section class="page duel-home">
      <h1>Multijoueur</h1>
      <p class="lede">De 2 à 8 joueurs, les mêmes 10 jeux en même temps. Après chaque jeu, vous voyez les réponses de tout le monde et le classement du jeu, puis vous passez au suivant ensemble.</p>
      <label class="duel-label" for="duel-nom">Ton nom pour la partie</label>
      <input class="duel-input" id="duel-nom" maxlength="20" autocomplete="nickname" placeholder="2 à 20 caractères" value="${esc(store.pseudo())}">
      <div class="duel-choices">
        <section class="duel-card">
          <h2>Créer une salle</h2>
          <p>Tu reçois un code à donner aux autres joueurs. Tu lances la partie quand tout le monde est là.</p>
          <button class="btn btn-primary" type="button" id="duel-create">Créer une salle</button>
        </section>
        <section class="duel-card">
          <h2>Rejoindre une salle</h2>
          <p>Entre le code que l’on t’a donné.</p>
          <form id="duel-join" class="duel-join">
            <input class="duel-input duel-code" id="duel-code" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="CODE" value="${esc(code)}" aria-label="Code de la salle">
            <button class="btn ${code ? 'btn-primary' : ''}" type="submit">Rejoindre</button>
          </form>
        </section>
      </div>
      <p class="duel-status" aria-live="polite"></p>
    </section>`;
  const st = app.querySelector('.duel-status');
  const nameOk = () => {
    const n = document.getElementById('duel-nom').value.normalize('NFC').replace(/\s+/g, ' ').trim();
    if (n && (n.length < 2 || !/^[\p{L}\p{N} _.'’-]+$/u.test(n))) {
      st.textContent = 'Ton nom : 2 à 20 lettres, chiffres ou espaces (ou laisse vide).';
      return null;
    }
    if (n) store.setPseudo(n);
    return n || 'Anonyme';
  };
  const busy = (on) => app.querySelectorAll('.duel-home button').forEach((b) => (b.disabled = on));
  document.getElementById('duel-create').onclick = async () => {
    const nom = nameOk();
    if (!nom) return;
    busy(true);
    st.textContent = 'Création de la salle… (si le serveur dormait, cela peut prendre une minute)';
    try {
      duelLobby(watchRoom(await api.createRoom(nom, store.multiRecent()), signal), signal);
    } catch (e) {
      busy(false);
      st.textContent = e.message || 'Création impossible, réessaie.';
    }
  };
  document.getElementById('duel-join').onsubmit = async (e) => {
    e.preventDefault();
    const nom = nameOk();
    if (!nom) return;
    const c = document.getElementById('duel-code').value.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(c)) return (st.textContent = 'Le code fait 4 caractères.');
    busy(true);
    st.textContent = 'Connexion à la salle…';
    try {
      duelLobby(watchRoom(await api.joinRoom(c, nom, store.multiRecent()), signal), signal);
    } catch (err) {
      busy(false);
      st.textContent = err.message || 'Impossible de rejoindre cette salle.';
    }
  };
  if (code) document.querySelector('#duel-join .btn').focus();
}

// Suit la salle en continu (attente longue) ; renvoie de quoi lire et attendre son état.
function watchRoom(first, signal) {
  let view = first;
  const subs = new Set();
  let error = null;
  (async () => {
    while (!signal.aborted) {
      try {
        const v = await api.pollRoom(view.code, view.v, signal);
        error = null;
        if (v.v >= view.v) view = v;
      } catch (e) {
        if (signal.aborted) return;
        error = e;
        if (e.status === 404 || e.status === 403) {
          subs.forEach((f) => f(view, error));
          return;
        }
        await new Promise((r) => setTimeout(r, 2500));
      }
      subs.forEach((f) => f(view, error));
    }
  })();
  return {
    get view() {
      return view;
    },
    set(v) {
      if (v.v >= view.v) view = v;
      subs.forEach((f) => f(view, null));
    },
    on(f) {
      subs.add(f);
      // appel différé : l'abonné peut se désabonner dès le premier appel
      queueMicrotask(() => subs.has(f) && f(view, error));
      return () => subs.delete(f);
    },
  };
}

const meIn = (v) => v.joueurs.find((p) => p.moi);
const others = (v) => v.joueurs.filter((p) => !p.moi);

function playerChip(p, extra = '') {
  return `<li class="pl${p.absent ? ' away' : ''}"><span class="pl-dot" style="background:${pColor(p)}"></span><span class="pl-name">${esc(p.nom)}${p.moi ? ' <em>(toi)</em>' : ''}${p.hote ? ' <small>hôte</small>' : ''}</span>${extra}</li>`;
}

// Panneau à droite (classement de la salle + chat), présent tant qu'on reste dans la salle.
function ensureShell(room, signal) {
  if (room.shellMain?.isConnected) return room.shellMain;
  document.body.classList.add('mp-on');
  app.innerHTML = `
    <div class="mp-layout">
      <div class="mp-main" id="mp-main"></div>
      <aside class="mp-side" id="mp-side" data-no-game aria-label="Classement et chat">
        <button class="mp-close" type="button" aria-label="Fermer le panneau">×</button>
        <section class="mp-rank">
          <h2>Classement</h2>
          <p class="mp-sub" id="mp-round"></p>
          <ol class="mp-list" id="mp-list"></ol>
          <div id="mp-series"></div>
        </section>
        <section class="mp-chat">
          <h2>Chat</h2>
          <ol class="mp-msgs" id="mp-msgs" aria-live="polite"></ol>
          <div class="mp-quick" aria-label="Réponses rapides">${['👏', '🔥', '😅', 'Bien joué !', 'Revanche ?'].map((x) => `<button type="button" class="mp-q">${x}</button>`).join('')}</div>
          <form class="mp-form" id="mp-form">
            <input id="mp-input" maxlength="200" autocomplete="off" placeholder="Écris un message…" aria-label="Message">
            <button class="btn" type="submit">Envoyer</button>
          </form>
          <p class="mp-err" aria-live="polite"></p>
        </section>
      </aside>
      <button class="mp-toggle" type="button" id="mp-toggle" data-no-game aria-controls="mp-side" aria-expanded="false">Classement et chat<span class="mp-badge" hidden></span></button>
    </div>`;
  const side = document.getElementById('mp-side');
  const toggle = document.getElementById('mp-toggle');
  const badge = toggle.querySelector('.mp-badge');
  const msgs = document.getElementById('mp-msgs');
  const input = document.getElementById('mp-input');
  const err = side.querySelector('.mp-err');
  let unread = 0;
  let seenChat = room.view.chat?.length ?? 0;
  const narrow = () => matchMedia('(max-width: 1079px)').matches;
  const setOpen = (open) => {
    side.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      unread = 0;
      badge.hidden = true;
      msgs.scrollTop = msgs.scrollHeight;
    }
  };
  toggle.onclick = () => setOpen(!side.classList.contains('open'));
  side.querySelector('.mp-close').onclick = () => setOpen(false);
  const send = async (texte) => {
    err.textContent = '';
    try {
      room.set(await api.sendChat(room.view.code, texte));
    } catch (e) {
      err.textContent = e.message || 'Message non envoyé.';
    }
  };
  document.getElementById('mp-form').onsubmit = (e) => {
    e.preventDefault();
    const t = input.value.trim();
    if (!t) return;
    input.value = '';
    send(t);
  };
  side.querySelectorAll('.mp-q').forEach((b) => (b.onclick = () => send(b.textContent)));

  const render = (v) => {
    if (!side.isConnected) return off();
    // classement de la manche en cours
    const rows = [...v.joueurs].sort((a, b) => b.total - a.total || (a.moi ? -1 : 1));
    const place = (t) => 1 + rows.filter((r) => r.total > t).length;
    document.getElementById('mp-round').textContent = v.lancee ? `Manche ${v.manche}, en cours` : v.historique?.length ? `Manche ${v.manche}, en attente` : 'En attente du lancement';
    document.getElementById('mp-list').innerHTML = rows
      .map(
        (p) => `<li class="${p.moi ? 'me' : ''}${p.absent ? ' away' : ''}">
          <span class="mp-pos">${v.lancee ? place(p.total) : '·'}</span>
          <span class="pl-dot" style="background:${pColor(p)}"></span>
          <span class="mp-name">${p.moi ? 'Toi' : esc(p.nom)}<small>${p.absent ? 'parti' : v.lancee ? (p.faits >= 10 ? 'a fini' : `jeu ${p.faits + 1} sur 10`) : p.hote ? 'hôte' : 'prêt'}</small></span>
          <span class="mp-total">${v.lancee ? p.total : ''}</span>
        </li>`,
      )
      .join('');
    // toutes les manches : manches gagnées et total cumulé
    const hist = v.historique || [];
    const ser = document.getElementById('mp-series');
    if (!hist.length) ser.innerHTML = '';
    else {
      const agg = new Map();
      for (const h of hist) {
        const best = Math.max(...Object.values(h.totals));
        for (const [k, tot] of Object.entries(h.totals)) {
          const a = agg.get(k) || { k: Number(k), nom: h.noms?.[k] || '?', wins: 0, sum: 0 };
          a.sum += tot;
          if (tot === best) a.wins++;
          agg.set(k, a);
        }
      }
      const list = [...agg.values()].sort((a, b) => b.wins - a.wins || b.sum - a.sum);
      const meK = v.joueurs.find((p) => p.moi)?.k;
      ser.innerHTML = `<h3>${hist.length} manche${hist.length > 1 ? 's' : ''} jouée${hist.length > 1 ? 's' : ''}</h3>
        <ol class="mp-list mp-series">${list
          .map((a) => {
            const p = v.joueurs.find((j) => j.k === a.k) || { k: a.k, moi: a.k === meK };
            return `<li class="${a.k === meK ? 'me' : ''}"><span class="pl-dot" style="background:${pColor(p)}"></span><span class="mp-name">${a.k === meK ? 'Toi' : esc(a.nom)}<small>${a.sum} points au total</small></span><span class="mp-total">${a.wins} <small>manche${a.wins > 1 ? 's' : ''}</small></span></li>`;
          })
          .join('')}</ol>`;
    }
    // chat
    const chat = v.chat || [];
    const atBottom = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 40;
    msgs.innerHTML = chat.length
      ? chat
          .map((m) => {
            const p = v.joueurs.find((j) => j.k === m.k) || { k: m.k, moi: false };
            return `<li class="${p.moi ? 'me' : ''}"><span class="mp-who" style="color:${pColor(p)}">${p.moi ? 'Toi' : esc(m.nom)}</span> ${esc(m.texte)}</li>`;
          })
          .join('')
      : '<li class="mp-empty">Aucun message pour l’instant. Dis bonjour !</li>';
    if (atBottom || chat.length > seenChat) msgs.scrollTop = msgs.scrollHeight;
    const fresh = chat.slice(seenChat).filter((m) => m.k !== v.joueurs.find((j) => j.moi)?.k).length;
    if (fresh && narrow() && !side.classList.contains('open')) {
      unread += fresh;
      badge.textContent = String(unread);
      badge.hidden = false;
      chime(2);
    }
    seenChat = chat.length;
  };
  const off = room.on(render);
  room.shellMain = document.getElementById('mp-main');
  return room.shellMain;
}

// Salle d'attente : avant la première manche et entre deux manches.
function duelLobby(room, signal) {
  const code = room.view.code;
  ensureShell(room, signal).innerHTML = `
    <section class="page duel-lobby">
      <p class="today-label">Multijoueur, manche ${room.view.manche}</p>
      <h1>Salle d’attente</h1>
      <p class="duel-code-big" aria-label="Code de la salle">${esc(code)}</p>
      <p class="lede">Donne ce code aux autres joueurs (menu Multijoueur, puis Rejoindre), ou envoie-leur le lien.</p>
      <div class="share-row"><button class="btn" type="button" id="invite">Envoyer le lien</button><span class="share-status" aria-live="polite"></span></div>
      <h2 class="pl-title">Joueurs</h2>
      <ul class="pl-list" id="pl-list"></ul>
      <div class="actions" id="lobby-actions"></div>
      <p class="duel-status" aria-live="polite"></p>
    </section>`;
  document.getElementById('invite').onclick = async () => {
    const how = await share(`Partie Percepto : rejoins-nous avec le code ${code}\n${roomLink(code)}`);
    app.querySelector('.share-status').textContent = how === 'partagé' ? 'Envoyé.' : how === 'copié' ? 'Lien copié.' : '';
  };
  const st = app.querySelector('.duel-status');
  let started = false;
  let known = 1;
  const off = room.on((v, err) => {
    if (started || !document.getElementById('pl-list')) return;
    if (err && (err.status === 404 || err.status === 403)) {
      st.textContent = err.message;
      return;
    }
    if (v.lancee) {
      started = true;
      off();
      st.textContent = 'C’est parti !';
      chime(1);
      setTimeout(() => !signal.aborted && duelPlay(room, signal), 900);
      return;
    }
    const present = v.joueurs.filter((p) => !p.absent);
    if (present.length > known) chime(present.length);
    known = present.length;
    document.getElementById('pl-list').innerHTML = v.joueurs.map((p) => playerChip(p, p.absent ? '<span class="pl-state">parti</span>' : '')).join('');
    const me = meIn(v);
    const act = document.getElementById('lobby-actions');
    if (me?.hote) {
      act.innerHTML = `<button class="btn btn-primary btn-big" type="button" id="launch" ${present.length < 2 ? 'disabled' : ''}>Lancer la partie (${present.length} joueur${present.length > 1 ? 's' : ''})</button>`;
      st.textContent = present.length < 2 ? 'En attente d’au moins un autre joueur…' : `Tu peux lancer quand tout le monde est là (${v.max} joueurs au plus).`;
      document.getElementById('launch').onclick = async (e) => {
        e.target.disabled = true;
        try {
          room.set(await api.launchRoom(code));
        } catch (err2) {
          e.target.disabled = false;
          st.textContent = err2.message || 'Lancement impossible.';
        }
      };
    } else {
      const host = v.joueurs.find((p) => p.hote);
      act.innerHTML = '';
      st.innerHTML = `En attente que <strong>${esc(host?.nom || 'l’hôte')}</strong> lance la partie <span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>`;
    }
  });
}

// Classement d'un jeu : toi + les autres qui ont déjà répondu.
function gameRows(v, i, res) {
  const rep = v.reponses?.[i];
  const rows = [{ p: meIn(v), score: res.score, gap: res.gap, answer: res.answer }];
  for (const o of rep?.autres || []) {
    const p = v.joueurs.find((j) => j.k === o.k);
    if (p) rows.push({ p, score: o.score, gap: o.gap, answer: o.answer });
  }
  return rows.sort((a, b) => b.score - a.score);
}

function duelPanel(room, parent, i, res, test, truth, answer, stage) {
  const box = document.createElement('section');
  box.className = 'duel-panel';
  parent.append(box);
  let shown = 'moi';
  const paint = (row) => {
    const ctx = { g: stage.board.g, board: stage.board };
    stage.board.clear();
    if (row.p.moi) test.reveal(ctx, truth, answer);
    else drawAs(row.p.nom, pColor(row.p), () => test.reveal(ctx, truth, row.answer));
  };
  const t0 = Date.now();
  return new Promise((resolve) => {
    let finished = false;
    let skipTimer = null;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(skipTimer);
      resolve();
    };
    const render = (v) => {
      const rows = gameRows(v, i, res);
      const answered = new Set(rows.map((r) => r.p.k));
      const waiting = others(v).filter((p) => !answered.has(p.k) && !p.absent);
      // classement avec ex æquo : même place pour un même score
      const place = (sc) => 1 + rows.filter((r) => r.score > sc).length;
      const myRank = place(res.score);
      const head = waiting.length
        ? `<p class="duel-wait">En attente de ${waiting.map((p) => `<strong>${esc(p.nom)}</strong>`).join(', ')} <span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></p>`
        : `<p class="duel-verdict ${myRank === 1 ? 'win' : ''}">${myRank === 1 ? (rows.filter((r) => r.score === res.score).length > 1 ? 'Ex æquo en tête !' : 'Tu gagnes ce jeu !') : `Tu es ${rankWord(myRank)} sur ${rows.length} sur ce jeu.`}</p>`;
      box.innerHTML = `
        ${head}
        <ol class="gl">${rows
          .map(
            (r) => `<li class="gl-row${r.p.moi ? ' me' : ''}">
              <span class="gl-pos">${place(r.score)}</span>
              <span class="pl-dot" style="background:${pColor(r.p)}"></span>
              <span class="gl-name">${r.p.moi ? 'Toi' : esc(r.p.nom)}<small>${esc(r.gap)}</small></span>
              <span class="gl-n">${r.score}</span>
            </li>`,
          )
          .join('')}
          ${waiting.map((p) => `<li class="gl-row gl-wait"><span class="gl-pos">·</span><span class="pl-dot" style="background:${pColor(p)}"></span><span class="gl-name">${esc(p.nom)}<small>joue encore (jeu ${Math.min(p.faits + 1, 10)} sur 10)</small></span><span class="gl-n">…</span></li>`).join('')}
        </ol>
        ${
          rows.length > 1
            ? `<p class="duel-sub">Voir sur le plateau la réponse de :</p>
               <div class="duel-toggle" role="group" aria-label="Réponse affichée sur le plateau">${rows
                 .map((r) => `<button type="button" data-k="${r.p.moi ? 'moi' : r.p.k}" aria-pressed="${String(shown === (r.p.moi ? 'moi' : String(r.p.k)))}"><span class="pl-dot" style="background:${pColor(r.p)}"></span>${r.p.moi ? 'Toi' : esc(r.p.nom)}</button>`)
                 .join('')}</div>`
            : ''
        }
        ${waiting.length && !finished && Date.now() - t0 > 12000 ? '<button class="btn duel-skip" type="button">Continuer sans attendre</button>' : ''}`;
      box.querySelectorAll('.duel-toggle button').forEach((btn) => {
        btn.onclick = () => {
          shown = btn.dataset.k;
          const row = rows.find((r) => (r.p.moi ? 'moi' : String(r.p.k)) === shown);
          if (row) paint(row);
          box.querySelectorAll('.duel-toggle button').forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
        };
      });
      const skip = box.querySelector('.duel-skip');
      if (skip) skip.onclick = finish;
      if (!waiting.length) {
        if (!finished && myRank === 1 && rows.length > 1) chime(res.score);
        finish();
      }
    };
    const off = room.on((v) => {
      render(v);
      // on continue d'afficher les réponses en retard tant que le panneau est à l'écran
      if (!box.isConnected) off();
    });
    // propose de ne pas attendre un joueur trop lent
    skipTimer = setTimeout(() => !finished && render(room.view), 12500);
  });
}

async function duelPlay(room, signal) {
  const first = room.view;
  const set = listSet(first.seed, first.jeux);
  store.markMulti(first.jeux);
  const manche = first.manche;
  const n = first.joueurs.length;
  const stage = buildStage(ensureShell(room, signal), { total: set.length });
  const results = [];
  try {
    for (let i = 0; i < set.length; i++) {
      const test = REG[set[i].testId];
      setProgress(stage, results, i);
      await playTest(stage, test, set[i], {
        index: i,
        total: set.length,
        signal,
        label: n === 2 ? `Duel contre ${esc(others(first)[0]?.nom || 'ton adversaire')}, jeu ${i + 1} sur ${set.length}` : `Partie à ${n}, jeu ${i + 1} sur ${set.length}`,
        onResult: (res) => {
          results.push(res);
          store.pushHistory(historyEntry(res, 'duel'));
          const send = (tries) =>
            api
              .duelAnswer(first.code, manche, i, res)
              .then((v) => room.set(v))
              .catch(() => tries > 0 && !signal.aborted && setTimeout(() => send(tries - 1), 2000));
          send(5);
        },
        extra: (parent, res, test, { truth, answer, stage: st }) => duelPanel(room, parent, i, res, test, truth, answer, st),
        nextLabel: i === set.length - 1 ? 'Voir le classement' : 'Jeu suivant',
      });
    }
    duelResults(room, set, results, signal);
  } catch (e) {
    if (!isAbort(e)) throw e;
  }
}

function duelResults(room, set, mine, signal) {
  const manche = room.view.manche;
  window.scrollTo(0, 0);
  ensureShell(room, signal).innerHTML = `
    <section class="results fresh">
      <div class="results-card" id="duel-card"></div>
      <section class="compare"><h2>Jeu par jeu</h2><ol class="cmp" id="duel-games"></ol></section>
      <div class="actions" id="duel-actions"></div>
      <p class="duel-status" aria-live="polite"></p>
    </section>`;
  const st = app.querySelector('.duel-status');
  let celebrated = false;
  let gone = false;
  const render = (v) => {
    // totaux : un jeu sans réponse compte 0
    const table = v.joueurs.map((p) => ({ p, total: 0, wins: 0, scores: [] }));
    const byK = new Map(table.map((t) => [t.p.k, t]));
    set.forEach((_, i) => {
      const scores = new Map([[meIn(v).k, mine[i]?.score ?? 0]]);
      for (const o of v.reponses?.[i]?.autres || []) scores.set(o.k, o.score);
      const best = Math.max(...scores.values());
      for (const t of table) {
        const sc = scores.get(t.p.k);
        t.scores[i] = sc ?? null;
        t.total += sc ?? 0;
        if (sc === best && scores.size > 1) t.wins++;
      }
    });
    table.sort((a, b) => b.total - a.total || (a.p.moi ? -1 : b.p.moi ? 1 : 0));
    const placeOf = (t) => 1 + table.filter((x) => x.total > t.total).length;
    const myPos = placeOf(table.find((t) => t.p.moi));
    const stillPlaying = table.filter((t) => !t.p.moi && !t.p.absent && t.p.faits < 10);
    const solo = table.length === 2;
    const titleTxt = stillPlaying.length
      ? 'Partie en cours…'
      : myPos === 1
        ? table.filter((t) => t.total === table[0].total).length > 1
          ? 'Égalité en tête !'
          : 'Victoire !'
        : solo
          ? 'Défaite'
          : `${rankWord(myPos)} sur ${table.length}`;
    document.getElementById('duel-card').innerHTML = `
      <p class="results-label">${solo ? `Duel contre ${esc(others(v)[0]?.nom || '')}` : `Partie à ${table.length}`}, manche ${manche}</p>
      <p class="results-title">${titleTxt}</p>
      <ol class="podium">${table
        .map(
          (t) => `<li class="${t.p.moi ? 'me' : ''}${t.p.absent ? ' away' : ''}">
            <span class="po-pos">${placeOf(t)}</span><span class="pl-dot" style="background:${pColor(t.p)}"></span>
            <span class="po-name">${t.p.moi ? 'Toi' : esc(t.p.nom)}<small>${t.p.faits < 10 && !t.p.moi ? (t.p.absent ? 'parti' : `joue encore (${t.p.faits}/10)`) : `${t.wins} jeu${t.wins > 1 ? 'x' : ''} gagné${t.wins > 1 ? 's' : ''}`}</small></span>
            <span class="po-total">${t.total}</span>
          </li>`,
        )
        .join('')}</ol>`;
    document.getElementById('duel-games').innerHTML =
      `<li class="cmp-row cmp-head"><span class="d-name">Jeu</span><span class="cmp-me">Toi</span><span class="cmp-them">Meilleur</span></li>` +
      set
        .map((it, i) => {
          const ranked = table.filter((t) => t.scores[i] !== null).sort((a, b) => b.scores[i] - a.scores[i]);
          const top = ranked[0];
          const meS = mine[i]?.score ?? 0;
          const cls = top && top.p.moi ? ' win' : top && top.scores[i] > meS ? ' lose' : ' tie';
          return `<li class="cmp-row${cls}"><span class="d-name">${esc(REG[it.testId]?.name ?? '')}</span><span class="cmp-me">${meS}</span><span class="cmp-them">${top && !top.p.moi ? `${top.scores[i]} <small>${esc(top.p.nom)}</small>` : top ? 'toi' : '–'}</span></li>`;
        })
        .join('');
    if (!stillPlaying.length && !celebrated) {
      celebrated = true;
      if (myPos === 1) {
        fanfare();
        confetti(app.querySelector('.results-title'), 120);
      } else chime(Math.round((table.find((t) => t.p.moi)?.total ?? 0) / 10));
    }
    const me = meIn(v);
    const act = document.getElementById('duel-actions');
    if (me?.hote) {
      act.innerHTML = `<button class="btn btn-primary" type="button" id="rematch" ${stillPlaying.length ? 'disabled' : ''}>Nouvelle manche</button><a class="btn" href="#/duel">Quitter</a>`;
      st.textContent = stillPlaying.length ? `Attends que tout le monde ait fini pour lancer une nouvelle manche.` : 'Une nouvelle manche ramène tout le monde dans la salle (et d’autres joueurs peuvent entrer).';
      document.getElementById('rematch').onclick = async (e) => {
        e.target.disabled = true;
        try {
          room.set(await api.rematch(v.code));
        } catch (err) {
          e.target.disabled = false;
          st.textContent = err.message || 'Nouvelle manche impossible.';
        }
      };
    } else {
      const host = v.joueurs.find((p) => p.hote);
      act.innerHTML = '<a class="btn" href="#/duel">Quitter</a>';
      st.innerHTML = `${esc(host?.nom || 'L’hôte')} peut lancer une nouvelle manche.`;
    }
  };
  const off = room.on((v) => {
    if (gone) return;
    if (v.manche > manche) {
      gone = true;
      off();
      duelLobby(room, signal);
      return;
    }
    render(v);
  });
}

/* ---------- Mode Seuil ---------- */

const SEUIL_ESSAIS = 8;
const niveau = (L) => 1 + L * 9; // difficulté 0–1 affichée de 1 à 10
const fmtNiv = (v) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

function seuilList() {
  const me = store.seuils();
  const order = [...new Set(TESTS.map((t) => t.family))];
  const tests = TESTS.filter((t) => t.seuil !== false).sort((a, b) => order.indexOf(a.family) - order.indexOf(b.family));
  app.innerHTML = `
    <section class="page">
      <a class="back" href="#/entrainement">Entraînement</a>
      <h1>Mode Seuil</h1>
      <p class="lede">Choisis un jeu. Tu joues ${SEUIL_ESSAIS} essais : à chaque réussite (70 ou plus) le suivant est plus difficile, à chaque échec (moins de 50) il est plus facile. Ton seuil est le niveau, sur 10, où tu réussis environ une fois sur deux.</p>
      <ul class="tiles">${tests
        .map((t) => {
          const m = me[t.id];
          return `<li><a class="tile" href="#/seuil/${t.id}" style="--fc:${familyColor(t.family)}">
            <span class="tile-icon">${familyIcon(t.family)}</span>
            <strong>${esc(t.name)}</strong>
            <span>${m ? `Niveau ${fmtNiv(m.level)} sur 10, précision ±${esc(t.format(m.prec))}` : 'Pas encore mesuré'}</span>
          </a></li>`;
        })
        .join('')}</ul>
    </section>`;
}

function stairSvg(levels, scores) {
  const W = 320;
  const H = 120;
  const X = (i) => 24 + (i * (W - 40)) / (levels.length - 1 || 1);
  const Y = (v) => H - 16 - ((v - 1) / 9) * (H - 30);
  const path = levels.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  const dots = levels
    .map((v, i) => (i < scores.length ? `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="6" class="st-dot s-${band(scores[i])}"/>` : ''))
    .join('');
  const grid = [1, 5.5, 10].map((v) => `<line x1="20" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" class="st-grid"/><text x="2" y="${Y(v) + 4}" class="st-lab">${fmtNiv(v)}</text>`).join('');
  return `<svg class="stair" viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution de la difficulté au fil des essais">${grid}<path d="${path}" class="st-line"/>${dots}</svg>`;
}

async function seuilRun(id, signal) {
  const test = REG[id];
  const stage = buildStage(app, { total: SEUIL_ESSAIS });
  let L = 0.2;
  let step = 0.2;
  let dir = 0;
  const levels = [];
  const results = [];
  try {
    for (let i = 0; i < SEUIL_ESSAIS; i++) {
      setProgress(stage, results, i);
      levels.push(niveau(L));
      const item = { testId: id, level: L, seed: `seuil:${Date.now()}:${Math.random()}` };
      await playTest(stage, test, item, {
        index: i,
        total: SEUIL_ESSAIS,
        signal,
        label: `Mode Seuil, essai ${i + 1} sur ${SEUIL_ESSAIS}, niveau ${fmtNiv(niveau(L))} sur 10`,
        onResult: (res) => {
          results.push(res);
          store.pushHistory(historyEntry(res, 'seuil'));
          const d = res.score >= 70 ? 1 : res.score < 50 ? -1 : 0;
          if (d) {
            if (dir && d !== dir) step = Math.max(0.05, step / 2);
            dir = d;
            L = Math.max(0, Math.min(1, L + d * step));
          }
          if (i < SEUIL_ESSAIS - 1)
            stage.hint.textContent =
              d > 0 ? 'Réussi : l’essai suivant sera plus difficile.' : d < 0 ? 'Raté : l’essai suivant sera plus facile.' : 'Entre 50 et 70 : même difficulté pour l’essai suivant.';
        },
        nextLabel: i === SEUIL_ESSAIS - 1 ? 'Voir ma mesure' : 'Essai suivant',
      });
    }
    levels.push(niveau(L));
    const tail = levels.slice(-4);
    const level = Math.round((tail.reduce((a, b) => a + b, 0) / tail.length) * 10) / 10;
    const mags = results.map((r) => r.mag).sort((a, b) => a - b);
    const prec = (mags[(mags.length - 1) >> 1] + mags[mags.length >> 1]) / 2;
    const { record, prev } = store.recordSeuil(id, { level, prec, date: todayKey() });
    window.scrollTo(0, 0);
    app.innerHTML = `
      <section class="results fresh">
        <div class="results-card">
          <p class="results-label">Mode Seuil, ${esc(test.name)}</p>
          <p class="results-total"><span class="big" id="total">${fmtNiv(level)}</span><span class="of">/10</span></p>
          <p class="results-title">${record && prev ? 'Nouveau record !' : prev ? `Ton record : ${fmtNiv(prev.best ?? prev.level)} sur 10` : 'Ta première mesure'}</p>
          ${stairSvg(levels, results.map((r) => r.score))}
          <p class="seuil-prec">Ta précision typique : <strong>±${esc(test.format(prec))}</strong></p>
          <p class="seuil-why">C’est l’écart médian de tes ${SEUIL_ESSAIS} essais. Ton niveau est la difficulté où tu réussis environ une fois sur deux.</p>
        </div>
        <div class="actions"><a class="btn btn-primary" href="#/seuil/${id}" id="again">Recommencer</a><a class="btn" href="#/seuil">Autres jeux</a></div>
      </section>`;
    document.getElementById('again').onclick = (e) => {
      e.preventDefault();
      seuilRun(id, freshSignal());
    };
    if (record && prev) {
      fanfare();
      confetti(document.getElementById('total'), 90);
    } else chime(Math.round(level * 10));
  } catch (e) {
    if (!isAbort(e)) throw e;
  }
}

/* ---------- Profil ---------- */

function profile() {
  const st = store.stats(currentKey());
  const h = store.history();
  // Score moyen par test, du meilleur au moins bon.
  const strengths = TESTS.map((t) => {
    const rows = h.filter((e) => e.t === t.id);
    return { t, n: rows.length, avg: rows.length ? Math.round(rows.reduce((a, e) => a + e.s, 0) / rows.length) : null };
  })
    .filter((x) => x.n)
    .sort((a, b) => b.avg - a.avg);

  const biasRows = TESTS.filter((t) => t.labels?.neg)
    .map((t) => {
      const rows = h.filter((e) => e.t === t.id);
      if (rows.length < 3) return null;
      const avg = rows.reduce((s, e) => s + e.n, 0) / rows.length;
      const pct = Math.max(-1, Math.min(1, avg / 1.5)) * 50;
      const verdict = Math.abs(avg) < 0.3 ? 'Pas de tendance nette' : avg < 0 ? `Tendance : ${t.labels.neg}` : `Tendance : ${t.labels.pos}`;
      return `<li>
        <span class="b-name">${esc(t.name)}</span>
        <span class="b-track" aria-hidden="true"><span class="b-fill" style="left:${(pct < 0 ? 50 + pct : 50).toFixed(1)}%;width:${Math.abs(pct).toFixed(1)}%"></span></span>
        <span class="b-verdict">${esc(verdict)} <small>(${plural(rows.length, 'essai')})</small></span>
      </li>`;
    })
    .filter(Boolean);

  const me = store.seuils();
  const carte = TESTS.filter((t) => me[t.id]).map((t) => {
    const m = me[t.id];
    return `<li>
      <span class="s-name">${esc(t.name)}</span>
      <span class="s-track" aria-hidden="true"><span class="s-fill s-a" style="width:${(m.level / 10) * 100}%"></span></span>
      <span class="s-val">${fmtNiv(m.level)}<small> /10, ±${esc(t.format(m.prec))}</small></span>
    </li>`;
  });

  app.innerHTML = `
    <section class="page">
      <h1>Ton profil</h1>
      <dl class="mini-stats">
        <div><dt>Série</dt><dd>${plural(st.streak, 'jour')}</dd></div>
        <div><dt>Défis joués</dt><dd>${st.games}</dd></div>
        <div><dt>Moyenne</dt><dd>${st.games ? st.avg : 'Aucune'}</dd></div>
        <div><dt>Meilleur défi</dt><dd>${st.games ? st.best : 'Aucun'}</dd></div>
        <div><dt>Record illimité</dt><dd>${st.unlimited.games ? st.unlimited.best : 'Aucun'}</dd></div>
        <div><dt>Record survie</dt><dd>${st.survie.games ? plural(st.survie.best, 'test') : 'Aucun'}</dd></div>
      </dl>

      <h2>Tes points forts</h2>
      ${
        strengths.length
          ? `<p>Ton score moyen sur chaque test joué.</p><ul class="strengths">${strengths
              .map(
                (x) => `<li>
                  <span class="s-name">${esc(x.t.name)}</span>
                  <span class="s-track" aria-hidden="true"><span class="s-fill s-${band(x.avg)}" style="width:${Math.max(3, x.avg)}%"></span></span>
                  <span class="s-val">${x.avg}<small> / ${plural(x.n, 'essai')}</small></span>
                </li>`,
              )
              .join('')}</ul>`
          : '<p>Joue un défi ou un entraînement pour voir tes points forts.</p>'
      }

      <h2>Tes biais</h2>
      ${
        biasRows.length
          ? `<p>Le sens moyen de tes erreurs, test par test. Une barre vers la gauche ou la droite indique une tendance.</p><ul class="bias">${biasRows.join('')}</ul>`
          : '<p>Il faut au moins trois essais sur un même test pour dégager une tendance. Le défi du jour, l’illimité et l’entraînement comptent tous.</p>'
      }

      <h2>Ta carte perceptive</h2>
      ${
        carte.length
          ? `<p>Tes seuils mesurés en mode Seuil : le niveau atteint sur 10 et ta précision typique.</p><ul class="strengths">${carte.join('')}</ul><p><a href="#/seuil">Mesurer un autre jeu</a></p>`
          : '<p>Pas encore de mesure. <a href="#/seuil">Essaie le mode Seuil</a> pour connaître ta vraie limite sur chaque jeu.</p>'
      }

      <h2>Ton pseudo</h2>
      <p>Il apparaît dans le classement et dans les défis que tu envoies à tes amis.</p>
      <section class="rank" id="me-pseudo"><form class="pseudo-form" id="pseudo-form"><label for="pseudo">Pseudo <small>(facultatif)</small></label><div><input id="pseudo" name="pseudo" maxlength="20" autocomplete="nickname" placeholder="2 à 20 caractères"><button class="btn" type="submit">Enregistrer</button></div><p class="pseudo-status" aria-live="polite"></p></form></section>

      <h2>Tes données</h2>
      <p>Ton profil est enregistré dans ce navigateur. Seuls tes réponses et ton score du défi du jour sont envoyés, anonymement (avec ton pseudo si tu en as choisi un), pour la comparaison avec les autres joueurs et le classement. Effacer remet ton profil à zéro.</p>
      <button class="btn" type="button" id="reset">Effacer mes données</button>
    </section>`;

  const pf = document.getElementById('me-pseudo');
  if (pf) {
    pf.querySelector('#pseudo').value = store.pseudo();
    bindPseudo(pf);
  }

  const reset = document.getElementById('reset');
  reset.onclick = () => {
    if (reset.dataset.confirm) {
      store.resetAll();
      profile();
      return;
    }
    reset.dataset.confirm = '1';
    reset.textContent = 'Confirmer l’effacement';
    reset.classList.add('btn-danger');
  };
}

/* ---------- Effets sonores ---------- */

const soundBtn = document.getElementById('sound');
function paintSound() {
  const on = effectsOn();
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.title = on ? 'Couper les effets sonores' : 'Activer les effets sonores';
}
soundBtn.addEventListener('click', () => {
  setEffects(!effectsOn());
  paintSound();
  if (effectsOn()) chime(80);
});
paintSound();

// Calibrage des notes : appliqué avant la première partie, mis à jour une fois par jour.
initCalibration();
setMeasureHook((test, res) => {
  if (api.online() && Number.isFinite(res.mag)) api.sendMeasure(test.id, res.mag, res.level).catch(() => {});
});
window.addEventListener('hashchange', route);
route();
api.wake();

import { TESTS, REG } from './tests/index.js';
import { buildStage, setProgress, playTest, band } from './engine.js';
import { todayKey, puzzleNumber, keyFromNumber, formatDateFr, buildSet, LAUNCH, TESTS_PER_DAY } from './daily.js';
import * as store from './storage.js';
import { summarize, title } from './score.js';
import { chime, fanfare, effectsOn, setEffects } from './audio.js';
import { confetti } from './fx.js';
import { familyColor, familyIcon } from './families.js';
import { DAILY, SURVIE_VIES, SURVIE_SEUIL } from './config.js';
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
    : hash.startsWith('#/entrainement')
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
  if ((m = h.match(/^#\/entrainement\/([a-z]+)$/)) && REG[m[1]]) return practiceTest(m[1], signal);
  if (h === '#/profil') return profile();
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
  app.innerHTML = `
    <section class="hero">
      ${heroSvg}
      <h1>Ton cerveau estime. Percepto mesure l’écart.</h1>
      <p class="lede">Dix petits tests de perception, les mêmes pour tout le monde, chaque jour. Compte deux à trois minutes.</p>
    </section>
    <section class="today" aria-label="Défi du jour">
      <p class="today-label">Défi n°${num}, ${formatDateFr(key)}</p>
      ${cta}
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
        <li><strong>Regarde, écoute.</strong> Chaque test montre quelque chose un instant : des points, un rythme, un mouvement.</li>
        <li><strong>Réponds au jugé.</strong> Pas de règle ni de chronomètre : seulement tes sens.</li>
        <li><strong>Découvre l’écart.</strong> La bonne réponse apparaît à côté de la tienne, avec une note sur 100.</li>
      </ol>
      <p class="measures-note">Au fil des jours, ton profil révèle le sens de tes erreurs : trop tôt ou trop tard, trop ou trop peu.</p>
    </section>`;
}

/* ---------- Défi du jour et archive ---------- */

async function playDay(key, signal) {
  const num = puzzleNumber(key);
  const day = store.ensureDay(key, num);
  store.save();
  if (day.done) return showDayResults(key);
  const set = buildSet('jour:' + key, TESTS.filter((t) => DAILY.includes(t.id)));
  const stage = buildStage(app, { total: set.length });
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
    heading: `Défi n°${day.num}, ${formatDateFr(key)}`,
    shareHead: `Percepto n°${day.num}`,
    fresh,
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

async function unlimited(signal) {
  const set = buildSet(`illimite:${Date.now()}:${Math.random()}`, TESTS);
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
    store.recordUnlimited(s.total);
    renderResults({
      results,
      heading: `Série illimitée, ton record : ${store.stats(currentKey()).unlimited.best}`,
      shareHead: 'Percepto illimité',
      fresh: true,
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

function renderResults({ results, heading, shareHead, actions, fresh = false }) {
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
      <div class="share-row">
        <button class="btn btn-primary" type="button" id="share">Partager mon score</button>
        <span class="share-status" aria-live="polite"></span>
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
  document.getElementById('share').onclick = async () => {
    const txt = shareText({ head: shareHead, summary: s, results, url: location.origin + location.pathname });
    const how = await share(txt);
    app.querySelector('.share-status').textContent =
      how === 'partagé' ? 'Partagé.' : how === 'copié' ? 'Copié, il ne reste qu’à coller.' : 'Copie impossible sur ce navigateur.';
  };
}

/* ---------- Entraînement ---------- */

function practiceList() {
  const order = [...new Set(TESTS.map((t) => t.family))];
  const tests = [...TESTS].sort((a, b) => order.indexOf(a.family) - order.indexOf(b.family));
  app.innerHTML = `
    <section class="page">
      <h1>Entraînement</h1>
      <p class="lede">Chaque test, seul, autant de fois que tu veux, au niveau de ton choix.</p>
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

      <h2>Tes données</h2>
      <p>Tout est enregistré dans ce navigateur uniquement. Effacer remet ton profil à zéro.</p>
      <button class="btn" type="button" id="reset">Effacer mes données</button>
    </section>`;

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

window.addEventListener('hashchange', route);
route();

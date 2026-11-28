// Le moteur : déroule un test (consigne, réponse, révélation, verdict).
import { createBoard, C, text } from './board.js';
import { makeRng } from './rng.js';
import { precisionScore, band, verdictWord } from './score.js';
import { chime, tick } from './audio.js';
import { confetti } from './fx.js';
import { chip } from './families.js';

export { band };

export const abortError = () => new DOMException('Partie interrompue', 'AbortError');
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function buildStage(root, { total = 1 } = {}) {
  root.innerHTML = `
    <section class="stage">
      <div class="stage-top">
        <p class="stage-count"></p>
        <ol class="progress" aria-label="Progression"></ol>
      </div>
      <div class="stage-head">
        <div class="stage-family"></div>
        <h1 class="stage-name"></h1>
        <p class="stage-brief"></p>
      </div>
      <div class="board-wrap"><canvas class="board" role="img" aria-label="Plateau de test"></canvas></div>
      <p class="hint" aria-live="polite"></p>
      <div class="controls"></div>
    </section>`;
  const q = (s) => root.querySelector(s);
  const stage = {
    root,
    total,
    count: q('.stage-count'),
    progress: q('.progress'),
    head: q('.stage-head'),
    family: q('.stage-family'),
    name: q('.stage-name'),
    brief: q('.stage-brief'),
    canvas: q('.board'),
    hint: q('.hint'),
    controls: q('.controls'),
  };
  stage.board = createBoard(stage.canvas);
  if (total > 1) stage.progress.innerHTML = Array.from({ length: total }, () => '<li></li>').join('');
  else stage.progress.remove();
  return stage;
}

export function setProgress(stage, results, current) {
  if (stage.total <= 1) return;
  [...stage.progress.children].forEach((li, i) => {
    li.className = i < results.length ? `s-${band(results[i].score)}` : i === current ? 'current' : '';
  });
}

function makeCtx(stage, rng, level, signal) {
  const cleanups = [];
  const aborted = new Promise((_, rej) => {
    if (signal.aborted) rej(abortError());
    signal.addEventListener('abort', () => rej(abortError()), { once: true });
  });
  aborted.catch(() => {});
  const race = (p) => Promise.race([p, aborted]);

  const ctx = {
    stage,
    board: stage.board,
    g: stage.board.g,
    rng,
    level,
    signal,
    race,
    hint(t) {
      stage.hint.textContent = t || '';
    },
    clearControls() {
      stage.controls.replaceChildren();
    },
    wait(ms) {
      return race(
        new Promise((res) => {
          const id = setTimeout(res, ms);
          cleanups.push(() => clearTimeout(id));
        }),
      );
    },
    // Boucle d'animation ; fn(écoulé, maintenant) renvoie false pour s'arrêter.
    animate(fn) {
      let stopped = false;
      let id = 0;
      let t0 = null;
      const loop = (now) => {
        if (stopped || signal.aborted) return;
        if (t0 === null) t0 = now;
        if (fn(now - t0, now) === false) {
          stopped = true;
          return;
        }
        id = requestAnimationFrame(loop);
      };
      id = requestAnimationFrame(loop);
      const stop = () => {
        stopped = true;
        cancelAnimationFrame(id);
      };
      cleanups.push(stop);
      return stop;
    },
    on(target, type, fn, opts) {
      target.addEventListener(type, fn, opts);
      cleanups.push(() => target.removeEventListener(type, fn, opts));
    },
    button(label, { primary = true, disabled = false, cls = '' } = {}) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = ['btn', primary ? 'btn-primary' : '', cls].filter(Boolean).join(' ');
      b.textContent = label;
      b.disabled = disabled;
      stage.controls.append(b);
      return b;
    },
    clicked(btn) {
      return race(new Promise((res) => btn.addEventListener('click', res, { once: true })));
    },
    async waitButton(label, opts) {
      const b = ctx.button(label, opts);
      b.focus({ preventScroll: true });
      await ctx.clicked(b);
      return b;
    },
    // Curseur sans valeur proposée : rien n'est affiché tant que le joueur n'a pas touché.
    slider({ min, max, step = 1, label, format = (v) => String(v) }) {
      const wrap = document.createElement('label');
      wrap.className = 'slider untouched';
      const out = document.createElement('output');
      const input = document.createElement('input');
      Object.assign(input, { type: 'range', min, max, step, value: (min + max) / 2 });
      input.setAttribute('aria-label', label);
      out.textContent = 'Fais glisser le curseur';
      let touched = false;
      const firsts = [];
      const upd = () => {
        out.textContent = format(Number(input.value));
        if (!touched) {
          touched = true;
          wrap.classList.remove('untouched');
          firsts.forEach((f) => f());
        }
      };
      input.addEventListener('input', upd);
      wrap.append(out, input);
      stage.controls.append(wrap);
      return {
        el: input,
        get value() {
          return Number(input.value);
        },
        onFirst(fn) {
          firsts.push(fn);
        },
      };
    },
    // Glisser sur le plateau (souris, doigt, stylet).
    pointer({ down, move, up }) {
      const cv = stage.canvas;
      let active = false;
      ctx.on(cv, 'pointerdown', (e) => {
        e.preventDefault();
        active = true;
        try {
          cv.setPointerCapture(e.pointerId);
        } catch {
          /* capture impossible : sans gravité */
        }
        down?.(stage.board.point(e), e);
      });
      ctx.on(cv, 'pointermove', (e) => move?.(stage.board.point(e), active, e));
      ctx.on(cv, 'pointerup', (e) => {
        if (!active) return;
        active = false;
        up?.(stage.board.point(e), e);
      });
      ctx.on(cv, 'pointercancel', () => (active = false));
    },
    keys(fn) {
      ctx.on(window, 'keydown', fn);
    },
    // Frappes : un toucher n'importe où sur la page (hors en-tête) ou la barre d'espace.
    taps(onTap) {
      const fire = (e) => {
        if (e.type === 'pointerdown' && (e.button > 0 || e.target.closest?.('.top-wrap'))) return;
        e.preventDefault();
        onTap(performance.now());
      };
      document.body.classList.add('tap-anywhere');
      cleanups.push(() => document.body.classList.remove('tap-anywhere'));
      ctx.on(window, 'pointerdown', fire);
      ctx.on(window, 'keydown', (e) => {
        if ((e.code === 'Space' || e.key === ' ') && !e.repeat) fire(e);
      });
    },
    // Appui maintenu : n'importe où sur la page (hors en-tête) ou la barre d'espace.
    hold(onDown, onUp) {
      let down = false;
      const start = (e) => {
        if (e.type === 'pointerdown' && (e.button > 0 || e.target.closest?.('.top-wrap'))) return;
        e.preventDefault();
        if (down) return;
        down = true;
        onDown(performance.now());
      };
      const end = (e) => {
        if (!down) return;
        e.preventDefault();
        down = false;
        onUp(performance.now());
      };
      document.body.classList.add('tap-anywhere');
      cleanups.push(() => document.body.classList.remove('tap-anywhere'));
      ctx.on(window, 'pointerdown', start);
      ctx.on(window, 'pointerup', end);
      ctx.on(window, 'pointercancel', end);
      ctx.on(window, 'keydown', (e) => {
        if ((e.code === 'Space' || e.key === ' ') && !e.repeat) start(e);
      });
      ctx.on(window, 'keyup', (e) => {
        if (e.code === 'Space' || e.key === ' ') end(e);
      });
    },
    cleanup() {
      cleanups.splice(0).forEach((f) => {
        try {
          f();
        } catch {
          /* déjà nettoyé */
        }
      });
    },
  };
  return ctx;
}

function drawIdle(board) {
  board.clear();
  text(board.g, 'Appuie sur Go quand tu es prêt', 500, 500, { size: 34, color: C.dim, weight: 400 });
}


function scrollToEl(el) {
  el.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
}

// Dessine la révélation sur un plateau caché, puis fond enchaîné depuis la réponse.
function fadeReveal(ctx, test, truth, answer) {
  const main = ctx.board;
  const off = document.createElement('canvas');
  off.width = main.canvas.width;
  off.height = main.canvas.height;
  const og = off.getContext('2d');
  const k = off.width / 1000;
  og.setTransform(k, 0, 0, k, 0, 0);
  const offBoard = {
    canvas: off,
    g: og,
    point: main.point,
    clear() {
      og.save();
      og.setTransform(1, 0, 0, 1, 0, 0);
      og.clearRect(0, 0, off.width, off.height);
      og.restore();
    },
  };
  test.reveal({ ...ctx, board: offBoard, g: og }, truth, answer);

  const g = main.g;
  const paint = (prev, a) => {
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, main.canvas.width, main.canvas.height);
    if (prev && a < 1) {
      g.globalAlpha = 1 - a;
      g.drawImage(prev, 0, 0);
    }
    g.globalAlpha = a;
    g.drawImage(off, 0, 0);
    g.restore();
  };
  if (reducedMotion()) return paint(null, 1);
  const prev = document.createElement('canvas');
  prev.width = off.width;
  prev.height = off.height;
  prev.getContext('2d').drawImage(main.canvas, 0, 0);
  const t0 = performance.now();
  const step = (now) => {
    const a = Math.min(1, (now - t0) / 420);
    paint(prev, 1 - (1 - a) ** 2);
    if (a < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  main.canvas.classList.remove('pulse');
  void main.canvas.offsetWidth;
  main.canvas.classList.add('pulse');
}

// L'anneau se remplit jusqu'au score, avec de petits tics, puis une mélodie.
function animateRing(v, score) {
  const n = v.querySelector('.ring-n');
  const fg = v.querySelector('.ring-fg');
  const set = (x) => {
    n.textContent = x;
    fg.setAttribute('stroke-dasharray', `${x} 100`);
  };
  const finish = () => {
    set(score);
    v.classList.add('done');
    chime(score);
    if (score >= 90) confetti(v.querySelector('.ring'), score >= 97 ? 70 : 40);
  };
  if (reducedMotion()) return finish();
  const dur = 350 + score * 6;
  const t0 = performance.now();
  let last = 0;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    const x = Math.round(score * (1 - (1 - k) ** 3));
    if (x - last >= 10) {
      last = x;
      tick();
    }
    set(x);
    if (k < 1) requestAnimationFrame(step);
    else finish();
  };
  requestAnimationFrame(step);
}

export async function playTest(stage, test, item, { index = 0, total = 1, signal, onStart, onResult, label, nextLabel = 'Test suivant' } = {}) {
  const rng = makeRng(item.seed);
  const truth = test.generate(rng, item.level);
  const ctx = makeCtx(stage, rng, item.level, signal);
  try {
    if (label) stage.count.innerHTML = label;
    else stage.count.textContent = total > 1 ? `Test ${index + 1} sur ${total}` : 'Entraînement';
    stage.family.innerHTML = chip(test.family);
    stage.name.textContent = test.name;
    stage.brief.textContent = typeof test.brief === 'function' ? test.brief(truth) : test.brief;
    stage.head.classList.remove('enter');
    void stage.head.offsetWidth;
    stage.head.classList.add('enter');
    ctx.clearControls();
    ctx.hint('');
    drawIdle(stage.board);
    await ctx.waitButton('Go', { cls: 'btn-go' });
    onStart?.();
    ctx.clearControls();

    const answer = await race(ctx, test.run(ctx, truth));
    ctx.cleanup();
    ctx.clearControls();
    ctx.hint('');

    const signed = test.error(answer, truth);
    const mag = test.magnitude ? test.magnitude(answer, truth) : Math.abs(signed);
    const score = precisionScore(mag, test.tolerance);

    fadeReveal(ctx, test, truth, answer);

    const showDir = test.labels && score < 97 && (!test.magnitude || Math.abs(signed) >= 0.5 * mag);
    const gap = test.gapText
      ? test.gapText(answer, truth)
      : score >= 97
        ? 'Pile dans le mille.'
        : `Écart : ${test.format(mag)}${showDir ? `, ${signed < 0 ? test.labels.neg : test.labels.pos}` : ''}.`;
    const detail = test.describe ? test.describe(truth, answer) : '';

    const v = document.createElement('div');
    v.className = `verdict s-${band(score)}`;
    v.innerHTML = `
      <div class="ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle class="ring-bg" cx="60" cy="60" r="52"/>
          <circle class="ring-fg" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="0 100"/>
        </svg>
        <span class="ring-n">0</span>
      </div>
      <div class="verdict-text">
        <p class="verdict-word"></p>
        <p class="verdict-gap"></p>
        <p class="verdict-detail"></p>
      </div>`;
    v.querySelector('.ring').setAttribute('aria-label', `${score} sur 100`);
    v.querySelector('.verdict-word').textContent = verdictWord(score);
    v.querySelector('.verdict-gap').textContent = gap;
    v.querySelector('.verdict-detail').textContent = detail;
    stage.controls.append(v);
    animateRing(v, score);
    scrollToEl(v);

    const result = { testId: test.id, level: item.level, signed, mag, norm: signed / test.tolerance, score, gap };
    // Enregistré tout de suite : quitter sur l'écran de verdict ne fait pas perdre le résultat.
    onResult?.(result);
    await ctx.waitButton(nextLabel);
    return result;
  } finally {
    ctx.cleanup();
  }
}

function race(ctx, p) {
  return ctx.race(Promise.resolve(p));
}

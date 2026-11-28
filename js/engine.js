// Le moteur : déroule un test (consigne, réponse, pari de lucidité, révélation, verdict).
import { createBoard, C, text } from './board.js';
import { makeRng } from './rng.js';
import { precisionScore, MARGINS, band } from './score.js';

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
      <h1 class="stage-name"></h1>
      <p class="stage-brief"></p>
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
    slider({ min, max, step = 1, value, label, format = (v) => String(v) }) {
      const wrap = document.createElement('label');
      wrap.className = 'slider';
      const out = document.createElement('output');
      const input = document.createElement('input');
      Object.assign(input, { type: 'range', min, max, step, value });
      input.setAttribute('aria-label', label);
      const upd = () => (out.textContent = format(Number(input.value)));
      input.addEventListener('input', upd);
      upd();
      wrap.append(out, input);
      stage.controls.append(wrap);
      return {
        el: input,
        get value() {
          return Number(input.value);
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
    // Frappes : clic sur le plateau, gros bouton ou barre d'espace.
    taps(onTap, label = 'Taper') {
      const b = ctx.button(label, { cls: 'btn-tap' });
      const fire = (e) => {
        e.preventDefault();
        onTap(performance.now());
      };
      ctx.on(stage.canvas, 'pointerdown', fire);
      ctx.on(b, 'pointerdown', fire);
      ctx.on(b, 'click', (e) => e.preventDefault());
      ctx.on(window, 'keydown', (e) => {
        if ((e.code === 'Space' || e.key === ' ') && !e.repeat) fire(e);
      });
      return b;
    },
    // Appui maintenu : plateau, bouton ou barre d'espace.
    hold(onDown, onUp, label = 'Maintenir') {
      const b = ctx.button(label, { cls: 'btn-tap' });
      let down = false;
      const start = (e) => {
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
      ctx.on(stage.canvas, 'pointerdown', start);
      ctx.on(b, 'pointerdown', start);
      ctx.on(window, 'pointerup', end);
      ctx.on(window, 'pointercancel', end);
      ctx.on(window, 'keydown', (e) => {
        if ((e.code === 'Space' || e.key === ' ') && !e.repeat) start(e);
      });
      ctx.on(window, 'keyup', (e) => {
        if (e.code === 'Space' || e.key === ' ') end(e);
      });
      return b;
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

async function askMargin(ctx, test) {
  ctx.clearControls();
  ctx.hint('Ton pari : de combien penses-tu t’être trompé, au plus ?');
  const wrap = document.createElement('div');
  wrap.className = 'bets';
  const choices = MARGINS.map((m) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bet';
    b.innerHTML = `<span class="bet-name">${m.label}</span><span class="bet-range">± ${test.format(
      m.factor * test.tolerance,
    )}</span><span class="bet-pts">${m.points} points si c’est vrai</span>`;
    wrap.append(b);
    return [m, b];
  });
  ctx.stage.controls.append(wrap);
  choices[1][1].focus({ preventScroll: true });
  reveal(wrap);
  return ctx.race(new Promise((res) => choices.forEach(([m, b]) => b.addEventListener('click', () => res(m), { once: true }))));
}

function countUp(el, to) {
  if (reducedMotion()) {
    el.textContent = to;
    return;
  }
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 550);
    el.textContent = Math.round(to * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function reveal(el) {
  el.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
}

export async function playTest(stage, test, item, { index = 0, total = 1, signal, onStart, onResult, nextLabel = 'Test suivant' } = {}) {
  const rng = makeRng(item.seed);
  const truth = test.generate(rng, item.level);
  const ctx = makeCtx(stage, rng, item.level, signal);
  try {
    stage.count.textContent = total > 1 ? `Test ${index + 1} sur ${total}, ${test.family.toLowerCase()}` : test.family;
    stage.name.textContent = test.name;
    stage.brief.textContent = typeof test.brief === 'function' ? test.brief(truth) : test.brief;
    ctx.clearControls();
    ctx.hint('');
    drawIdle(stage.board);
    await ctx.waitButton('Go');
    onStart?.();
    ctx.clearControls();

    const answer = await race(ctx, test.run(ctx, truth));
    ctx.cleanup();
    ctx.clearControls();

    const signed = test.error(answer, truth);
    const mag = test.magnitude ? test.magnitude(answer, truth) : Math.abs(signed);
    const score = precisionScore(mag, test.tolerance);

    let margin = null;
    if (!test.noBet) margin = await askMargin(ctx, test);
    const hit = margin ? mag <= margin.factor * test.tolerance : null;
    const luc = margin ? (hit ? margin.points : 0) : null;

    ctx.clearControls();
    ctx.hint('');
    stage.board.clear();
    test.reveal(ctx, truth, answer);

    const showDir = test.labels && score < 97 && (!test.magnitude || Math.abs(signed) >= 0.5 * mag);
    const gap = test.gapText
      ? test.gapText(answer, truth)
      : score >= 97
        ? 'Pile dans le mille.'
        : `Écart : ${test.format(mag)}${showDir ? `, ${signed < 0 ? test.labels.neg : test.labels.pos}` : ''}.`;
    const detail = test.describe ? test.describe(truth, answer) : '';

    const v = document.createElement('div');
    v.className = 'verdict';
    v.innerHTML = `
      <p class="verdict-score"><span class="n">0</span><small>/100</small></p>
      <p class="verdict-gap"></p>
      <p class="verdict-detail"></p>
      ${margin ? `<p class="verdict-bet ${hit ? 'won' : 'lost'}"></p>` : ''}`;
    v.querySelector('.verdict-gap').textContent = gap;
    v.querySelector('.verdict-detail').textContent = detail;
    if (margin) {
      v.querySelector('.verdict-bet').textContent = hit
        ? `Pari gagné : tu avais misé ± ${test.format(margin.factor * test.tolerance)}, +${margin.points} en lucidité.`
        : `Pari perdu : tu avais misé ± ${test.format(margin.factor * test.tolerance)}.`;
    }
    stage.controls.append(v);
    countUp(v.querySelector('.n'), score);
    reveal(v);

    const result = {
      testId: test.id,
      level: item.level,
      signed,
      mag,
      norm: signed / test.tolerance,
      score,
      margin: margin?.id ?? null,
      hit,
      luc,
      gap,
    };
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

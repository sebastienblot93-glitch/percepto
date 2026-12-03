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
      <div class="board-wrap"><canvas class="board" role="img" tabindex="0" aria-label="Plateau de test"></canvas><div class="board-ui" hidden></div></div>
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
    boardUi: q('.board-ui'),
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
      stage.boardUi.replaceChildren();
      stage.boardUi.hidden = true;
    },
    // Bande de réglage posée en bas du plateau (curseurs).
    boardUi(el) {
      stage.boardUi.append(el);
      stage.boardUi.hidden = false;
      return el;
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
      ctx.boardUi(wrap);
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
      ctx.on(window, 'keydown', (e) => !foreign(e) && fn(e));
    },
    // Frappes : un toucher n'importe où sur la page (hors en-tête) ou la barre d'espace.
    taps(onTap) {
      const fire = (e) => {
        if (foreign(e) || (e.type === 'pointerdown' && e.button > 0)) return;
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
        if (foreign(e) || (e.type === 'pointerdown' && e.button > 0)) return;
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

// Coupe un texte en lignes qui tiennent dans la largeur donnée.
function wrap(g, str, maxW) {
  const lines = [];
  let cur = '';
  for (const w of str.split(' ')) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

// Écran de consigne : le but du jeu, écrit sur le plateau, et l'invitation à toucher pour commencer.
function drawBrief(board, brief, glow) {
  const g = board.g;
  board.clear();
  g.save();
  // Un « \n » sépare le but (en gras) des précisions (plus légères).
  // Espace insécable devant : ? ! ; pour qu'ils ne se retrouvent jamais en début de ligne.
  const paras = brief.replace(/ ([:?!;])/g, '\u00a0$1').split('\n').map((p) => p.trim()).filter(Boolean);
  const font = (i, size) => `${i === 0 ? 600 : 400} ${size}px "Atkinson Hyperlegible", system-ui, sans-serif`;
  let size = 54;
  let blocks;
  let height;
  for (;;) {
    blocks = paras.map((p, i) => {
      g.font = font(i, size);
      return wrap(g, p, 860);
    });
    const lh = size * 1.36;
    height = blocks.reduce((h, b) => h + b.length * lh, 0) + (blocks.length - 1) * lh * 0.55;
    if (height <= 640 || size <= 28) break;
    size -= 2;
  }
  const lh = size * 1.36;
  let y = 420 - height / 2 + lh / 2;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  blocks.forEach((lines, i) => {
    g.font = font(i, size);
    g.fillStyle = i === 0 ? C.blanc : 'rgba(243,245,248,0.82)';
    for (const l of lines) {
      g.fillText(l, 500, y);
      y += lh;
    }
    y += lh * 0.55;
  });
  // invitation à toucher l'écran
  g.beginPath();
  g.roundRect(150, 796, 700, 104, 52);
  g.fillStyle = `rgba(88,198,230,${0.12 + 0.14 * glow})`;
  g.fill();
  g.strokeStyle = C.toi;
  g.lineWidth = 4;
  g.shadowColor = C.toi;
  g.shadowBlur = 10 + 22 * glow;
  g.stroke();
  g.shadowBlur = 0;
  g.beginPath();
  g.moveTo(192, 828);
  g.lineTo(192, 868);
  g.lineTo(224, 848);
  g.closePath();
  g.fillStyle = C.toi;
  g.fill();
  g.restore();
  text(g, 'Touche l’écran pour commencer', 540, 849, { size: 34, color: C.blanc });
}

// Événement venu de l'en-tête ou d'un panneau hors jeu (chat du multijoueur…) : le jeu l'ignore.
const foreign = (e) => Boolean(e.target?.closest?.('.top-wrap, [data-no-game]'));

// Attend un toucher sur le plateau (ou Entrée / Espace), en faisant doucement pulser l'invitation.
function waitStart(ctx, brief) {
  const still = reducedMotion();
  ctx.stage.canvas.classList.add('await-start');
  ctx.animate((el) => {
    drawBrief(ctx.board, brief, still ? 0.6 : 0.5 + 0.5 * Math.sin(el / 380));
    if (still) return false;
  });
  return ctx
    .race(
      new Promise((res) => {
        ctx.on(ctx.stage.canvas, 'click', () => res());
        ctx.on(window, 'keydown', (e) => {
          if (!foreign(e) && (e.key === 'Enter' || e.code === 'Space')) {
            e.preventDefault();
            res();
          }
        });
      }),
    )
    .then(() => {
      ctx.stage.canvas.classList.remove('await-start');
      ctx.cleanup();
    });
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

// Appelé après chaque réponse, quel que soit le mode (sert au calibrage automatique).
let measureHook = null;
export const setMeasureHook = (fn) => (measureHook = fn);

export async function playTest(stage, test, item, { index = 0, total = 1, signal, onStart, onResult, extra, label, nextLabel = 'Test suivant' } = {}) {
  const rng = makeRng(item.seed);
  const truth = test.generate(rng, item.level);
  const ctx = makeCtx(stage, rng, item.level, signal);
  try {
    if (label) stage.count.innerHTML = label;
    else stage.count.textContent = total > 1 ? `Test ${index + 1} sur ${total}` : 'Entraînement';
    stage.family.innerHTML = chip(test.family);
    stage.name.textContent = test.name;
    stage.brief.textContent = (typeof test.brief === 'function' ? test.brief(truth) : test.brief).replace(/\n/g, ' ');
    stage.head.classList.remove('enter');
    void stage.head.offsetWidth;
    stage.head.classList.add('enter');
    ctx.clearControls();
    ctx.hint('');
    const briefText = typeof test.brief === 'function' ? test.brief(truth) : test.brief;
    const briefFlat = briefText.replace(/\n/g, ' ');
    stage.canvas.setAttribute('aria-label', `${test.name}. ${briefFlat} Touche le plateau ou appuie sur Entrée pour commencer.`);
    await waitStart(ctx, briefText);
    stage.canvas.setAttribute('aria-label', `Plateau du jeu ${test.name}`);
    onStart?.();
    ctx.clearControls();

    const answer = await race(ctx, test.run(ctx, truth));
    ctx.cleanup();
    ctx.clearControls();
    ctx.hint('');

    const signed = test.error(answer, truth);
    const mag = test.magnitude ? test.magnitude(answer, truth) : Math.abs(signed);
    // « Pile dans le mille » seulement si l'écart affiché est nul (0 %, 0,0°, ×1,00…).
    const shown = test.format(mag);
    const exact = /^(×1(,0+)?|0(,0+)?)(?![\d,])/.test(shown);
    // 100 est réservé à une réponse exacte : un presque-juste plafonne à 99.
    const score = exact ? 100 : Math.min(99, precisionScore(mag, test.tolerance));

    fadeReveal(ctx, test, truth, answer);

    const showDir = test.labels && score < 97 && (!test.magnitude || Math.abs(signed) >= 0.5 * mag);
    const gap = test.gapText
      ? test.gapText(answer, truth)
      : exact
        ? 'Pile dans le mille.'
        : score >= 97
          ? `Écart : ${shown}, presque parfait.`
          : `Écart : ${shown}${showDir ? `, ${signed < 0 ? test.labels.neg : test.labels.pos}` : ''}.`;
    const detail = test.describe ? test.describe(truth, answer, exact) : '';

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

    const result = { testId: test.id, level: item.level, signed, mag, norm: signed / test.tolerance, score, gap, detail, answer };
    // Enregistré tout de suite : quitter sur l'écran de verdict ne fait pas perdre le résultat.
    onResult?.(result);
    try {
      measureHook?.(test, result);
    } catch {
      /* sans gravité */
    }
    // Contenu ajouté sous le verdict (réponses des autres joueurs…).
    // S'il renvoie une promesse (duel : attendre l'adversaire), le bouton suivant attend aussi.
    await race(ctx, extra?.(stage.controls, result, test, { truth, answer, stage }));
    await ctx.waitButton(nextLabel);
    return result;
  } finally {
    ctx.cleanup();
  }
}

function race(ctx, p) {
  return ctx.race(Promise.resolve(p));
}

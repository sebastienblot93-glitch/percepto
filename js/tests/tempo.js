import { C, circle, line, text, legend } from '../board.js';
import { beep, audioCtx } from '../audio.js';
import { iois, mean, sd, fmt } from './util.js';

export default {
  id: 'tempo',
  name: 'Tempo',
  family: 'Temps',
  tagline: 'Garder un tempo une fois la lumière arrêtée',
  brief:
    'Une lumière bat la mesure, avec un balancier pour l’anticiper. Regarde 4 battements, puis tape avec elle sur les 4 suivants.\nQuand elle s’arrête, continue seul : 8 frappes au même tempo. Seules ces 8 frappes comptent.',
  tolerance: 45,
  format: (v) => `${fmt(v)} ms`,
  labels: { neg: 'trop rapide', pos: 'trop lent', personaNeg: 'Le Pressé', personaPos: 'Le Flegmatique' },

  generate(rng, L) {
    // 4 battements à regarder, 4 à accompagner (non notés), puis 8 frappes seules (notées)
    return { ioi: rng.int(Math.round(520 - L * 80), Math.round(760 - L * 120)), watch: 4, beats: 8, taps: 8 };
  },

  run(ctx, t) {
    const g = ctx.g;
    audioCtx();
    const lead = t.ioi; // un battement de préparation : le balancier part de l'autre côté
    for (let k = 0; k < t.beats; k++) beep({ freq: k % 4 === 0 ? 1046 : 880, dur: 0.07, at: (lead + k * t.ioi) / 1000 });
    ctx.hint('Regarde la lumière et le balancier…');
    const taps = [];
    let phase = 'watch';
    let lastTap = -1e9;
    let stopAt = null;
    const AMP = (28 * Math.PI) / 180;
    return new Promise((resolve) => {
      ctx.taps((now) => {
        lastTap = now;
        if (phase === 'tap') taps.push(now);
      });
      ctx.animate((el, now) => {
        const since = el - lead;
        const k = Math.floor(since / t.ioi);
        const beatOn = since >= 0 && k < t.beats && since - k * t.ioi < 110;
        if (phase === 'watch' && since > (t.watch - 0.5) * t.ioi) {
          phase = 'sync';
          ctx.hint('Tape en même temps que la lumière (ces frappes ne comptent pas).');
        }
        if (phase === 'sync' && since > (t.beats - 1) * t.ioi + 120) {
          phase = 'tap';
          stopAt = el;
          ctx.hint(`La lumière s’arrête : continue seul, au même tempo (${t.taps} frappes).`);
        }
        const tapOn = now - lastTap < 110;
        ctx.board.clear();
        // la lumière
        circle(g, 500, 220, beatOn ? 100 : tapOn && phase !== 'watch' ? 92 : 80, beatOn ? C.blanc : tapOn && phase !== 'watch' ? C.toi : null, C.trait, 6);
        // le balancier (aux extrémités à chaque battement), qui s'efface quand la lumière s'arrête
        const fade = stopAt === null ? 1 : Math.max(0, 1 - (el - stopAt) / (t.ioi * 0.6));
        if (fade > 0) {
          const ang = since < -t.ioi ? AMP : AMP * Math.cos(Math.PI * Math.min(since / t.ioi, t.beats - 1) + Math.PI);
          g.save();
          g.globalAlpha = fade;
          line(g, 500, 850, 500 + Math.sin(ang) * 400, 850 - Math.cos(ang) * 400, C.trait, 8);
          circle(g, 500 + Math.sin(ang) * 400, 850 - Math.cos(ang) * 400, 18, C.trait);
          circle(g, 500, 850, 14, C.trait);
          g.restore();
        }
        let label = '';
        if (phase === 'watch') label = since >= 0 ? `Regarde : ${Math.min(k + 1, t.watch)}` : 'Prêt…';
        else if (phase === 'sync') label = `Tape avec la lumière : ${Math.min(k + 1, t.beats) - t.watch} / ${t.beats - t.watch}`;
        else label = `À toi : ${taps.length} / ${t.taps}`;
        text(g, label, 500, 380, { size: 40, color: phase === 'tap' ? C.toi : C.blanc });
        if (taps.length >= t.taps) {
          resolve(taps.slice());
          return false;
        }
      });
    });
  },

  error: (a, t) => mean(iois(a)) - t.ioi,
  magnitude(a, t) {
    const d = iois(a);
    const m = mean(d) - t.ioi;
    return Math.sqrt(m * m + (0.5 * sd(d)) ** 2);
  },
  describe: (t, a, exact) =>
    exact
      ? `Tu as gardé exactement le tempo : un temps toutes les ${t.ioi} ms.`
      : `La lumière battait toutes les ${t.ioi} ms ; tes frappes, toutes les ${fmt(mean(iois(a)))} ms en moyenne.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    const span = Math.max(t.ioi * 7, a[a.length - 1] - a[0]);
    const X = (ms) => 90 + (ms / span) * 820;
    text(g, 'Tempo exact', 90, 360, { size: 28, color: C.verite, align: 'left' });
    text(g, 'Tes frappes', 90, 560, { size: 28, color: C.toi, align: 'left' });
    line(g, 90, 430, 910, 430, C.dim, 2);
    line(g, 90, 630, 910, 630, C.dim, 2);
    for (let k = 0; k < t.taps; k++) line(g, X(k * t.ioi), 400, X(k * t.ioi), 460, C.verite, 6);
    for (const ts of a) line(g, X(ts - a[0]), 600, X(ts - a[0]), 660, C.toi, 6);
    legend(g);
  },
};

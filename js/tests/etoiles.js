import { C, circle, line, text, legend } from '../board.js';
import { scatter, fmt } from './util.js';

// Meilleure association réponses / étoiles (au plus 7 points : on teste toutes les permutations).
function bestMatch(stars, taps) {
  const n = stars.length;
  let best = { cost: Infinity, perm: [] };
  const perm = [];
  const used = new Array(n).fill(false);
  const go = (i, cost) => {
    if (cost >= best.cost) return;
    if (i === n) {
      best = { cost, perm: perm.slice() };
      return;
    }
    for (let j = 0; j < n; j++) {
      if (used[j]) continue;
      used[j] = true;
      perm.push(j);
      go(i + 1, cost + Math.hypot(stars[i].x - taps[j].x, stars[i].y - taps[j].y));
      perm.pop();
      used[j] = false;
    }
  };
  go(0, 0);
  return best;
}

export default {
  id: 'etoiles',
  name: 'Les étoiles',
  family: 'Mémoire',
  tagline: 'Retrouver de mémoire la place de plusieurs points',
  brief: (t) => `${t.stars.length} étoiles vont s’allumer quelques secondes puis s’éteindre. Touche ensuite les ${t.stars.length} endroits où elles étaient, dans l’ordre que tu veux.`,
  tolerance: 60,
  format: (v) => `${fmt(v)} px en moyenne`,
  labels: null,

  generate(rng, L) {
    const n = L < 0.4 ? 4 : L < 0.75 ? 5 : 6;
    return { stars: scatter(rng, n, 400, 170), show: Math.round(2600 - L * 900) };
  },

  async run(ctx, t) {
    const g = ctx.g;
    const sky = () => {
      ctx.board.clear();
      circle(g, 500, 500, 440, null, 'rgba(195,204,216,0.15)', 2);
    };
    sky();
    ctx.hint('Mémorise les étoiles…');
    await ctx.wait(700);
    for (const s of t.stars) circle(g, s.x, s.y, 18, C.blanc);
    await ctx.wait(t.show);
    sky();
    const taps = [];
    ctx.hint(`Touche les ${t.stars.length} emplacements (0 sur ${t.stars.length}).`);
    return new Promise((resolve) => {
      ctx.pointer({
        down: (p) => {
          if (taps.length >= t.stars.length) return;
          taps.push(p);
          circle(g, p.x, p.y, 18, C.toi);
          ctx.hint(`Touche les ${t.stars.length} emplacements (${taps.length} sur ${t.stars.length}).`);
          if (taps.length === t.stars.length) setTimeout(() => resolve(taps), 350);
        },
      });
    });
  },

  error: (a, t) => bestMatch(t.stars, a).cost / t.stars.length,

  reveal(ctx, t, a) {
    const g = ctx.g;
    const { perm } = bestMatch(t.stars, a);
    t.stars.forEach((s, i) => line(g, s.x, s.y, a[perm[i]].x, a[perm[i]].y, C.blanc, 2, [8, 8]));
    for (const s of t.stars) circle(g, s.x, s.y, 18, C.verite);
    for (const p of a) circle(g, p.x, p.y, 14, C.toi);
    text(g, 'chaque point est relié à l’étoile la plus logique', 500, 60, { size: 24, color: C.trait, weight: 400 });
    legend(g, [['Tes points', C.toi], ['Étoiles', C.verite]]);
  },
};

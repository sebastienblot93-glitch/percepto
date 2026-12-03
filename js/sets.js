// Tirage des séries de jeux, partagé par le site et le serveur.
import { TESTS } from './tests/index.js';
import { buildSet, TESTS_PER_DAY } from './daily.js';
import { DAILY, ILLUSIONS } from './config.js';

export const isIllusionDay = (key) => new Date(`${key}T12:00:00Z`).getUTCDay() === 0;

export function daySet(key) {
  const pick = (ids) => TESTS.filter((t) => ids.includes(t.id));
  let pool = pick(DAILY);
  if (isIllusionDay(key)) {
    const ill = pick(ILLUSIONS);
    if (ill.length >= TESTS_PER_DAY) pool = ill;
    else {
      // pas assez d'illusions : on complète avec d'autres jeux du défi, tirés eux aussi
      const extra = buildSet('complement:' + key, pool.filter((t) => !ill.includes(t)), TESTS_PER_DAY - ill.length).map((x) => x.testId);
      pool = [...ill, ...pick(extra)];
    }
  }
  return buildSet('jour:' + key, pool);
}

// Série illimitée ou défi entre amis rejoué à partir d'une graine.
export const seedSet = (seed) => buildSet(seed, TESTS);

// Série imposée (multijoueur) : jeux choisis par le serveur, difficulté croissante.
export const listSet = (seed, ids) =>
  ids.map((id, i) => ({ testId: id, level: ids.length > 1 ? i / (ids.length - 1) : 0.5, seed: `${seed}:${i}:${id}` }));

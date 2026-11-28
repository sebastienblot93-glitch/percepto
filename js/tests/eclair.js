import { C, line, text } from '../board.js';
import { fmt } from './util.js';

// Groupes de mots qui se ressemblent : un seul est montré, les autres servent de pièges.
const GROUPES = [
  ['CHAISE', 'CHAÎNE', 'CHASSE', 'CAISSE'],
  ['PLANTE', 'PLANCHE', 'PLAINTE', 'PLANÈTE'],
  ['BALLON', 'BALCON', 'BÂTON', 'BOULON'],
  ['MAISON', 'MOISSON', 'MAILLON', 'RAISON'],
  ['TRAIN', 'TRAIT', 'GRAIN', 'TRAME'],
  ['LAPIN', 'SAPIN', 'LATIN', 'LUPIN'],
  ['POMME', 'PAUME', 'PLUME', 'GOMME'],
  ['CHEVAL', 'CHEVEU', 'CHENAL', 'CHEVET'],
  ['BOUGIE', 'BOUCHE', 'BOUCLE', 'ROUGIE'],
  ['VOILE', 'TOILE', 'POÊLE', 'VIOLE'],
  ['MARCHE', 'MANCHE', 'MARGE', 'MÂCHE'],
  ['PORTE', 'POSTE', 'PORTÉE', 'PERTE'],
];
const ROUNDS = 5;

export default {
  id: 'eclair',
  name: 'Lecture éclair',
  family: 'Vision',
  tagline: 'Lire un mot affiché une fraction de seconde',
  brief: `Un mot va s’afficher en éclair, de plus en plus vite, puis être masqué. Choisis le bon mot parmi quatre mots qui se ressemblent. ${ROUNDS} mots en tout.`,
  tolerance: 1.54,
  format: (v) => `${fmt(v)} erreur${v > 1 ? 's' : ''}`,
  labels: null,

  generate(rng, L) {
    const groups = rng.shuffle(GROUPES).slice(0, ROUNDS);
    let dur = Math.round(190 - L * 70);
    return {
      rounds: groups.map((grp) => {
        const word = rng.pick(grp);
        const r = { word, options: rng.shuffle(grp), dur: Math.max(35, Math.round(dur)) };
        dur *= 0.78;
        return r;
      }),
    };
  },

  async run(ctx, t) {
    const g = ctx.g;
    const answers = [];
    for (let i = 0; i < t.rounds.length; i++) {
      const r = t.rounds[i];
      ctx.clearControls();
      ctx.hint(`Mot ${i + 1} sur ${t.rounds.length}`);
      ctx.board.clear();
      line(g, 470, 500, 530, 500, C.trait, 5);
      line(g, 500, 470, 500, 530, C.trait, 5);
      await ctx.wait(700);
      ctx.board.clear();
      text(g, r.word, 500, 500, { size: 120, color: C.blanc, weight: 800 });
      await ctx.wait(r.dur);
      ctx.board.clear();
      text(g, '########', 500, 500, { size: 120, color: C.dim, weight: 800 });
      await ctx.wait(350);
      ctx.board.clear();
      ctx.hint('Quel mot as-tu vu ?');
      const box = document.createElement('div');
      box.className = 'choices';
      const btns = r.options.map((w) => {
        const b = document.createElement('button');
        Object.assign(b, { type: 'button', className: 'btn', textContent: w });
        box.append(b);
        return b;
      });
      ctx.stage.controls.append(box);
      const pick = await ctx.race(new Promise((res) => btns.forEach((b, k) => b.addEventListener('click', () => res(k), { once: true }))));
      const ok = r.options[pick] === r.word;
      btns[pick].classList.add(ok ? 'right' : 'wrong');
      if (!ok) btns[r.options.indexOf(r.word)].classList.add('right');
      answers.push({ word: r.word, said: r.options[pick], ok, dur: r.dur });
      await ctx.wait(650);
    }
    return answers;
  },

  error: (a) => a.filter((x) => !x.ok).length,
  gapText(a) {
    const n = a.filter((x) => x.ok).length;
    return `${n} mot${n > 1 ? 's' : ''} reconnu${n > 1 ? 's' : ''} sur ${a.length}.`;
  },
  describe: (t, a) => `Le dernier mot s’affichait seulement ${a[a.length - 1].dur} millisecondes.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    a.forEach((x, i) => {
      const y = 200 + i * 135;
      text(g, x.word, 120, y, { size: 52, color: x.ok ? C.verite : C.erreur, align: 'left', weight: 800 });
      text(g, x.ok ? 'reconnu' : `tu as choisi ${x.said}`, 120, y + 46, { size: 24, color: C.trait, align: 'left', weight: 400 });
      text(g, `${x.dur} ms`, 880, y, { size: 30, color: C.trait, align: 'right' });
    });
  },
};

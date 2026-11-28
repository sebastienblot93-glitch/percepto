import { C, line, text, legend } from '../board.js';
import { clamp, fmt } from './util.js';

// Les 42 communes de plus de 100 000 habitants.
// Source : Insee, populations de référence 2023 (en vigueur au 1er janvier 2026), population municipale.
export const VILLES = [
  ['Paris', 'Paris', 2103778],
  ['Marseille', 'Bouches-du-Rhône', 886040],
  ['Lyon', 'Métropole de Lyon', 519127],
  ['Toulouse', 'Haute-Garonne', 514819],
  ['Nice', 'Alpes-Maritimes', 357737],
  ['Nantes', 'Loire-Atlantique', 327734],
  ['Montpellier', 'Hérault', 310240],
  ['Strasbourg', 'Bas-Rhin', 293771],
  ['Bordeaux', 'Gironde', 267991],
  ['Lille', 'Nord', 238246],
  ['Rennes', 'Ille-et-Vilaine', 230890],
  ['Toulon', 'Var', 179116],
  ['Reims', 'Marne', 177674],
  ['Saint-Étienne', 'Loire', 173136],
  ['Le Havre', 'Seine-Maritime', 166687],
  ['Villeurbanne', 'Métropole de Lyon', 163684],
  ['Dijon', 'Côte-d’Or', 161830],
  ['Angers', 'Maine-et-Loire', 159022],
  ['Grenoble', 'Isère', 156140],
  ['Saint-Denis', 'La Réunion', 155634],
  ['Nîmes', 'Gard', 151839],
  ['Aix-en-Provence', 'Bouches-du-Rhône', 149695],
  ['Saint-Denis', 'Seine-Saint-Denis', 149077],
  ['Clermont-Ferrand', 'Puy-de-Dôme', 146351],
  ['Le Mans', 'Sarthe', 146249],
  ['Brest', 'Finistère', 142346],
  ['Tours', 'Indre-et-Loire', 139259],
  ['Amiens', 'Somme', 136449],
  ['Annecy', 'Haute-Savoie', 132117],
  ['Limoges', 'Haute-Vienne', 129937],
  ['Metz', 'Moselle', 122572],
  ['Perpignan', 'Pyrénées-Orientales', 121616],
  ['Boulogne-Billancourt', 'Hauts-de-Seine', 119019],
  ['Besançon', 'Doubs', 118489],
  ['Rouen', 'Seine-Maritime', 117662],
  ['Orléans', 'Loiret', 116357],
  ['Montreuil', 'Seine-Saint-Denis', 111934],
  ['Caen', 'Calvados', 109400],
  ['Saint-Paul', 'La Réunion', 108088],
  ['Argenteuil', 'Val-d’Oise', 106130],
  ['Mulhouse', 'Haut-Rhin', 104978],
  ['Nancy', 'Meurthe-et-Moselle', 103671],
];

// Curseur logarithmique de 60 000 à 3 000 000 habitants.
const LO = Math.log(60000);
const HI = Math.log(3000000);
const fromSlider = (s) => Math.exp(LO + (s / 1000) * (HI - LO));

// Arrondi lisible : au millier sous le million, à la dizaine de milliers au-dessus.
const round = (v) => (v >= 1e6 ? Math.round(v / 1e4) * 1e4 : Math.round(v / 1e3) * 1e3);
const hab = (v) => `${fmt(round(v))} habitants`;

function sign(g, name, dep) {
  g.save();
  line(g, 500, 470, 500, 600, '#8E99A8', 16);
  g.beginPath();
  g.roundRect(170, 200, 660, 280, 30);
  g.fillStyle = '#FFFFFF';
  g.shadowColor = 'rgba(0,0,0,0.4)';
  g.shadowBlur = 24;
  g.shadowOffsetY = 8;
  g.fill();
  g.shadowColor = 'transparent';
  g.beginPath();
  g.roundRect(190, 220, 620, 240, 18);
  g.strokeStyle = '#D52B2B';
  g.lineWidth = 16;
  g.stroke();
  let size = 92;
  g.font = `800 ${size}px "Bricolage Grotesque", "Atkinson Hyperlegible", system-ui, sans-serif`;
  while (g.measureText(name.toUpperCase()).width > 540 && size > 40) {
    size -= 4;
    g.font = `800 ${size}px "Bricolage Grotesque", "Atkinson Hyperlegible", system-ui, sans-serif`;
  }
  g.fillStyle = '#111111';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name.toUpperCase(), 500, 322);
  g.restore();
  text(g, dep, 500, 404, { size: 30, color: '#555555', weight: 400 });
}

// Axe logarithmique des 42 villes, de Nancy à Paris.
function axis(g, truth, answer) {
  const x0 = 80;
  const x1 = 920;
  const y = 790;
  const X = (v) => x0 + ((Math.log(clamp(v, 60000, 3000000)) - LO) / (HI - LO)) * (x1 - x0);
  line(g, x0, y, x1, y, C.dim, 4);
  for (const [, , p] of VILLES) line(g, X(p), y - 12, X(p), y + 12, 'rgba(195,204,216,0.45)', 3);
  for (const [lab, v] of [['100 000', 1e5], ['500 000', 5e5], ['1 million', 1e6], ['2 millions', 2e6]]) {
    text(g, lab, X(v), y + 46, { size: 22, color: C.trait, weight: 400 });
  }
  line(g, X(truth), y - 40, X(truth), y + 14, C.verite, 7);
  line(g, X(answer), y - 40, X(answer), y + 14, C.toi, 7);
  return X;
}

export default {
  id: 'villes',
  name: 'Habitants',
  family: 'Géographie',
  tagline: 'Estimer la population d’une grande ville française',
  brief: (t) => `Combien d’habitants compte ${t.name} ?\nRepères : Paris en a 2,1 millions et Nancy 100 000. Toutes les villes du jeu sont entre les deux.`,
  tolerance: 30,
  // L'écart se lit comme un facteur : ×1,3 = 30 % de trop ou de trop peu.
  format: (v) => `×${fmt(Math.exp(Math.abs(v) / 100), 2)}`,
  labels: { neg: 'sous-estimé', pos: 'surestimé', personaNeg: 'Le Campagnard', personaPos: 'Le Citadin' },

  generate(rng, L) {
    const pool = L < 0.4 ? VILLES.slice(0, 15) : VILLES;
    const [name, dep, pop] = rng.pick(pool);
    return { name, dep, pop, rank: VILLES.findIndex((v) => v[0] === name && v[1] === dep) + 1 };
  },

  async run(ctx, t) {
    ctx.board.clear();
    sign(ctx.g, t.name, t.dep);
    ctx.hint(`Combien d’habitants à ${t.name} ?`);
    const s = ctx.slider({ min: 0, max: 1000, label: `Nombre d’habitants à ${t.name}`, format: (v) => hab(fromSlider(v)) });
    const btn = ctx.button('Valider', { disabled: true });
    s.onFirst(() => (btn.disabled = false));
    await ctx.clicked(btn);
    return round(fromSlider(s.value));
  },

  error: (a, t) => Math.log(a / t.pop) * 100,
  describe: (t, a) =>
    `${t.name} compte ${fmt(t.pop)} habitants (${t.rank === 1 ? '1re' : `${t.rank}e`} commune de France).${
      Math.round(a / 1000) === Math.round(t.pop / 1000) ? ' Tu étais à moins de mille habitants près !' : ` Tu as dit ${fmt(a)}.`
    }`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    sign(g, t.name, t.dep);
    text(g, `${fmt(t.pop)} habitants`, 500, 670, { size: 44, color: C.verite });
    axis(g, t.pop, a);
    legend(g, [['Ta réponse', C.toi], ['Vrai chiffre', C.verite]]);
  },
};

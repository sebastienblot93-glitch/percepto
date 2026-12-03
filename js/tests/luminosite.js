import { C, text, roundRect } from '../board.js';
import { fmt } from './util.js';

// Gris défini par sa clarté perçue L* (0 = noir, 100 = blanc), converti en sRGB.
function grayFromL(L) {
  const Y = L > 8 ? ((L + 16) / 116) ** 3 : L / 903.3;
  const s = Y <= 0.0031308 ? 12.92 * Y : 1.055 * Y ** (1 / 2.4) - 0.055;
  const v = Math.round(Math.max(0, Math.min(1, s)) * 255);
  return `rgb(${v},${v},${v})`;
}

function scene(g, t, answer) {
  // fond de gauche et fond de droite opposés : c'est ce qui trompe l'œil
  roundRect(g, 40, 120, 450, 760, 24, grayFromL(t.bgLeft));
  roundRect(g, 510, 120, 450, 760, 24, grayFromL(t.bgRight));
  roundRect(g, 155, 390, 220, 220, 14, grayFromL(t.L));
  if (answer === null) {
    g.save();
    g.setLineDash([12, 10]);
    g.strokeStyle = t.bgRight > 50 ? '#555' : '#AAA';
    g.lineWidth = 4;
    g.strokeRect(625, 390, 220, 220);
    g.restore();
    text(g, '?', 735, 500, { size: 90, color: t.bgRight > 50 ? '#555' : '#AAA' });
  } else roundRect(g, 625, 390, 220, 220, 14, grayFromL(answer));
  text(g, 'Modèle', 265, 70, { size: 30, color: C.trait });
  text(g, 'Ton gris', 735, 70, { size: 30, color: C.trait });
}

export default {
  id: 'luminosite',
  name: 'Luminosité',
  family: 'Illusion',
  tagline: 'Égaler la luminosité d’un gris posé sur un autre fond',
  brief: 'Règle ton gris pour qu’il soit aussi clair que le gris modèle.\nLes deux sont posés sur des fonds différents qui trompent l’œil : compare les gris, pas les fonds.',
  tolerance: 8.5,
  format: (v) => `${fmt(v, 1)} points de luminosité`,
  labels: { neg: 'trop sombre', pos: 'trop clair', personaNeg: 'Le Ténébreux', personaPos: 'Le Lumineux' },

  generate(rng, L) {
    const darkLeft = rng.next() < 0.5;
    const spread = 30 + L * 55; // écart entre les deux fonds, plus fort quand c'est difficile
    const mid = 50;
    return {
      L: rng.float(32, 72),
      bgLeft: darkLeft ? mid - spread / 2 : mid + spread / 2,
      bgRight: darkLeft ? mid + spread / 2 : mid - spread / 2,
    };
  },

  async run(ctx, t) {
    const g = ctx.g;
    let ans = null;
    const draw = () => {
      ctx.board.clear();
      scene(g, t, ans);
    };
    draw();
    ctx.hint('Fais glisser le curseur pour régler ton gris.');
    const wrap = document.createElement('label');
    wrap.className = 'color-slider untouched';
    const name = document.createElement('span');
    name.textContent = 'Luminosité';
    const input = document.createElement('input');
    Object.assign(input, { type: 'range', min: 0, max: 100, step: 0.25, value: 50 });
    input.setAttribute('aria-label', 'Luminosité de ton carré');
    input.style.setProperty('--track', `linear-gradient(90deg, ${grayFromL(0)}, ${grayFromL(50)}, ${grayFromL(100)})`);
    wrap.append(name, input);
    ctx.stage.controls.append(wrap);
    const btn = ctx.button('Valider', { disabled: true });
    ctx.on(input, 'input', () => {
      wrap.classList.remove('untouched');
      ans = Number(input.value);
      btn.disabled = false;
      draw();
    });
    await ctx.clicked(btn);
    return ans;
  },

  error: (a, t) => a - t.L,
  describe: (t, a, exact) =>
    exact
      ? `Ton gris a exactement la luminosité du modèle (${fmt(t.L)} sur 100), malgré les fonds.`
      : `Le modèle avait une luminosité de ${fmt(t.L, 1)} sur 100, ton gris ${fmt(a, 1)}. Le fond ${t.bgLeft < t.bgRight ? 'sombre fait paraître le modèle plus clair' : 'clair fait paraître le modèle plus sombre'}.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    scene(g, t, a);
    // bande neutre : les deux gris côte à côte, sans l'influence des fonds
    roundRect(g, 200, 900, 600, 84, 16, grayFromL(50));
    roundRect(g, 222, 912, 270, 60, 10, grayFromL(t.L), '#FFFFFF', 3);
    roundRect(g, 508, 912, 270, 60, 10, grayFromL(a), '#FFFFFF', 3);
    text(g, 'Sur un même fond, modèle à gauche, ton gris à droite', 500, 866, { size: 24, color: C.blanc, weight: 400 });
  },
};

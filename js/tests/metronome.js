import { C, line, text, legend } from '../board.js';
import { beep, audioCtx } from '../audio.js';
import { fmt } from './util.js';

function speaker(g, on) {
  g.save();
  g.fillStyle = on ? C.blanc : C.trait;
  g.beginPath();
  g.moveTo(380, 430);
  g.lineTo(440, 430);
  g.lineTo(520, 360);
  g.lineTo(520, 640);
  g.lineTo(440, 570);
  g.lineTo(380, 570);
  g.closePath();
  g.fill();
  g.restore();
  if (on) for (const r of [70, 120]) {
    g.beginPath();
    g.arc(540, 500, r, -0.7, 0.7);
    g.strokeStyle = C.blanc;
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.stroke();
  }
}

export default {
  id: 'metronome',
  name: 'Le métronome',
  family: 'Son',
  tagline: 'Deviner un tempo à l’oreille, en battements par minute',
  brief: 'Écoute les battements, puis estime leur tempo en battements par minute (BPM). Repère : 60 BPM = un battement par seconde, 120 BPM = deux par seconde.',
  tolerance: 13,
  format: (v) => `${fmt(v)} %`,
  labels: { neg: 'trop lent', pos: 'trop rapide', personaNeg: 'Le Flegmatique', personaPos: 'Le Pressé' },

  generate(rng) {
    return { bpm: rng.int(55, 190), beats: 8 };
  },

  play(ctx, t) {
    audioCtx();
    const step = 60 / t.bpm;
    for (let i = 0; i < t.beats; i++) beep({ freq: i === 0 ? 1320 : 990, dur: 0.05, at: 0.15 + i * step, gain: 0.3 });
    // le haut-parleur s'allume pendant l'écoute, sans suivre les battements
    ctx.board.clear();
    speaker(ctx.g, true);
    const total = (0.3 + t.beats * step) * 1000;
    return ctx.wait(total).then(() => {
      ctx.board.clear();
      speaker(ctx.g, false);
    });
  },

  async run(ctx, t) {
    ctx.board.clear();
    speaker(ctx.g, false);
    ctx.hint('Écoute…');
    await ctx.wait(500);
    await this.play(ctx, t);
    ctx.hint('Quel tempo, en battements par minute ?');
    const s = ctx.slider({ min: 40, max: 220, label: 'Tempo en BPM', format: (v) => `${v} BPM` });
    const again = ctx.button('Réécouter', { primary: false });
    ctx.on(again, 'click', () => this.play(ctx, t).catch(() => {}));
    const btn = ctx.button('Valider', { disabled: true });
    s.onFirst(() => (btn.disabled = false));
    await ctx.clicked(btn);
    return s.value;
  },

  error: (a, t) => ((a - t.bpm) / t.bpm) * 100,
  describe: (t, a) => `Le tempo était de ${t.bpm} BPM, tu as dit ${a} BPM.`,

  reveal(ctx, t, a) {
    const g = ctx.g;
    const span = 4000; // 4 secondes affichées
    const X = (ms) => 90 + (ms / span) * 820;
    text(g, `${t.bpm} BPM`, 90, 330, { size: 34, color: C.verite, align: 'left' });
    text(g, `${a} BPM`, 90, 590, { size: 34, color: C.toi, align: 'left' });
    line(g, 90, 420, 910, 420, C.dim, 2);
    line(g, 90, 680, 910, 680, C.dim, 2);
    for (let ms = 0; ms <= span; ms += 60000 / t.bpm) line(g, X(ms), 390, X(ms), 450, C.verite, 6);
    for (let ms = 0; ms <= span; ms += 60000 / a) line(g, X(ms), 650, X(ms), 710, C.toi, 6);
    text(g, '4 secondes', 500, 800, { size: 24, color: C.trait, weight: 400 });
    legend(g, [['Ton tempo', C.toi], ['Vrai tempo', C.verite]]);
  },
};

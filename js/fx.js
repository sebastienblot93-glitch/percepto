// Confettis légers sur un calque plein écran, ignorés si l'utilisateur réduit les animations.
const COLORS = ['#58C6E6', '#F4C247', '#7FD1AE', '#F2675A', '#A98BF5', '#F3F5F8'];
let layer = null;
let parts = [];
let running = false;

function ensureLayer() {
  if (layer) return layer;
  layer = document.createElement('canvas');
  layer.className = 'fx-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    layer.width = innerWidth * dpr;
    layer.height = innerHeight * dpr;
    layer.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  fit();
  addEventListener('resize', fit);
  return layer;
}

function loop() {
  const g = layer.getContext('2d');
  g.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => p.life > 0);
  for (const p of parts) {
    p.vy += 0.22;
    p.vx *= 0.99;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    p.life -= 1;
    g.save();
    g.globalAlpha = Math.min(1, p.life / 40);
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    g.fillStyle = p.c;
    g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    g.restore();
  }
  if (parts.length) requestAnimationFrame(loop);
  else running = false;
}

// Lance une gerbe depuis un élément (ou le centre de l'écran).
export function confetti(from, count = 60) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  ensureLayer();
  const r = from?.getBoundingClientRect?.() ?? { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const v = 5 + Math.random() * 8;
    parts.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 4,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.3,
      c: COLORS[i % COLORS.length],
      life: 90 + Math.random() * 50,
    });
  }
  if (!running) {
    running = true;
    requestAnimationFrame(loop);
  }
}

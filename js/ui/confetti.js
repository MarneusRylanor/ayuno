// Lightweight canvas confetti (~1.5 s). Callers skip it when prefers-reduced-motion is set.
const COLORS = ['#FFB547', '#3DDC97', '#2EC5E8', '#8B7CFF', '#FF5C7A', '#F5F7FF'];

export function launchConfetti(canvas, count = 120) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = (canvas.width = window.innerWidth * dpr);
  const h = (canvas.height = window.innerHeight * dpr);
  const parts = Array.from({ length: count }, () => ({
    x: w / 2 + (Math.random() - 0.5) * w * 0.2,
    y: h * 0.42,
    vx: (Math.random() - 0.5) * 18 * dpr,
    vy: (-Math.random() * 22 - 8) * dpr,
    r: (Math.random() * 5 + 3) * dpr,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.4,
    c: COLORS[Math.floor(Math.random() * COLORS.length)],
    round: Math.random() < 0.35,
  }));
  const t0 = performance.now();
  const DURATION = 1500;
  function frame(t) {
    const k = (t - t0) / DURATION;
    ctx.clearRect(0, 0, w, h);
    if (k >= 1) return;
    ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    for (const p of parts) {
      p.vy += 0.9 * dpr;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.r, -p.r / 2.5, p.r * 2, p.r / 1.25);
      }
      ctx.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

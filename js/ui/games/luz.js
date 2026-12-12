// «Luz Errante»: 60-second game. Guide a spark that absorbs smaller mist and dodges bigger mist.
// Hitting bigger mist only shrinks you a little; you cannot lose. No boss damage (§10.3).
import { LUZ } from '../../core/minigames.js';
import { t } from '../../i18n/index.js';

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function playLuz({ onStop, onFinish, accent = '#FFB547' }) {
  const root = document.createElement('div');
  root.className = 'game-screen';
  root.innerHTML = `
    <canvas class="game-canvas"></canvas>
    <div class="game-hud">
      <div class="game-pill" id="lz-time">60</div>
      <div class="game-pill" id="lz-score">0</div>
      <button class="game-pill stop-chip" id="lz-stop">${t`✋ Detente`}</button>
    </div>
    <div class="game-intro" id="lz-intro">
      <div class="epic" style="font-size:30px">${t`Luz Errante`}</div>
      <p>${t`Arrastra el dedo para guiar tu chispa. Absorbe la niebla más pequeña que tú y esquiva la más grande.`}</p>
      <button class="cta start" id="lz-go">${t`Encender`}</button>
    </div>`;
  document.body.appendChild(root);
  document.body.classList.add('no-scroll');
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W = 0;
  let H = 0;
  const resize = () => {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const player = { x: W / 2, y: H * 0.6, r: 12, tx: W / 2, ty: H * 0.6, hurt: 0 };
  let mist = [];
  let particles = [];
  let score = 0;
  let running = false;
  let ended = false;
  let t0 = 0;
  let last = 0;
  let raf = 0;

  const spawn = () => {
    const edge = Math.floor(Math.random() * 4);
    const r = Math.max(5, player.r * (0.35 + Math.random() * 1.35));
    const speed = 30 + Math.random() * 50;
    const pos = [
      [Math.random() * W, -r],
      [W + r, Math.random() * H],
      [Math.random() * W, H + r],
      [-r, Math.random() * H],
    ][edge];
    const ang = Math.atan2(H / 2 - pos[1], W / 2 - pos[0]) + (Math.random() - 0.5) * 1.2;
    mist.push({ x: pos[0], y: pos[1], r, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, ph: Math.random() * 6 });
  };

  const point = (e) => {
    const p = e.touches?.[0] ?? e;
    player.tx = p.clientX;
    player.ty = p.clientY;
  };
  canvas.addEventListener('pointerdown', point);
  canvas.addEventListener('pointermove', (e) => (e.buttons || e.pointerType === 'touch') && point(e));
  canvas.addEventListener('touchmove', (e) => { e.preventDefault(); point(e); }, { passive: false });

  function burst(x, y, color, n = 10) {
    if (reduceMotion()) return;
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 120;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6, color });
    }
  }

  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    const elapsed = (t - t0) / 1000;
    const left = Math.max(0, LUZ.seconds - elapsed);
    root.querySelector('#lz-time').textContent = Math.ceil(left);
    root.querySelector('#lz-score').textContent = `✦ ${Math.round(score)}`;

    // Update.
    player.x += (player.tx - player.x) * Math.min(1, dt * 7);
    player.y += (player.ty - player.y) * Math.min(1, dt * 7);
    player.hurt = Math.max(0, player.hurt - dt);
    if (Math.random() < dt * (1.6 + elapsed / 25)) spawn();
    for (const m of mist) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.ph += dt * 2;
    }
    mist = mist.filter((m) => {
      if (m.x < -120 || m.x > W + 120 || m.y < -120 || m.y > H + 120) return false;
      const d = Math.hypot(m.x - player.x, m.y - player.y);
      if (d > m.r + player.r) return true;
      if (m.r < player.r) {
        player.r = Math.min(70, Math.sqrt(player.r * player.r + m.r * m.r * 0.6));
        score += Math.round(m.r);
        burst(m.x, m.y, accent, 8);
        return false;
      }
      if (player.hurt <= 0) {
        player.r = Math.max(9, player.r * 0.8);
        player.hurt = 1;
        burst(player.x, player.y, '#8B7CFF', 14);
      }
      return true;
    });
    particles = particles.filter((p) => (p.life -= dt) > 0);
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Draw.
    const bg = ctx.createRadialGradient(W / 2, H * 0.3, 10, W / 2, H / 2, Math.max(W, H));
    bg.addColorStop(0, '#1a1f42');
    bg.addColorStop(1, '#05060c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    for (const m of mist) {
      const bigger = m.r >= player.r;
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 1.3);
      g.addColorStop(0, bigger ? 'rgba(139,124,255,0.75)' : 'rgba(200,210,235,0.7)');
      g.addColorStop(1, 'rgba(139,124,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * (1.25 + Math.sin(m.ph) * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of particles) {
      ctx.globalAlpha = p.life / 0.6;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = player.hurt > 0 && Math.floor(player.hurt * 10) % 2 ? 0.4 : 1;
    const pg = ctx.createRadialGradient(player.x, player.y, 0, player.x, player.y, player.r * 2.4);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(0.35, accent);
    pg.addColorStop(1, 'rgba(255,181,71,0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (left <= 0) return finish();
    if (running) raf = requestAnimationFrame(frame);
  }

  function close() {
    running = false;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    document.body.classList.remove('no-scroll');
    root.remove();
  }

  function finish() {
    if (ended) return;
    ended = true;
    running = false;
    const final = Math.round(score + player.r * 2);
    close();
    onFinish?.(final);
  }

  root.querySelector('#lz-go').addEventListener('click', () => {
    root.querySelector('#lz-intro').remove();
    running = true;
    t0 = performance.now();
    last = t0;
    for (let i = 0; i < 6; i += 1) spawn();
    raf = requestAnimationFrame(frame);
  });
  root.querySelector('#lz-stop').addEventListener('click', () => {
    running = false;
    ended = true;
    close();
    onStop?.();
  });
  // Static first frame behind the intro.
  last = performance.now();
  t0 = last;
  ctx.fillStyle = '#05060c';
  ctx.fillRect(0, 0, W, H);
  return close;
}

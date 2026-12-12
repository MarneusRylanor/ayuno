// Living Tree: canvas layer over the Árbol de la Vela art. The seed/trunk beats like a heart,
// light flows along the roots (and up the trunk into the canopy), and every deed — an hour of
// fasting, a fast completed, a habit, a rest — sends a surge of energy into it.
// Logic: core/tree-life.js. Static frame under prefers-reduced-motion.
import { flowPaths, replayPlan, flowCaption, SURGE } from '../core/tree-life.js';
import { reduceMotion } from './motion.js';

const SEEN_KEY = 'fastheim.tree.seen.v1';
const AMBER = [255, 181, 71];
const GOLD = [255, 222, 150];
const MINT = [61, 220, 151];

function loadSeen() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? 'null') ?? []);
  } catch {
    return new Set();
  }
}
function saveSeen(seen, current) {
  // Keep only ids still inside the deed window, so the list never grows.
  const ids = current.map((d) => d.id).filter((id) => seen.has(id));
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
  } catch {
    /* storage full or blocked: replay again next time, harmless */
  }
}

const sprites = new Map();
function glowSprite([r, g, b]) {
  const key = `${r},${g},${b}`;
  if (sprites.has(key)) return sprites.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const grd = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, `rgba(255,255,240,1)`);
  grd.addColorStop(0.18, `rgba(${r},${g},${b},0.9)`);
  grd.addColorStop(0.5, `rgba(${r},${g},${b},0.25)`);
  grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grd;
  x.fillRect(0, 0, 64, 64);
  sprites.set(key, c);
  return c;
}

// Point on a Bézier curve (any degree) at t.
function bez(pts, t) {
  let p = pts.map((q) => [q[0], q[1]]);
  while (p.length > 1) {
    const n = [];
    for (let i = 0; i < p.length - 1; i++) n.push([p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t]);
    p = n;
  }
  return p[0];
}

// Heartbeat envelope: a strong beat then a softer echo ("lub-dub"), 0..1.
function beat(phase) {
  const k = (x, w) => Math.exp(-((x / w) ** 2));
  return Math.min(1, k(phase - 0.08, 0.06) + 0.55 * k(phase - 0.3, 0.07));
}

// opts: { stage, vitality, fasting, getDeeds: () => deeds[], caption: Element }
export function mountTreeLife(wrap, opts) {
  if (!wrap || wrap.dataset.treeLife) return null;
  wrap.dataset.treeLife = '1';
  const canvas = document.createElement('canvas');
  canvas.className = 'tree-life';
  canvas.setAttribute('aria-hidden', 'true');
  wrap.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const still = reduceMotion();
  const vit = opts.vitality;
  const paths = flowPaths(opts.stage, vit);
  const seen = loadSeen();
  let W = 0;
  const resize = () => {
    const w = Math.round(wrap.getBoundingClientRect().width) || 240;
    if (w === W) return;
    W = w;
    canvas.width = canvas.height = Math.round(w * Math.min(devicePixelRatio || 1, 2));
    canvas.style.width = canvas.style.height = `${w}px`;
  };
  resize();

  const pulses = [];
  const motes = [];
  const rings = [];
  const queue = [];
  let flash = 0;
  let surgeT = 0;
  let t0 = performance.now();
  let last = t0;
  let spawnAcc = 0;
  let moteAcc = 0;
  let raf = 0;
  let visible = true;
  const period = opts.fasting ? 1.0 : 1.3; // seconds per heartbeat

  const S = () => canvas.width;
  const P = ([x, y]) => [x * S(), y * S()];

  function addPulse(path, { speed = 0.35, size = 1, color = AMBER, surge = 0, then = null } = {}) {
    pulses.push({ path, t: 0, speed, size, color, surge, then });
  }
  function crownAfter(surge) {
    if (!paths.crowns.length) return null;
    return () => {
      const list = surge ? paths.crowns : [paths.crowns[Math.floor(Math.random() * paths.crowns.length)]];
      for (const c of list) addPulse(c, { speed: surge ? 0.6 : 0.3, size: surge ? 1.2 : 0.8, color: MINT, surge, then: surge ? () => burst(c[c.length - 1], 4, MINT) : null });
    };
  }
  function burst(pt, n, color) {
    for (let i = 0; i < n; i++) motes.push({ x: pt[0], y: pt[1], vx: (Math.random() - 0.5) * 0.04, vy: -0.03 - Math.random() * 0.05, life: 1, decay: 0.5 + Math.random() * 0.4, size: 0.5 + Math.random() * 0.6, color });
  }
  function surge(strength) {
    for (const r of paths.roots) addPulse(r, { speed: 0.9 + strength * 0.4, size: 0.75 + 0.45 * strength, color: GOLD, surge: strength, then: crownAfter(strength) });
    flash = Math.max(flash, 0.25 * strength); // the seed answers right away, then again when the light arrives
    wrap.classList.remove('tree-surge');
    void wrap.offsetWidth;
    wrap.classList.add('tree-surge');
    clearTimeout(surgeT);
    surgeT = setTimeout(() => wrap.classList.remove('tree-surge'), 1700);
  }
  function arrive(p) {
    if (p.surge) {
      flash = Math.min(1.4, flash + p.surge * 0.35);
      if (!rings.some((r) => r.age < 0.15)) rings.push({ age: 0, strength: p.surge });
      burst(paths.base, 2, GOLD);
    } else flash = Math.min(1, flash + 0.08);
    p.then?.();
  }

  function play(list) {
    if (!list.length) return;
    list.forEach((d) => seen.add(d.id));
    saveSeen(seen, opts.getDeeds());
    if (opts.caption) {
      opts.caption.textContent = flowCaption(list);
      opts.caption.classList.remove('show');
      void opts.caption.offsetWidth;
      opts.caption.classList.add('show');
    }
    if (still) return;
    list.forEach((d, i) => queue.push({ at: 600 + i * 1100, strength: SURGE[d.kind] ?? 0.4 }));
  }

  function draw(now) {
    const s = S();
    const time = (now - t0) / 1000;
    const ph = (time % period) / period;
    const b = still ? 0.4 : beat(ph);
    ctx.clearRect(0, 0, s, s);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    // Veins: roots (amber) and sap lines up the trunk (mint), breathing with the heart.
    const vein = 0.12 + 0.2 * vit + (0.08 + 0.1 * vit) * b + flash * 0.15;
    ctx.lineWidth = s * 0.0045;
    for (const r of paths.roots) {
      const [a, m, z] = r.map(P);
      ctx.strokeStyle = `rgba(${AMBER},${vein})`;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo(m[0], m[1], z[0], z[1]);
      ctx.stroke();
    }
    ctx.lineWidth = s * 0.0035;
    for (const c of paths.crowns) {
      const [a, m1, m2, z] = c.map(P);
      ctx.strokeStyle = `rgba(${MINT},${vein * 0.6})`;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.bezierCurveTo(m1[0], m1[1], m2[0], m2[1], z[0], z[1]);
      ctx.stroke();
    }

    // Heart of the Tree (the seed, or where the roots meet).
    const [hx, hy] = P(paths.base);
    const hr = s * (0.075 + 0.05 * vit) * (1 + 0.4 * b + 0.5 * flash);
    ctx.globalAlpha = Math.min(1, 0.35 + 0.35 * vit + 0.35 * b + 0.5 * flash);
    ctx.drawImage(glowSprite(AMBER), hx - hr, hy - hr, hr * 2, hr * 2);
    if (paths.crown) {
      const [cx, cy] = P(paths.crown);
      const cr = s * (0.05 + 0.12 * vit) * (1 + 0.15 * b + 0.4 * flash);
      ctx.globalAlpha = Math.min(0.8, 0.12 + 0.25 * vit + 0.15 * b + 0.4 * flash);
      ctx.drawImage(glowSprite(MINT), cx - cr, cy - cr, cr * 2, cr * 2);
    }

    // Rings from a surge.
    for (const r of rings) {
      ctx.globalAlpha = Math.max(0, (1 - r.age) * 0.6 * r.strength);
      ctx.strokeStyle = `rgb(${GOLD})`;
      ctx.lineWidth = s * 0.006 * (1 - r.age);
      ctx.beginPath();
      ctx.ellipse(hx, hy, s * 0.04 + r.age * s * 0.3, (s * 0.04 + r.age * s * 0.3) * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Pulses of light with a short trail.
    for (const p of pulses) {
      const spr = glowSprite(p.color);
      for (let k = 0; k < 5; k++) {
        const tt = p.t - k * 0.025;
        if (tt < 0) break;
        const [x, y] = P(bez(p.path, Math.min(1, tt)));
        const r = s * 0.022 * p.size * (1 - k * 0.17);
        ctx.globalAlpha = (1 - k * 0.2) * (p.surge ? 1 : 0.55 + 0.4 * vit);
        ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
      }
    }

    // Motes drifting upward.
    for (const m of motes) {
      const r = s * 0.014 * m.size;
      ctx.globalAlpha = Math.max(0, m.life) * 0.9;
      ctx.drawImage(glowSprite(m.color), m.x * s - r, m.y * s - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function step(now) {
    raf = 0;
    if (!canvas.isConnected) return stop();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    resize();

    // Ambient flow: more constancy, more light moving through the roots.
    spawnAcc += dt * (0.6 + 2.2 * vit + (opts.fasting ? 0.8 : 0));
    while (spawnAcc >= 1) {
      spawnAcc -= 1;
      const r = paths.roots[Math.floor(Math.random() * paths.roots.length)];
      addPulse(r, { speed: 0.25 + Math.random() * 0.2, size: 0.6 + vit * 0.5, then: Math.random() < 0.6 ? crownAfter(0) : null });
    }
    moteAcc += dt * (0.5 + 1.6 * vit);
    while (moteAcc >= 1) {
      moteAcc -= 1;
      const src = paths.crown && Math.random() < 0.5 ? paths.crown : paths.base;
      const spread = paths.crown && src === paths.crown ? 0.12 : 0.05;
      burst([src[0] + (Math.random() - 0.5) * spread * 2, src[1] + (Math.random() - 0.5) * spread], 1, Math.random() < 0.7 ? AMBER : MINT);
    }

    for (const q of queue) q.at -= dt * 1000;
    while (queue.length && queue[0].at <= 0) surge(queue.shift().strength);

    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.t += dt * p.speed * (1 + 0.6 * p.t); // accelerate as it nears the heart
      if (p.t >= 1) {
        pulses.splice(i, 1);
        arrive(p);
      }
    }
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life -= m.decay * dt;
      if (m.life <= 0) motes.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].age += dt * 1.1;
      if (rings[i].age >= 1) rings.splice(i, 1);
    }
    flash = Math.max(0, flash - dt * 1.2);

    draw(now);
    if (visible) raf = requestAnimationFrame(step);
  }

  function start() {
    if (still || raf || !visible) return;
    last = performance.now();
    raf = requestAnimationFrame(step);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearInterval(poll);
    io?.disconnect();
    document.removeEventListener('visibilitychange', onVis);
  }
  const onVis = () => {
    visible = !document.hidden && inView;
    if (visible) start();
  };
  let inView = true;
  const io =
    'IntersectionObserver' in window
      ? new IntersectionObserver(([e]) => {
          inView = e.isIntersecting;
          onVis();
        })
      : null;
  io?.observe(wrap);
  document.addEventListener('visibilitychange', onVis);

  // Touch the Tree: a small surge of its own.
  wrap.addEventListener('click', () => {
    if (!still) surge(SURGE.touch);
  });

  // New deeds while the screen is open (an hour of the fast passes, for example).
  const poll = setInterval(() => {
    if (!canvas.isConnected) return stop();
    play(replayPlan(opts.getDeeds(), seen));
  }, 30_000);

  if (still) draw(performance.now());
  else start();
  play(replayPlan(opts.getDeeds(), seen));
  return { surge, stop };
}

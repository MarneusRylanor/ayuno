import { locale } from '../i18n/index.js';
// Motion layer: screen transitions, staggered entrances, count-ups, press feedback,
// sparks and screen shake. Everything is a no-op under prefers-reduced-motion.

export const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const TAB_ORDER = ['timer', 'realm', 'progress', 'guide', 'me'];

// Swap the screen. dir: 1 = forward (to the right tab), -1 = back, 0 = same screen re-render.
// Uses the View Transitions API when available; falls back to a CSS entrance.
export function swapView(root, update, dir) {
  if (!dir || reduceMotion()) {
    update();
    return Promise.resolve();
  }
  const html = document.documentElement;
  html.dataset.vtDir = dir > 0 ? 'fwd' : 'back';
  if (document.startViewTransition) {
    const vt = document.startViewTransition(() => {
      update();
      stagger(root);
    });
    vt.finished.finally(() => delete html.dataset.vtDir);
    return vt.updateCallbackDone.catch(() => {});
  }
  update();
  root.classList.remove('enter-fwd', 'enter-back');
  void root.offsetWidth;
  root.classList.add(dir > 0 ? 'enter-fwd' : 'enter-back');
  stagger(root);
  setTimeout(() => {
    root.classList.remove('enter-fwd', 'enter-back');
    delete html.dataset.vtDir;
  }, 600);
  return Promise.resolve();
}

// Cascade the direct blocks of a view in, top to bottom.
export function stagger(root, selector = '.view > *') {
  if (reduceMotion()) return;
  const items = [...root.querySelectorAll(selector)];
  items.forEach((el, i) => {
    el.style.setProperty('--i', Math.min(i, 10));
    el.classList.add('rise');
    el.addEventListener('animationend', () => el.classList.remove('rise'), { once: true });
  });
}

// Animate numbers marked with data-count="1234" (es-MX formatting).
export function countUp(root, duration = 900) {
  const els = root.querySelectorAll('[data-count]');
  els.forEach((el) => {
    const to = Number(el.dataset.count);
    if (!Number.isFinite(to)) return;
    const fmt = (n) => Math.round(n).toLocaleString(locale());
    if (reduceMotion() || to === 0) {
      el.textContent = fmt(to);
      return;
    }
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / duration);
      el.textContent = fmt(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = fmt(0);
    requestAnimationFrame(step);
  });
}

// Sliding pill behind the active tab.
export function moveTabPill(bar) {
  const active = bar.querySelector('.tab.active');
  let pill = bar.querySelector('.tab-pill');
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'tab-pill';
    pill.setAttribute('aria-hidden', 'true');
    bar.prepend(pill);
  }
  if (!active) return;
  const b = bar.getBoundingClientRect();
  const r = active.getBoundingClientRect();
  pill.style.width = `${r.width}px`;
  pill.style.transform = `translateX(${r.left - b.left - 6}px)`;
  if (!pill.dataset.ready) requestAnimationFrame(() => (pill.dataset.ready = '1'));
  active.classList.remove('bump');
  void active.offsetWidth;
  if (!reduceMotion()) active.classList.add('bump');
}

// Spark burst from an element (start of a fast, rest, oath…).
export function sparks(el, { count = 18, colors = ['#FFB547', '#FFE2A8', '#3DDC97', '#8B7CFF'] } = {}) {
  if (!el || reduceMotion()) return;
  const r = el.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'spark-layer';
  layer.style.left = `${r.left + r.width / 2}px`;
  layer.style.top = `${r.top + r.height / 2}px`;
  for (let i = 0; i < count; i++) {
    const s = document.createElement('i');
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const d = 60 + Math.random() * 90;
    s.style.setProperty('--x', `${Math.cos(a) * d}px`);
    s.style.setProperty('--y', `${Math.sin(a) * d}px`);
    s.style.background = colors[i % colors.length];
    s.style.animationDelay = `${Math.random() * 80}ms`;
    layer.appendChild(s);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 1100);
}

// Short impact: shake + flash (boss hit).
export function impact(el, { delay = 0 } = {}) {
  if (!el || reduceMotion()) return;
  setTimeout(() => {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    const f = document.createElement('div');
    f.className = 'flash';
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 450);
  }, delay);
}

// Press feedback: a soft glow ripple where the finger lands.
export function installPressFeedback(root = document) {
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (reduceMotion()) return;
      const t = e.target.closest('.cta, .btn, .card[id], button.card, .habit, .class-opt, .opt, .game-card');
      if (!t || t.disabled) return;
      const r = t.getBoundingClientRect();
      const dot = document.createElement('span');
      dot.className = 'ripple';
      dot.style.left = `${e.clientX - r.left}px`;
      dot.style.top = `${e.clientY - r.top}px`;
      if (getComputedStyle(t).position === 'static') t.style.position = 'relative';
      t.style.overflow = 'hidden';
      t.appendChild(dot);
      setTimeout(() => dot.remove(), 650);
    },
    { passive: true },
  );
}

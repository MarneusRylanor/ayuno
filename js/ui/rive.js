// Rive integration points for animated characters (4 classes + the Order's knight) and the Tree.
// Contract: docs/rive/README.md. Until a .riv is listed in docs/rive/manifest.json,
// containers keep their fallback art (emoji or PNG) and nothing is downloaded.
//
// Markup: <div class="rive-slot" data-rive="knight">fallback</div>
//         <div class="rive-slot" data-rive="arbol" data-rive-etapa="2">fallback</div>
// Events: riveFire('knight', 'victory'), riveSet('brasas', 'fasting', true)

import { reduceMotion } from './motion.js';

const RUNTIME = 'vendor/rive/rive.js';
const WASM = 'vendor/rive/rive.wasm';
let manifestP = null;
let runtimeP = null;
const live = new Map(); // key -> Set of { rive, inputs }

export function loadManifest() {
  manifestP ??= fetch('rive/manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  return manifestP;
}

function loadRuntime() {
  runtimeP ??= new Promise((resolve, reject) => {
    if (window.rive) return resolve(window.rive);
    const s = document.createElement('script');
    s.src = RUNTIME;
    s.onload = () => {
      window.rive.RuntimeLoader.setWasmUrl(WASM);
      resolve(window.rive);
    };
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return runtimeP;
}

// Replace fallback art with Rive canvases inside root, where an asset exists.
export async function hydrateRive(root) {
  const slots = [...root.querySelectorAll('[data-rive]:not([data-rive-live])')];
  if (!slots.length) return;
  const manifest = await loadManifest();
  const todo = slots.filter((el) => manifest[el.dataset.rive]?.src);
  if (!todo.length) return;
  let rive;
  try {
    rive = await loadRuntime();
  } catch {
    return; // keep fallback art
  }
  for (const el of todo) {
    const key = el.dataset.rive;
    const spec = manifest[key];
    const canvas = document.createElement('canvas');
    const size = el.getBoundingClientRect();
    const w = Math.max(1, Math.round(size.width || Number(el.dataset.size) || 120));
    const h = Math.max(1, Math.round(size.height || w));
    canvas.width = w * devicePixelRatio;
    canvas.height = h * devicePixelRatio;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.className = 'rive-canvas';
    const entry = { rive: null, inputs: {} };
    entry.rive = new rive.Rive({
      src: spec.src,
      canvas,
      artboard: spec.artboard,
      stateMachines: spec.stateMachine ?? /* i18n-ignore */ 'Main',
      autoplay: !reduceMotion(),
      onLoad: () => {
        entry.rive.resizeDrawingSurfaceToCanvas();
        for (const i of entry.rive.stateMachineInputs(spec.stateMachine ?? /* i18n-ignore */ 'Main') ?? []) entry.inputs[i.name] = i;
        if (el.dataset.riveFasting !== undefined) riveSetOn(entry, 'fasting', el.dataset.riveFasting === 'true');
        if (el.dataset.riveEtapa !== undefined) riveSetOn(entry, 'etapa', Number(el.dataset.riveEtapa));
        el.dataset.riveLive = '1';
        el.replaceChildren(canvas);
        watchVisibility(entry, canvas);
      },
      onLoadError: () => {},
    });
    if (!live.has(key)) live.set(key, new Set());
    live.get(key).add(entry);
  }
}

// Battery: an animation runs only while its canvas is on screen and the page is visible.
let observer = null;
const watched = new WeakMap();
function resume(entry) {
  if (reduceMotion() || !entry.rive) return;
  if (entry.onScreen !== false && !document.hidden) entry.rive.play?.();
  else entry.rive.pause?.();
}
function watchVisibility(entry, canvas) {
  if (typeof IntersectionObserver === 'undefined') return;
  observer ??= new IntersectionObserver((items) => {
    for (const it of items) {
      const e = watched.get(it.target);
      if (!e) continue;
      e.onScreen = it.isIntersecting;
      resume(e);
    }
  });
  watched.set(canvas, entry);
  observer.observe(canvas);
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    for (const set of live.values()) for (const e of set) resume(e);
  });
}

function riveSetOn(entry, name, value) {
  const i = entry.inputs[name];
  if (i) i.value = value;
}

// Fire a trigger input (hit, victory, oath, cheer) on every live instance of key.
export function riveFire(key, name) {
  for (const e of live.get(key) ?? []) e.inputs[name]?.fire?.();
}

export function riveSet(key, name, value) {
  for (const e of live.get(key) ?? []) riveSetOn(e, name, value);
}

// Drop instances whose canvas left the page (after re-render or sheet close).
export function pruneRive() {
  for (const [key, set] of live) {
    for (const e of set) {
      if (!e.rive?.canvas?.isConnected) {
        if (e.rive?.canvas) observer?.unobserve(e.rive.canvas);
        e.rive?.cleanup?.();
        set.delete(e);
      }
    }
    if (!set.size) live.delete(key);
  }
}

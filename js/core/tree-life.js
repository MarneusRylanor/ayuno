// Living Tree: pure logic behind the animated Árbol de la Vela (docs/js/ui/tree-life.js).
// Vitality comes from constancy (day streak, week streak, today's hours and habits), never
// from long fasts. "Deeds" are the things that send a surge of energy into the Tree.
import { HOUR, dayKey } from './time.js';
import { CAP_HOURS, EXCLUDED_FROM_HOURS } from './game.js';
import { t } from '../i18n/index.js';

// Where energy gathers in each stage's art (fractions of the square image).
// base: where roots meet; crown: top of the sap flow (null for the seed); spread: root reach.
export const TREE_ANCHORS = [
  { base: [0.49, 0.75], crown: null, spread: 0.17, canopy: 0 },
  { base: [0.49, 0.74], crown: [0.5, 0.62], spread: 0.2, canopy: 0.04 },
  { base: [0.49, 0.8], crown: [0.49, 0.5], spread: 0.26, canopy: 0.11 },
  { base: [0.48, 0.8], crown: [0.48, 0.4], spread: 0.29, canopy: 0.19 },
  { base: [0.48, 0.8], crown: [0.47, 0.33], spread: 0.32, canopy: 0.25 },
];

export const DEED_WINDOW = 36 * HOUR;
export const MAX_REPLAY = 5;

const clamp01 = (x) => Math.max(0, Math.min(1, x));

// 0.15 (always breathing) .. 1 (fully alive). Each input saturates, so no single long fast maxes it.
export function vitality({ dayStreak = 0, weekStreak = 0, todayHours = 0, habitsToday = 0 } = {}) {
  const v =
    0.15 +
    0.4 * clamp01(dayStreak / 14) +
    0.2 * clamp01(todayHours / CAP_HOURS) +
    0.15 * clamp01(habitsToday / 6) +
    0.1 * clamp01(weekStreak / 8);
  return Math.round(clamp01(v) * 100) / 100;
}

// Hours that send energy during one fast: every hour up to 16, then every 2 h; none from 48 h.
export function energyHours(elapsedH) {
  const out = [];
  for (let h = 1; h <= Math.min(Math.floor(elapsedH), EXCLUDED_FROM_HOURS - 1); h++) {
    if (h <= CAP_HOURS || h % 2 === 0) out.push(h);
  }
  return out;
}

// Deeds in the last DEED_WINDOW, oldest first. ids are stable so the UI can remember what it showed.
export function deeds(state, now = Date.now()) {
  const from = now - DEED_WINDOW;
  const out = [];
  for (const f of state.fasts ?? []) {
    if (f.end < from || f.end > now) continue;
    const h = (f.end - f.start) / HOUR;
    if (h >= EXCLUDED_FROM_HOURS) continue;
    const done = h >= f.targetHours;
    out.push({ id: `fast:${f.id}`, kind: done ? 'fastDone' : 'fastEnd', at: f.end, hours: Math.floor(h) });
  }
  const a = state.active;
  if (a && a.start <= now) {
    for (const h of energyHours((now - a.start) / HOUR)) {
      const at = a.start + h * HOUR;
      if (at >= from) out.push({ id: `hour:${a.start}:${h}`, kind: 'hour', at, hours: h });
    }
  }
  const g = state.game;
  if (g) {
    for (const day of [dayKey(now), dayKey(now - 24 * HOUR)]) {
      for (const hid of g.habits?.[day] ?? []) out.push({ id: `habit:${day}:${hid}`, kind: 'habit', at: day === dayKey(now) ? now : now - 24 * HOUR });
    }
    for (const t of g.blessings ?? []) if (t >= from && t <= now) out.push({ id: `rest:${t}`, kind: 'rest', at: t });
  }
  return out.sort((x, y) => x.at - y.at);
}

export const SURGE = { hour: 0.45, habit: 0.4, rest: 0.6, fastEnd: 0.7, fastDone: 1, touch: 0.3 };

// What to replay: unseen deeds, merged into at most MAX_REPLAY surges (strongest kept, in order).
export function replayPlan(list, seen) {
  const fresh = list.filter((d) => !seen.has(d.id));
  if (fresh.length <= MAX_REPLAY) return fresh;
  const keep = new Set(
    fresh
      .map((d, i) => ({ i, s: SURGE[d.kind] ?? 0.4 }))
      .sort((a, b) => b.s - a.s || b.i - a.i)
      .slice(0, MAX_REPLAY)
      .map((x) => x.i),
  );
  return fresh.filter((_, i) => keep.has(i));
}

// One short Spanish line for what just flowed into the Tree.
export function flowCaption(list) {
  if (!list.length) return '';
  const n = (k) => list.filter((d) => d.kind === k).length;
  const hours = n('hour');
  const parts = [];
  if (n('fastDone')) parts.push(n('fastDone') === 1 ? t('ayuno cumplido') : t`${n('fastDone')} ayunos cumplidos`);
  if (n('fastEnd')) parts.push(n('fastEnd') === 1 ? t('ayuno registrado') : t`${n('fastEnd')} ayunos registrados`);
  if (hours) parts.push(hours === 1 ? t('1 hora de ayuno') : t`${hours} horas de ayuno`);
  if (n('habit')) parts.push(n('habit') === 1 ? t('1 hábito') : t`${n('habit')} hábitos`);
  if (n('rest')) parts.push(t('descanso en el Árbol'));
  return t`La savia fluye: ${parts.join(' · ')}`;
}

// Deterministic PRNG so the roots keep their shape between renders.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

// Paths (lists of [x, y] in 0..1) along which energy flows toward the base, then up to the crown.
// More vitality → more roots and more branches in the canopy.
export function flowPaths(stageIdx, vit, seed = 7) {
  const A = TREE_ANCHORS[Math.max(0, Math.min(TREE_ANCHORS.length - 1, stageIdx))];
  const r = rng(seed + stageIdx * 101);
  const [bx, by] = A.base;
  const roots = [];
  const nRoots = 4 + Math.round(clamp01(vit) * 6);
  for (let i = 0; i < nRoots; i++) {
    // Spread roots across the mound, mostly sideways and slightly down.
    const side = i % 2 ? 1 : -1;
    const ang = (0.05 + r() * 0.75) * (Math.PI / 2);
    const len = A.spread * (0.55 + r() * 0.45);
    const tip = [bx + side * Math.cos(ang) * len, by + 0.02 + Math.sin(ang) * len * 0.32];
    const mid = [(bx + tip[0]) / 2 + (r() - 0.5) * 0.04, (by + tip[1]) / 2 + 0.01 + r() * 0.02];
    roots.push([tip, mid, [bx, by]]); // tip → base (direction of flow)
  }
  const crowns = [];
  if (A.crown) {
    const [cx, cy] = A.crown;
    const nBranches = A.canopy ? 2 + Math.round(clamp01(vit) * 4) : 1;
    for (let i = 0; i < nBranches; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * Math.PI * 0.9;
      const d = A.canopy * (0.5 + r() * 0.5);
      const end = [cx + Math.cos(a) * d * 1.2, cy + Math.sin(a) * d * 0.8];
      const mid = [bx + (r() - 0.5) * 0.015, by - (by - cy) * 0.55];
      crowns.push([[bx, by], mid, [cx + (end[0] - cx) * 0.3, cy + (end[1] - cy) * 0.3], end]);
    }
  }
  return { base: [bx, by], crown: A.crown, roots, crowns };
}

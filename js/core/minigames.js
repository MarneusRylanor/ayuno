// Minigame rules (Fasting/mundo-fantasia-ayuno.md §10.3):
// - They never replace fasting: no boss damage, only personal records and cosmetics.
// - Daily play limit. Losing costs nothing. The stop button stays visible.
import { dayKey } from './time.js';

export const LUZ = { id: 'luz', name: 'Luz Errante', seconds: 60, perDay: 3, onlyWhileFasting: true };

export function emptyMinigames() {
  return { luz: { plays: {}, best: 0, leaves: 0 } };
}

export function normalizeMinigames(raw) {
  const base = emptyMinigames();
  const l = raw?.luz;
  if (l && typeof l === 'object') {
    base.luz.best = Number.isFinite(l.best) ? l.best : 0;
    base.luz.leaves = Number.isFinite(l.leaves) ? l.leaves : 0;
    if (l.plays && typeof l.plays === 'object') {
      for (const [k, v] of Object.entries(l.plays)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(v)) base.luz.plays[k] = v;
    }
  }
  return base;
}

export function playsLeft(mg, now = Date.now()) {
  return Math.max(0, LUZ.perDay - (mg.luz.plays[dayKey(now)] ?? 0));
}

export function canPlayLuz(mg, fasting, now = Date.now()) {
  if (LUZ.onlyWhileFasting && !fasting) return { ok: false, reason: 'Luz Errante se juega durante el ayuno.' };
  if (playsLeft(mg, now) <= 0) return { ok: false, reason: 'Ya jugaste tus 3 partidas de hoy. Vuelve mañana.' };
  return { ok: true };
}

// Leaves (cosmetic) earned for a score: 1 per 100 points, max 3 per game.
export function leavesFor(score) {
  return Math.min(3, Math.floor(Math.max(0, score) / 100));
}

export function recordLuz(mg, score, now = Date.now()) {
  const k = dayKey(now);
  const s = Math.max(0, Math.round(score));
  const leaves = leavesFor(s);
  return {
    mg: {
      ...mg,
      luz: { plays: { ...mg.luz.plays, [k]: (mg.luz.plays[k] ?? 0) + 1 }, best: Math.max(mg.luz.best, s), leaves: mg.luz.leaves + leaves },
    },
    leaves,
    record: s > mg.luz.best,
  };
}

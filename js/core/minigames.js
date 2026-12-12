// Minigame rules (Fasting/mundo-fantasia-ayuno.md §10.3):
// - They never replace fasting: no boss damage, only personal records and cosmetics.
// - Daily play limit. Losing costs nothing. The stop button stays visible.
import { dayKey } from './time.js';

export const LUZ = { id: 'luz', name: 'Luz Errante', seconds: 60, perDay: 3, onlyWhileFasting: true };

export const FORJA = { id: 'forja', name: 'Forja de Runas', size: 4, onlyInEatingWindow: true };
export const RUNES = ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ', 'ᚺ', 'ᚾ', 'ᛁ', 'ᛃ'];
export const RUNE_NAMES = ['Chispa', 'Brasa', 'Llama', 'Alba', 'Roble', 'Cuervo', 'Sierpe', 'Campana', 'Niebla', 'Vela', 'Corona', 'Ancestral'];

export function emptyMinigames() {
  return { luz: { plays: {}, best: 0, leaves: 0 }, forja: { bestTier: 0, bestScore: 0 } };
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
  const f = raw?.forja;
  if (f && typeof f === 'object') {
    base.forja.bestTier = Number.isFinite(f.bestTier) ? f.bestTier : 0;
    base.forja.bestScore = Number.isFinite(f.bestScore) ? f.bestScore : 0;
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

// ---------- Forja de Runas: 4×4 merge board (pure) ----------
// Board: array of 16 tiers (0 = empty, 1 = first rune). Two equal runes merge into the next tier.

export function canPlayForja(fasting) {
  return fasting ? { ok: false, reason: 'La Forja se enciende en tu ventana de comida.' } : { ok: true };
}

export function newBoard(rng = Math.random, extra = 0) {
  let b = Array(16).fill(0);
  for (let i = 0; i < 2 + Math.min(extra, 4); i += 1) b = addRandom(b, rng);
  return b;
}

export function addRandom(board, rng = Math.random) {
  const empty = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (!empty.length) return board;
  const b = board.slice();
  b[empty[Math.floor(rng() * empty.length)]] = rng() < 0.9 ? 1 : 2;
  return b;
}

function slideLine(line) {
  const vals = line.filter(Boolean);
  const out = [];
  let gained = 0;
  for (let i = 0; i < vals.length; i += 1) {
    if (vals[i] === vals[i + 1] && vals[i] < RUNES.length) {
      out.push(vals[i] + 1);
      gained += 2 ** (vals[i] + 1);
      i += 1;
    } else out.push(vals[i]);
  }
  while (out.length < 4) out.push(0);
  return { line: out, gained };
}

// dir: 'left' | 'right' | 'up' | 'down'. Returns { board, gained, moved }.
export function move(board, dir) {
  const b = Array(16).fill(0);
  let gained = 0;
  for (let k = 0; k < 4; k += 1) {
    const idx = [0, 1, 2, 3].map((j) => {
      if (dir === 'left') return k * 4 + j;
      if (dir === 'right') return k * 4 + (3 - j);
      if (dir === 'up') return j * 4 + k;
      return (3 - j) * 4 + k;
    });
    const r = slideLine(idx.map((i) => board[i]));
    gained += r.gained;
    idx.forEach((i, j) => (b[i] = r.line[j]));
  }
  return { board: b, gained, moved: b.some((v, i) => v !== board[i]) };
}

export function isStuck(board) {
  return ['left', 'right', 'up', 'down'].every((d) => !move(board, d).moved);
}

export function recordForja(mg, tier, score) {
  return { ...mg, forja: { bestTier: Math.max(mg.forja.bestTier, tier), bestScore: Math.max(mg.forja.bestScore, score) } };
}

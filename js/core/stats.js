import { HOUR, dayKey, hoursBetween } from './time.js';
import { t } from '../i18n/index.js';

// A fast record: { id, start, end, targetHours, protocolId, note? }
export function fastHours(fast) {
  return hoursBetween(fast.start, fast.end);
}

export function isCompleted(fast) {
  return fastHours(fast) >= fast.targetHours;
}

// Days (local) on which at least one completed fast ended.
function completedDays(fasts) {
  return new Set(fasts.filter(isCompleted).map((f) => dayKey(f.end)));
}

function prevDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1, 12).getTime());
}

// Current streak: consecutive days with a completed fast, ending today or yesterday.
export function currentStreak(fasts, nowMs = Date.now()) {
  const days = completedDays(fasts);
  let key = dayKey(nowMs);
  if (!days.has(key)) key = prevDayKey(key);
  let n = 0;
  while (days.has(key)) {
    n += 1;
    key = prevDayKey(key);
  }
  return n;
}

export function bestStreak(fasts) {
  const days = [...completedDays(fasts)].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const k of days) {
    run = prev && prevDayKey(k) === prev ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

export function totals(fasts) {
  const hours = fasts.reduce((acc, f) => acc + fastHours(f), 0);
  const completed = fasts.filter(isCompleted).length;
  const longest = fasts.reduce((acc, f) => Math.max(acc, fastHours(f)), 0);
  const average = fasts.length ? hours / fasts.length : 0;
  return { count: fasts.length, completed, hours, longest, average };
}

// Hours fasted per day for the last `days` days (by end day), oldest first.
export function lastDays(fasts, days = 7, nowMs = Date.now()) {
  const out = [];
  const today = new Date(nowMs);
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i, 12);
    const key = dayKey(d.getTime());
    const dayFasts = fasts.filter((f) => dayKey(f.end) === key);
    out.push({
      key,
      date: d.getTime(),
      hours: dayFasts.reduce((acc, f) => acc + fastHours(f), 0),
      completed: dayFasts.some(isCompleted),
    });
  }
  return out;
}

export const BADGES = [
  { id: 'first', icon: '🌱', title: t('Primer paso'), text: t('Completa tu primer ayuno.'), test: (s) => s.completed >= 1 },
  { id: 'streak3', icon: '🔥', title: t('Constancia'), text: t('Racha de 3 días.'), test: (s) => s.best >= 3 },
  { id: 'streak7', icon: '⭐', title: t('Semana completa'), text: t('Racha de 7 días.'), test: (s) => s.best >= 7 },
  { id: 'streak30', icon: '🏆', title: t('Hábito'), text: t('Racha de 30 días.'), test: (s) => s.best >= 30 },
  { id: 'ten', icon: '🎯', title: t('Diez de diez'), text: t('Completa 10 ayunos.'), test: (s) => s.completed >= 10 },
  { id: 'h100', icon: '⏳', title: t('100 horas'), text: t('Suma 100 horas de ayuno.'), test: (s) => s.hours >= 100 },
  { id: 'h500', icon: '🌙', title: t('500 horas'), text: t('Suma 500 horas de ayuno.'), test: (s) => s.hours >= 500 },
  { id: 'log', icon: '⚖️', title: t('Registro'), text: t('Registra tu peso 7 veces.'), test: (s) => s.weights >= 7 },
];

export function earnedBadges(fasts, weights = [], nowMs = Date.now()) {
  const t = totals(fasts);
  const s = { ...t, best: bestStreak(fasts), current: currentStreak(fasts, nowMs), weights: weights.length };
  return BADGES.map((b) => ({ ...b, earned: b.test(s) }));
}

export function progress(startMs, targetHours, nowMs = Date.now()) {
  const elapsed = Math.max(0, nowMs - startMs);
  const target = targetHours * HOUR;
  return {
    elapsedMs: elapsed,
    remainingMs: Math.max(0, target - elapsed),
    ratio: target > 0 ? elapsed / target : 0,
    done: elapsed >= target,
  };
}

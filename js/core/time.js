import { t, locale } from '../i18n/index.js';
export const HOUR = 3600 * 1000;

export function hoursBetween(startMs, endMs) {
  return Math.max(0, (endMs - startMs) / HOUR);
}

export function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatHoursShort(hours) {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 60) return t`${h + 1} h`;
  return m ? t`${h} h ${m} min` : t`${h} h`;
}

const timeFmt = new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short' });

export function formatClock(ms) {
  return timeFmt.format(new Date(ms));
}

export function formatDay(ms) {
  return dayFmt.format(new Date(ms));
}

// Local calendar day key, e.g. "2026-12-11".
export function dayKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Value for <input type="datetime-local"> in local time.
export function toLocalInputValue(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInputValue(value) {
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

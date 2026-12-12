// When a fast gets hard: pure timing logic for the "hora difícil" card and nudges.
//
// Source: Fasting/cuando-flaquea-la-voluntad.md and its fichas. What the timing rests on:
// - Evening window 18:00–21:00 (local time): hunger has an internal daily rhythm that peaks around
//   8 PM whatever the meal schedule (Scheer 2013, MEDIDO), and dietary lapses in a weight-loss
//   programme were most frequent from 6:00 to 8:59 PM, at home and on weekends (Forman 2017, PARCIAL:
//   it was a diet, not fasting).
// - First 14 days: hunger on fast days dropped after two weeks of alternate-day modified fasting
//   (Klempel 2010, PARCIAL); long-term daily-window users describe 3 to 8 weeks (Rathomi 2025, PARCIAL).
// The nudge goes out at the start of the window, before the peak. Fasts of 48 h or more never get a
// nudge: those are medical-supervision territory and the app must not push anyone to keep going.

import { MEDICAL_WARNING_HOURS } from './protocols.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const EVENING_FROM_HOUR = 18;
export const EVENING_TO_HOUR = 21;
export const EARLY_DAYS = 14;
// A fast that started less than this before the evening window gets no nudge that evening:
// the person has just eaten.
export const MIN_LEAD_HOURS = 2;

const atHour = (ms, hour) => {
  const d = new Date(ms);
  d.setHours(hour, 0, 0, 0);
  return d.getTime();
};

const isWeekend = (ms) => [0, 6].includes(new Date(ms).getDay());

// Every hard moment inside a fast, in order. Each one: { id, kind: 'evening', from, to, weekend, early }.
// `firstFastAt`: start of the person's first recorded fast (null if this is the first one).
export function hardMoments({ start, targetHours, firstFastAt = null }) {
  if (!Number.isFinite(start) || !Number.isFinite(targetHours) || targetHours <= 0) return [];
  if (targetHours >= MEDICAL_WARNING_HOURS) return [];
  const end = start + targetHours * HOUR;
  const origin = Number.isFinite(firstFastAt) ? Math.min(firstFastAt, start) : start;
  const out = [];
  // Walk calendar days through noon so daylight-saving shifts cannot skip or repeat a day.
  for (let noon = atHour(start, 12); noon < end + DAY; noon = atHour(noon + DAY, 12)) {
    const from = atHour(noon, EVENING_FROM_HOUR);
    const to = atHour(noon, EVENING_TO_HOUR);
    if (from < start + MIN_LEAD_HOURS * HOUR || from >= end) continue;
    out.push({
      id: `evening-${from}`,
      kind: 'evening',
      from,
      to: Math.min(to, end),
      weekend: isWeekend(from),
      early: from - origin < EARLY_DAYS * DAY,
    });
  }
  return out;
}

// The hard moment happening right now, or null.
export function currentMoment(fast, now = Date.now()) {
  return hardMoments(fast).find((m) => now >= m.from && now < m.to) ?? null;
}

// The moment that should trigger a nudge now: the current one, unless it was already sent.
export function dueNudge(fast, now = Date.now(), lastSentId = null) {
  const m = currentMoment(fast, now);
  return m && m.id !== lastSentId ? m : null;
}

// Start of the next hard moment after `now` (for scheduling a local notification), or null.
export function nextNudgeAt(fast, now = Date.now()) {
  return hardMoments(fast).find((m) => m.from > now)?.from ?? null;
}

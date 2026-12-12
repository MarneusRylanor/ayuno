// Share cards (phase 0 of the social design, Fasting/red-social-ayuno.md §4.7–4.8).
// Generated on the phone, no server. Hard rules:
// - Never weight, measurements, or hours above 16.
// - Nothing about fasts of 48 h or more.
// - No health claims: captions are picked from this list or written by the person.
// - Always the app name and an invite link.

import * as G from './game.js';
import { isCompleted } from './stats.js';
import { dayKey } from './time.js';

export const APP_NAME = 'Ayuno · Tierras de la Vela';
export const INVITE_URL = 'marneusrylanor.github.io/ayuno';

export const CAPTIONS = [
  'Una hora a la vez.',
  'La Vela sigue encendida.',
  'Otro jefe menos en la niebla.',
  'Constancia, no prisa.',
  '¿Te unes a la guardia?',
];

export const FORMATS = { story: { w: 1080, h: 1920, label: 'Historia 9:16' }, square: { w: 1080, h: 1080, label: 'Cuadrado 1:1' } };

export const STREAK_MILESTONES_DAYS = [7, 30, 100];

// Days with at least one completed fast that counts in the game (< 48 h).
export function constancyDays(fasts) {
  return new Set(fasts.filter((f) => G.countsInGame(f) && isCompleted(f)).map((f) => dayKey(f.end))).size;
}

// Cards the person can share right now. Each: { id, kind, icon, title, subtitle, accent }.
export function availableCards(state, d, now = Date.now()) {
  if (!state.game || !d) return [];
  const cls = G.classInfo(d.classId);
  const rank = G.rankInfo(d.rankId);
  const cards = [];
  const lastWin = [...d.history].reverse().find((h) => h.won);
  if (lastWin) {
    cards.push({
      id: `boss-${lastWin.boss.id}-${lastWin.weekStart}`,
      kind: 'boss',
      icon: lastWin.boss.icon,
      hero: cls.icon,
      kicker: 'Jefe vencido',
      title: lastWin.boss.name,
      subtitle: `${G.ACTS[lastWin.act].name} · semana del ${new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long' }).format(new Date(lastWin.weekStart))}`,
      accent: '#FFB547',
    });
  }
  cards.push({
    id: `class-${cls.id}-${rank.id}`,
    kind: 'class',
    icon: cls.icon,
    kicker: rank.id === 'aprendiz' ? 'Mi clase' : `Ahora soy ${rank.name}`,
    title: cls.name,
    subtitle: `${rank.name} · Nivel ${d.level.level} · ${d.power.toLocaleString('es-MX')} de Poder`,
    accent: '#8B7CFF',
  });
  cards.push({
    id: `tree-${d.tree.name}`,
    kind: 'tree',
    icon: d.tree.icon,
    kicker: 'Mi Árbol de la Vela',
    title: d.tree.name,
    subtitle: `${d.defeated} ${d.defeated === 1 ? 'jefe vencido' : 'jefes vencidos'}`,
    accent: '#3DDC97',
  });
  const days = constancyDays(state.fasts);
  const milestone = [...STREAK_MILESTONES_DAYS].reverse().find((m) => days >= m);
  if (milestone) {
    cards.push({
      id: `streak-${milestone}`,
      kind: 'streak',
      icon: '🔥',
      hero: cls.icon,
      kicker: 'Días de constancia',
      title: `${milestone} días`,
      subtitle: 'cumplidos en las Tierras de la Vela',
      accent: '#FF8A5C',
    });
  }
  // Year chronicle: available in December.
  if (new Date(now).getMonth() === 11) cards.push(...yearChronicle(state, d, now));
  return cards;
}

export function yearChronicle(state, d, now = Date.now()) {
  const year = new Date(now).getFullYear();
  const inYear = (ms) => new Date(ms).getFullYear() === year;
  const fasts = state.fasts.filter((f) => inYear(f.end));
  const weeks = d.history.filter((h) => inYear(h.weekStart));
  const wins = weeks.filter((h) => h.won).length;
  const classes = [...new Set(state.game.classHistory.filter((c) => inYear(c.at)).map((c) => G.classInfo(c.value).name))];
  const best = weeks.reduce(
    (acc, w) => {
      const end = G.nextWeek(w.weekStart);
      const n = new Set(fasts.filter((f) => f.end >= w.weekStart && f.end < end && G.countsInGame(f) && isCompleted(f)).map((f) => dayKey(f.end))).size;
      return n > acc.n ? { n, w } : acc;
    },
    { n: 0, w: null },
  );
  const base = { kind: 'year', accent: '#2EC5E8' };
  return [
    { ...base, id: `year-${year}-1`, icon: G.classInfo(d.classId).icon, kicker: `Crónica ${year} · 1/5`, title: classes.length > 1 ? classes.join(' → ') : G.classInfo(d.classId).name, subtitle: 'Mi clase del año' },
    { ...base, id: `year-${year}-2`, icon: '🏆', kicker: `Crónica ${year} · 2/5`, title: `${wins} ${wins === 1 ? 'jefe vencido' : 'jefes vencidos'}`, subtitle: 'en las Tierras de la Vela' },
    { ...base, id: `year-${year}-3`, icon: '🔥', kicker: `Crónica ${year} · 3/5`, title: `${constancyDays(fasts)} días`, subtitle: 'de constancia' },
    { ...base, id: `year-${year}-4`, icon: d.tree.icon, kicker: `Crónica ${year} · 4/5`, title: d.tree.name, subtitle: 'De semilla a lo que es hoy' },
    { ...base, id: `year-${year}-5`, icon: '⭐', kicker: `Crónica ${year} · 5/5`, title: best.n ? `${best.n} ${best.n === 1 ? 'día' : 'días'}` : '—', subtitle: 'cumplidos en mi mejor semana' },
  ];
}

// Guard used by the renderer and tests: card text must never leak forbidden data.
export function isSafeCardText(text) {
  const t = String(text).toLowerCase();
  if (/\bkg\b|kilo|peso|cintura|cm\b|imc/.test(t)) return false;
  const hours = [...t.matchAll(/(\d+(?:[.,]\d+)?)\s*(h\b|horas?)/g)].map((m) => Number(m[1].replace(',', '.')));
  if (hours.some((h) => h > 16)) return false;
  if (/autofagia|d[eé]tox|c[aá]ncer|quema(r)? grasa|cura/.test(t)) return false;
  return true;
}

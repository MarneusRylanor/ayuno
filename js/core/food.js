// Mesa: food log, optional calorie counting and water. Pure logic, no DOM.
//
// Design and sources: Fasting/calorias-y-comidas.md.
// - Calorie counting is opt-in and never offered to profiles in the safety filter
//   (Fasting/fichas/ficha-levinson-2017.md; safety list of the app).
// - The app never computes an energy target: there is no full-text source for an equation.
//   A user-typed target under 1,200 kcal shows the clinical reference; under 800 is refused
//   (Fasting/fichas/ficha-jensen-2014.md).
// - Protein reference per meal, 20 to 40 g (Fasting/fichas/ficha-jager-2017.md).
// Nothing here feeds the game: logging food or eating little earns nothing.

import { t } from '../i18n/index.js';
import { bmi } from './survey.js';
import { dayKey } from './time.js';

export const TARGET_MIN = 800; // below this: medical setting only (Jensen 2014, recommendation 4e)
export const TARGET_NOTE_BELOW = 1200; // lowest figure usually prescribed (Jensen 2014, 3.3.1 ES1)
export const TARGET_MAX = 6000; // typing guard, not a health figure
export const PROTEIN_MEAL = [20, 40]; // g per meal (Jäger 2017, position point 5)
export const MEAL_GAP_MS = 90 * 60 * 1000; // entries closer than this count as one meal (app convention)
export const WATER_MAX = 40; // typing guard
const MAX_ENTRIES = 5000;
const MAX_CUSTOM = 200;

export function emptyFood() {
  return { counting: false, introSeenAt: null, kcalTarget: null, entries: [], custom: [], water: {} };
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const round1 = (v) => Math.round(v * 10) / 10;
const cleanName = (s) => (typeof s === 'string' ? s.trim().replace(/\s+/g, ' ').slice(0, 80) : '');

function cleanEntry(e) {
  if (!e || !isNum(e.at) || !isNum(e.kcal) || e.kcal < 0 || e.kcal > 10000) return null;
  const name = cleanName(e.name);
  if (!name) return null;
  const protein = isNum(e.protein) && e.protein >= 0 && e.protein <= 1000 ? round1(e.protein) : 0;
  return {
    id: typeof e.id === 'string' ? e.id : newId(),
    at: e.at,
    name,
    kcal: Math.round(e.kcal),
    protein,
    grams: isNum(e.grams) && e.grams > 0 && e.grams <= 5000 ? round1(e.grams) : null,
    foodId: typeof e.foodId === 'string' ? e.foodId.slice(0, 40) : null,
  };
}

function cleanCustom(c) {
  if (!c || !isNum(c.kcal) || c.kcal < 0 || c.kcal > 5000) return null;
  const name = cleanName(c.name);
  if (!name) return null;
  return {
    id: typeof c.id === 'string' ? c.id : newId(),
    name,
    kcal: Math.round(c.kcal),
    protein: isNum(c.protein) && c.protein >= 0 && c.protein <= 500 ? round1(c.protein) : 0,
    portion: cleanName(c.portion).slice(0, 30),
  };
}

// Validate anything loaded or imported. Unknown fields are dropped.
export function normalizeFood(raw) {
  const base = emptyFood();
  if (!raw || typeof raw !== 'object') return base;
  base.counting = raw.counting === true;
  base.introSeenAt = isNum(raw.introSeenAt) ? raw.introSeenAt : null;
  base.kcalTarget = isNum(raw.kcalTarget) && raw.kcalTarget >= TARGET_MIN && raw.kcalTarget <= TARGET_MAX ? Math.round(raw.kcalTarget) : null;
  base.entries = (Array.isArray(raw.entries) ? raw.entries : [])
    .map(cleanEntry)
    .filter(Boolean)
    .sort((a, b) => a.at - b.at)
    .slice(-MAX_ENTRIES);
  base.custom = (Array.isArray(raw.custom) ? raw.custom : []).map(cleanCustom).filter(Boolean).slice(0, MAX_CUSTOM);
  if (raw.water && typeof raw.water === 'object') {
    for (const [k, v] of Object.entries(raw.water)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isInteger(v) && v > 0 && v <= WATER_MAX) base.water[k] = v;
    }
  }
  return base;
}

const food = (state) => state.food ?? emptyFood();
const withFood = (state, patch) => ({ ...state, food: { ...food(state), ...patch } });

// ---- safety filter ----

// Calorie counting is not offered without a plan (nothing to screen with) nor to: history of an
// eating disorder, pregnancy or breastfeeding, under 18, BMI under 18.5.
export function countingBlock(profile) {
  if (!profile) return 'no-profile';
  const flags = profile.flags ?? [];
  if (flags.includes('ed') || flags.includes('pregnant')) return 'health';
  if (Number(profile.age) < 18) return 'health';
  const value = bmi(profile.heightCm, profile.weightKg);
  if (value !== null && value < 18.5) return 'health';
  return null;
}

export const countingAllowed = (profile) => countingBlock(profile) === null;

// Counting shows only while it is on AND still allowed (a changed profile hides it at once).
export const isCounting = (state) => food(state).counting && countingAllowed(state.profile);

export function setCounting(state, on, now = Date.now()) {
  if (on && !countingAllowed(state.profile)) throw new Error(t('Según tus respuestas, contar calorías no está disponible.'));
  return withFood(state, { counting: !!on, introSeenAt: on ? (food(state).introSeenAt ?? now) : food(state).introSeenAt });
}

// ---- optional target typed by the user ----

export function parseTarget(value) {
  const txt = String(value ?? '').trim();
  if (!txt) return null;
  const n = Number(txt.replace(',', '.'));
  if (!Number.isFinite(n)) throw new Error(t('Escribe un número de calorías.'));
  if (n < TARGET_MIN) throw new Error(t`Menos de ${TARGET_MIN} kcal al día solo se hace en un entorno médico. La app no guarda esa meta.`);
  if (n > TARGET_MAX) throw new Error(t`Escribe una cifra de hasta ${TARGET_MAX} kcal.`);
  return Math.round(n);
}

export function setKcalTarget(state, value) {
  return withFood(state, { kcalTarget: parseTarget(value) });
}

export const targetNeedsNote = (kcal) => isNum(kcal) && kcal < TARGET_NOTE_BELOW;

// ---- nutrients ----

// kcal and protein of `grams` of a table food (values per 100 g).
export function nutrientsFor(item, grams) {
  const g = Number(grams);
  if (!item || !(g > 0)) return { kcal: 0, protein: 0 };
  return { kcal: Math.round((item.kcal * g) / 100), protein: round1((item.protein * g) / 100) };
}

export const portionGrams = (item, portions) => round1(item.portion.g * Number(portions));

// ---- log ----

export function addEntry(state, entry, now = Date.now()) {
  const e = cleanEntry({ ...entry, id: newId(), at: entry.at ?? now });
  if (!e) throw new Error(t('Revisa el nombre y las calorías.'));
  const entries = [...food(state).entries, e].sort((a, b) => a.at - b.at).slice(-MAX_ENTRIES);
  return withFood(state, { entries });
}

export function addEntries(state, list, now = Date.now()) {
  return list.reduce((s, e) => addEntry(s, e, now), state);
}

export function deleteEntry(state, id) {
  return withFood(state, { entries: food(state).entries.filter((e) => e.id !== id) });
}

export function entriesForDay(state, key) {
  return food(state).entries.filter((e) => dayKey(e.at) === key);
}

export function totals(entries) {
  return {
    kcal: entries.reduce((s, e) => s + e.kcal, 0),
    protein: round1(entries.reduce((s, e) => s + e.protein, 0)),
  };
}

// Groups a day's entries into meals: a gap longer than MEAL_GAP_MS starts a new meal.
export function meals(entries) {
  const out = [];
  for (const e of [...entries].sort((a, b) => a.at - b.at)) {
    const last = out[out.length - 1];
    if (last && e.at - last.entries[last.entries.length - 1].at <= MEAL_GAP_MS) last.entries.push(e);
    else out.push({ at: e.at, entries: [e] });
  }
  return out.map((m) => ({ ...m, ...totals(m.entries) }));
}

// Most recent distinct things logged, newest first, for one-tap repeats.
export function recents(state, limit = 6) {
  const seen = new Set();
  const out = [];
  const all = food(state).entries;
  for (let i = all.length - 1; i >= 0 && out.length < limit; i -= 1) {
    const e = all[i];
    const k = `${e.name}|${e.kcal}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(e);
  }
  return out;
}

// ---- my foods (from a label) ----

export function addCustom(state, item) {
  const c = cleanCustom({ ...item, id: newId() });
  if (!c) throw new Error(t('Revisa el nombre y las calorías.'));
  return { state: withFood(state, { custom: [c, ...food(state).custom].slice(0, MAX_CUSTOM) }), item: c };
}

export function deleteCustom(state, id) {
  return withFood(state, { custom: food(state).custom.filter((c) => c.id !== id) });
}

// ---- water (a plain count: no source backs a daily amount) ----

export const waterFor = (state, key) => food(state).water[key] ?? 0;

export function addWater(state, key, delta = 1) {
  const next = Math.max(0, Math.min(WATER_MAX, waterFor(state, key) + delta));
  const water = { ...food(state).water };
  if (next) water[key] = next;
  else delete water[key];
  return withFood(state, { water });
}

// ---- search ----

export const fold = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

// Every word of the query must appear; names that start with the query come first.
export function searchFoods(list, query, limit = 30) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const first = words.join(' ');
  return list
    .map((item) => ({ item, name: fold(item.name) }))
    .filter(({ name }) => words.every((w) => name.includes(w)))
    .sort((a, b) => Number(b.name.startsWith(first)) - Number(a.name.startsWith(first)) || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ item }) => item);
}

// ---- meal ideas ----

// Resolves an idea ({ items: [{ food, portions }] }) against the food table.
export function ideaLines(idea, list) {
  return idea.items.map(({ food: id, portions }) => {
    const item = list.find((f) => f.id === id);
    if (!item) throw new Error(`unknown food ${id}`);
    const grams = portionGrams(item, portions);
    return { item, portions, grams, ...nutrientsFor(item, grams) };
  });
}

export const ideaTotals = (idea, list) => totals(ideaLines(idea, list));

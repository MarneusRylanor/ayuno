import { cleanProfile } from './survey.js';
import { normalizeGame, newGame, rankFromProtocol } from './game.js';
import { resolveProtocol, MIN_CUSTOM_HOURS, MAX_CUSTOM_HOURS } from './protocols.js';
import { normalizeFood, emptyFood } from './food.js';
import { t } from '../i18n/index.js';

// Local-only persistence. Schema is versioned so a native iOS app can import the same JSON export.
//
// State shape (version 1):
// {
//   version: 1,
//   settings: { protocolId, safetyAcceptedAt, medicalAckAt, theme, supportOff?, simple? },
//   active: null | { start, targetHours, protocolId },
//   fasts: [{ id, start, end, targetHours, protocolId, note }],
//   weights: [{ id, at, kg }],
//   game: null | see core/game.js newGame(),
//   profile: null | { age, sex, heightCm, weightKg, goal, experience, flags, heroClass, completedAt },
//   food: see core/food.js emptyFood() (Mesa: optional calorie log, own foods, water)
// }
// All times are epoch milliseconds.

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'ayuno.state.v1';

export function emptyState() {
  return {
    version: SCHEMA_VERSION,
    settings: { protocolId: '16-8', safetyAcceptedAt: null, medicalAckAt: null },
    active: null,
    fasts: [],
    weights: [],
    profile: null,
    game: null,
    food: emptyFood(),
  };
}

export function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isTarget = (v) => isNum(v) && v >= MIN_CUSTOM_HOURS && v <= MAX_CUSTOM_HOURS;

// A protocol id the app can resolve; anything else (e.g. "custom-500" from a bad import) falls back.
function validProtocolId(id) {
  try {
    return typeof id === 'string' && !!resolveProtocol(id);
  } catch {
    return false;
  }
}

function cleanFast(f) {
  if (!f || !isNum(f.start) || !isNum(f.end) || f.end < f.start || !isTarget(f.targetHours)) return null;
  return {
    id: typeof f.id === 'string' ? f.id : newId(),
    start: f.start,
    end: f.end,
    targetHours: f.targetHours,
    protocolId: typeof f.protocolId === 'string' ? f.protocolId : 'custom',
    note: typeof f.note === 'string' ? f.note.slice(0, 500) : '',
    ...(f.safeStop === true ? { safeStop: true } : {}),
  };
}

function cleanWeight(w) {
  if (!w || !isNum(w.at) || !isNum(w.kg) || w.kg <= 0 || w.kg > 500) return null;
  return { id: typeof w.id === 'string' ? w.id : newId(), at: w.at, kg: Math.round(w.kg * 10) / 10 };
}

// Validate and normalise anything loaded or imported. Unknown fields are dropped.
export function normalize(raw) {
  const base = emptyState();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  base.settings = {
    protocolId: validProtocolId(s.protocolId) ? s.protocolId : base.settings.protocolId,
    safetyAcceptedAt: isNum(s.safetyAcceptedAt) ? s.safetyAcceptedAt : null,
    medicalAckAt: isNum(s.medicalAckAt) ? s.medicalAckAt : null,
    // Hard-hour nudges are on unless the user turned them off.
    ...(s.supportOff === true ? { supportOff: true } : {}),
    // Simple mode: fasting only, larger type, game layer hidden (it keeps counting underneath).
    ...(s.simple === true ? { simple: true } : {}),
  };
  const a = raw.active;
  if (a && isNum(a.start) && isTarget(a.targetHours)) {
    base.active = {
      start: a.start,
      targetHours: a.targetHours,
      protocolId: typeof a.protocolId === 'string' ? a.protocolId : 'custom',
    };
  }
  base.fasts = (Array.isArray(raw.fasts) ? raw.fasts : [])
    .map(cleanFast)
    .filter(Boolean)
    .sort((x, y) => y.start - x.start);
  base.weights = (Array.isArray(raw.weights) ? raw.weights : [])
    .map(cleanWeight)
    .filter(Boolean)
    .sort((x, y) => x.at - y.at);
  base.profile = cleanProfile(raw.profile);
  base.game = normalizeGame(raw.game);
  base.food = normalizeFood(raw.food);
  return base;
}

export function load(storage) {
  try {
    const txt = storage.getItem(STORAGE_KEY);
    return txt ? normalize(JSON.parse(txt)) : emptyState();
  } catch {
    return emptyState();
  }
}

export function save(storage, state) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function exportJson(state) {
  return JSON.stringify({ ...state, exportedAt: Date.now(), app: 'fastheim' }, null, 2);
}

export function importJson(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.fasts)) {
    throw new Error(t('El archivo no es una copia válida de la app.'));
  }
  return normalize(parsed);
}

// ---- Pure state transitions (return a new state) ----

export function startFast(state, { start, targetHours, protocolId }) {
  if (state.active) throw new Error(t('Ya hay un ayuno en curso.'));
  return { ...state, active: { start, targetHours, protocolId } };
}

export function editActiveStart(state, start, nowMs = Date.now()) {
  if (!state.active) throw new Error(t('No hay ayuno en curso.'));
  if (!isNum(start)) throw new Error(t('Elige una fecha y hora.'));
  if (start > nowMs) throw new Error(t('El inicio no puede estar en el futuro.'));
  return { ...state, active: { ...state.active, start } };
}

// opts.safeStop: ended from «Me siento mal». The day keeps the streak (core/stats.js).
export function endFast(state, end = Date.now(), opts = {}) {
  if (!state.active) throw new Error(t('No hay ayuno en curso.'));
  const { start, targetHours, protocolId } = state.active;
  const fast = { id: newId(), start, end: Math.max(end, start), targetHours, protocolId, note: '' };
  if (opts.safeStop) fast.safeStop = true;
  return { state: { ...state, active: null, fasts: [fast, ...state.fasts] }, fast };
}

export function cancelFast(state) {
  return { ...state, active: null };
}

export function updateFast(state, id, patch) {
  const fasts = state.fasts.map((f) => {
    if (f.id !== id) return f;
    const next = { ...f, ...patch };
    if (next.end < next.start) throw new Error(t('El fin no puede ser antes del inicio.'));
    return next;
  });
  return { ...state, fasts: fasts.sort((x, y) => y.start - x.start) };
}

export function deleteFast(state, id) {
  return { ...state, fasts: state.fasts.filter((f) => f.id !== id) };
}

export function addWeight(state, kg, at = Date.now()) {
  const w = cleanWeight({ id: newId(), at, kg: Number(kg) });
  if (!w) throw new Error(t('Peso no válido.'));
  return { ...state, weights: [...state.weights, w].sort((x, y) => x.at - y.at) };
}

export function deleteWeight(state, id) {
  return { ...state, weights: state.weights.filter((w) => w.id !== id) };
}

export function saveProfile(state, profile, { protocolId, now = Date.now() } = {}) {
  const clean = cleanProfile({ ...profile, completedAt: now });
  if (!clean) throw new Error(t('Perfil incompleto.'));
  let next = {
    ...state,
    profile: clean,
    settings: { ...state.settings, safetyAcceptedAt: now, ...(protocolId ? { protocolId } : {}) },
  };
  if (!next.weights.length) next = addWeight(next, clean.weightKg, now);
  if (!next.game) next = { ...next, game: newGame(now, { classId: clean.heroClass ?? 'brasas', rankId: rankFromProtocol(protocolId) }) };
  return next;
}

export function ensureGame(state, now = Date.now()) {
  if (state.game) return state;
  return { ...state, game: newGame(now, { classId: state.profile?.heroClass ?? 'brasas', rankId: rankFromProtocol(state.settings.protocolId) }) };
}

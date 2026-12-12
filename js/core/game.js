// Game layer: "Tierras de la Vela". Design: Fasting/mundo-fantasia-ayuno.md.
//
// Everything here is derived from the fast history plus a small `game` record, so it can be
// recomputed at any time and ported 1:1 to the native app.
//
// Safety rules (§11, cannot be disabled):
// - Hours past 16 give nothing (resource, XP, Power, damage).
// - A fast of 48 h or more is outside the game.
// - Stopping or eating never costs anything; there is no player HP; bosses never heal.
// - Weight gives no points.
// Game numbers are game balance, not health claims.

import { HOUR, dayKey } from './time.js';
import { emptyMinigames, normalizeMinigames } from './minigames.js';
import { SEASON_CONFIG, WEAKNESS_BONUS, seasonWeek, bossImg } from './seasons.js';

export const CAP_HOURS = 16;
export const EXCLUDED_FROM_HOURS = 48;

// ---------- Gender (user rule 2026-12-12: titles follow the chosen sex, never «/a») ----------
let GENDER = 'male';
export function setGender(sex) {
  GENDER = sex === 'female' ? 'female' : 'male';
}
export const currentGender = () => GENDER;
const pick = (names, gender = GENDER) => (gender === 'female' ? names.female : names.male);
// Adds a `name` that follows the current gender, plus `names` for explicit use.
function gendered(obj, male, female = male) {
  Object.defineProperty(obj, 'names', { value: { male, female }, enumerable: false });
  Object.defineProperty(obj, 'name', { get: () => pick(obj.names), enumerable: true });
  return obj;
}
// «Velador» / «Veladora»: what the app calls the player.
export const heroWord = (gender = GENDER) => pick({ male: 'Velador', female: 'Veladora' }, gender);

// ---------- Classes (§4) ----------
// rates: points per hour for [0-12), [12-14), [14-16].
export const CLASSES = {
  brasas: gendered({ id: 'brasas', short: 'Mago', resource: 'Maná', icon: '🔥', rates: [1.5, 2, 2], blurb: 'Gana más en las primeras horas. Cada ayuno cuenta mucho desde el día 1.', recommended: true }, 'Tejedor de Brasas', 'Tejedora de Brasas'),
  alba: gendered({ id: 'alba', short: 'Guerrero', resource: 'Fuerza', icon: '🛡️', rates: [1, 3, 3.5], blurb: 'Gana más entre 12 y 16 h. Recompensa llegar a la meta.' }, 'Escudo del Alba'),
  oraculo: gendered({ id: 'oraculo', short: 'Sabio', resource: 'Sabiduría', icon: '🌿', rates: [1, 1.5, 1.5], blurb: 'Menos por hora, más por hábitos de salud.' }, 'Oráculo del Bosque'),
  cazador: gendered({ id: 'cazador', short: 'Explorador', resource: 'Temple', icon: '🏹', rates: [1, 2, 2.5], blurb: 'Bono por constancia: horario estable y días encadenados.' }, 'Cazador de Niebla', 'Cazadora de Niebla'),
};

export const MIXES = {
  'alba+brasas': { male: 'Espada de Brasa', female: 'Espada de Brasa' },
  'brasas+oraculo': { male: 'Archimago del Bosque', female: 'Archimaga del Bosque' },
  'brasas+cazador': { male: 'Arquero Arcano', female: 'Arquera Arcana' },
  'alba+oraculo': { male: 'Paladín del Roble', female: 'Paladina del Roble' },
  'alba+cazador': { male: 'Centinela de Hierro', female: 'Centinela de Hierro' },
  'cazador+oraculo': { male: 'Druida de la Niebla', female: 'Druida de la Niebla' },
};

export function mixKey(a, b) {
  return [a, b].sort().join('+');
}

// A class spec is 'brasas' or 'brasas+alba' (dual class).
export function classInfo(spec, gender = GENDER) {
  const parts = String(spec).split('+').filter((p) => CLASSES[p]);
  if (parts.length === 2 && parts[0] !== parts[1]) {
    const [a, b] = parts.map((p) => CLASSES[p]);
    return {
      id: mixKey(a.id, b.id),
      parts: [a.id, b.id],
      name: pick(MIXES[mixKey(a.id, b.id)], gender),
      resource: `${a.resource} y ${b.resource}`,
      icon: `${a.icon}${b.icon}`,
      rates: a.rates.map((r, i) => Math.max(r, b.rates[i]) * 0.9),
      blurb: `Mezcla de ${pick(a.names, gender)} y ${pick(b.names, gender)}: la mejor curva de cada tramo, con un 10 % menos.`,
    };
  }
  const c = CLASSES[parts[0]] ?? CLASSES.brasas;
  return { ...c, name: pick(c.names, gender), parts: [c.id] };
}

// Resource points for `hours` of fasting with the given class (capped at 16 h).
export function resourceFor(spec, hours) {
  const info = classInfo(spec);
  const h = Math.min(Math.max(0, hours), CAP_HOURS);
  const seg = (from, to) => Math.max(0, Math.min(h, to) - from);
  const curve = (r) => seg(0, 12) * r[0] + seg(12, 14) * r[1] + seg(14, 16) * r[2];
  const value = curve(info.rates);
  if (info.parts.length === 2) {
    // A dual class never beats the better of its two pure classes at the same hours (§4.2).
    return round2(Math.min(value, Math.max(...info.parts.map((p) => curve(CLASSES[p].rates)))));
  }
  return round2(value);
}

export const countsInGame = (fast) => (fast.end - fast.start) / HOUR < EXCLUDED_FROM_HOURS;
export const gameHours = (fast) => Math.min((fast.end - fast.start) / HOUR, CAP_HOURS);

// ---------- Ranks (§6.2, §6.3) ----------
export const RANKS = [
  gendered({ id: 'aprendiz', goal: 12, factor: 1.5, act: 0 }, 'Aprendiz'),
  gendered({ id: 'escudero', goal: 14, factor: 1.2, act: 1 }, 'Escudero', 'Escudera'),
  gendered({ id: 'caballero', goal: 16, factor: 1.0, act: 2 }, 'Caballero de la Vela', 'Dama de la Vela'),
];
export const rankInfo = (id) => RANKS.find((r) => r.id === id) ?? RANKS[0];
export const rankName = (id, gender = GENDER) => pick(rankInfo(id).names, gender);

export const READY_CHECK = [
  'No tengo mareos ni palpitaciones.',
  'Duermo bien.',
  'Mi entrenamiento no ha bajado.',
  'No tengo atracones al abrir la ventana.',
  'No me obsesiono con la comida.',
];

export function rankFromProtocol(protocolId) {
  return { '14-10': 'escudero', '16-8': 'caballero' }[protocolId] ?? 'aprendiz';
}

// ---------- Habits (§5) ----------
export const HABITS = [
  { id: 'protein', name: 'Abrí el ayuno con proteína', attr: 'Vigor', icon: '🍳' },
  { id: 'strength', name: 'Sesión de fuerza', attr: 'Vigor', icon: '🏋️' },
  { id: 'water', name: 'Agua y sal en el ayuno', attr: 'Resistencia', icon: '💧' },
  { id: 'sleep', name: 'Dormí bien', attr: 'Resistencia', icon: '🌙' },
  { id: 'move', name: 'Caminé o me moví', attr: 'Resistencia', icon: '🚶' },
  { id: 'signals', name: 'Chequeo de señales: sin mareos ni palpitaciones', attr: 'Temple interior', icon: '🫀' },
];
export const HABIT_BONUS_EACH = 0.025;
export const HABIT_BONUS_MAX = 0.15;
export const ORACLE_HABIT_POINTS_MAX = 8;
export const HUNTER_BONUS_MAX = 5;
export const BLESSING_BONUS = 0.05;
export const BLESSINGS_PER_WEEK = 2;

// Habits logged on the day the fast started or ended.
export function habitsForFast(game, fast) {
  const days = new Set([dayKey(fast.start), dayKey(fast.end)]);
  const set = new Set();
  for (const d of days) for (const h of game.habits?.[d] ?? []) if (HABITS.some((x) => x.id === h)) set.add(h);
  return [...set];
}

export function attributes(game) {
  const out = { Vigor: 0, Resistencia: 0, 'Temple interior': 0 };
  for (const list of Object.values(game.habits ?? {})) {
    for (const h of list) {
      const habit = HABITS.find((x) => x.id === h);
      if (habit) out[habit.attr] += 1;
    }
  }
  return out;
}

// ---------- Bosses (§8) ----------
export const ACTS = [
  {
    name: 'Acto I: La Linde',
    bosses: [
      { id: 'grumbo', name: 'Grumbo, el Trasgo de las Velas Apagadas', icon: '👺', story: 'Roba las velas del campamento.', fasts: 4 },
      { id: 'polilla', name: 'La Polilla de Ceniza', icon: '🦋', story: 'Apaga la luz en cuanto el guardia se distrae.', fasts: 4 },
      { id: 'bruma', name: 'Bruma, el Lobo sin Sombra', icon: '🐺', story: 'Merodea la linde de noche.', fasts: 4 },
    ],
  },
  {
    name: 'Acto II: El Paso de Hierro',
    bosses: [
      { id: 'ortiga', name: 'Ortiga, la Bruja del Puente', icon: '🧙', story: 'Cobra peaje con acertijos.', fasts: 4 },
      { id: 'golem', name: 'El Gólem de Pizarra', icon: '🗿', story: 'Lento, pero no se rinde.', fasts: 4 },
      { id: 'varkha', name: 'Varkha, Reina de los Cuervos', icon: '🐦‍⬛', story: 'Espía el reino desde las torres.', fasts: 4 },
      { id: 'hueco', name: 'El Caballero Hueco', icon: '⚔️', story: 'Armadura vacía que custodia el paso.', fasts: 4 },
    ],
  },
  {
    name: 'Acto III: La Ciudadela de Niebla',
    bosses: [
      { id: 'sirvaeth', name: 'Sirvaeth, la Sierpe del Foso', icon: '🐍', story: 'Primer jefe en 16 h.', fasts: 4 },
      { id: 'heraldo', name: 'El Heraldo de las Mil Campanas', icon: '🔔', story: 'Confunde a todos con su ruido.', fasts: 4 },
      { id: 'mordain', name: 'Mordaín, Señor de la Niebla', icon: '🌫️', story: 'Cierre del primer ciclo.', fasts: 5 },
    ],
  },
];
// Portrait art shared with the launch calendar (docs/img/bosses).
for (const act of ACTS) for (const b of act.bosses) if (bossImg(b.id)) b.img = bossImg(b.id);
export const FIRST_BOSS_DISCOUNT = 0.2;

// Max HP: N fasts of the rank goal with the given class (base resource, no bonuses).
export function bossMaxHp(boss, spec, rankId, firstWeek = false) {
  const hp = boss.fasts * resourceFor(spec, rankInfo(rankId).goal);
  return Math.round(hp * (firstWeek ? 1 - FIRST_BOSS_DISCOUNT : 1));
}

// Launch-calendar weakness (core/seasons.js): rewards constancy, never longer fasts.
export function weaknessHit(weakness, game, fast, prev, score, blessed) {
  switch (weakness) {
    case 'hora': {
      if (!prev) return false;
      const diff = Math.abs(((fast.start - prev.start) / HOUR) % 24);
      return Math.min(diff, 24 - diff) <= 1;
    }
    case 'meta':
      return score.hours >= rankInfo(score.rankId).goal;
    case 'fuego':
      return !prev || fast.start - prev.end >= 36 * HOUR;
    case 'habitos':
      return score.habits.length >= 2;
    case 'arbol':
      return blessed;
    default:
      return false;
  }
}

// ---------- Weeks ----------
// Monday 00:00 local of the week containing ms.
export function weekStart(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow);
  return d.getTime();
}
export function nextWeek(ws) {
  const d = new Date(ws);
  d.setDate(d.getDate() + 7);
  return d.getTime();
}

// Value at time t from a history [{ at, value }] sorted by `at`.
function valueAt(history, t, fallback) {
  let v = fallback;
  for (const h of history ?? []) if (h.at <= t) v = h.value;
  return v;
}

// ---------- Loot & Tree (§9) ----------
const LOOT = {
  restos: ['cenizas', 'escamas', 'plumas', 'hierro', 'polvo de luna', 'ámbar'],
  cosmetics: ['Hoja de plata', 'Fruto de brasa', 'Runa del alba', 'Hoja de niebla', 'Fruto de roble', 'Runa del cuervo', 'Hoja dorada', 'Runa de la sierpe'],
};
function hash(str) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function lootFor(bossId, ws) {
  const h = hash(`${bossId}:${ws}`);
  return { restos: LOOT.restos[h % LOOT.restos.length], item: LOOT.cosmetics[(h >>> 8) % LOOT.cosmetics.length] };
}

export const TREE_STAGES = [
  { min: 0, name: 'Semilla', slug: 'semilla', icon: '🌰' },
  { min: 1, name: 'Brote', slug: 'brote', icon: '🌱' },
  { min: 3, name: 'Árbol joven', slug: 'arbol-joven', icon: '🌿' },
  { min: 6, name: 'Roble de la Vela', slug: 'roble-de-la-vela', icon: '🌳' },
  { min: 10, name: 'Árbol Ancestral', slug: 'arbol-ancestral', icon: '🌲' },
];
// Stage art (docs/img/tree/README.md). size: 512 or 256.
export function treeImage(stage, size = 512) {
  const i = Math.max(0, TREE_STAGES.findIndex((t) => t.name === stage.name));
  return `img/tree/tree-${i}-${TREE_STAGES[i].slug}-${size}.jpg`;
}
export function treeStage(defeated) {
  let s = TREE_STAGES[0];
  for (const t of TREE_STAGES) if (defeated >= t.min) s = t;
  const next = TREE_STAGES[TREE_STAGES.indexOf(s) + 1] ?? null;
  return { ...s, next };
}

// ---------- XP & levels ----------
export const XP_PER_HOUR = 10;
export function levelFor(xp) {
  // Level n needs 50·n·(n−1) XP: 0, 100, 300, 600, 1000…
  let n = 1;
  while (50 * (n + 1) * n <= xp) n += 1;
  const cur = 50 * n * (n - 1);
  const next = 50 * (n + 1) * n;
  return { level: n, into: xp - cur, needed: next - cur };
}

export const STREAK_MILESTONES = [1, 2, 4, 8, 12, 26, 52];
export const FASTS_PER_STREAK_WEEK = 4;

// ---------- Game record ----------
export function newGame(now, { classId = 'brasas', rankId = 'aprendiz' } = {}) {
  return {
    startedAt: now,
    classHistory: [{ at: now, value: classId }],
    rankHistory: [{ at: now, value: rankId }],
    habits: {},
    blessings: [], // timestamps of rests at the Tree
    rankOfferDeclinedWeek: null,
    bossChoice: {}, // { [weekStart]: 'next' } when the user skips a retired boss
    minigames: emptyMinigames(),
  };
}

export function normalizeGame(raw) {
  if (!raw || typeof raw !== 'object' || !Number.isFinite(raw.startedAt)) return null;
  const hist = (arr, ok) => (Array.isArray(arr) ? arr.filter((h) => h && Number.isFinite(h.at) && ok(h.value)).sort((a, b) => a.at - b.at) : []);
  const g = {
    startedAt: raw.startedAt,
    classHistory: hist(raw.classHistory, (v) => typeof v === 'string' && v.split('+').every((p) => CLASSES[p])),
    rankHistory: hist(raw.rankHistory, (v) => RANKS.some((r) => r.id === v)),
    habits: {},
    blessings: Array.isArray(raw.blessings) ? raw.blessings.filter(Number.isFinite).sort((a, b) => a - b) : [],
    rankOfferDeclinedWeek: Number.isFinite(raw.rankOfferDeclinedWeek) ? raw.rankOfferDeclinedWeek : null,
    bossChoice: raw.bossChoice && typeof raw.bossChoice === 'object' ? { ...raw.bossChoice } : {},
    minigames: normalizeMinigames(raw.minigames),
  };
  if (raw.habits && typeof raw.habits === 'object') {
    for (const [k, v] of Object.entries(raw.habits)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(v)) g.habits[k] = v.filter((h) => HABITS.some((x) => x.id === h));
    }
  }
  if (!g.classHistory.length) g.classHistory = [{ at: g.startedAt, value: 'brasas' }];
  if (!g.rankHistory.length) g.rankHistory = [{ at: g.startedAt, value: 'aprendiz' }];
  return g;
}

export const currentClass = (game, now = Date.now()) => valueAt(game.classHistory, now, 'brasas');
export const currentRank = (game, now = Date.now()) => valueAt(game.rankHistory, now, 'aprendiz');

export function canChangeClass(game, now = Date.now()) {
  const last = game.classHistory[game.classHistory.length - 1];
  return game.classHistory.length <= 1 || weekStart(last.at) !== weekStart(now);
}

export function canMix(game, now = Date.now()) {
  return currentRank(game, now) !== 'aprendiz';
}

// ---------- Fast scoring ----------
// Full breakdown of what one fast earns. `prev` is the previous counted fast (for the hunter bonus).
export function scoreFast(game, fast, prev = null, blessed = false) {
  if (!countsInGame(fast)) return { counted: false, hours: (fast.end - fast.start) / HOUR };
  const spec = valueAt(game.classHistory, fast.end, 'brasas');
  const rankId = valueAt(game.rankHistory, fast.end, 'aprendiz');
  const parts = classInfo(spec).parts;
  const h = gameHours(fast);
  let resource = resourceFor(spec, h);
  const habits = habitsForFast(game, fast);

  let oracle = 0;
  if (parts.includes('oraculo')) oracle = round2((ORACLE_HABIT_POINTS_MAX * habits.length) / HABITS.length);

  let hunter = 0;
  if (parts.includes('cazador') && prev && countsInGame(prev)) {
    const startDiff = Math.abs(((fast.start - prev.start) / HOUR) % 24);
    const onTime = Math.min(startDiff, 24 - startDiff) <= 1;
    const chained = fast.start - prev.end <= 36 * HOUR && gameHours(prev) >= rankInfo(rankId).goal;
    hunter = (onTime ? 2 : 0) + (chained ? 3 : 0);
  }
  if (parts.length === 2) {
    oracle = round2(oracle * 0.9);
    hunter = round2(hunter * 0.9);
  }
  resource = round2(resource + oracle + hunter);

  const habitMult = Math.min(HABIT_BONUS_MAX, habits.length * HABIT_BONUS_EACH);
  const mult = 1 + habitMult + (blessed ? BLESSING_BONUS : 0);
  return {
    counted: true,
    hours: h,
    classId: spec,
    rankId,
    resource,
    oracle,
    hunter,
    habits,
    habitMult,
    blessed,
    damage: round2(resource * mult),
    xp: Math.round(h * XP_PER_HOUR),
    power: round2(resource * rankInfo(rankId).factor),
  };
}

// ---------- Full derived state ----------
// opts.seasons: launch calendar config (core/seasons.js). Off by default.
export function deriveGame(game, fasts, now = Date.now(), opts = {}) {
  const seasonCfg = opts.seasons ?? SEASON_CONFIG;
  const counted = fasts.filter((f) => f.end >= game.startedAt && countsInGame(f)).sort((a, b) => a.end - b.end);
  // Blessings: each rest blesses the next fast that ends after it, max 2 per week.
  const restsByWeek = {};
  const usableRests = game.blessings.filter((t) => {
    const w = weekStart(t);
    restsByWeek[w] = (restsByWeek[w] ?? 0) + 1;
    return restsByWeek[w] <= BLESSINGS_PER_WEEK;
  });
  const blessedFast = new Set();
  let pendingBlessing = false;
  for (const t of usableRests) {
    const f = counted.find((x) => x.end >= t && !blessedFast.has(x.id));
    if (f) blessedFast.add(f.id);
    else pendingBlessing = true;
  }

  const countedIdx = new Map(counted.map((f, i) => [f.id, i]));
  const scores = new Map();
  let xp = 0;
  let power = 0;
  counted.forEach((f, i) => {
    const s = scoreFast(game, f, counted[i - 1] ?? null, blessedFast.has(f.id));
    scores.set(f.id, s);
    xp += s.xp;
    power += s.power;
  });

  // Week-by-week boss simulation.
  const history = [];
  let pointer = { act: rankInfo(valueAt(game.rankHistory, game.startedAt, 'aprendiz')).act, idx: 0 };
  let carryHp = null; // remaining HP of a retired boss (repeat by default)
  let defeated = 0;
  let firstWeek = true;
  const loot = [];
  for (let ws = weekStart(game.startedAt); ws <= now; ws = nextWeek(ws)) {
    const we = nextWeek(ws);
    const spec = valueAt(game.classHistory, Math.max(ws, game.startedAt), 'brasas');
    const rankId = valueAt(game.rankHistory, Math.max(ws, game.startedAt), 'aprendiz');
    const act = rankInfo(rankId).act;
    const season = seasonWeek(ws, seasonCfg);
    if (season) {
      // Launch calendar: same boss for everyone this week; a retired boss does not come back.
      carryHp = null;
    } else {
      if (act !== pointer.act) {
        pointer = { act, idx: 0 };
        carryHp = null;
      }
      if (game.bossChoice[ws] === 'next' && carryHp !== null) {
        pointer.idx += 1;
        carryHp = null;
      }
    }
    const list = ACTS[pointer.act].bosses;
    const boss = season ? season.boss : list[pointer.idx % list.length];
    const maxHp = bossMaxHp(boss, spec, rankId, firstWeek);
    let hp = carryHp ?? maxHp;
    const hits = [];
    for (const f of counted.filter((x) => x.end >= ws && x.end < we)) {
      if (hp <= 0) break;
      const s = scores.get(f.id);
      const weak = season && weaknessHit(boss.weakness, game, f, counted[countedIdx.get(f.id) - 1] ?? null, s, blessedFast.has(f.id));
      const dmg = weak ? round2(s.damage * (1 + WEAKNESS_BONUS)) : s.damage;
      hp = round2(Math.max(0, hp - dmg));
      hits.push({ fastId: f.id, damage: dmg, hpAfter: hp, ...(weak ? { weakness: boss.weakness } : {}) });
    }
    const weekFasts = counted.filter((x) => x.end >= ws && x.end < we);
    const won = hp <= 0;
    const entry = { weekStart: ws, boss, act: pointer.act, maxHp, hp, hits, won, fasts: weekFasts.length, hoursList: weekFasts.map(gameHours), current: now < we, loop: season ? season.loop : Math.floor(pointer.idx / list.length) };
    if (season) entry.season = { index: season.season, name: season.seasonName, week: season.week, final: season.final };
    if (won) {
      defeated += 1;
      entry.loot = season ? { ...lootFor(boss.id, ws), restos: boss.restos } : lootFor(boss.id, ws);
      loot.push({ ...entry.loot, bossId: boss.id, weekStart: ws });
      if (!season) pointer.idx += 1;
      carryHp = null;
    } else if (now >= we && !season) {
      carryHp = hp; // retired to the mist, keeps remaining HP
    }
    history.push(entry);
    firstWeek = false;
  }

  // Week streak: consecutive weeks with >= 4 counted fasts, ending this week or last week.
  const weekCounts = new Map(history.map((h) => [h.weekStart, h.fasts]));
  let streak = 0;
  let ws = weekStart(now);
  if ((weekCounts.get(ws) ?? 0) < FASTS_PER_STREAK_WEEK) ws = weekStart(ws - 1);
  while ((weekCounts.get(ws) ?? 0) >= FASTS_PER_STREAK_WEEK) {
    streak += 1;
    ws = weekStart(ws - 1);
  }

  const blessingsThisWeek = game.blessings.filter((t) => weekStart(t) === weekStart(now)).length;
  return {
    classId: currentClass(game, now),
    rankId: currentRank(game, now),
    xp,
    level: levelFor(xp),
    power: Math.round(power),
    week: history[history.length - 1] ?? null,
    history,
    defeated,
    loot,
    tree: treeStage(defeated),
    weekStreak: streak,
    scores,
    attributes: attributes(game),
    blessingPending: pendingBlessing,
    canRest: blessingsThisWeek < BLESSINGS_PER_WEEK && !pendingBlessing,
    rankOffer: rankOffer(game, history, now),
  };
}

// Offer the next rank (never automatic). §6.2
export function rankOffer(game, history, now = Date.now()) {
  const rankId = currentRank(game, now);
  const idx = RANKS.findIndex((r) => r.id === rankId);
  if (idx >= RANKS.length - 1) return null;
  if (game.rankOfferDeclinedWeek === weekStart(now)) return null;
  const sinceRank = game.rankHistory[game.rankHistory.length - 1].at;
  const full = history.filter((h) => !h.current && h.weekStart >= weekStart(sinceRank));
  const goal = RANKS[idx].goal;
  const need = idx === 0 ? 1 : 2;
  const recent = full.slice(-need);
  if (recent.length < need) return null;
  const ok = recent.every((w) => w.hoursList.filter((h) => h >= goal).length >= FASTS_PER_STREAK_WEEK);
  return ok ? RANKS[idx + 1] : null;
}

// ---------- Transitions ----------
export function setClass(game, spec, now = Date.now()) {
  if (!canChangeClass(game, now)) throw new Error('Puedes cambiar de clase una vez por semana.');
  if (spec.includes('+') && !canMix(game, now)) throw new Error(`La clase doble se desbloquea al llegar a ${rankInfo('escudero').name}.`);
  return { ...game, classHistory: [...game.classHistory, { at: now, value: classInfo(spec).id }] };
}
export function setRank(game, rankId, now = Date.now()) {
  return { ...game, rankHistory: [...game.rankHistory, { at: now, value: rankId }] };
}
export function declineRank(game, now = Date.now()) {
  return { ...game, rankOfferDeclinedWeek: weekStart(now) };
}
export function toggleHabit(game, habitId, now = Date.now()) {
  const k = dayKey(now);
  const list = game.habits[k] ?? [];
  const next = list.includes(habitId) ? list.filter((h) => h !== habitId) : [...list, habitId];
  return { ...game, habits: { ...game.habits, [k]: next } };
}
export function rest(game, now = Date.now()) {
  return { ...game, blessings: [...game.blessings, now] };
}
export function skipRetiredBoss(game, now = Date.now()) {
  return { ...game, bossChoice: { ...game.bossChoice, [weekStart(now)]: 'next' } };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

// Translation layer. Spanish is the source language and the lookup key is the Spanish text itself:
//
//   t('Empezar ayuno')                 plain string
//   t`Faltan ${left} para la meta`     template; the key is 'Faltan {0} para la meta'
//
// A missing translation falls back to Spanish, so new copy can be written in Spanish first.
// Catalogs live next to this file (en.js, fr.js, ...): `export default { 'texto': 'text' }`.
// The language is fixed for the life of the page (module-level constants are translated when
// their module loads); setLang() stores the choice and reloads.
//
// Tools: `npm run i18n:wrap` wraps new Spanish strings, `npm run i18n:check` lists what each
// catalog is missing. See tools/i18n/README.md.

export const SOURCE_LANG = 'es';
export const STORAGE_KEY = 'fastheim.lang';

// `ready: true` hides a language from the picker and from device detection until its catalog is complete.
export const LANGS = [
  { code: 'es', name: 'Español', locale: 'es-MX', ready: true },
  { code: 'en', name: 'English', locale: 'en-US', ready: true },
  { code: 'fr', name: 'Français', locale: 'fr-FR', ready: true },
  { code: 'pt', name: 'Português', locale: 'pt-BR', ready: true },
  { code: 'it', name: 'Italiano', locale: 'it-IT', ready: true },
  { code: 'de', name: 'Deutsch', locale: 'de-DE', ready: true },
];

const inBrowser = typeof document !== 'undefined';
const base = (tag) => String(tag ?? '').toLowerCase().split(/[-_]/)[0];
const known = (code) => LANGS.find((l) => l.code === code && l.ready);

// Picks the language: stored choice, else the first device language we have, else English
// (or Spanish when the device list is unknown).
export function detectLang(stored, deviceLangs) {
  if (known(stored)) return stored;
  const list = (deviceLangs ?? []).map(base).filter(Boolean);
  for (const code of list) if (known(code)) return code;
  return list.length ? 'en' : SOURCE_LANG;
}

function readStored() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function initialLang() {
  if (!inBrowser) {
    // Node (tests, generators): Spanish unless FASTHEIM_LANG asks for another catalog.
    const env = globalThis.process?.env?.FASTHEIM_LANG;
    return LANGS.some((l) => l.code === env) ? env : SOURCE_LANG;
  }
  return detectLang(readStored(), navigator.languages?.length ? navigator.languages : [navigator.language]);
}

async function loadCatalog(code) {
  if (code === SOURCE_LANG) return null;
  try {
    return (await import(`./${code}.js`)).default;
  } catch (err) {
    console.warn(`[i18n] could not load ${code}; showing Spanish`, err);
    return null;
  }
}

let current = initialLang();
let catalog = await loadCatalog(current);
if (!catalog) current = SOURCE_LANG;
if (inBrowser) document.documentElement.lang = current;

export const lang = () => current;

// BCP 47 tag for Intl formatters: the device's own regional variant when it matches the language.
export function locale() {
  if (inBrowser && current !== SOURCE_LANG) {
    const device = (navigator.languages ?? []).find((l) => base(l) === current);
    if (device) return device;
  }
  return LANGS.find((l) => l.code === current).locale;
}

// Stores the choice and reloads so every module picks it up.
export function setLang(code) {
  if (!known(code) || !inBrowser) return;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* private mode: the choice lasts until reload only */
  }
  location.reload();
}

// Test and tooling hook: swaps the active catalog without touching storage.
export function useCatalog(code, cat) {
  current = code;
  catalog = cat;
}

const keyCache = new WeakMap();
export function templateKey(strings) {
  let key = keyCache.get(strings);
  if (key === undefined) {
    key = strings.reduce((acc, s, i) => (i === 0 ? s : `${acc}{${i - 1}}${s}`), '');
    keyCache.set(strings, key);
  }
  return key;
}

export const fill = (text, args) => text.replace(/\{(\d+)\}/g, (m, i) => (i < args.length ? String(args[i]) : m));

// t('Inicio', 'level'): the same Spanish word with two meanings gets a context; the catalog key
// is then 'Inicio @level' (falls back to the plain key).
export function t(strings, ...args) {
  if (typeof strings === 'string') {
    const ctx = typeof args[0] === 'string' ? catalog?.[`${strings} @${args[0]}`] : undefined;
    return ctx ?? catalog?.[strings] ?? strings;
  }
  const key = templateKey(strings);
  const hit = catalog?.[key];
  if (hit === undefined) return strings.reduce((acc, s, i) => (i === 0 ? s : acc + String(args[i - 1]) + s), '');
  return fill(hit, args);
}

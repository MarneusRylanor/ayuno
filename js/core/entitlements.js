// Payments foundation (Fasting/precios-y-cobro.md). OFF by default: while PAY_CONFIG.enabled is
// false nothing is locked, no paywall is shown and no purchase can start.
//
// Rules this module enforces (tests/entitlements.test.js):
// - Safety and health features are never behind payment.
// - Nothing sold rewards fasting longer or adds fasting progress (no pay-to-win).
// - The entitlement lives in its own storage key, outside the exported app state, so a backup
//   file can never grant or remove a purchase.
//
// The local entitlement is only a cache for offline use. Before the flag is turned on, it must be
// filled from a verified source: StoreKit 2 transactions in the native app, or the server table
// written by the payment webhook for the web.

// ---------- Flag ----------
// provider: null | 'storekit' | 'play' | 'web'. null = no way to buy is connected.
import { t } from '../i18n/index.js';

export const PAY_CONFIG = Object.freeze({ enabled: false, provider: null });

export const ENTITLEMENT_KEY = 'fastheim.entitlement.v1';
export const PLUS = 'plus';
export const GRACE_DAYS = 3; // offline or billing-retry margin after expiresAt
const DAY = 864e5;

// ---------- Products (planned; prices are set in each store, not here) ----------
// Shown prices must come from the store at runtime (StoreKit Product.displayPrice). The reference
// values only feed the paywall skeleton and the proposal maths.
export const PRODUCTS = Object.freeze([
  { id: 'fastheim.plus.yearly', period: 'year', trialDays: 14, reference: { MXN: 499, USD: 29.99 } },
  { id: 'fastheim.plus.monthly', period: 'month', trialDays: 0, reference: { MXN: 79, USD: 4.99 } },
  { id: 'fastheim.plus.founder', period: 'year', trialDays: 14, reference: { MXN: 349, USD: 19.99 }, founder: true },
]);
export const FOUNDER_SEATS = 1000;

export const productById = (id) => PRODUCTS.find((p) => p.id === id) ?? null;

// ---------- Features ----------
// tier 'free' = always free. tier 'plus' = part of the paid plan once the flag is on.
// safety: true marks what can never be sold. fastingProgress: true marks anything that adds game
// progress from fasting; it can never be sold either.
const F = (id, tier, label, extra = {}) => Object.freeze({ id, tier, label, ...extra });
export const FEATURES = Object.freeze([
  F('timer', 'free', t('Temporizador y todos los protocolos'), { safety: true }),
  F('safety-content', 'free', t('Quién no debe ayunar y señales de «detente ya»'), { safety: true }),
  F('medical-warnings', 'free', t('Avisos de supervisión médica'), { safety: true }),
  F('evidence-guide', 'free', t('Guía con etiquetas de evidencia'), { safety: true }),
  F('history', 'free', t('Historial y edición de ayunos'), { safety: true }),
  F('weight', 'free', t('Registro de peso y tendencia'), { safety: true }),
  F('backup', 'free', t('Copia y exportación de tus datos'), { safety: true }),
  F('rest', 'free', t('Descanso en el Árbol'), { safety: true }),
  F('game-core', 'free', t('Clase, rango, jefes semanales y Árbol'), { fastingProgress: true }),
  F('social-core', 'free', t('El Gran Consejo: gremios, velas y brasas')),
  F('moderation', 'free', t('Reportar y bloquear'), { safety: true }),
  F('minigame-luz', 'free', t('Luz Errante')),
  F('cards-basic', 'free', t('Tarjetas para compartir')),
  F('minigames-extra', 'plus', t('Forja de Runas y Asedio de la Niebla')),
  F('cosmetics', 'plus', t('Estandartes, marcos y temas de tarjeta')),
  F('class-mix', 'plus', t('Mezclar dos clases')),
  F('stats-advanced', 'plus', t('Estadísticas de constancia por semana y mes')),
  F('chronicle', 'plus', t('Crónica de temporadas: jefes vencidos y capítulos')),
  F('guild-found', 'plus', t('Fundar más de un gremio')),
  F('cloud-sync', 'plus', t('Respaldo en la nube entre dispositivos')),
  F('watch-faces', 'plus', t('Complicaciones extra en Apple Watch')),
  F('no-ads', 'plus', t('Sin anuncios')),
]);

export const featureById = (id) => FEATURES.find((f) => f.id === id) ?? null;
export const plusFeatures = () => FEATURES.filter((f) => f.tier === PLUS);

// Throws if the catalogue breaks a rule. Called by tests and by can() on unknown input.
export function assertCatalogueSafe(features = FEATURES) {
  for (const f of features) {
    if (f.tier !== 'free' && f.tier !== PLUS) throw new Error(`Unknown tier for ${f.id}`);
    if (f.tier === PLUS && f.safety) throw new Error(`Safety feature cannot be paid: ${f.id}`);
    if (f.tier === PLUS && f.fastingProgress) throw new Error(`Fasting progress cannot be paid: ${f.id}`);
  }
  return true;
}

// ---------- Entitlement ----------
// Shape: { tier: 'plus', productId, source: 'storekit'|'play'|'web', expiresAt, verifiedAt }
const SOURCES = ['storekit', 'play', 'web'];
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function normalizeEntitlement(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.tier !== PLUS || !productById(raw.productId) || !SOURCES.includes(raw.source)) return null;
  if (!isNum(raw.expiresAt) || !isNum(raw.verifiedAt)) return null;
  return { tier: PLUS, productId: raw.productId, source: raw.source, expiresAt: raw.expiresAt, verifiedAt: raw.verifiedAt };
}

export function loadEntitlement(storage) {
  try {
    const txt = storage.getItem(ENTITLEMENT_KEY);
    return txt ? normalizeEntitlement(JSON.parse(txt)) : null;
  } catch {
    return null;
  }
}

export function saveEntitlement(storage, entitlement) {
  const clean = normalizeEntitlement(entitlement);
  if (clean) storage.setItem(ENTITLEMENT_KEY, JSON.stringify(clean));
  else storage.removeItem(ENTITLEMENT_KEY);
  return clean;
}

export function isPlus(entitlement, now = Date.now()) {
  const e = normalizeEntitlement(entitlement);
  return Boolean(e && now <= e.expiresAt + GRACE_DAYS * DAY);
}

// Single question the UI asks. With the flag off, everything is open.
export function can(featureId, entitlement, { config = PAY_CONFIG, now = Date.now() } = {}) {
  const f = featureById(featureId);
  if (!f) return false;
  if (!config?.enabled) return true;
  if (f.tier === 'free' || f.safety || f.fastingProgress) return true;
  return isPlus(entitlement, now);
}

// The paywall may only be shown when the flag is on AND a provider is connected.
export const paywallAvailable = (config = PAY_CONFIG) => Boolean(config?.enabled && SOURCES.includes(config.provider));

// ---------- Display helpers ----------
export function referencePrice(product, currency) {
  const amount = product?.reference?.[currency];
  if (!isNum(amount)) return null;
  const text = currency === 'MXN' ? /* i18n-ignore */ `$${amount} MXN` : /* i18n-ignore */ `$${amount.toFixed(2)} USD`;
  return { amount, currency, text };
}

// Yearly price shown per month, for the «equivale a» line.
export function perMonth(product, currency) {
  const p = referencePrice(product, currency);
  if (!p || product.period !== 'year') return null;
  return Math.round((p.amount / 12) * 100) / 100;
}

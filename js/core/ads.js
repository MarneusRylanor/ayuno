// Ad placement rules (Fasting/precios-y-cobro.md, section 6). OFF by default: while
// ADS_CONFIG.enabled is false no ad can be shown anywhere and no ad SDK is loaded.
//
// This module only answers «may an ad appear here, now, for this person?». It holds no SDK and
// makes no network call. The rules are fixed in code so a later change of provider cannot
// loosen them (tests/ads.test.js):
// - Never on the timer, safety, guide, onboarding or purchase screens, nor on the watch.
// - Never while a fast is running, on any screen.
// - Never a forced full-screen ad. Only a banner, or a video the person chooses to watch.
// - A chosen video can only give a cosmetic. Never fasting progress.
// - No ads for Plus, and none before the safety screen has been accepted.
// - Under 18 or unknown age: never personalised.
import { can } from './entitlements.js';

// ---------- Flag ----------
// provider: null | 'admob'. null = no ad network is connected.
export const ADS_CONFIG = Object.freeze({ enabled: false, provider: null });
const PROVIDERS = ['admob'];

export const FORMATS = Object.freeze(['banner', 'rewarded']);
export const ADULT_AGE = 18;

// Screens where an ad slot may exist, and the formats each one accepts.
export const AD_SLOTS = Object.freeze({
  'social-feed': Object.freeze(['banner']),
  stats: Object.freeze(['banner']),
  'cosmetics-shop': Object.freeze(['rewarded']),
});

// Screens that can never carry an ad, whatever AD_SLOTS says.
export const AD_FREE_SCREENS = Object.freeze([
  'today', 'timer', 'safety', 'guide', 'onboarding', 'survey', 'paywall', 'settings', 'watch', 'rest', 'moderation',
]);

// Advertiser categories to block in the ad network console before turning the flag on.
export const BLOCKED_CATEGORIES = Object.freeze([
  'weight-loss', 'supplements', 'detox', 'medication', 'cosmetic-surgery', 'gambling', 'alcohol', 'dating',
]);

// What a chosen video may give. Anything tied to fasting is refused.
export const REWARD_KINDS = Object.freeze(['cosmetic']);
export const isAllowedReward = (kind) => REWARD_KINDS.includes(kind);

export const adsAvailable = (config = ADS_CONFIG) => Boolean(config?.enabled && PROVIDERS.includes(config.provider));

// Throws if the slot table breaks a rule. Called by tests.
export function assertSlotsSafe(slots = AD_SLOTS) {
  for (const [screen, formats] of Object.entries(slots)) {
    if (AD_FREE_SCREENS.includes(screen)) throw new Error(`Ad slot on a protected screen: ${screen}`);
    for (const f of formats) if (!FORMATS.includes(f)) throw new Error(`Ad format not allowed: ${f} on ${screen}`);
  }
  return true;
}

// ctx: { state, entitlement, now }. state is the app state (core/store.js).
// Returns { show, reason, personalized }.
export function adDecision(screen, format, { state, entitlement = null, now = Date.now() } = {}, { config = ADS_CONFIG, payConfig } = {}) {
  const no = (reason) => ({ show: false, reason, personalized: false });
  if (!adsAvailable(config)) return no('off');
  if (AD_FREE_SCREENS.includes(screen)) return no('protected-screen');
  if (!AD_SLOTS[screen]?.includes(format)) return no('no-slot');
  if (!state?.settings?.safetyAcceptedAt) return no('before-safety');
  if (state.active) return no('fasting');
  // Plus removes ads only once payments are on; with payments off nobody can hold Plus.
  if (payConfig?.enabled && can('no-ads', entitlement, { config: payConfig, now })) return no('plus');
  const age = state.profile?.age;
  const adult = typeof age === 'number' && age >= ADULT_AGE;
  return { show: true, reason: 'ok', personalized: adult };
}

export const canShowAd = (screen, format, ctx, opts) => adDecision(screen, format, ctx, opts).show;

// Paywall skeleton (Fasting/precios-y-cobro.md). Not wired to any screen yet and inert while
// PAY_CONFIG.enabled is false: showPaywall() returns false and renders nothing.
// Structure only; final look is decided with the rest of the app's design.
import { PAY_CONFIG, PRODUCTS, plusFeatures, paywallAvailable, referencePrice, perMonth } from '../core/entitlements.js';
import { t } from '../i18n/index.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// prices: optional { [productId]: 'text from the store' }. Reference prices are a fallback for
// previews only; a real purchase screen must show what the store returns.
export function paywallHtml({ currency = 'MXN', prices = {}, founder = false } = {}) {
  const products = PRODUCTS.filter((p) => Boolean(p.founder) === founder || (!p.founder && p.period === 'month'));
  const plans = products
    .map((p, i) => {
      const price = prices[p.id] ?? referencePrice(p, currency)?.text ?? '';
      const monthly = perMonth(p, currency);
      const title = p.period === 'year' ? (p.founder ? t('Anual de fundador') : t('Anual')) : t('Mensual');
      const note = [p.trialDays ? t`${p.trialDays} días gratis` : '', monthly ? t`equivale a $${monthly} al mes` : ''].filter(Boolean).join(' · ');
      return `<button class="btn block${i === 0 ? ' primary' : ''}" data-buy="${esc(p.id)}">
        <strong>${title}</strong> · ${esc(price)}${note ? `<br><small>${esc(note)}</small>` : ''}
      </button>`;
    })
    .join('');
  const features = plusFeatures().map((f) => `<li>${esc(f.label)}</li>`).join('');
  return `<h2 class="epic">${t`Fastheim Plus`}</h2>
    <ul class="paywall-features">${features}</ul>
    <p class="muted">${t`El temporizador, la guía y todo lo de seguridad son gratis siempre.`}</p>
    <div class="actions">${plans}
      <button class="btn" data-restore>${t`Restaurar compra`}</button>
      <button class="btn" data-close>${t`Ahora no`}</button>
    </div>
    <p class="muted"><small>${t`Se renueva sola. Cancela cuando quieras desde los ajustes de tu tienda.`}</small></p>`;
}

// openSheet: the app's sheet helper. onBuy(productId) and onRestore() are provided by the
// payment provider adapter (StoreKit bridge or web checkout) once one exists.
export function showPaywall(openSheet, { config = PAY_CONFIG, onBuy, onRestore, ...view } = {}) {
  if (!paywallAvailable(config) || typeof onBuy !== 'function') return false;
  openSheet(paywallHtml(view), {
    onMount(sheet) {
      sheet.addEventListener('click', (e) => {
        const buy = e.target.closest('[data-buy]');
        if (buy) onBuy(buy.dataset.buy);
        else if (e.target.closest('[data-restore]')) onRestore?.();
      });
    },
  });
  return true;
}

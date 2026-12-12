// Cloudflare Turnstile for the sign-in email. OFF while config.TURNSTILE_SITE_KEY is empty:
// nothing is loaded and nothing is shown. Turn it on together with CAPTCHA protection in Supabase.
import { t } from '../i18n/index.js';

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptP = null;

function loadScript() {
  scriptP ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => resolve(globalThis.turnstile);
    s.onerror = () => {
      scriptP = null;
      reject(new Error('captcha'));
    };
    document.head.append(s);
  });
  return scriptP;
}

// Shows the check inside `el`. `onChange` runs whenever a token arrives or expires.
// Returns { enabled, token(), reset() }. A token works once: call reset() after each send.
export function mountCaptcha(el, siteKey, onChange = () => {}) {
  if (!siteKey || !el) return { enabled: false, token: () => null, reset() {} };
  let token = null;
  let id = null;
  const set = (t) => {
    token = t;
    onChange();
  };
  loadScript()
    .then((ts) => {
      if (!el.isConnected) return;
      id = ts.render(el, {
        sitekey: siteKey,
        theme: 'dark',
        language: 'es',
        callback: (t) => set(t),
        'expired-callback': () => set(null),
        'error-callback': () => set(null),
      });
    })
    .catch(() => {
      el.textContent = t('No se pudo cargar la comprobación. Revisa tu conexión e inténtalo de nuevo.');
    });
  return {
    enabled: true,
    token: () => token,
    reset() {
      token = null;
      if (id !== null && el.isConnected) globalThis.turnstile?.reset(id);
      onChange();
    },
  };
}

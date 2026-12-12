// Language picker (Guía → Ajustes) and translation of the static shell in index.html.
import { t, lang, setLang, LANGS } from '../i18n/index.js';

export function langPicker() {
  const options = LANGS.filter((l) => l.ready)
    .map((l) => `<option value="${l.code}" ${l.code === lang() ? 'selected' : ''}>${l.name}</option>`)
    .join('');
  return `<label class="lang-row" for="lang-select"><span>🌐 ${t`Idioma`}</span>
    <select class="input" id="lang-select" aria-label="${t`Idioma`}">${options}</select></label>`;
}

export function bindLangPicker(root = document) {
  root.querySelector('#lang-select')?.addEventListener('change', (e) => setLang(e.target.value));
}

// index.html is written in Spanish; this swaps its few labels when another language is active.
export function localizeShell(doc = document) {
  const tabs = { timer: t('Ayuno'), realm: t('Reino'), progress: t('Progreso'), guide: t('Guía'), me: t('Perfil') };
  for (const btn of doc.querySelectorAll('.tab[data-tab]')) {
    const label = tabs[btn.dataset.tab];
    if (!label) continue;
    btn.setAttribute('aria-label', label);
    const span = btn.querySelector('span');
    if (span) span.textContent = label;
  }
  doc.querySelector('.tabbar')?.setAttribute('aria-label', t('Secciones'));
  doc.querySelector('.splash')?.setAttribute('aria-label', t('Cargando Fastheim'));
  doc.querySelector('meta[name="description"]')?.setAttribute('content', t('Fastheim: temporizador de ayuno intermitente con etapas basadas en evidencia.'));
}

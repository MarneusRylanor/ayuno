// The science mark: a small symbol next to any statement that has a study behind it. Tapping it
// opens a sheet with the evidence label, the citation, where the finding is in the article
// (section and paragraph) and a link to the official article (DOI), never to our own library.
//
//   sciMark({ label, text, sources })   → HTML of the mark ('' when the fact has no known source)
//   bindScience(openSheet)              → call once at boot; handles every mark on the page
//
// `sources`: [{ ref, at? }] with `ref` a key of SOURCES in content/evidence.js, or an inline source
// { cite, doi, read: 'completo' | 'resumen', at? }. A fact whose sources were all read only as
// abstracts gets the hollow mark and a PROVISIONAL note: it is not presented as backing.

import { t } from '../i18n/index.js';
import { LABELS, LABEL_NAMES } from '../core/phases.js';
import { resolveSources, isBacked, locationText, PROVISIONAL_NOTE, LOCATION_NOTE } from '../content/evidence.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const facts = [];
const ids = new Map();

const ICON =
  '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false"><path d="M9 3h6M10 3v6.2L4.9 18a2 2 0 0 0 1.7 3h10.8a2 2 0 0 0 1.7-3L14 9.2V3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path class="sci-fill" d="M7.6 15h8.8l2 3.4a.9.9 0 0 1-.8 1.4H6.4a.9.9 0 0 1-.8-1.4z" fill="currentColor"/></svg>';

export function sciMark(fact) {
  const sources = resolveSources(fact?.sources);
  if (!sources.length) return '';
  const key = `${fact.label}|${fact.text}`;
  let id = ids.get(key);
  if (id === undefined) {
    id = facts.length;
    facts.push({ label: fact.label, text: fact.text, sources: fact.sources });
    ids.set(key, id);
  }
  const backed = isBacked(fact.sources);
  const name = backed ? t('Ver el estudio') : t('Ver el estudio (provisional)');
  return `<button type="button" class="sci ${backed ? '' : 'prov'}" data-sci="${id}" aria-label="${esc(name)}" title="${esc(name)}">${ICON}</button>`;
}

export function scienceSheet(fact) {
  const sources = resolveSources(fact.sources);
  const located = sources.some((s) => s.read === 'completo' && s.at);
  const items = sources
    .map((s) => {
      const full = s.read === 'completo';
      const where = full && s.at ? `<div class="sci-at"><span aria-hidden="true">📍</span> ${esc(locationText(s.at))}</div>` : '';
      const prov = full ? '' : `<div class="sci-prov">${esc(PROVISIONAL_NOTE)}</div>`;
      return `<div class="sci-src ${full ? '' : 'prov'}">
        <div class="sci-cite">${esc(s.cite)}</div>
        ${where}${prov}
        <a class="btn block" href="https://doi.org/${encodeURI(s.doi)}" target="_blank" rel="noopener noreferrer">${t`Abrir el artículo oficial`} <span aria-hidden="true">↗</span></a>
      </div>`;
    })
    .join('');
  return `<h2>${t`Respaldo científico`}</h2>
    <p class="sci-claim">${esc(fact.text)}</p>
    <p class="sci-label"><span class="tag ${esc(fact.label.split(' ')[0])}">${esc(LABEL_NAMES[fact.label] ?? fact.label)}</span>${esc(LABELS[fact.label] ?? '')}</p>
    ${items}
    ${located ? `<p class="muted small" style="margin:10px 2px 0">${esc(LOCATION_NOTE)}</p>` : ''}
    <div class="actions"><button class="btn" data-close>${t`Cerrar`}</button></div>`;
}

let bound = false;
export function bindScience(openSheet, doc = document) {
  if (bound) return;
  bound = true;
  // Capture phase: a mark inside a tappable card must not trigger the card.
  doc.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest?.('[data-sci]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      const fact = facts[Number(b.dataset.sci)];
      if (fact) openSheet(scienceSheet(fact));
    },
    true,
  );
  doc.addEventListener(
    'keydown',
    (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-sci]')) e.stopPropagation();
    },
    true,
  );
}

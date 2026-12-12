// Council of the Order: knight portrait + solemn line. Text: core/guardian.js.
import { ORDER, pickLine } from '../core/guardian.js';
import { currentGender } from '../core/game.js';
import { t } from '../i18n/index.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CRESTS = {
  flame: '<path d="M50 70c-8 0-13-6-13-13 0-8 7-12 9-20 5 5 3 10 6 12 2-4 1-8 0-12 9 6 11 14 11 20 0 7-5 13-13 13z" fill="#FFB547"/><path d="M50 70c-4 0-6-3-6-6 0-4 4-6 5-10 3 3 7 6 7 10s-3 6-6 6z" fill="#FFE2A8"/>',
  scales: '<g stroke="#FFB547" stroke-width="2.6" fill="none" stroke-linecap="round"><path d="M50 40v30M38 46h24M42 70h16"/><path d="M38 46l-6 12h12zM62 46l-6 12h12z" fill="rgba(255,181,71,.25)"/></g>',
  horn: '<g transform="rotate(-25 50 56)"><rect x="28" y="54" width="30" height="4" rx="2" fill="#FFB547"/><path d="M58 52l14-8v24l-14-8z" fill="#FFB547"/><rect x="26" y="52.5" width="4" height="7" rx="1.5" fill="#FFE2A8"/><path d="M36 58v8h12v-8" fill="none" stroke="#FFB547" stroke-width="2"/></g>',
  eye: '<path d="M32 56c10-12 26-12 36 0-10 12-26 12-36 0z" fill="none" stroke="#FFB547" stroke-width="2.6"/><circle cx="50" cy="56" r="5.5" fill="#FFB547"/>',
  sword: '<g transform="rotate(35 50 56)"><path d="M48 36h4v30h-4z" fill="#F5F7FF"/><path d="M42 66h16v3H42z" fill="#FFB547"/><path d="M48.5 69h3v7h-3z" fill="#FFB547"/></g>',
};

// Guardian knight portrait (original art, docs/img/guardian/README.md).
export function knightImg(size = 112) {
  const src = size > 80 ? 'img/guardian/knight-336.png' : 'img/guardian/knight-224.png';
  return `<img class="knight" src="${src}" width="${size}" height="${size}" alt="" decoding="async">`;
}

// Block for sheets/celebrations. moment: key of MOMENTS; seed: stable id of the event.
export function guardianBlock(moment, seed, vars = {}) {
  const { text, member } = pickLine(moment, seed, { gender: currentGender(), ...vars });
  return `<div class="guardian" data-moment="${esc(moment)}">
    <div class="g-portrait"><div class="rive-slot" data-rive="knight" data-size="140">${knightImg(140)}</div><div class="g-seal" aria-hidden="true">${knightCrestSeal(member.crest)}</div></div>
    <div class="g-title epic">${esc(member.title)}</div>
    <div class="g-seat">${esc(member.seat)} · ${esc(ORDER.council)}</div>
    <blockquote class="g-line">«${esc(text)}»</blockquote>
  </div>`;
}

function knightCrestSeal(crest) {
  return `<svg viewBox="0 0 100 100" width="44" height="44"><circle cx="50" cy="50" r="44" fill="#8E2B3C"/><circle cx="50" cy="50" r="36" fill="none" stroke="#C9475D" stroke-width="2" stroke-dasharray="3 4"/><g transform="translate(0 -6)">${CRESTS[crest] ?? CRESTS.flame}</g></svg>`;
}

// Full sheet with the Council's verdict.
export function guardianSheet(openSheet, moment, seed, vars = {}, { cta = t('Que así sea') } = {}) {
  openSheet(`<div class="celebrate">${guardianBlock(moment, seed, vars)}<div class="actions"><button class="cta start" data-close>${esc(cta)}</button></div></div>`);
}

// Small banner for the Tree card.
export function orderBanner() {
  return `<div class="order-banner">${knightImg(68)}<div><b class="epic">${esc(ORDER.name)}</b><div class="small muted">${esc(ORDER.about)}</div><div class="small g-motto">${esc(ORDER.motto)}</div></div></div>`;
}

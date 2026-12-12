// Council of the Order: knight portrait + solemn line. Text: core/guardian.js.
import { ORDER, pickLine } from '../core/guardian.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CRESTS = {
  flame: '<path d="M50 70c-8 0-13-6-13-13 0-8 7-12 9-20 5 5 3 10 6 12 2-4 1-8 0-12 9 6 11 14 11 20 0 7-5 13-13 13z" fill="#FFB547"/><path d="M50 70c-4 0-6-3-6-6 0-4 4-6 5-10 3 3 7 6 7 10s-3 6-6 6z" fill="#FFE2A8"/>',
  scales: '<g stroke="#FFB547" stroke-width="2.6" fill="none" stroke-linecap="round"><path d="M50 40v30M38 46h24M42 70h16"/><path d="M38 46l-6 12h12zM62 46l-6 12h12z" fill="rgba(255,181,71,.25)"/></g>',
  horn: '<path d="M34 66c4 2 16 2 24-6s8-16 8-22l5-2c3 6 2 18-6 27s-22 11-31 8z" fill="#FFB547"/><ellipse cx="68.5" cy="37" rx="5" ry="2.6" transform="rotate(-20 68.5 37)" fill="#FFE2A8"/><path d="M40 64l-6 6" stroke="#FFB547" stroke-width="2.4" stroke-linecap="round"/>',
  eye: '<path d="M32 56c10-12 26-12 36 0-10 12-26 12-36 0z" fill="none" stroke="#FFB547" stroke-width="2.6"/><circle cx="50" cy="56" r="5.5" fill="#FFB547"/>',
  sword: '<g transform="rotate(35 50 56)"><path d="M48 36h4v30h-4z" fill="#F5F7FF"/><path d="M42 66h16v3H42z" fill="#FFB547"/><path d="M48.5 69h3v7h-3z" fill="#FFB547"/></g>',
};

// Original knight bust: closed great helm, white surcoat, shield with the member's crest.
export function knightSvg(crest = 'flame', size = 112) {
  return `<svg class="knight" viewBox="0 0 100 120" width="${size}" height="${size * 1.2}" aria-hidden="true">
    <defs>
      <linearGradient id="kSteel" x1="0" x2="1"><stop offset="0" stop-color="#8E97B5"/><stop offset=".45" stop-color="#E8ECF8"/><stop offset="1" stop-color="#6B7393"/></linearGradient>
      <linearGradient id="kCloth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F5F7FF"/><stop offset="1" stop-color="#B9C0D9"/></linearGradient>
      <radialGradient id="kGlow"><stop offset="0" stop-color="rgba(255,181,71,.55)"/><stop offset="1" stop-color="rgba(255,181,71,0)"/></radialGradient>
    </defs>
    <circle class="k-glow" cx="50" cy="52" r="48" fill="url(#kGlow)"/>
    <path d="M8 120c2-30 16-46 42-46s40 16 42 46z" fill="#2A2140"/>
    <path d="M10 120c3-26 15-40 40-40" fill="none" stroke="#FFB547" stroke-width="1.2" opacity=".5"/>
    <path d="M26 120c0-24 10-36 24-36s24 12 24 36z" fill="url(#kCloth)"/>
    <ellipse cx="26" cy="82" rx="14" ry="9" fill="url(#kSteel)" stroke="#3A4060" stroke-width="1.2"/>
    <ellipse cx="74" cy="82" rx="14" ry="9" fill="url(#kSteel)" stroke="#3A4060" stroke-width="1.2"/>
    <path d="M44 72h12v10H44z" fill="#6B7393"/>
    <path d="M31 22c0-12 8-19 19-19s19 7 19 19v36c0 6-6 12-19 15-13-3-19-9-19-15z" fill="url(#kSteel)" stroke="#3A4060" stroke-width="1.5"/>
    <path d="M31 27h38" stroke="#3A4060" stroke-width="1.4" opacity=".6"/>
    <path d="M50 4v68" stroke="#3A4060" stroke-width="1.6" opacity=".55"/>
    <path d="M33 33h15M52 33h15" stroke="#0B0D17" stroke-width="3.6" stroke-linecap="round"/>
    <path class="k-eyes" d="M35 33h11M54 33h11" stroke="#FFB547" stroke-width="1.6" stroke-linecap="round" opacity="0"/>
    <g stroke="#0B0D17" stroke-width="1.4" stroke-linecap="round" opacity=".65"><path d="M56 46v8M60 45v8M64 44v7"/><path d="M44 46v8M40 45v8M36 44v7"/></g>
    <g class="k-shield" transform="translate(0 34)">
      <path d="M30 40h40v16c0 14-10 22-20 26-10-4-20-12-20-26z" fill="#151A2E" stroke="url(#kSteel)" stroke-width="2.4"/>
      <g transform="translate(50 61) scale(.78) translate(-50 -56)">${CRESTS[crest] ?? CRESTS.flame}</g>
    </g>
  </svg>`;
}

// Block for sheets/celebrations. moment: key of MOMENTS; seed: stable id of the event.
export function guardianBlock(moment, seed, vars = {}) {
  const { text, member } = pickLine(moment, seed, vars);
  return `<div class="guardian" data-moment="${esc(moment)}">
    <div class="g-portrait">${knightSvg(member.crest)}</div>
    <div class="g-title epic">${esc(member.title)}</div>
    <div class="g-seat">${esc(member.seat)} · ${esc(ORDER.council)}</div>
    <blockquote class="g-line">«${esc(text)}»</blockquote>
    <div class="g-seal" aria-hidden="true">${knightCrestSeal(member.crest)}</div>
  </div>`;
}

function knightCrestSeal(crest) {
  return `<svg viewBox="0 0 100 100" width="44" height="44"><circle cx="50" cy="50" r="44" fill="#8E2B3C"/><circle cx="50" cy="50" r="36" fill="none" stroke="#C9475D" stroke-width="2" stroke-dasharray="3 4"/><g transform="translate(0 -6)">${CRESTS[crest] ?? CRESTS.flame}</g></svg>`;
}

// Full sheet with the Council's verdict.
export function guardianSheet(openSheet, moment, seed, vars = {}, { cta = 'Que así sea' } = {}) {
  openSheet(`<div class="celebrate">${guardianBlock(moment, seed, vars)}<div class="actions"><button class="cta start" data-close>${esc(cta)}</button></div></div>`);
}

// Small banner for the Tree card.
export function orderBanner() {
  return `<div class="order-banner">${knightSvg('flame', 44)}<div><b class="epic">${esc(ORDER.name)}</b><div class="small muted">${esc(ORDER.about)}</div><div class="small g-motto">${esc(ORDER.motto)}</div></div></div>`;
}

import * as store from './core/store.js';
import { PROTOCOLS, resolveProtocol, customProtocol, needsMedicalWarning, MAX_CUSTOM_HOURS } from './core/protocols.js';
import { PHASES, PHASE_NOTE, LABELS, LABEL_NAMES, phaseAt, phasesForTarget } from './core/phases.js';
import { HOUR, formatDuration, formatHoursShort, formatClock, formatDay, toLocalInputValue, fromLocalInputValue } from './core/time.js';
import { progress, currentStreak, bestStreak, totals, lastDays, earnedBadges, fastHours, isCompleted, losingTooFast } from './core/stats.js';
import * as safety from './content/safety.js';
import { BREAKS, BREAKS_MYTH, BREAK_FAST_TIPS } from './content/guide.js';
import { launchConfetti } from './ui/confetti.js';
import { runSurvey, plainProtocol, reasonsList } from './ui/survey-ui.js';
import { EXPERIENCE, evaluate } from './core/survey.js';
import { setGender, deriveGame, toggleHabit, rest, skipRetiredBoss, weekStart, nextWeek, classInfo, HABIT_BONUS_MAX, HABIT_BONUS_EACH } from './core/game.js';
import * as realm from './ui/realm.js';
import { shareSheet } from './ui/share.js';
import { playLuz } from './ui/games/luz.js';
import { canPlayLuz, recordLuz, canPlayForja, recordForja, RUNE_NAMES, canPlayAsedio, recordAsedio, weekHoursForAsedio, freeTowers } from './core/minigames.js';
import { playAsedio } from './ui/games/asedio.js';
import { playForja } from './ui/games/forja.js';
import * as social from './ui/social-ui.js';
import { guardianBlock, guardianSheet } from './ui/guardian.js';
import * as motion from './ui/motion.js';
import { hydrateRive, pruneRive, riveFire, riveSet } from './ui/rive.js';
import { mountTreeLife } from './ui/tree-life.js';
import { deeds as treeDeeds } from './core/tree-life.js';
import { t, locale } from './i18n/index.js';
import { langPicker, bindLangPicker, localizeShell } from './ui/lang-ui.js';
import { sciMark, bindScience } from './ui/science.js';
import { SCIENCE_HINT } from './content/evidence.js';
import { SUPPORT_FACTS, SUPPORT_ORDER, SUPPORT_CARD, SUPPORT_NUDGE } from './content/support.js';
import { currentMoment, dueNudge } from './core/support.js';
import * as foodUi from './ui/food-ui.js';

const app = document.getElementById('app');
const live = document.getElementById('live');
const tabbar = document.querySelector('.tabbar');
const TABS = ['timer', 'realm', 'progress', 'guide', 'me'];
const TAB_TITLES = { timer: t('Ayuno'), realm: t('Reino'), progress: t('Progreso'), guide: t('Guía'), me: t('Perfil') };
const MAX_START_AGE_HOURS = MAX_CUSTOM_HOURS; // a fast cannot start more than 7 days ago
const sheetRoot = document.getElementById('sheet-root');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
localizeShell();

let state = store.load(localStorage);
if (state.profile && !state.game) state = store.ensureGame(state);
setGender(state.profile?.sex);
let tab = readTab();
let renderedTab = null;
let tickTimer = null;
let lastPhaseId = null;
let goalNotified = false;
let treeLife = null;
let openPhase = null; // phase to unfold when Guía opens from the timer

// ---------- helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const tagClass = (label) => label.split(' ')[0];
const tag = (label) => `<span class="tag ${tagClass(label)}" title="${esc(LABELS[label] ?? '')}">${esc(LABEL_NAMES[label] ?? label)}</span>`;
const sourceLine = (sources) =>
  `<div class="src">${t`Fuente:`} ${sources.map((s) => `${esc(s.ref)}${s.read === 'resumen' ? t(' (leído solo en resumen)') : ''}`).join(' · ')}</div>`;

function commit(next, { rerender = true } = {}) {
  state = next;
  setGender(state.profile?.sex);
  store.save(localStorage, state);
  if (rerender) render();
  social.syncVigil(state.active);
}

function clockWithDay(ms, now) {
  const days = Math.round((new Date(ms).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
  const prefix = days === 0 ? '' : days === 1 ? t('mañana ') : days === -1 ? t('ayer ') : `${cap(formatDay(ms))} `;
  return prefix + formatClock(ms);
}

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast glass';
  el.textContent = msg;
  document.body.appendChild(el);
  // Screen readers hear it from the single polite live region.
  live.textContent = '';
  setTimeout(() => (live.textContent = msg), 50);
  setTimeout(() => el.remove(), 4100);
}

function readTab() {
  const t = location.hash.replace('#', '');
  if (t === 'phases') return 'guide'; // Etapas now lives inside Guía
  if (t === 'realm' && state?.settings.simple) return 'timer'; // simple mode has no game screen
  return TABS.includes(t) ? t : 'timer';
}

// Tabs replace the history entry: the back gesture leaves the app instead of replaying old tabs.
function go(t) {
  if (readTab() !== t || location.hash !== `#${t}`) history.replaceState(null, '', `#${t}`);
  render();
}

// Two-tap confirmation for destructive buttons: the first tap arms it for a few seconds.
function confirmTap(btn, label, run) {
  const original = btn.innerHTML;
  btn.addEventListener('click', () => {
    if (btn.dataset.armed) return run();
    btn.dataset.armed = '1';
    btn.classList.add('armed');
    btn.textContent = label;
    setTimeout(() => {
      if (!btn.isConnected) return;
      delete btn.dataset.armed;
      btn.classList.remove('armed');
      btn.innerHTML = original;
    }, 4000);
  });
}

// Preview of the launch calendar before launch: localStorage 'fastheim-preview-launch' = 'YYYY-MM-DD'.
// Without it, SEASON_CONFIG (core/seasons.js) decides; it is off until launch.
const previewLaunch = (() => {
  try {
    return localStorage.getItem('fastheim-preview-launch');
  } catch {
    return null;
  }
})();
const seasonOpts = previewLaunch ? { seasons: { enabled: true, launch: previewLaunch } } : {};

function game() {
  if (!state.game) return null;
  return deriveGame(state.game, state.fasts, Date.now(), seasonOpts);
}

function ctx() {
  return { state, openSheet, commit, toast };
}

function selectedProtocol() {
  try {
    return resolveProtocol(state.settings.protocolId) ?? PROTOCOLS[2];
  } catch {
    return PROTOCOLS[2];
  }
}

function healthStatus() {
  return state.profile ? evaluate(state.profile) : null;
}

function setPhaseColor(phase) {
  document.documentElement.style.setProperty('--phase', phase.color);
}

// ---------- sheets ----------
let sheetSeq = 0;
function setBackgroundInert() {
  const on = sheetRoot.childElementCount > 0;
  document.body.classList.toggle('sheet-open', on);
  app.inert = on;
  tabbar.inert = on;
}

function openSheet(html, { dismissable = true, onMount } = {}) {
  const opener = document.activeElement;
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `<div class="sheet glass" role="dialog" aria-modal="true" tabindex="-1"><div class="grabber" aria-hidden="true"></div>${html}</div>`;
  const sheet = backdrop.firstElementChild;
  const heading = sheet.querySelector('h2');
  if (heading) {
    heading.id ||= `sheet-title-${(sheetSeq += 1)}`;
    sheet.setAttribute('aria-labelledby', heading.id);
  }
  let closing = null;
  const close = () =>
    (closing ??= new Promise((resolve) => {
      sheet.classList.add('closing');
      backdrop.classList.add('closing');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => {
        backdrop.remove();
        setBackgroundInert();
        if (opener?.isConnected) opener.focus?.({ preventScroll: true });
        resolve();
      }, reduceMotion ? 0 : 250);
    }));
  const onKey = (e) => {
    if (e.key === 'Escape' && dismissable && backdrop === sheetRoot.lastElementChild) close();
  };
  document.addEventListener('keydown', onKey);
  if (dismissable) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
  }
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) close();
  });
  sheetRoot.appendChild(backdrop);
  setBackgroundInert();
  onMount?.(sheet, close);
  sheet.focus({ preventScroll: true });
  motion.countUp(sheet);
  hydrateRive(sheet).then(() => sheet.querySelector('.guardian') && riveFire('knight', 'oath'));
  return close;
}

// ---------- ring ----------
const R = 128;
const C = 2 * Math.PI * R;

function ringSvg(targetHours, done) {
  const ticks = phasesForTarget(targetHours)
    .filter((p) => p.fromHour > 0)
    .map((p) => {
      const a = (p.fromHour / targetHours) * 2 * Math.PI - Math.PI / 2;
      const x = 160 + R * Math.cos(a);
      const y = 160 + R * Math.sin(a);
      return `<circle class="ring-tick" data-h="${p.fromHour}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" style="color:${p.color};stroke:${p.color}"><title>${t`${p.fromHour} h`}</title></circle>`;
    })
    .join('');
  return `
  <svg viewBox="0 0 320 320" id="ring-svg" role="progressbar" aria-label="${t`Progreso del ayuno`}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FFB547"/>
        <stop offset="0.35" stop-color="#3DDC97"/>
        <stop offset="0.7" stop-color="#2EC5E8"/>
        <stop offset="1" stop-color="#FF8A5C"/>
      </linearGradient>
    </defs>
    <circle class="ring-track" cx="160" cy="160" r="${R}"/>
    <g transform="rotate(-90 160 160)">
      <circle id="ring-glow" class="ring-glow" cx="160" cy="160" r="${R}" stroke="url(#g)" stroke-dasharray="${C}" stroke-dashoffset="${C}"/>
      <circle id="ring-bar" class="ring-bar" cx="160" cy="160" r="${R}" stroke="url(#g)" stroke-dasharray="${C}" stroke-dashoffset="${C}"/>
    </g>
    ${ticks}
    <g id="ring-head" style="display:${done === null ? 'none' : 'block'}">
      <circle class="ring-pulse" cx="0" cy="0" r="9"/>
      <circle class="ring-head" cx="0" cy="0" r="9"/>
    </g>
  </svg>`;
}

function updateRing(ratio) {
  const r = Math.min(1, Math.max(0, ratio));
  const off = C * (1 - r);
  const bar = document.getElementById('ring-bar');
  if (!bar) return;
  bar.setAttribute('stroke-dashoffset', off);
  document.getElementById('ring-glow').setAttribute('stroke-dashoffset', off);
  const a = r * 2 * Math.PI - Math.PI / 2;
  const head = document.getElementById('ring-head');
  head.setAttribute('transform', `translate(${(160 + R * Math.cos(a)).toFixed(2)} ${(160 + R * Math.sin(a)).toFixed(2)})`);
}

// ---------- views ----------
function viewTimer() {
  const a = state.active;
  const proto = a ? resolveProtocolSafe(a.protocolId, a.targetHours) : selectedProtocol();
  const target = a ? a.targetHours : proto.fastHours;
  const streak = currentStreak(state.fasts);
  const now = Date.now();
  const gd = a ? game() : null;
  const elapsedH = a ? (now - a.start) / HOUR : 0;
  const phase = phaseAt(elapsedH);
  setPhaseColor(a ? phase : PHASES[0]);
  lastPhaseId = a ? phase.id : null;

  const protoChips = PROTOCOLS.map(
    (p) => `<button class="proto ${p.id === proto.id ? 'sel' : ''} ${needsMedicalWarning(p.fastHours) ? 'med' : ''}" data-proto="${p.id}" aria-pressed="${p.id === proto.id}">
      <b>${esc(p.name)}</b><span>${esc(p.level)}</span></button>`,
  ).join('');
  const isCustom = proto.id.startsWith('custom');
  const health = a ? null : healthStatus();
  const healthNote =
    health && health.status !== 'ok'
      ? `<button class="health-note ${health.status}" id="health-note"><span>${health.status === 'stop' ? t('Según tus respuestas, no se recomienda ayunar sin tu médico.') : t('Según tus respuestas, habla con tu médico antes de empezar.')}</span>${t`<b>Ver por qué</b>`}</button>`
      : '';
  const streakChip = streak
    ? `<span class="chip" role="img" aria-label="${t`Racha: ${streak} ${streak === 1 ? t('día') : t('días')}`}"><span class="flame" aria-hidden="true">🔥</span><span aria-hidden="true">${streak} ${streak === 1 ? t('día') : t('días')}</span></span>`
    : '';
  // The 48 h warning follows the fast itself, not only its target.
  const medical = needsMedicalWarning(target) || needsMedicalWarning(elapsedH);

  return `
  <section class="view">
    <header class="topbar">
      <div class="brand-logo rive-slot" data-rive="logo" data-size="44" aria-hidden="true"><img src="img/logo/logo-96.jpg" width="44" height="44" alt=""></div>
      <div class="topbar-title">
        <h1 tabindex="-1">${a ? t('Ayunando') : t('Hoy')}</h1>
        <div class="sub">${esc(cap(formatDay(now)))}</div>
      </div>
      ${a ? `<button class="chip stop-chip" id="stop-btn"><span aria-hidden="true">✋ </span>${t`Me siento mal`}</button>` : streakChip}
    </header>

    <div class="ring-wrap">
      ${ringSvg(target, a ? false : null)}
      <div class="ring-center">
        <div class="ring-state" id="ring-state">${a ? esc(phase.title) : t('Listo para empezar')}</div>
        <div class="ring-time" id="ring-time">${a ? formatDuration(now - a.start) : formatHoursShort(target).replace(' ', ' ')}</div>
        <div class="ring-sub" id="ring-sub">${a ? '' : esc(idleSub(target, now))}</div>
        ${a ? '<div class="ring-pct" id="ring-pct"></div>' : ''}
      </div>
    </div>

    ${
      a
        ? `<div class="times">
        <button class="time-box" id="edit-start"><div class="k">${t`Inicio`} <span class="edit">${t`Editar`}</span></div><div class="v">${esc(clockWithDay(a.start, now))}</div></button>
        <div class="time-box"><div class="k">${t`Meta · ${esc(formatHoursShort(target))}`}</div><div class="v">${esc(clockWithDay(a.start + target * HOUR, now))}</div></div>
      </div>
      ${medical ? `<div class="medical-banner"><span aria-hidden="true">⚕️</span><div>${esc(safety.MEDICAL_WARNING)}</div></div>` : ''}
      <button class="cta end" id="end-btn">${t`Terminar ayuno`}</button>
      ${gd ? realm.liveStrip(state, gd, now) : ''}`
        : `<div class="protocols" role="group" aria-label="${t`Meta de ayuno`}">${protoChips}
          <button class="proto ${isCustom ? 'sel' : ''}" data-proto="custom" aria-pressed="${isCustom}"><b>${isCustom ? esc(proto.name) : '＋'}</b><span>${t`Personalizado`}</span></button></div>
        <p class="proto-desc">${esc(proto.description)}</p>
        ${healthNote}
        <button class="cta start" id="start-btn">${t`Empezar ayuno`}</button>
        <button class="btn block quiet" id="past-btn">${t`Ya empecé · ajustar hora`}</button>`
    }

    ${a && elapsedH < target ? supportCard(now) : ''}
    ${a ? phaseCard(phase, elapsedH, elapsedH >= target) : ''}
    ${foodUi.mesaCard(state, { fasting: !!a, now })}
  </section>`;
}

function resolveProtocolSafe(id, hours) {
  try {
    return resolveProtocol(id) ?? customProtocol(hours);
  } catch {
    return PROTOCOLS[2];
  }
}

// Idle ring: when the fast would end if it started now.
function idleSub(target, now) {
  return t`Terminas ${clockWithDay(now + target * HOUR, now)}`;
}

// `reached`: past the goal the card stops announcing what comes next (no nudge to keep going).
function phaseCard(phase, elapsedH, reached = false) {
  const idx = PHASES.indexOf(phase);
  const next = PHASES[idx + 1];
  const fact = phase.facts[0];
  const range = Number.isFinite(phase.toHour) ? t`${phase.fromHour}–${phase.toHour} h aprox.` : t`Más de ${phase.fromHour} h`;
  const nextIn = next ? Math.max(0, next.fromHour - elapsedH) : 0;
  return `
  <div class="card phase-card" id="phase-card" role="button" tabindex="0" data-phase="${esc(phase.id)}">
    <div class="phase-head"><span class="phase-dot"></span>
      <div><div class="phase-title">${esc(phase.title)}</div><div class="phase-range">${esc(range)}</div></div>
    </div>
    <p class="phase-fact">${tag(fact.label)}${esc(fact.text)}${sciMark(fact)}</p>
    ${next && !reached ? `<div class="phase-next" id="phase-next">${t`Siguiente: ${esc(next.title)} en ~${esc(formatHoursShort(nextIn))}`}</div>` : ''}
  </div>`;
}

// Etapas, folded inside Guía: only the current one (or the one opened from the timer) starts open.
function phasesBlock() {
  const elapsedH = state.active ? (Date.now() - state.active.start) / HOUR : -1;
  const current = elapsedH >= 0 ? phaseAt(elapsedH) : null;
  const openId = openPhase ?? current?.id ?? null;
  const items = PHASES.map((p) => {
    const range = Number.isFinite(p.toHour) ? t`${p.fromHour}–${p.toHour} h` : t`Más de ${p.fromHour} h`;
    return `
    <div class="tl-item ${current?.id === p.id ? 'current' : ''}" style="--c:${p.color}" id="phase-${esc(p.id)}">
      <span class="node"></span>
      <details class="fold card" ${openId === p.id ? 'open' : ''}>
        <summary><span><span class="phase-range">${esc(range)}${current?.id === p.id ? ` · <b style="color:var(--c)">${t`Estás aquí`}</b>` : ''}${p.medical ? t(' · Supervisión médica') : ''}</span><span class="fold-title">${esc(p.title)}</span></span></summary>
        ${p.medical ? `<div class="medical-banner"><span aria-hidden="true">⚕️</span><div>${esc(safety.MEDICAL_WARNING)}</div></div>` : ''}
        <ul>${p.facts.map((f) => `<li>${tag(f.label)}${esc(f.text)}${sciMark(f)}${sourceLine(f.sources)}</li>`).join('')}</ul>
        <details class="myths"><summary>${t`Lo que se dice sin respaldo`}</summary>
          <ul>${p.myths.map((m) => `<li>${tag('CREENCIA')}${esc(m)}</li>`).join('')}</ul>
        </details>
      </details>
    </div>`;
  }).join('');
  return `
    <h2 class="section-title" id="phases">${t`Etapas del ayuno`}</h2>
    <p class="muted small" style="margin:0 4px 12px">${esc(PHASE_NOTE)}</p>
    <details class="fold card"><summary>${t`Qué significan las etiquetas`}</summary>
      <ul class="list" style="list-style:none;padding:0">${Object.entries(LABELS).map(([k, v]) => `<li>${tag(k)}${esc(v)}</li>`).join('')}</ul>
      <p class="small" style="margin:8px 0 0">${esc(SCIENCE_HINT)}</p>
    </details>
    <div class="timeline">${items}</div>
    <details class="fold card"><summary>${t`Sin hora demostrada en personas`}</summary>
      <ul class="list">
        <li>${tag('CREENCIA')}${t`Autofagia a una hora concreta. Nadie la ha medido en personas.`}</li>
        <li>${tag('CREENCIA')}${t`«Desintoxicación» o «limpieza de toxinas».`}</li>
        <li>${tag('CREENCIA')}${t`«Reinicio» del sistema inmune.`}</li>
        <li>${tag('CREENCIA')}${t`Antienvejecimiento o longevidad.`}</li>
        <li>${tag('ANIMAL')}${t`La regeneración de células madre de la sangre tras ayunos prolongados se vio en ratones.`}</li>
      </ul>
      <div class="src">${t`Fuente: linea-de-tiempo-del-ayuno.md`}</div>
    </details>`;
}

function weekChart(days, targetHours) {
  const W = 320;
  const H = 150;
  const max = Math.max(targetHours, ...days.map((d) => d.hours), 1) * 1.25;
  const bw = 26;
  const gap = (W - bw * days.length) / (days.length + 1);
  const y = (h) => H - 24 - (h / max) * (H - 40);
  const bars = days
    .map((d, i) => {
      const x = gap + i * (bw + gap);
      const top = y(d.hours);
      const label = new Intl.DateTimeFormat(locale(), { weekday: 'narrow' }).format(new Date(d.date));
      return `<rect class="bar" x="${x}" y="${top}" width="${bw}" height="${Math.max(0, H - 24 - top)}" rx="8" fill="${d.completed ? 'url(#bg)' : 'rgba(255,255,255,0.18)'}"/>
        <text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${label.toUpperCase()}</text>`;
    })
    .join('');
  const ty = y(targetHours);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t`Horas de ayuno de los últimos 7 días`}">
    <defs><linearGradient id="bg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3DDC97"/><stop offset="1" stop-color="#2EC5E8"/></linearGradient></defs>
    <line x1="0" x2="${W}" y1="${ty}" y2="${ty}" stroke="rgba(255,181,71,0.6)" stroke-dasharray="4 5"/>
    <text x="2" y="${ty - 5}" style="fill:#FFB547">${t`Meta ${targetHours} h`}</text>
    ${bars}</svg>`;
}

function weightChart(weights) {
  if (weights.length < 2) return '';
  const pts = weights.slice(-30);
  const W = 320;
  const H = 120;
  const min = Math.min(...pts.map((p) => p.kg));
  const max = Math.max(...pts.map((p) => p.kg));
  const span = Math.max(max - min, 1);
  const x = (i) => 10 + (i / (pts.length - 1)) * (W - 20);
  const y = (kg) => 14 + (1 - (kg - min) / span) * (H - 34);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.kg).toFixed(1)}`).join(' ');
  const area = /* i18n-ignore */ `${line} L${x(pts.length - 1).toFixed(1)} ${H - 12} L${x(0).toFixed(1)} ${H - 12} Z`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t`Evolución del peso`}" style="height:120px">
    <defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2EC5E8" stop-opacity=".45"/><stop offset="1" stop-color="#2EC5E8" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#wg)"/><path d="${line}" fill="none" stroke="#2EC5E8" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${x(pts.length - 1)}" cy="${y(pts[pts.length - 1].kg)}" r="4.5" fill="#fff"/>
    <text x="10" y="${H - 1}">${t`${pts[0].kg.toFixed(1)} kg`}</text><text x="${W - 10}" y="${H - 1}" text-anchor="end">${t`${pts[pts.length - 1].kg.toFixed(1)} kg`}</text></svg>`;
}

const HISTORY_PREVIEW = 5;

function histRow(f) {
  const ok = isCompleted(f);
  return `<div class="hist">
    <span class="ok ${ok ? 'y' : 'n'}" role="img" aria-label="${ok ? t('Meta cumplida') : t('Meta no cumplida')}">${ok ? '✓' : '·'}</span>
    <div class="main"><b>${esc(formatHoursShort(fastHours(f)))}</b> <span class="muted small">${t`/ ${esc(String(f.targetHours))} h`}</span>
      <div class="when">${esc(cap(formatDay(f.start)))}, ${esc(formatClock(f.start))} → ${esc(formatClock(f.end))}</div></div>
    <button class="icon-btn" data-edit-fast="${esc(f.id)}" aria-label="${t`Editar ayuno`}">✎</button>
  </div>`;
}

function viewProgress() {
  const sums = totals(state.fasts);
  const badges = earnedBadges(state.fasts, state.weights);
  const target = state.active?.targetHours ?? selectedProtocol().fastHours;
  const lastW = state.weights[state.weights.length - 1];
  const firstW = state.weights[0];
  const hist = state.fasts.slice(0, HISTORY_PREVIEW).map(histRow).join('');
  return `
  <section class="view">
    <header class="topbar"><div><h1 tabindex="-1">${t`Progreso`}</h1></div></header>
    <div class="stats">
      <div class="stat"><div class="n"><span aria-hidden="true">🔥 </span>${currentStreak(state.fasts)}</div><div class="l">${t`Racha actual (días)`}</div></div>
      <div class="stat"><div class="n">${bestStreak(state.fasts)}</div><div class="l">${t`Mejor racha`}</div></div>
      <div class="stat"><div class="n">${Math.round(sums.hours)}</div><div class="l">${t`Horas en total`}</div></div>
      <div class="stat"><div class="n">${sums.completed}<span class="muted" style="font-size:16px">/${sums.count}</span></div><div class="l">${t`Ayunos completados`}</div></div>
    </div>

    <h2 class="section-title">${t`Últimos 7 días`}</h2>
    <div class="card">${weekChart(lastDays(state.fasts, 7), target)}</div>

    <h2 class="section-title">${t`Peso`}</h2>
    <div class="card">
      ${lastW ? `<div class="row" style="justify-content:space-between;margin-bottom:6px"><div><span class="big-num" style="font-size:32px">${lastW.kg.toFixed(1)}</span> <span class="muted">${t`kg`}</span></div>
        ${firstW !== lastW ? `<div class="chip">${t`${lastW.kg - firstW.kg <= 0 ? '↓' : '↑'} ${Math.abs(lastW.kg - firstW.kg).toFixed(1)} kg`}</div>` : ''}</div>` : ''}
      ${weightChart(state.weights)}
      ${losingTooFast(state.weights) ? `<p class="health-note doctor" role="note">${t`Bajas más de 1.5 kg por semana. Coméntalo con tu médico.`}</p>` : ''}
      <form class="row" id="weight-form" style="margin-top:10px">
        <input class="input" id="weight-input" type="text" inputmode="decimal" placeholder="${t`Peso de hoy (kg)`}" aria-label="${t`Peso en kilogramos`}" autocomplete="off">
        <button class="btn primary" type="submit">${t`Guardar`}</button>
      </form>
      ${state.weights.length ? `<button class="btn block" id="weights-btn">${t`Ver registros (${state.weights.length})`}</button>` : ''}
    </div>

    <div class="section-head"><h2 class="section-title">${t`Historial`}</h2><button class="btn small-btn" id="add-past">${t`＋ Añadir`}</button></div>
    <div class="card">${hist || `<div class="empty">${t`Aún no hay ayunos.`}</div>`}
      ${state.fasts.length > HISTORY_PREVIEW ? `<button class="btn block" id="history-btn">${t`Ver todo (${state.fasts.length})`}</button>` : ''}
    </div>

    <h2 class="section-title">${t`Insignias`}</h2>
    <div class="badges">${badges.map((b) => `<div class="badge ${b.earned ? 'on' : ''}" role="img" aria-label="${esc(b.title)}: ${b.earned ? t('conseguida') : esc(b.text)}"><span class="i" aria-hidden="true">${b.icon}</span><span class="t" aria-hidden="true">${esc(b.title)}</span></div>`).join('')}</div>
  </section>`;
}

function historySheet() {
  openSheet(`<h2>${t`Historial`}</h2><div>${state.fasts.map(histRow).join('')}</div><div class="actions"><button class="btn" data-close>${t`Cerrar`}</button></div>`, {
    onMount(sheet, close) {
      sheet.addEventListener('click', async (e) => {
        const id = e.target.closest('[data-edit-fast]')?.dataset.editFast;
        if (!id) return;
        await close();
        fastSheet(state.fasts.find((f) => f.id === id));
      });
    },
  });
}

// "Cuándo cuesta más": the findings behind the hard-hour card and nudges.
function hardHoursBlock() {
  return `
    <h2 class="section-title" id="hard-hours">${t`Cuándo cuesta más`}</h2>
    <details class="fold card"><summary>${t`Las horas y semanas difíciles`}</summary>
      <ul class="list" style="list-style:none;padding:0">${SUPPORT_ORDER.map((k) => SUPPORT_FACTS[k]).map((f) => `<li>${tag(f.label)}${esc(f.text)}${sciMark(f)}</li>`).join('')}</ul>
    </details>`;
}

// Fast description the support logic needs: when it started, its goal, and the person's first fast.
function supportFast(a = state.active) {
  if (!a) return null;
  const first = state.fasts.length ? state.fasts[state.fasts.length - 1].start : null;
  return { start: a.start, targetHours: a.targetHours, firstFastAt: first };
}

// Card shown on the timer during a hard moment (evening hunger peak). Off with the Perfil switch.
function supportCard(now = Date.now()) {
  if (!state.active || state.settings.supportOff) return '';
  const m = currentMoment(supportFast(), now);
  if (!m) return '';
  const extra = [m.weekend ? SUPPORT_CARD.weekend : '', m.early ? SUPPORT_CARD.early : ''].filter(Boolean).join(' ');
  return `
  <div class="card support-card" id="support-card" data-moment="${esc(m.id)}">
    <h2>${esc(SUPPORT_CARD.title)}</h2>
    <p>${esc(SUPPORT_CARD.evening)}${sciMark(SUPPORT_FACTS.clock)}</p>
    ${extra ? `<p>${esc(extra)}${sciMark(m.early ? SUPPORT_FACTS.twoWeeks : SUPPORT_FACTS.lapses)}</p>` : ''}
    <p class="muted">${esc(SUPPORT_CARD.tip)}${sciMark(SUPPORT_FACTS.weeks)}</p>
    <button class="btn block" id="support-ask">${t`🛡️ Pedir refuerzos a mi gremio`}</button>
  </div>`;
}

// Guía: safety first (stop signs open, the rest one tap away), then the evidence.
function viewGuide() {
  const brk = BREAKS.map((g, i) => {
    const color = { ok: 'var(--mint)', gray: 'var(--amber)', break: 'var(--alert)' }[g.level];
    return `<details class="fold brk-group" ${i === 0 ? 'open' : ''}><summary><span class="brk-head"><span class="d" style="background:${color}"></span>${esc(g.title)}</span></summary>
      ${g.items.map((it) => `<div class="brk-item">${esc(it.name)} ${tag(it.label)}${sciMark({ label: it.label, text: it.note ? `${it.name}: ${it.note}` : it.name, sources: it.sources })}${it.note ? `<div class="note">${esc(it.note)}</div>` : ''}</div>`).join('')}</details>`;
  }).join('');
  return `
  <section class="view">
    <header class="topbar"><div><h1 tabindex="-1">${t`Guía`}</h1></div></header>

    <div class="card alert">
      <h2>${t`Detente ya si notas`}</h2>
      <ul class="list">${safety.STOP_NOW.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <p class="action">${esc(safety.STOP_NOW_ACTION)}</p>
    </div>
    <details class="fold card alert">
      <summary>${t`Urgencias`}</summary>
      <ul class="list">${safety.EMERGENCY.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <p class="action">${esc(safety.EMERGENCY_ACTION)}</p>
    </details>
    <details class="fold card">
      <summary>${t`No ayunes sin médico si…`}</summary>
      <p class="muted small" style="margin-top:0">${t`No recomendado:`}</p>
      <ul class="list">${safety.NOT_RECOMMENDED.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <p class="muted small">${t`Solo con supervisión médica:`}</p>
      <ul class="list">${safety.MEDICAL_SUPERVISION.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    </details>

    ${phasesBlock()}

    ${hardHoursBlock()}

    <h2 class="section-title">${t`¿Rompe mi ayuno?`}</h2>
    <div class="card">${brk}<p class="small" style="margin:6px 0 0">${tag('CREENCIA')}${esc(BREAKS_MYTH.replace(/^[^:«]+: /, ''))}</p>
      <div class="src">${t`Fuente: que-rompe-el-ayuno.md (estudios leídos solo en resumen)`}</div></div>

    <h2 class="section-title">${t`Cómo romper el ayuno`}</h2>
    <div class="card"><p style="margin:0 0 8px">${esc(BREAK_FAST_TIPS.daily)}</p><p style="margin:0">${esc(BREAK_FAST_TIPS.long)}</p>
      <div class="src">${t`Fuente: informe general (fuentes sin comprobar una por una)`}</div></div>

    <p class="footer-note">${esc(safety.DISCLAIMER)}</p>
  </section>`;
}

// Perfil: your plan, alerts and your data. Everything that is a setting lives here.
function viewMe() {
  const notifOn = 'Notification' in window && Notification.permission === 'granted';
  return `
  <section class="view">
    <header class="topbar"><div><h1 tabindex="-1">${t`Perfil`}</h1></div></header>

    ${profileCard()}

    ${
      'Notification' in window
        ? `<h2 class="section-title">${t`Avisos`}</h2>
    <div class="card">
      <button class="btn block" style="margin-top:0" id="notif-btn" ${notifOn ? 'disabled' : ''}>${notifOn ? t('🔔 Aviso de meta activado') : t('🔔 Avisarme al llegar a la meta')}</button>
      <button class="btn block" id="support-btn" aria-pressed="${!state.settings.supportOff}">${state.settings.supportOff ? t('🕯️ Apoyo en horas difíciles: apagado') : t('🕯️ Apoyo en horas difíciles: encendido')}</button>
      <p class="muted small" style="margin:8px 2px 0">${t`Avisa con la app abierta. En iPhone, instálala en la pantalla de inicio.`}</p>
    </div>`
        : ''
    }

    ${foodUi.settingsCard(state)}

    <h2 class="section-title">${t`Pantalla`}</h2>
    <div class="card">
      <button class="btn block" style="margin-top:0" id="simple-btn" aria-pressed="${state.settings.simple === true}">${state.settings.simple ? t('Modo sencillo: encendido') : t('Modo sencillo: apagado')}</button>
      <p class="muted small" style="margin:8px 2px 0">${t`Solo el ayuno, con letra más grande y sin juego.`}</p>
    </div>

    <h2 class="section-title">${t`Idioma`}</h2>
    <div class="card">${langPicker()}</div>

    <h2 class="section-title">${t`Tus datos`}</h2>
    <div class="card">
      <p class="muted small" style="margin:0 2px 4px">${t`Se guardan solo en este dispositivo.`}</p>
      <button class="btn block" id="export-btn">${t`Exportar copia (JSON)`}</button>
      <label class="btn block" style="display:flex;align-items:center;justify-content:center">${t`Importar copia`}<input type="file" id="import-input" accept="application/json,.json" hidden></label>
      <button class="btn block danger" id="reset-btn">${t`Borrar todos los datos`}</button>
    </div>
  </section>`;
}

function viewRealmTab() {
  if (!state.game) {
    return `<section class="view"><header class="topbar"><div><h1 class="epic" tabindex="-1">${t`Reino`}</h1></div></header>
      <div class="card"><p>${t`Haz tu plan para crear tu personaje.`}</p><button class="cta start" id="survey-btn">${t`Hacer mi plan`}</button></div></section>`;
  }
  // The social entry goes right under the hero card.
  return realm.viewRealm(state, game()).replace('<!--social-->', social.entryCard());
}

// ---------- render ----------
function render() {
  if (location.hash === '#phases') history.replaceState(null, '', '#guide');
  tab = readTab();
  document.body.classList.toggle('simple', state.settings.simple === true);
  const first = renderedTab === null;
  const changed = renderedTab !== tab;
  const dir = first || !changed ? 0 : Math.sign(motion.TAB_ORDER.indexOf(tab) - motion.TAB_ORDER.indexOf(renderedTab));
  renderedTab = tab;
  document.title = t`${TAB_TITLES[tab]} · Fastheim`;
  document.querySelectorAll('.tab').forEach((b) => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  const y = window.scrollY;
  treeLife?.stop();
  treeLife = null;
  const swapped = motion.swapView(app, () => {
    app.innerHTML = { timer: viewTimer, realm: viewRealmTab, progress: viewProgress, guide: viewGuide, me: viewMe }[tab]();
    if (tab !== 'timer' && !state.active) setPhaseColor(PHASES[0]);
    bind();
    tick();
    window.scrollTo({ top: changed ? 0 : y });
  }, dir);
  const after = () => {
    if (changed) {
      if (first) motion.stagger(app);
      app.classList.add('fresh');
      clearTimeout(render.freshT);
      render.freshT = setTimeout(() => app.classList.remove('fresh'), 1600);
      motion.countUp(app);
      motion.moveTabPill(tabbar);
      // Move reading focus to the new screen (not on first paint, not while a dialog is open).
      if (!first && !app.inert) app.querySelector('h1')?.focus({ preventScroll: true });
      if (tab === 'guide' && openPhase) {
        document.getElementById(`phase-${openPhase}`)?.scrollIntoView({ block: 'start' });
        openPhase = null;
      }
    }
    app.querySelector('.proto.sel')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    pruneRive();
    hydrateRive(app).then(() => riveSet(heroKey(), 'fasting', !!state.active));
    const tree = app.querySelector('#tree-life');
    if (tree)
      treeLife = mountTreeLife(tree, {
        stage: Number(tree.dataset.stage),
        vitality: Number(tree.dataset.vitality),
        fasting: !!state.active,
        caption: app.querySelector('.tree-flow'),
        getDeeds: () => treeDeeds(state, Date.now()),
      });
  };
  if (dir) swapped.then(after);
  else after();
}

// Rive key of the hero's class (a dual class uses its first class).
function heroKey() {
  const g = game();
  return g ? String(g.classId).split('+')[0] : 'brasas';
}

function tick() {
  const a = state.active;
  if (!a) {
    if (tab === 'timer') {
      updateRing(0);
      const idle = document.getElementById('ring-sub');
      const text = idleSub(selectedProtocol().fastHours, Date.now());
      if (idle && idle.textContent !== text) idle.textContent = text;
    }
    return;
  }
  const now = Date.now();
  const p = progress(a.start, a.targetHours, now);
  const elapsedH = p.elapsedMs / HOUR;
  const phase = phaseAt(elapsedH);
  if (phase.id !== lastPhaseId) {
    const crossed = lastPhaseId !== null;
    lastPhaseId = phase.id;
    setPhaseColor(phase);
    if (crossed) {
      toast(t`Nueva etapa: ${phase.title}`);
      if (tab === 'timer' || tab === 'guide') render();
      const ring = document.querySelector('.ring-wrap');
      if (ring) {
        ring.classList.add('phase-up');
        setTimeout(() => ring.classList.remove('phase-up'), 1000);
      }
      return;
    }
  }
  if (p.done && !goalNotified) {
    goalNotified = true;
    if (now - (a.start + a.targetHours * HOUR) < 60_000) {
      toast(t('¡Meta alcanzada! 🎉'));
      if (!reduceMotion) launchConfetti(document.getElementById('confetti'), 90);
      notifyGoal();
    }
  }
  supportTick(now, p.done);
  if (tab !== 'timer') return;
  updateRing(p.ratio);
  if (state.game && Math.floor(now / 1000) % 15 === 0) realm.updateLiveStrip(state, game(), now);
  const timeEl = document.getElementById('ring-time');
  if (timeEl) timeEl.textContent = formatDuration(p.elapsedMs);
  const sub = document.getElementById('ring-sub');
  if (sub) sub.textContent = p.done ? t`Meta cumplida · +${formatHoursShort((p.elapsedMs - a.targetHours * HOUR) / HOUR)}` : t`Faltan ${formatDuration(p.remainingMs)}`;
  const ring = document.getElementById('ring-svg');
  const pctNow = String(Math.min(100, Math.floor(p.ratio * 100)));
  if (ring && ring.getAttribute('aria-valuenow') !== pctNow) {
    ring.setAttribute('aria-valuenow', pctNow);
    ring.setAttribute('aria-valuetext', p.done ? t('Meta cumplida') : t`${pctNow} %, faltan ${formatHoursShort(p.remainingMs / HOUR)}`);
  }
  const pct = document.getElementById('ring-pct');
  if (pct) pct.textContent = `${Math.floor(p.ratio * 100)} %`;
  const next = PHASES[PHASES.indexOf(phase) + 1];
  const nextEl = document.getElementById('phase-next');
  if (nextEl && p.done) nextEl.remove();
  else if (nextEl && next) nextEl.textContent = t`Siguiente: ${next.title} en ~${formatHoursShort(Math.max(0, next.fromHour - elapsedH))}`;
  document.querySelectorAll('.ring-tick').forEach((t) => t.classList.toggle('passed', elapsedH >= Number(t.dataset.h)));
}

// Hard-hour support: show or hide the card as the moment starts or ends, and send one nudge per moment.
let lastNudgeId = localStorage.getItem('fastheim.support.last');
let supportRendering = false;
function supportTick(now, done) {
  if (state.settings.supportOff) return;
  const fast = supportFast();
  const m = done ? null : currentMoment(fast, now);
  if (tab === 'timer') {
    const shown = document.getElementById('support-card')?.dataset.moment ?? null;
    if ((m?.id ?? null) !== shown && !supportRendering) {
      supportRendering = true; // render() calls tick() again: never loop
      try {
        render();
      } finally {
        supportRendering = false;
      }
      return;
    }
  }
  if (!m || !dueNudge(fast, now, lastNudgeId)) return;
  lastNudgeId = m.id;
  try {
    localStorage.setItem('fastheim.support.last', m.id);
  } catch {
    /* private mode: the nudge may repeat after a reload */
  }
  if (document.visibilityState === 'visible') {
    if (tab !== 'timer') toast(SUPPORT_NUDGE.title); // on the timer the card itself is the notice
  }
  else notify(SUPPORT_NUDGE.title, { body: SUPPORT_NUDGE.body, icon: 'icons/icon-192.png', tag: 'support' });
}

async function notify(title, opts) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) reg.showNotification(title, opts);
  else new Notification(title, opts);
}

async function notifyGoal() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker?.getRegistration();
  const opts = { body: t('Llegaste a tu meta de ayuno. Termínalo cuando quieras.'), icon: 'icons/icon-192.png', tag: 'goal' };
  if (reg) reg.showNotification(t('Meta alcanzada'), opts);
  else new Notification(t('Meta alcanzada'), opts);
}

// ---------- actions ----------
function startFlow(startMs = Date.now()) {
  const proto = selectedProtocol();
  const begin = () => {
    if (state.active) return; // double tap
    goalNotified = Date.now() - startMs >= proto.fastHours * HOUR;
    commit(store.startFast(state, { start: startMs, targetHours: proto.fastHours, protocolId: proto.id }));
    const ring = document.querySelector('.ring-wrap');
    if (ring && !reduceMotion) {
      ring.classList.add('ignite');
      setTimeout(() => ring.classList.remove('ignite'), 1200);
      motion.sparks(ring, { count: 26 });
    }
    riveSet(heroKey(), 'fasting', true);
  };
  const long = needsMedicalWarning(proto.fastHours);
  // A 'stop' result from the health filter asks for the doctor's backing on every start.
  const stop = !long && healthStatus()?.status === 'stop';
  if (!long && !stop) return begin();
  openSheet(
    `<h2>${t`⚕️ Supervisión médica`}</h2><p>${long ? esc(safety.MEDICAL_WARNING) : t('Según tus respuestas, no se recomienda ayunar sin tu médico.')}</p>
    <label class="check"><input type="checkbox" id="med-ok"> ${long ? t`Entiendo el aviso y haré este ayuno con supervisión médica.` : t`Hago este ayuno con mi médico.`}</label>
    <div class="actions"><button class="cta start" id="med-go" disabled>${t`Empezar ${esc(proto.name)}`}</button><button class="btn" data-close>${t`Cancelar`}</button></div>`,
    {
      onMount(sheet, close) {
        const cb = sheet.querySelector('#med-ok');
        const btn = sheet.querySelector('#med-go');
        cb.addEventListener('change', () => (btn.disabled = !cb.checked));
        btn.addEventListener('click', async () => {
          commit({ ...state, settings: { ...state.settings, medicalAckAt: Date.now() } }, { rerender: false });
          await close();
          begin();
        });
      },
    },
  );
}

// Start times: not in the future, not older than the longest fast the app allows.
function startError(ms, now = Date.now()) {
  if (!ms) return t('Elige una fecha y hora.');
  if (ms > now) return t('Elige una hora pasada.');
  if (now - ms > MAX_START_AGE_HOURS * HOUR) return t('El inicio no puede ser de hace más de 7 días.');
  return null;
}

function pastStartSheet() {
  const def = Date.now() - HOUR;
  openSheet(
    `<h2>${t`¿Cuándo empezaste?`}</h2><p class="muted">${t`Ajusta la hora de tu última comida.`}</p>
    <label class="field" for="ps">${t`Inicio`}</label><input class="input" style="width:100%" type="datetime-local" id="ps" value="${toLocalInputValue(def)}" max="${toLocalInputValue(Date.now())}">
    <div class="actions"><button class="cta start" id="ps-go">${t`Empezar desde esa hora`}</button><button class="btn" data-close>${t`Cancelar`}</button></div>`,
    {
      onMount(sheet, close) {
        sheet.querySelector('#ps-go').addEventListener('click', async () => {
          const ms = fromLocalInputValue(sheet.querySelector('#ps').value);
          const err = startError(ms);
          if (err) return toast(err);
          await close();
          startFlow(ms);
        });
      },
    },
  );
}

function editStartSheet() {
  openSheet(
    `<h2>${t`Editar inicio`}</h2>
    <label class="field" for="es">${t`Inicio del ayuno`}</label><input class="input" style="width:100%" type="datetime-local" id="es" value="${toLocalInputValue(state.active.start)}" max="${toLocalInputValue(Date.now())}">
    <div class="actions"><button class="btn primary" id="es-save">${t`Guardar`}</button><button class="btn" data-close>${t`Cerrar`}</button>
    <button class="btn danger" id="es-cancel-fast">${t`Descartar este ayuno`}</button></div>`,
    {
      onMount(sheet, close) {
        sheet.querySelector('#es-save').addEventListener('click', async () => {
          const ms = fromLocalInputValue(sheet.querySelector('#es').value);
          const err = startError(ms);
          if (err) return toast(err);
          try {
            const next = store.editActiveStart(state, ms);
            goalNotified = Date.now() - ms >= next.active.targetHours * HOUR;
            await close();
            commit(next);
          } catch (e) {
            toast(e.message);
          }
        });
        confirmTap(sheet.querySelector('#es-cancel-fast'), t('¿Seguro? Toca otra vez para descartar'), async () => {
          await close();
          commit(store.cancelFast(state));
          toast(t('Ayuno descartado.'));
        });
      },
    },
  );
}

const MIN_FAST_MS = 5 * 60 * 1000;

function endSheet(opts = {}) {
  const a = state.active;
  openSheet(
    `<h2>${t`¿Terminar el ayuno?`}</h2>
    <p class="muted" id="end-summary"></p>
    <label class="field" for="ee">${t`Fin`}</label><input class="input" style="width:100%" type="datetime-local" id="ee" value="${toLocalInputValue(Date.now())}" min="${toLocalInputValue(a.start)}" max="${toLocalInputValue(Date.now())}">
    <div class="actions"><button class="cta start" id="ee-go">${t`Terminar`}</button><button class="btn" data-close>${t`Seguir ayunando`}</button></div>`,
    {
      onMount(sheet, close) {
        const input = sheet.querySelector('#ee');
        const summary = sheet.querySelector('#end-summary');
        // The field only has minutes: unless the user edits it, the fast ends at this very moment.
        let touched = false;
        const endMs = () => (touched ? fromLocalInputValue(input.value) ?? Date.now() : Date.now());
        const upd = () => {
          const h = (endMs() - a.start) / HOUR;
          summary.textContent = h >= a.targetHours ? t`Llevas ${formatHoursShort(h)}. Meta cumplida.` : t`Llevas ${formatHoursShort(Math.max(0, h))} de ${a.targetHours} h.`;
        };
        input.addEventListener('input', () => {
          touched = true;
          upd();
        });
        upd();
        const goBtn = sheet.querySelector('#ee-go');
        goBtn.addEventListener('click', async () => {
          if (goBtn.disabled || !state.active) return;
          goBtn.disabled = true;
          const end = Math.min(Math.max(endMs(), a.start), Date.now());
          if (end - a.start < MIN_FAST_MS) {
            // An accidental start is not a fast: nothing to record or celebrate.
            await close();
            commit(store.cancelFast(state));
            toast(t('Menos de 5 min: no se guardó.'));
            return;
          }
          const before = earnedBadges(state.fasts, state.weights).filter((b) => b.earned).map((b) => b.id);
          const gBefore = game();
          const { state: next, fast } = store.endFast(state, end, { safeStop: opts.safeStop === true });
          await close();
          commit(next);
          celebrate(fast, before, gBefore);
        });
      },
    },
  );
}

// El Alto Consejo bears witness: boss felled > guard completed > early retreat.
function councilVerdict(fast, ok, gAfter) {
  const boss = gAfter ? realm.bossFelledBy(gAfter, fast.id) : null;
  if (boss) return guardianBlock('bossDown', fast.id, { name: boss.name.split(',')[0] });
  return guardianBlock(ok ? 'fastDone' : 'fastShort', fast.id);
}

function celebrate(fast, badgesBefore, gBefore = null) {
  const gAfter = gBefore ? game() : null;
  const h = fastHours(fast);
  const ok = isCompleted(fast);
  const newBadges = earnedBadges(state.fasts, state.weights).filter((b) => b.earned && !badgesBefore.includes(b.id));
  const streak = currentStreak(state.fasts);
  const shown = newBadges[0];
  openSheet(
    `<div class="celebrate">
      <div class="medal">${ok ? (shown ? shown.icon : '✨') : '🌙'}</div>
      <h2>${ok ? t('¡Ayuno completado!') : t('Ayuno registrado')}</h2>
      <div class="big-num">${esc(formatHoursShort(h))}</div>
      ${ok ? `<p class="muted">${t`Racha: ${streak} ${streak === 1 ? t('día') : t('días')} 🔥`}</p>` : ''}
      ${gAfter ? realm.battleResult(gBefore, gAfter, fast.id, h) : ''}
      ${newBadges.map((b) => `<div class="chip" style="margin:4px">${t`${b.icon} Nueva insignia: ${esc(b.title)}`}</div>`).join('')}
      ${councilVerdict(fast, ok, gAfter)}
      ${social.publishBlock(fast, gAfter?.scores.get(fast.id)?.damage ?? 0)}
      ${state.fasts.length === 1 || h >= 24 ? `<div class="card" style="text-align:left;margin-top:16px"><h2>${t`Al romper el ayuno`}</h2><p style="margin:0">${esc(h >= 24 ? BREAK_FAST_TIPS.long : BREAK_FAST_TIPS.daily)}</p></div>` : ''}
      <div class="actions"><button class="cta start" data-close>${t`Listo`}</button></div>
    </div>`,
    {
      onMount(sheet, close) {
        realm.animateHp(sheet);
        const battle = sheet.querySelector('.battle');
        if (battle) {
          motion.impact(battle, { delay: 380 });
          setTimeout(() => riveFire(heroKey(), battle.classList.contains('won') ? 'victory' : 'hit'), 380);
          const bossKey = battle.querySelector('.bb-icon')?.dataset.rive;
          if (bossKey) setTimeout(() => riveFire(bossKey, battle.classList.contains('won') ? 'victory' : 'hit'), 380);
          if (battle.classList.contains('won')) setTimeout(() => motion.sparks(battle.querySelector('.bb-icon'), { count: 30 }), 700);
        } else if (ok) riveFire(heroKey(), 'victory');
        riveSet(heroKey(), 'fasting', false);
        sheet.querySelector('#share-boss')?.addEventListener('click', async () => {
          await close();
          shareSheet(ctx(), game(), { kind: 'boss' });
        });
        social.bindPublish(sheet, fast, gAfter?.scores.get(fast.id)?.damage ?? 0, toast);
      },
    },
  );
  if (ok && !reduceMotion) launchConfetti(document.getElementById('confetti'), 160);
}

function customSheet() {
  openSheet(
    `<h2>${t`Ayuno personalizado`}</h2>
    <form id="ch-form"><label class="field" for="ch">${t`Horas de ayuno`}</label>
    <input class="input" style="width:100%" type="number" inputmode="numeric" id="ch" min="1" max="${MAX_CUSTOM_HOURS}" value="${selectedProtocol().fastHours}">
    <p class="muted small">${t`De 48 horas en adelante: solo con supervisión médica.`}</p>
    <div class="actions"><button class="btn primary" type="submit">${t`Usar`}</button><button type="button" class="btn" data-close>${t`Cancelar`}</button></div></form>`,
    {
      onMount(sheet, close) {
        sheet.querySelector('#ch-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            const p = customProtocol(sheet.querySelector('#ch').value);
            await close();
            commit({ ...state, settings: { ...state.settings, protocolId: p.id } });
          } catch {
            toast(t`Elige entre 1 y ${MAX_CUSTOM_HOURS} horas.`);
          }
        });
      },
    },
  );
}

function fastSheet(fast) {
  const isNew = !fast;
  const f = fast ?? { start: Date.now() - 17 * HOUR, end: Date.now() - HOUR, targetHours: selectedProtocol().fastHours };
  openSheet(
    `<h2>${isNew ? t('Añadir ayuno') : t('Editar ayuno')}</h2>
    <label class="field" for="fs">${t`Inicio`}</label><input class="input" style="width:100%" type="datetime-local" id="fs" value="${toLocalInputValue(f.start)}">
    <label class="field" for="fe">${t`Fin`}</label><input class="input" style="width:100%" type="datetime-local" id="fe" value="${toLocalInputValue(f.end)}">
    <label class="field" for="ft">${t`Meta (horas)`}</label><input class="input" style="width:100%" type="number" inputmode="numeric" id="ft" min="1" max="${MAX_CUSTOM_HOURS}" value="${f.targetHours}">
    <div class="actions"><button class="btn primary" id="fs-save">${t`Guardar`}</button><button class="btn" data-close>${t`Cancelar`}</button>
    ${isNew ? '' : `<button class="btn danger" id="fs-del">${t`Borrar`}</button>`}</div>`,
    {
      onMount(sheet, close) {
        sheet.querySelector('#fs-save').addEventListener('click', async () => {
          const start = fromLocalInputValue(sheet.querySelector('#fs').value);
          const end = fromLocalInputValue(sheet.querySelector('#fe').value);
          const targetHours = Math.round(Number(sheet.querySelector('#ft').value));
          if (!start || !end || end <= start) return toast(t('El fin debe ser después del inicio.'));
          if (end > Date.now()) return toast(t('El fin no puede estar en el futuro.'));
          if (end - start > MAX_CUSTOM_HOURS * HOUR) return toast(t`Un ayuno no puede durar más de ${MAX_CUSTOM_HOURS} h.`);
          if (!(targetHours >= 1 && targetHours <= MAX_CUSTOM_HOURS)) return toast(t('Meta no válida.'));
          let next;
          if (isNew) {
            next = { ...state, fasts: [{ id: store.newId(), start, end, targetHours, protocolId: `custom-${targetHours}`, note: '' }, ...state.fasts].sort((x, y) => y.start - x.start) };
          } else {
            next = store.updateFast(state, f.id, { start, end, targetHours });
          }
          await close();
          commit(next);
        });
        const del = sheet.querySelector('#fs-del');
        if (del)
          confirmTap(del, t('¿Seguro? Toca otra vez para borrar'), async () => {
            await close();
            commit(store.deleteFast(state, f.id));
            toast(t('Ayuno borrado.'));
          });
      },
    },
  );
}

function weightsSheet() {
  const rows = [...state.weights]
    .reverse()
    .map((w) => `<div class="hist"><div class="main">${t`<b>${w.kg.toFixed(1)} kg</b>`}<div class="when">${esc(cap(formatDay(w.at)))}, ${esc(formatClock(w.at))}</div></div>
      <button class="icon-btn" data-del-weight="${esc(w.id)}" aria-label="${t`Borrar registro`}">✕</button></div>`)
    .join('');
  openSheet(`<h2>${t`Registros de peso`}</h2><div>${rows}</div><div class="actions"><button class="btn" data-close>${t`Cerrar`}</button></div>`, {
    onMount(sheet) {
      sheet.querySelectorAll('[data-del-weight]').forEach((btn) =>
        confirmTap(btn, t('Borrar'), () => {
          commit(store.deleteWeight(state, btn.dataset.delWeight));
          btn.closest('.hist').remove();
        }),
      );
    },
  });
}

function startSurvey(dismissable) {
  runSurvey({
    initial: state.profile ?? {},
    dismissable,
    onDone(profile, result) {
      // Any health flag starts at the gentlest protocol, never the 16:8 default. A running fast keeps its own.
      const protocolId = state.active ? null : result.protocolId ?? '12-12';
      commit(store.saveProfile(state, profile, { protocolId }), { rerender: false });
      go('timer');
    },
  });
}

function profileCard() {
  const p = state.profile;
  if (!p) {
    return `<div class="card"><p style="margin-top:0">${t`Aún no tienes plan.`}</p><button class="cta start" id="survey-btn">${t`Hacer mi plan`}</button></div>`;
  }
  const r = evaluate(p);
  const proto = r.protocolId ? resolveProtocol(r.protocolId) : null;
  const status = { ok: t('Sin alertas de salud'), doctor: t('Habla con tu médico antes de empezar.'), stop: t('No se recomienda ayunar sin tu médico.') }[r.status];
  return `<h2 class="section-title">${t`Mi plan`}</h2>
    <div class="card" id="my-plan">
      ${proto ? `<div class="stat-line"><b>${esc(proto.name)}</b><span class="muted small">${esc(plainProtocol(proto))}</span></div>` : ''}
      <p class="small muted" style="margin:8px 2px 0">${t`${esc(EXPERIENCE[p.experience].label)} · IMC ${r.bmi?.toFixed(1) ?? '—'} (peso inicial)`}</p>
      ${r.status === 'ok' ? `<p class="small muted" style="margin:4px 2px 0">${esc(status)}</p>` : `<div class="sv-status ${r.status}" style="margin:12px 0 0"><b>${esc(status)}</b>${reasonsList(r.reasons)}</div>`}
      ${
        proto
          ? `<details class="fold" style="margin-top:10px"><summary>${t`Cómo avanzar`}</summary><ol class="sv-plan">${r.plan.map((s) => `<li><b>${esc(s.when)}:</b> ${esc(s.text)}</li>`).join('')}</ol>
        <div class="src">${t`Fuente: informe general §5, progresión basada en la práctica de los ensayos (fuentes sin comprobar una por una).`}</div></details>`
          : ''
      }
      <button class="btn block" id="survey-btn">${t`Rehacer mi plan`}</button>
    </div>`;
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function bind() {
  const $ = (sel) => app.querySelector(sel);
  foodUi.bind(app, { get: () => state, commit, openSheet, toast });
  app.querySelectorAll('[data-proto]').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.proto === 'custom') return customSheet();
      commit({ ...state, settings: { ...state.settings, protocolId: b.dataset.proto } });
    }),
  );
  $('#start-btn')?.addEventListener('click', () => startFlow());
  $('#past-btn')?.addEventListener('click', pastStartSheet);
  $('#end-btn')?.addEventListener('click', endSheet);
  $('#edit-start')?.addEventListener('click', editStartSheet);
  const pc = $('#phase-card');
  const toPhase = () => {
    openPhase = pc.dataset.phase;
    go('guide');
  };
  pc?.addEventListener('click', toPhase);
  pc?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    toPhase();
  });
  $('#health-note')?.addEventListener('click', () => go('me'));
  $('#history-btn')?.addEventListener('click', historySheet);
  $('#add-past')?.addEventListener('click', () => fastSheet(null));
  app.querySelectorAll('[data-edit-fast]').forEach((b) =>
    b.addEventListener('click', () => fastSheet(state.fasts.find((f) => f.id === b.dataset.editFast))),
  );
  $('#weight-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      commit(store.addWeight(state, String($('#weight-input').value).replace(',', '.')));
      toast(t('Peso guardado.'));
    } catch (err) {
      toast(err.message);
    }
  });
  $('#weights-btn')?.addEventListener('click', weightsSheet);
  $('#survey-btn')?.addEventListener('click', () => startSurvey(!!state.profile));
  $('#stop-btn')?.addEventListener('click', () => realm.stopSheet(ctx(), () => endSheet({ safeStop: true })));
  $('#class-btn')?.addEventListener('click', () => realm.classSheet(ctx()));
  $('#share-btn')?.addEventListener('click', () => shareSheet(ctx(), game()));
  $('#asedio-btn')?.addEventListener('click', () => {
    const can = canPlayAsedio(state.game.minigames);
    if (!can.ok) return toast(can.reason);
    const ws = weekStart(Date.now());
    clearInterval(tickTimer);
    const resume = () => (tickTimer = setInterval(tick, 1000));
    playAsedio({
      classParts: classInfo(game().classId).parts,
      freeTowers: freeTowers(weekHoursForAsedio(state.fasts, ws, nextWeek(ws))),
      onStop: () => {
        resume();
        if (state.active) realm.stopSheet(ctx(), () => endSheet({ safeStop: true }));
      },
      onFinish: ({ stars, wave, held }) => {
        resume();
        commit({ ...state, game: { ...state.game, minigames: recordAsedio(state.game.minigames, stars) } });
        openSheet(`<div class="celebrate"><div class="medal">${held ? '🏰' : '🌫️'}</div><h2 class="epic">${held ? t('¡El campamento resistió!') : t('La niebla pasó esta vez')}</h2>
          <div class="big-num">${held ? '★'.repeat(stars) : t`Oleada ${wave}`}</div>
          <p class="muted">${held ? t('Los restos de la batalla adornan tu Árbol.') : t('Mañana puedes volver a defender.')}</p>
          <div class="actions"><button class="cta start" data-close>${t`Listo`}</button></div></div>`);
        if (held && !reduceMotion) launchConfetti(document.getElementById('confetti'), 120);
      },
    });
  });
  $('#forja-btn')?.addEventListener('click', () => {
    const can = canPlayForja(!!state.active);
    if (!can.ok) return toast(can.reason);
    playForja({
      extra: game().defeated,
      onFinish: ({ tier, score }) => {
        const prev = state.game.minigames.forja.bestTier;
        commit({ ...state, game: { ...state.game, minigames: recordForja(state.game.minigames, tier, score) } });
        if (tier > prev) toast(t`Nueva runa forjada: ${RUNE_NAMES[tier - 1]}. Ya adorna tu Árbol.`);
      },
    });
  });
  $('#luz-btn')?.addEventListener('click', () => {
    const can = canPlayLuz(state.game.minigames, !!state.active);
    if (!can.ok) return toast(can.reason);
    clearInterval(tickTimer);
    playLuz({
      onStop: () => {
        tickTimer = setInterval(tick, 1000);
        realm.stopSheet(ctx(), () => endSheet({ safeStop: true }));
      },
      onFinish: (score) => {
        tickTimer = setInterval(tick, 1000);
        const res = recordLuz(state.game.minigames, score);
        commit({ ...state, game: { ...state.game, minigames: res.mg } });
        openSheet(`<div class="celebrate"><div class="medal">✨</div><h2 class="epic">${res.record ? t('¡Nuevo récord!') : t('Luz Errante')}</h2>
          <div class="big-num">${score}</div><p class="muted">${res.leaves ? t`+${res.leaves} ${res.leaves === 1 ? t('hoja') : t('hojas')} para tu Árbol 🍃` : t('Sigue practicando: 100 puntos dan una hoja.')}</p>
          <div class="actions"><button class="cta start" data-close>${t`Listo`}</button></div></div>`);
      },
    });
  });
  $('#rank-btn')?.addEventListener('click', () => realm.rankSheet(ctx()));
  $('#social-btn')?.addEventListener('click', () => social.openSocial(ctx(), game()));
  $('#support-ask')?.addEventListener('click', () => social.openSocial(ctx(), game(), { tab: 'vigils' }));
  $('#rank-offer')?.addEventListener('click', () => realm.readyCheckSheet(ctx(), game().rankOffer));
  $('#skip-boss')?.addEventListener('click', () => commit({ ...state, game: skipRetiredBoss(state.game) }));
  $('#rest-btn')?.addEventListener('click', () => {
    commit({ ...state, game: rest(state.game) });
    toast(t('Bendición del Árbol: +5 % en tu próximo ayuno.'));
    guardianSheet(openSheet, 'rest', Date.now());
  });
  app.querySelectorAll('[data-habit]').forEach((b) =>
    b.addEventListener('click', () => {
      // Update in place: re-rendering the whole Reino would rebuild its canvases on every tap.
      commit({ ...state, game: toggleHabit(state.game, b.dataset.habit) }, { rerender: false });
      const on = !b.classList.contains('on');
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      const n = app.querySelectorAll('.habit.on').length;
      const bonus = $('#habit-bonus');
      if (bonus) bonus.innerHTML = realm.habitBonusText(Math.round(Math.min(HABIT_BONUS_MAX, n * HABIT_BONUS_EACH) * 100));
    }),
  );
  bindLangPicker(app);
  $('#export-btn')?.addEventListener('click', () => {
    const d = new Date();
    download(`fastheim-respaldo-${d.toISOString().slice(0, 10)}.json`, store.exportJson(state));
  });
  $('#import-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    let next;
    try {
      next = store.importJson(await file.text());
    } catch (err) {
      return toast(err.message || t('No se pudo importar.'));
    }
    const apply = () => {
      const merged = { ...next, profile: next.profile ?? state.profile, settings: { ...next.settings, safetyAcceptedAt: next.settings.safetyAcceptedAt ?? state.settings.safetyAcceptedAt } };
      commit(merged.profile ? store.ensureGame(merged) : merged);
      toast(t('Copia importada.'));
    };
    if (!state.fasts.length && !state.active && !state.weights.length) return apply();
    openSheet(
      `<h2>${t`¿Reemplazar tus datos?`}</h2><p>${t`La copia sustituye lo que hay en este dispositivo: ${state.fasts.length} ${state.fasts.length === 1 ? t('ayuno') : t('ayunos')}${state.active ? t(', tu ayuno en curso') : ''}, tu peso y tu progreso en el Reino.`}</p>
      <div class="actions"><button class="btn" data-close>${t`Cancelar`}</button><button class="btn danger" id="im-go">${t`Reemplazar`}</button></div>`,
      {
        onMount(sheet, close) {
          sheet.querySelector('#im-go').addEventListener('click', async () => {
            await close();
            apply();
          });
        },
      },
    );
  });
  $('#reset-btn')?.addEventListener('click', () =>
    openSheet(
      `<h2>${t`¿Borrar todo?`}</h2><p>${t`Se borrarán tu historial, tu peso, tu ayuno en curso y tu progreso en el Reino. Tu plan se conserva. Exporta una copia antes si la quieres guardar.`}</p>
      <div class="actions"><button class="btn" data-close>${t`Cancelar`}</button><button class="btn danger" id="rs-go">${t`Borrar todo`}</button></div>`,
      {
        onMount(sheet, close) {
          sheet.querySelector('#rs-go').addEventListener('click', async () => {
            await close();
            const blank = { ...store.emptyState(), profile: state.profile, settings: { ...store.emptyState().settings, protocolId: state.settings.protocolId, safetyAcceptedAt: state.settings.safetyAcceptedAt } };
            commit(blank.profile ? store.ensureGame(blank) : blank);
            toast(t('Datos borrados.'));
          });
        },
      },
    ),
  );
  $('#simple-btn')?.addEventListener('click', () => {
    const { simple, ...rest } = state.settings;
    commit({ ...state, settings: simple ? rest : { ...rest, simple: true } });
  });
  $('#support-btn')?.addEventListener('click', () => {
    const { supportOff, ...others } = state.settings;
    commit({ ...state, settings: supportOff ? others : { ...others, supportOff: true } });
  });
  $('#notif-btn')?.addEventListener('click', async () => {
    const res = await Notification.requestPermission();
    toast(res === 'granted' ? t('Aviso activado.') : t('Permiso no concedido.'));
    render();
  });
}

// ---------- boot ----------
bindScience(openSheet);
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => go(b.dataset.tab)));
window.addEventListener('hashchange', render);
motion.installPressFeedback(document);
window.addEventListener('resize', () => motion.moveTabPill(tabbar));
window.addEventListener('storage', (e) => {
  if (e.key === store.STORAGE_KEY) {
    state = store.load(localStorage);
    setGender(state.profile?.sex);
    render();
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) tick();
});

// Magic-link return from the social sign-in: clean the URL first, then open the Consejo.
social.syncVigil(state.active);
social.handleAuthRedirect().then((ok) => {
  if (!ok) return;
  toast(t('Sesión iniciada en El Gran Consejo.'));
  social.openSocial(ctx(), game());
});
if (state.active) goalNotified = Date.now() - state.active.start >= state.active.targetHours * HOUR;
render();
clearInterval(tickTimer);
tickTimer = setInterval(tick, 1000);
if (!state.profile) startSurvey(false);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

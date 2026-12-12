import * as store from './core/store.js';
import { PROTOCOLS, resolveProtocol, customProtocol, needsMedicalWarning, eatingWindowHours, MAX_CUSTOM_HOURS } from './core/protocols.js';
import { PHASES, PHASE_NOTE, LABELS, phaseAt, phasesForTarget } from './core/phases.js';
import { HOUR, formatDuration, formatHoursShort, formatClock, formatDay, toLocalInputValue, fromLocalInputValue } from './core/time.js';
import { progress, currentStreak, bestStreak, totals, lastDays, earnedBadges, fastHours, isCompleted } from './core/stats.js';
import * as safety from './content/safety.js';
import { BREAKS, BREAKS_MYTH, BREAK_FAST_TIPS, MOTIVATION } from './content/guide.js';
import { launchConfetti } from './ui/confetti.js';
import { runSurvey } from './ui/survey-ui.js';
import { GOALS, EXPERIENCE, evaluate } from './core/survey.js';
import { setGender, deriveGame, toggleHabit, rest, skipRetiredBoss, weekStart, nextWeek, classInfo } from './core/game.js';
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

const app = document.getElementById('app');
const sheetRoot = document.getElementById('sheet-root');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let state = store.load(localStorage);
if (state.profile && !state.game) state = store.ensureGame(state);
setGender(state.profile?.sex);
let tab = readTab();
let renderedTab = null;
let tickTimer = null;
let lastPhaseId = null;
let goalNotified = false;

// ---------- helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const tagClass = (label) => label.split(' ')[0];
const tag = (label) => `<span class="tag ${tagClass(label)}" title="${esc(LABELS[label] ?? '')}">${esc(label)}</span>`;
const sourceLine = (sources) =>
  `<div class="src">Fuente: ${sources.map((s) => `${esc(s.ref)}${s.read === 'resumen' ? ' (leído solo en resumen)' : ''}`).join(' · ')}</div>`;

function commit(next, { rerender = true } = {}) {
  state = next;
  setGender(state.profile?.sex);
  store.save(localStorage, state);
  if (rerender) render();
  social.syncVigil(state.active);
}

function clockWithDay(ms, now) {
  const days = Math.round((new Date(ms).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
  const prefix = days === 0 ? '' : days === 1 ? 'mañana ' : days === -1 ? 'ayer ' : `${cap(formatDay(ms))} `;
  return prefix + formatClock(ms);
}

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast glass';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2700);
}

function readTab() {
  const t = location.hash.replace('#', '');
  return ['timer', 'realm', 'phases', 'progress', 'guide'].includes(t) ? t : 'timer';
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
  return resolveProtocol(state.settings.protocolId) ?? PROTOCOLS[2];
}

function setPhaseColor(phase) {
  document.documentElement.style.setProperty('--phase', phase.color);
}

// ---------- sheets ----------
function openSheet(html, { dismissable = true, onMount } = {}) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `<div class="sheet glass" role="dialog" aria-modal="true"><div class="grabber"></div>${html}</div>`;
  const sheet = backdrop.firstElementChild;
  const close = () =>
    new Promise((resolve) => {
      sheet.classList.add('closing');
      backdrop.classList.add('closing');
      setTimeout(() => {
        backdrop.remove();
        resolve();
      }, reduceMotion ? 0 : 250);
    });
  if (dismissable) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
  }
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) close();
  });
  sheetRoot.appendChild(backdrop);
  onMount?.(sheet, close);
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
      return `<circle class="ring-tick" data-h="${p.fromHour}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" style="color:${p.color};stroke:${p.color}"><title>${p.fromHour} h</title></circle>`;
    })
    .join('');
  return `
  <svg viewBox="0 0 320 320" role="img" aria-label="Progreso del ayuno">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FFB547"/>
        <stop offset="0.35" stop-color="#3DDC97"/>
        <stop offset="0.7" stop-color="#2EC5E8"/>
        <stop offset="1" stop-color="#8B7CFF"/>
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
  const proto = a ? resolveProtocol(a.protocolId) ?? customProtocol(a.targetHours) : selectedProtocol();
  const target = a ? a.targetHours : proto.fastHours;
  const streak = currentStreak(state.fasts);
  const now = Date.now();
  const gd = a ? game() : null;
  const elapsedH = a ? (now - a.start) / HOUR : 0;
  const phase = phaseAt(elapsedH);
  setPhaseColor(a ? phase : PHASES[0]);
  lastPhaseId = a ? phase.id : null;

  const protoChips = PROTOCOLS.map(
    (p) => `<button class="proto ${p.id === proto.id ? 'sel' : ''} ${needsMedicalWarning(p.fastHours) ? 'med' : ''}" data-proto="${p.id}">
      <b>${esc(p.name)}</b><span>${esc(p.level)}</span></button>`,
  ).join('');
  const isCustom = proto.id.startsWith('custom');

  return `
  <section class="view">
    <header class="topbar">
      <div class="brand-logo rive-slot" data-rive="logo" data-size="44" aria-hidden="true"><img src="img/logo/logo-96.jpg" width="44" height="44" alt=""></div>
      <div class="topbar-title">
        <h1>${a ? 'Ayunando' : 'Hoy'}</h1>
        <div class="sub">${esc(cap(formatDay(now)))}</div>
      </div>
      ${a ? '<button class="chip stop-chip" id="stop-btn">✋ Detente</button>' : `<span class="chip" aria-label="Racha"><span class="flame">🔥</span>${streak} ${streak === 1 ? 'día' : 'días'}</span>`}
    </header>

    <div class="ring-wrap">
      ${ringSvg(target, a ? false : null)}
      <div class="ring-center">
        <div class="ring-state" id="ring-state">${a ? esc(phase.title) : 'Listo para empezar'}</div>
        <div class="ring-time" id="ring-time">${a ? formatDuration(now - a.start) : formatHoursShort(target).replace(' ', ' ')}</div>
        <div class="ring-sub" id="ring-sub">${a ? '' : esc(proto.name) + (eatingWindowHours(target) ? ` · ventana de ${eatingWindowHours(target)} h` : '')}</div>
        ${a ? '<div class="ring-pct" id="ring-pct"></div>' : ''}
      </div>
    </div>

    ${
      a
        ? `<div class="times">
        <button class="time-box" id="edit-start"><div class="k">Inicio <span class="edit">Editar</span></div><div class="v">${esc(clockWithDay(a.start, now))}</div></button>
        <div class="time-box"><div class="k">Meta · ${esc(formatHoursShort(target))}</div><div class="v">${esc(clockWithDay(a.start + target * HOUR, now))}</div></div>
      </div>
      ${needsMedicalWarning(target) ? `<div class="medical-banner">⚕️<div>${esc(safety.MEDICAL_WARNING)}</div></div>` : ''}
      ${gd ? realm.liveStrip(state, gd, now) : ''}
      <button class="cta end glass" id="end-btn">Terminar ayuno</button>`
        : `<div class="protocols" role="listbox" aria-label="Protocolos">${protoChips}
          <button class="proto ${isCustom ? 'sel' : ''}" data-proto="custom"><b>${isCustom ? esc(proto.name) : '＋'}</b><span>Personalizado</span></button></div>
        <p class="proto-desc">${esc(proto.description)}</p>
        ${needsMedicalWarning(target) ? `<div class="medical-banner">⚕️<div>${esc(safety.MEDICAL_WARNING)}</div></div>` : ''}
        <button class="cta start" id="start-btn">Empezar ayuno</button>
        <button class="btn block" id="past-btn" style="background:transparent;border:0;color:var(--muted)">Empecé antes · ajustar hora</button>`
    }

    ${a ? phaseCard(phase, elapsedH) : ''}
    <div class="motivation" id="motivation">${esc(MOTIVATION[Math.floor(now / 3.6e6) % MOTIVATION.length])}</div>
  </section>`;
}

function phaseCard(phase, elapsedH) {
  const idx = PHASES.indexOf(phase);
  const next = PHASES[idx + 1];
  const fact = phase.facts[0];
  const range = Number.isFinite(phase.toHour) ? `${phase.fromHour}–${phase.toHour} h aprox.` : `Más de ${phase.fromHour} h`;
  const nextIn = next ? Math.max(0, next.fromHour - elapsedH) : 0;
  return `
  <div class="card phase-card" id="phase-card" role="button" tabindex="0" aria-label="Ver detalle de la etapa">
    <div class="phase-head"><span class="phase-dot"></span>
      <div><div class="phase-title">${esc(phase.title)}</div><div class="phase-range">${esc(range)}</div></div>
    </div>
    <p class="phase-fact">${tag(fact.label)}${esc(fact.text)}</p>
    ${next ? `<div class="phase-next" id="phase-next">Siguiente: ${esc(next.title)} en ~${esc(formatHoursShort(nextIn))}</div>` : ''}
  </div>`;
}

function viewPhases() {
  const elapsedH = state.active ? (Date.now() - state.active.start) / HOUR : -1;
  const current = elapsedH >= 0 ? phaseAt(elapsedH) : null;
  const items = PHASES.map((p) => {
    const range = Number.isFinite(p.toHour) ? `${p.fromHour}–${p.toHour} h` : `Más de ${p.fromHour} h`;
    return `
    <div class="tl-item ${current?.id === p.id ? 'current' : ''}" style="--c:${p.color}">
      <span class="node"></span>
      <div class="card">
        <div class="phase-range">${esc(range)}${current?.id === p.id ? ' · <b style="color:var(--c)">Estás aquí</b>' : ''}</div>
        <h3>${esc(p.title)}</h3>
        ${p.medical ? `<div class="medical-banner">⚕️<div>${esc(safety.MEDICAL_WARNING)}</div></div>` : ''}
        <ul>${p.facts.map((f) => `<li>${tag(f.label)}${esc(f.text)}${sourceLine(f.sources)}</li>`).join('')}</ul>
        <details class="myths"><summary>Lo que se dice sin respaldo</summary>
          <ul>${p.myths.map((m) => `<li>${tag('CREENCIA')}${esc(m)}</li>`).join('')}</ul>
        </details>
      </div>
    </div>`;
  }).join('');
  return `
  <section class="view">
    <header class="topbar"><div><h1>Etapas</h1><div class="sub">Lo medido frente a lo que se cree</div></div></header>
    <p class="muted small" style="margin:0 4px 16px">${esc(PHASE_NOTE)}</p>
    <div class="timeline">${items}</div>
    <div class="card">
      <h2>Sin hora demostrada en personas</h2>
      <ul class="list">
        <li>${tag('CREENCIA')}Autofagia a una hora concreta. Nadie la ha medido en personas.</li>
        <li>${tag('CREENCIA')}«Desintoxicación» o «limpieza de toxinas».</li>
        <li>${tag('CREENCIA')}«Reinicio» del sistema inmune.</li>
        <li>${tag('CREENCIA')}Antienvejecimiento o longevidad.</li>
        <li>${tag('ANIMAL')}La regeneración de células madre de la sangre tras ayunos prolongados se vio en ratones.</li>
      </ul>
      <div class="src">Fuente: linea-de-tiempo-del-ayuno.md</div>
    </div>
    <div class="card">
      <h2>Etiquetas</h2>
      <ul class="list" style="list-style:none;padding:0">${Object.entries(LABELS).map(([k, v]) => `<li>${tag(k)}${esc(v)}</li>`).join('')}</ul>
    </div>
  </section>`;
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
      const label = new Intl.DateTimeFormat('es-MX', { weekday: 'narrow' }).format(new Date(d.date));
      return `<rect class="bar" x="${x}" y="${top}" width="${bw}" height="${Math.max(0, H - 24 - top)}" rx="8" fill="${d.completed ? 'url(#bg)' : 'rgba(255,255,255,0.18)'}"/>
        <text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${label.toUpperCase()}</text>`;
    })
    .join('');
  const ty = y(targetHours);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Horas de ayuno de los últimos 7 días">
    <defs><linearGradient id="bg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3DDC97"/><stop offset="1" stop-color="#2EC5E8"/></linearGradient></defs>
    <line x1="0" x2="${W}" y1="${ty}" y2="${ty}" stroke="rgba(255,181,71,0.6)" stroke-dasharray="4 5"/>
    <text x="2" y="${ty - 5}" style="fill:#FFB547">Meta ${targetHours} h</text>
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
  const area = `${line} L${x(pts.length - 1).toFixed(1)} ${H - 12} L${x(0).toFixed(1)} ${H - 12} Z`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución del peso" style="height:120px">
    <defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8B7CFF" stop-opacity=".45"/><stop offset="1" stop-color="#8B7CFF" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#wg)"/><path d="${line}" fill="none" stroke="#8B7CFF" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${x(pts.length - 1)}" cy="${y(pts[pts.length - 1].kg)}" r="4.5" fill="#fff"/>
    <text x="10" y="${H - 1}">${min.toFixed(1)} kg</text><text x="${W - 10}" y="${H - 1}" text-anchor="end">${max.toFixed(1)} kg</text></svg>`;
}

function viewProgress() {
  const t = totals(state.fasts);
  const badges = earnedBadges(state.fasts, state.weights);
  const target = state.active?.targetHours ?? selectedProtocol().fastHours;
  const lastW = state.weights[state.weights.length - 1];
  const firstW = state.weights[0];
  const hist = state.fasts
    .slice(0, 60)
    .map((f) => {
      const ok = isCompleted(f);
      return `<div class="hist">
        <span class="ok ${ok ? 'y' : 'n'}">${ok ? '✓' : '·'}</span>
        <div class="main"><b>${esc(formatHoursShort(fastHours(f)))}</b> <span class="muted small">/ ${esc(String(f.targetHours))} h</span>
          <div class="when">${esc(cap(formatDay(f.start)))}, ${esc(formatClock(f.start))} → ${esc(formatClock(f.end))}</div></div>
        <button class="icon-btn" data-edit-fast="${esc(f.id)}" aria-label="Editar ayuno">✎</button>
      </div>`;
    })
    .join('');
  return `
  <section class="view">
    <header class="topbar"><div><h1>Progreso</h1><div class="sub">Tu constancia, en números</div></div></header>
    <div class="stats">
      <div class="stat"><div class="n">🔥 ${currentStreak(state.fasts)}</div><div class="l">Racha actual (días)</div></div>
      <div class="stat"><div class="n">${bestStreak(state.fasts)}</div><div class="l">Mejor racha</div></div>
      <div class="stat"><div class="n">${Math.round(t.hours)}</div><div class="l">Horas en total</div></div>
      <div class="stat"><div class="n">${t.completed}<span class="muted" style="font-size:16px">/${t.count}</span></div><div class="l">Ayunos completados</div></div>
    </div>

    <div class="section-title">Últimos 7 días</div>
    <div class="card">${weekChart(lastDays(state.fasts, 7), target)}</div>

    <div class="section-title">Insignias</div>
    <div class="badges">${badges.map((b) => `<div class="badge ${b.earned ? 'on' : ''}" title="${esc(b.text)}"><span class="i">${b.icon}</span><span class="t">${esc(b.title)}</span></div>`).join('')}</div>

    <div class="section-title">Peso</div>
    <div class="card">
      ${lastW ? `<div class="row" style="justify-content:space-between;margin-bottom:6px"><div><span class="big-num" style="font-size:32px">${lastW.kg.toFixed(1)}</span> <span class="muted">kg</span></div>
        ${firstW !== lastW ? `<div class="chip">${lastW.kg - firstW.kg <= 0 ? '↓' : '↑'} ${Math.abs(lastW.kg - firstW.kg).toFixed(1)} kg</div>` : ''}</div>` : ''}
      ${weightChart(state.weights)}
      <form class="row" id="weight-form" style="margin-top:10px">
        <input class="input" id="weight-input" type="number" inputmode="decimal" step="0.1" min="20" max="400" placeholder="Peso de hoy (kg)" aria-label="Peso en kilogramos">
        <button class="btn primary" type="submit">Guardar</button>
      </form>
      ${state.weights.length ? `<button class="btn block" id="weights-btn">Ver registros (${state.weights.length})</button>` : ''}
    </div>

    <div class="section-title">Historial</div>
    <div class="card">${hist || '<div class="empty">Aún no hay ayunos. El primero es el más importante.</div>'}
      <button class="btn block" id="add-past">＋ Añadir ayuno pasado</button>
    </div>
  </section>`;
}

function viewGuide() {
  const brk = BREAKS.map((g) => {
    const color = { ok: 'var(--mint)', gray: 'var(--amber)', break: 'var(--alert)' }[g.level];
    return `<div class="brk-group"><div class="brk-head"><span class="d" style="background:${color}"></span>${esc(g.title)}</div>
      ${g.items.map((i) => `<div class="brk-item">${esc(i.name)} ${tag(i.label)}${i.note ? `<div class="note">${esc(i.note)}</div>` : ''}</div>`).join('')}</div>`;
  }).join('');
  const notifOn = 'Notification' in window && Notification.permission === 'granted';
  return `
  <section class="view">
    <header class="topbar"><div><h1>Guía</h1><div class="sub">Seguridad primero</div></div></header>

    <div class="card alert">
      <h2>Detente ya si notas</h2>
      <ul class="list">${safety.STOP_NOW.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <p class="action">${esc(safety.STOP_NOW_ACTION)}</p>
    </div>
    <div class="card alert">
      <h2>Urgencias</h2>
      <ul class="list">${safety.EMERGENCY.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <p class="action">${esc(safety.EMERGENCY_ACTION)}</p>
    </div>
    <div class="card">
      <h2>No ayunes sin médico si…</h2>
      <p class="muted small" style="margin-top:0">No recomendado:</p>
      <ul class="list">${safety.NOT_RECOMMENDED.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <p class="muted small">Solo con supervisión médica:</p>
      <ul class="list">${safety.MEDICAL_SUPERVISION.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    </div>

    <div class="section-title">¿Rompe mi ayuno?</div>
    <div class="card">${brk}<p class="small" style="margin:6px 0 0">${tag('CREENCIA')}${esc(BREAKS_MYTH.replace('CREENCIA: ', ''))}</p>
      <div class="src">Fuente: que-rompe-el-ayuno.md (estudios leídos solo en resumen)</div></div>

    <div class="section-title">Cómo romper el ayuno</div>
    <div class="card"><p style="margin:0 0 8px">${esc(BREAK_FAST_TIPS.daily)}</p><p style="margin:0">${esc(BREAK_FAST_TIPS.long)}</p>
      <div class="src">Fuente: informe general (fuentes sin comprobar una por una)</div></div>

    ${profileCard()}

    <div class="section-title">Ajustes y datos</div>
    <div class="card">
      ${'Notification' in window ? `<button class="btn block" id="notif-btn" ${notifOn ? 'disabled' : ''}>${notifOn ? '🔔 Aviso de meta activado' : '🔔 Avisarme al llegar a la meta'}</button>
      <p class="muted small" style="margin:6px 2px 0">En iPhone funciona con la app instalada en la pantalla de inicio.</p>` : ''}
      <button class="btn block" id="export-btn">Exportar copia (JSON)</button>
      <label class="btn block" style="display:flex;align-items:center;justify-content:center">Importar copia<input type="file" id="import-input" accept="application/json,.json" hidden></label>
      <button class="btn block danger" id="reset-btn">Borrar todos los datos</button>
      <p class="muted small" style="margin:10px 2px 0">Tus datos se guardan solo en este dispositivo.</p>
    </div>
    <p class="footer-note">${esc(safety.DISCLAIMER)}</p>
  </section>`;
}

function viewRealmTab() {
  if (!state.game) {
    return `<section class="view"><header class="topbar"><div><h1 class="epic">Reino</h1></div></header>
      <div class="card"><p>Completa la encuesta para crear tu personaje.</p><button class="cta start" id="survey-btn">Crear personaje</button></div></section>`;
  }
  // Social entry card goes at the end of the Reino view.
  return realm.viewRealm(state, game()).replace(/<\/section>\s*$/, `${social.entryCard()}</section>`);
}

// ---------- render ----------
function render() {
  tab = readTab();
  const first = renderedTab === null;
  const changed = renderedTab !== tab;
  const dir = first || !changed ? 0 : Math.sign(motion.TAB_ORDER.indexOf(tab) - motion.TAB_ORDER.indexOf(renderedTab));
  renderedTab = tab;
  document.querySelectorAll('.tab').forEach((b) => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-current', on ? 'page' : 'false');
  });
  const y = window.scrollY;
  const swapped = motion.swapView(app, () => {
    app.innerHTML = { timer: viewTimer, realm: viewRealmTab, phases: viewPhases, progress: viewProgress, guide: viewGuide }[tab]();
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
      motion.moveTabPill(document.querySelector('.tabbar'));
    }
    pruneRive();
    hydrateRive(app).then(() => riveSet(heroKey(), 'fasting', !!state.active));
    const tree = app.querySelector('#tree-life');
    if (tree)
      mountTreeLife(tree, {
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
    if (tab === 'timer') updateRing(0);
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
      toast(`Nueva etapa: ${phase.title}`);
      if (tab === 'timer' || tab === 'phases') render();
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
      toast('¡Meta alcanzada! 🎉');
      if (!reduceMotion) launchConfetti(document.getElementById('confetti'), 90);
      notifyGoal();
    }
  }
  if (tab !== 'timer') return;
  updateRing(p.ratio);
  if (state.game && Math.floor(now / 1000) % 15 === 0) realm.updateLiveStrip(state, game(), now);
  const timeEl = document.getElementById('ring-time');
  if (timeEl) timeEl.textContent = formatDuration(p.elapsedMs);
  const sub = document.getElementById('ring-sub');
  if (sub) sub.textContent = p.done ? `Meta +${formatDuration(p.elapsedMs - a.targetHours * HOUR).slice(0, 5)}` : `Faltan ${formatDuration(p.remainingMs)}`;
  const pct = document.getElementById('ring-pct');
  if (pct) pct.textContent = `${Math.floor(p.ratio * 100)} %`;
  const next = PHASES[PHASES.indexOf(phase) + 1];
  const nextEl = document.getElementById('phase-next');
  if (nextEl && next) nextEl.textContent = `Siguiente: ${next.title} en ~${formatHoursShort(Math.max(0, next.fromHour - elapsedH))}`;
  document.querySelectorAll('.ring-tick').forEach((t) => t.classList.toggle('passed', elapsedH >= Number(t.dataset.h)));
}

async function notifyGoal() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker?.getRegistration();
  const opts = { body: 'Llegaste a tu meta de ayuno. Termínalo cuando quieras.', icon: 'icons/icon-192.png', tag: 'goal' };
  if (reg) reg.showNotification('Meta alcanzada', opts);
  else new Notification('Meta alcanzada', opts);
}

// ---------- actions ----------
function startFlow(startMs = Date.now()) {
  const proto = selectedProtocol();
  const go = () => {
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
  if (!needsMedicalWarning(proto.fastHours)) return go();
  openSheet(
    `<h2>⚕️ Supervisión médica</h2><p>${esc(safety.MEDICAL_WARNING)}</p>
    <label class="check"><input type="checkbox" id="med-ok"> Entiendo el aviso y haré este ayuno con supervisión médica.</label>
    <div class="actions"><button class="cta start" id="med-go" disabled>Empezar ${esc(proto.name)}</button><button class="btn" data-close>Cancelar</button></div>`,
    {
      onMount(sheet, close) {
        const cb = sheet.querySelector('#med-ok');
        const btn = sheet.querySelector('#med-go');
        cb.addEventListener('change', () => (btn.disabled = !cb.checked));
        btn.addEventListener('click', async () => {
          commit({ ...state, settings: { ...state.settings, medicalAckAt: Date.now() } }, { rerender: false });
          await close();
          go();
        });
      },
    },
  );
}

function pastStartSheet() {
  const def = Date.now() - HOUR;
  openSheet(
    `<h2>¿Cuándo empezaste?</h2><p class="muted">Ajusta la hora de tu última comida.</p>
    <label class="field" for="ps">Inicio</label><input class="input" style="width:100%" type="datetime-local" id="ps" value="${toLocalInputValue(def)}" max="${toLocalInputValue(Date.now())}">
    <div class="actions"><button class="cta start" id="ps-go">Empezar desde esa hora</button><button class="btn" data-close>Cancelar</button></div>`,
    {
      onMount(sheet, close) {
        sheet.querySelector('#ps-go').addEventListener('click', async () => {
          const ms = fromLocalInputValue(sheet.querySelector('#ps').value);
          if (!ms || ms > Date.now()) return toast('Elige una hora pasada.');
          await close();
          startFlow(ms);
        });
      },
    },
  );
}

function editStartSheet() {
  openSheet(
    `<h2>Editar inicio</h2>
    <label class="field" for="es">Inicio del ayuno</label><input class="input" style="width:100%" type="datetime-local" id="es" value="${toLocalInputValue(state.active.start)}" max="${toLocalInputValue(Date.now())}">
    <div class="actions"><button class="btn primary" id="es-save">Guardar</button>
    <button class="btn danger" id="es-cancel-fast">Descartar este ayuno</button><button class="btn" data-close>Cerrar</button></div>`,
    {
      onMount(sheet, close) {
        sheet.querySelector('#es-save').addEventListener('click', async () => {
          const ms = fromLocalInputValue(sheet.querySelector('#es').value);
          try {
            const next = store.editActiveStart(state, ms ?? NaN);
            goalNotified = Date.now() - ms >= next.active.targetHours * HOUR;
            await close();
            commit(next);
          } catch (e) {
            toast(e.message);
          }
        });
        sheet.querySelector('#es-cancel-fast').addEventListener('click', async () => {
          await close();
          commit(store.cancelFast(state));
          toast('Ayuno descartado.');
        });
      },
    },
  );
}

function endSheet() {
  const a = state.active;
  openSheet(
    `<h2>¿Terminar el ayuno?</h2>
    <p class="muted" id="end-summary"></p>
    <label class="field" for="ee">Fin</label><input class="input" style="width:100%" type="datetime-local" id="ee" value="${toLocalInputValue(Date.now())}" min="${toLocalInputValue(a.start)}" max="${toLocalInputValue(Date.now())}">
    <div class="actions"><button class="cta start" id="ee-go">Terminar</button><button class="btn" data-close>Seguir ayunando</button></div>`,
    {
      onMount(sheet, close) {
        const input = sheet.querySelector('#ee');
        const summary = sheet.querySelector('#end-summary');
        const upd = () => {
          const end = fromLocalInputValue(input.value) ?? Date.now();
          const h = (end - a.start) / HOUR;
          summary.textContent =
            h >= a.targetHours
              ? `Llevas ${formatHoursShort(h)}. Meta cumplida.`
              : `Llevas ${formatHoursShort(Math.max(0, h))} de ${a.targetHours} h. Terminar antes también es una buena decisión si tu cuerpo lo pide.`;
        };
        input.addEventListener('input', upd);
        upd();
        sheet.querySelector('#ee-go').addEventListener('click', async () => {
          let end = fromLocalInputValue(input.value) ?? Date.now();
          end = Math.min(Math.max(end, a.start), Date.now());
          const before = earnedBadges(state.fasts, state.weights).filter((b) => b.earned).map((b) => b.id);
          const gBefore = game();
          const { state: next, fast } = store.endFast(state, end);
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
      <h2>${ok ? '¡Ayuno completado!' : 'Ayuno registrado'}</h2>
      <div class="big-num">${esc(formatHoursShort(h))}</div>
      <p class="muted">${ok ? `Racha: ${streak} ${streak === 1 ? 'día' : 'días'} 🔥` : 'Cada hora cuenta. Retirada a tiempo: el Fuego del Campamento te espera.'}</p>
      ${councilVerdict(fast, ok, gAfter)}
      ${gAfter ? realm.battleResult(gBefore, gAfter, fast.id) : ''}
      ${social.publishBlock(fast, gAfter?.scores.get(fast.id)?.damage ?? 0)}
      ${newBadges.map((b) => `<div class="chip" style="margin:4px">${b.icon} Nueva insignia: ${esc(b.title)}</div>`).join('')}
      <div class="card" style="text-align:left;margin-top:16px"><h2>Al romper el ayuno</h2><p style="margin:0">${esc(h >= 24 ? BREAK_FAST_TIPS.long : BREAK_FAST_TIPS.daily)}</p></div>
      <div class="actions"><button class="cta start" data-close>Listo</button></div>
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
    `<h2>Ayuno personalizado</h2>
    <label class="field" for="ch">Horas de ayuno</label>
    <input class="input" style="width:100%" type="number" inputmode="numeric" id="ch" min="1" max="${MAX_CUSTOM_HOURS}" value="${selectedProtocol().fastHours}">
    <p class="muted small">De 48 horas en adelante: solo con supervisión médica.</p>
    <div class="actions"><button class="btn primary" id="ch-save">Usar</button><button class="btn" data-close>Cancelar</button></div>`,
    {
      onMount(sheet, close) {
        sheet.querySelector('#ch-save').addEventListener('click', async () => {
          try {
            const p = customProtocol(sheet.querySelector('#ch').value);
            await close();
            commit({ ...state, settings: { ...state.settings, protocolId: p.id } });
          } catch {
            toast(`Elige entre 1 y ${MAX_CUSTOM_HOURS} horas.`);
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
    `<h2>${isNew ? 'Añadir ayuno' : 'Editar ayuno'}</h2>
    <label class="field" for="fs">Inicio</label><input class="input" style="width:100%" type="datetime-local" id="fs" value="${toLocalInputValue(f.start)}">
    <label class="field" for="fe">Fin</label><input class="input" style="width:100%" type="datetime-local" id="fe" value="${toLocalInputValue(f.end)}">
    <label class="field" for="ft">Meta (horas)</label><input class="input" style="width:100%" type="number" id="ft" min="1" max="${MAX_CUSTOM_HOURS}" value="${f.targetHours}">
    <div class="actions"><button class="btn primary" id="fs-save">Guardar</button>
    ${isNew ? '' : '<button class="btn danger" id="fs-del">Eliminar</button>'}<button class="btn" data-close>Cancelar</button></div>`,
    {
      onMount(sheet, close) {
        sheet.querySelector('#fs-save').addEventListener('click', async () => {
          const start = fromLocalInputValue(sheet.querySelector('#fs').value);
          const end = fromLocalInputValue(sheet.querySelector('#fe').value);
          const targetHours = Math.round(Number(sheet.querySelector('#ft').value));
          if (!start || !end || end <= start) return toast('El fin debe ser después del inicio.');
          if (end > Date.now()) return toast('El fin no puede estar en el futuro.');
          if (!(targetHours >= 1 && targetHours <= MAX_CUSTOM_HOURS)) return toast('Meta no válida.');
          let next;
          if (isNew) {
            next = { ...state, fasts: [{ id: store.newId(), start, end, targetHours, protocolId: `custom-${targetHours}`, note: '' }, ...state.fasts].sort((x, y) => y.start - x.start) };
          } else {
            next = store.updateFast(state, f.id, { start, end, targetHours });
          }
          await close();
          commit(next);
        });
        sheet.querySelector('#fs-del')?.addEventListener('click', async () => {
          await close();
          commit(store.deleteFast(state, f.id));
          toast('Ayuno eliminado.');
        });
      },
    },
  );
}

function weightsSheet() {
  const rows = [...state.weights]
    .reverse()
    .map((w) => `<div class="hist"><div class="main"><b>${w.kg.toFixed(1)} kg</b><div class="when">${esc(cap(formatDay(w.at)))}, ${esc(formatClock(w.at))}</div></div>
      <button class="icon-btn" data-del-weight="${esc(w.id)}" aria-label="Eliminar">✕</button></div>`)
    .join('');
  openSheet(`<h2>Registros de peso</h2><div>${rows}</div><div class="actions"><button class="btn" data-close>Cerrar</button></div>`, {
    onMount(sheet) {
      sheet.addEventListener('click', (e) => {
        const id = e.target.closest('[data-del-weight]')?.dataset.delWeight;
        if (!id) return;
        commit(store.deleteWeight(state, id));
        e.target.closest('.hist').remove();
      });
    },
  });
}

function startSurvey(dismissable) {
  runSurvey({
    initial: state.profile ?? {},
    dismissable,
    onDone(profile, result) {
      const first = !state.profile;
      commit(store.saveProfile(state, profile, { protocolId: state.active ? null : result.protocolId }));
      if (result.protocolId) toast(`Plan guardado: empieza con ${resolveProtocol(result.protocolId).name}.`);
      location.hash = 'timer';
      if (first) guardianSheet(openSheet, 'welcome', 'welcome', {}, { cta: 'Enciendo mi Vela' });
    },
  });
}

function profileCard() {
  const p = state.profile;
  if (!p) return '';
  const r = evaluate(p);
  const status = { ok: 'Sin alertas de salud', doctor: 'Consulta a tu médico', stop: 'No recomendado sin médico' }[r.status];
  return `<div class="section-title">Tu perfil</div>
    <div class="card">
      <div class="stats">
        <div class="stat"><div class="n">${r.bmi?.toFixed(1) ?? '—'}</div><div class="l">IMC (con el peso de la encuesta)</div></div>
        <div class="stat"><div class="n" style="font-size:20px">${esc(r.protocolId ? resolveProtocol(r.protocolId).name : '—')}</div><div class="l">Sugerido al inicio</div></div>
      </div>
      <p class="small" style="margin:12px 2px 0">${esc(GOALS[p.goal])} · ${esc(EXPERIENCE[p.experience].label)}</p>
      <p class="small ${r.status === 'ok' ? 'muted' : ''}" style="margin:4px 2px 0;${r.status === 'ok' ? '' : 'color:var(--alert)'}">${esc(status)}</p>
      <button class="btn block" id="survey-btn">Rehacer encuesta</button>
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
  pc?.addEventListener('click', () => (location.hash = 'phases'));
  pc?.addEventListener('keydown', (e) => e.key === 'Enter' && (location.hash = 'phases'));
  $('#add-past')?.addEventListener('click', () => fastSheet(null));
  app.querySelectorAll('[data-edit-fast]').forEach((b) =>
    b.addEventListener('click', () => fastSheet(state.fasts.find((f) => f.id === b.dataset.editFast))),
  );
  $('#weight-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      commit(store.addWeight(state, $('#weight-input').value));
      toast('Peso guardado.');
    } catch (err) {
      toast(err.message);
    }
  });
  $('#weights-btn')?.addEventListener('click', weightsSheet);
  $('#survey-btn')?.addEventListener('click', () => startSurvey(!!state.profile));
  $('#stop-btn')?.addEventListener('click', () => realm.stopSheet(ctx(), () => endSheet()));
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
        if (state.active) realm.stopSheet(ctx(), () => endSheet());
      },
      onFinish: ({ stars, wave, held }) => {
        resume();
        commit({ ...state, game: { ...state.game, minigames: recordAsedio(state.game.minigames, stars) } });
        openSheet(`<div class="celebrate"><div class="medal">${held ? '🏰' : '🌫️'}</div><h2 class="epic">${held ? '¡El campamento resistió!' : 'La niebla pasó esta vez'}</h2>
          <div class="big-num">${held ? '★'.repeat(stars) : `Oleada ${wave}`}</div>
          <p class="muted">${held ? 'Los restos de la batalla adornan tu Árbol.' : 'No pierdes nada. Mañana puedes volver a defender.'}</p>
          <div class="actions"><button class="cta start" data-close>Listo</button></div></div>`);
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
        if (tier > prev) toast(`Nueva runa forjada: ${RUNE_NAMES[tier - 1]}. Ya adorna tu Árbol.`);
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
        realm.stopSheet(ctx(), () => endSheet());
      },
      onFinish: (score) => {
        tickTimer = setInterval(tick, 1000);
        const res = recordLuz(state.game.minigames, score);
        commit({ ...state, game: { ...state.game, minigames: res.mg } });
        openSheet(`<div class="celebrate"><div class="medal">✨</div><h2 class="epic">${res.record ? '¡Nuevo récord!' : 'Luz Errante'}</h2>
          <div class="big-num">${score}</div><p class="muted">${res.leaves ? `+${res.leaves} ${res.leaves === 1 ? 'hoja' : 'hojas'} para tu Árbol 🍃` : 'Sigue practicando: 100 puntos dan una hoja.'}</p>
          <div class="actions"><button class="cta start" data-close>Listo</button></div></div>`);
      },
    });
  });
  $('#rank-btn')?.addEventListener('click', () => realm.rankSheet(ctx()));
  $('#social-btn')?.addEventListener('click', () => social.openSocial(ctx(), game()));
  $('#rank-offer')?.addEventListener('click', () => realm.readyCheckSheet(ctx(), game().rankOffer));
  $('#skip-boss')?.addEventListener('click', () => commit({ ...state, game: skipRetiredBoss(state.game) }));
  $('#rest-btn')?.addEventListener('click', () => {
    commit({ ...state, game: rest(state.game) });
    toast('Bendición del Árbol: +5 % en tu próximo ayuno.');
    guardianSheet(openSheet, 'rest', Date.now());
  });
  app.querySelectorAll('[data-habit]').forEach((b) =>
    b.addEventListener('click', () => {
      const y = window.scrollY;
      commit({ ...state, game: toggleHabit(state.game, b.dataset.habit) });
      window.scrollTo({ top: y });
    }),
  );
  $('#export-btn')?.addEventListener('click', () => {
    const d = new Date();
    download(`fastheim-respaldo-${d.toISOString().slice(0, 10)}.json`, store.exportJson(state));
  });
  $('#import-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const next = store.importJson(await file.text());
      commit({ ...next, profile: next.profile ?? state.profile, settings: { ...next.settings, safetyAcceptedAt: next.settings.safetyAcceptedAt ?? state.settings.safetyAcceptedAt } });
      toast('Copia importada.');
    } catch (err) {
      toast(err.message || 'No se pudo importar.');
    }
  });
  $('#reset-btn')?.addEventListener('click', () =>
    openSheet(
      `<h2>¿Borrar todo?</h2><p>Se borrarán tu historial, tu peso y el ayuno en curso de este dispositivo. Exporta una copia antes si la quieres conservar.</p>
      <div class="actions"><button class="btn danger" id="rs-go">Borrar todo</button><button class="btn" data-close>Cancelar</button></div>`,
      {
        onMount(sheet, close) {
          sheet.querySelector('#rs-go').addEventListener('click', async () => {
            await close();
            commit({ ...store.emptyState(), profile: state.profile, settings: { ...store.emptyState().settings, safetyAcceptedAt: state.settings.safetyAcceptedAt } });
            toast('Datos borrados.');
          });
        },
      },
    ),
  );
  $('#notif-btn')?.addEventListener('click', async () => {
    const res = await Notification.requestPermission();
    toast(res === 'granted' ? 'Aviso activado.' : 'Permiso no concedido.');
    render();
  });
}

// ---------- boot ----------
document.querySelectorAll('.tab').forEach((b) =>
  b.addEventListener('click', () => {
    if (location.hash !== `#${b.dataset.tab}`) location.hash = b.dataset.tab;
  }),
);
window.addEventListener('hashchange', render);
motion.installPressFeedback(document);
window.addEventListener('resize', () => motion.moveTabPill(document.querySelector('.tabbar')));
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
  toast('Sesión iniciada en El Gran Consejo.');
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

// Entry flow: four short steps. Pure UI; logic lives in core/survey.js.
// about → experience → health filter → result (safety signals, shown once here; always available in Guía).
import { SEX, EXPERIENCE, HEALTH_FLAGS, LIMITS, evaluate } from '../core/survey.js';
import { resolveProtocol, eatingWindowHours } from '../core/protocols.js';
import * as safety from '../content/safety.js';
import { SCIENCE_HINT } from '../content/evidence.js';
import { t } from '../i18n/index.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const choice = (name, value, label, checked, sub = '') =>
  `<label class="opt"><input type="radio" name="${name}" value="${esc(value)}" ${checked ? 'checked' : ''}>
    <span class="opt-body"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="opt-mark"></span></label>`;

const inRange = (v, [min, max]) => Number.isFinite(v) && v >= min && v <= max;
const num = (el, sel) => Number(String(el.querySelector(sel).value).replace(',', '.'));

// "12 h sin comer, 12 h para comer": says what a protocol means without jargon.
export function plainProtocol(proto) {
  const eat = eatingWindowHours(proto.fastHours);
  return eat ? t`${proto.fastHours} h sin comer, ${eat} h para comer` : t`${proto.fastHours} h sin comer`;
}

// Reasons behind a 'doctor' / 'stop' result. Daily medication carries the instruction from the safety list.
export function reasonsList(reasons) {
  return `<ul>${reasons
    .map((x) => `<li>${esc(x.text)}${x.text === t('Otro medicamento de uso diario') ? t('. Revísalo con tu médico y no lo suspendas por tu cuenta.') : ''}</li>`)
    .join('')}</ul>`;
}

const STEPS = [
  {
    id: 'about',
    title: t('Sobre ti'),
    render: (p) => `
      <div class="sv-pair">
        <div><label class="field" for="sv-age">${t`Edad`}</label>
          <div class="unit-input"><input class="input" id="sv-age" type="number" inputmode="numeric" min="${LIMITS.age[0]}" max="${LIMITS.age[1]}" value="${p.age ?? ''}" autocomplete="off"><span>${t`años`}</span></div></div>
        <fieldset class="sv-group"><legend class="field">${t`Sexo`}</legend>
          <div class="opts row">${Object.entries(SEX).map(([k, v]) => choice('sex', k, v, p.sex === k)).join('')}</div></fieldset>
      </div>
      <div class="sv-pair">
        <div><label class="field" for="sv-h">${t`Estatura`}</label>
          <div class="unit-input"><input class="input" id="sv-h" type="number" inputmode="numeric" min="${LIMITS.heightCm[0]}" max="${LIMITS.heightCm[1]}" value="${p.heightCm ?? ''}" autocomplete="off"><span>${t`cm`}</span></div></div>
        <div><label class="field" for="sv-w">${t`Peso`}</label>
          <div class="unit-input"><input class="input" id="sv-w" type="text" inputmode="decimal" value="${p.weightKg ?? ''}" autocomplete="off"><span>${t`kg`}</span></div></div>
      </div>
      <p class="muted small sv-note">${t`Tus respuestas no salen de este dispositivo.`}</p>`,
    read: (el) => ({
      age: num(el, '#sv-age'),
      sex: el.querySelector('input[name=sex]:checked')?.value,
      heightCm: num(el, '#sv-h'),
      weightKg: num(el, '#sv-w'),
    }),
    // Returns [message, selector of the field to fix] or null.
    valid: (p) =>
      !inRange(p.age, LIMITS.age)
        ? [t`Escribe tu edad (entre ${LIMITS.age[0]} y ${LIMITS.age[1]}).`, '#sv-age']
        : !p.sex
          ? [t('Elige una opción de sexo.'), 'input[name=sex]']
          : !inRange(p.heightCm, LIMITS.heightCm)
            ? [t('Escribe tu estatura en centímetros.'), '#sv-h']
            : !inRange(p.weightKg, LIMITS.weightKg)
              ? [t('Escribe tu peso en kilogramos.'), '#sv-w']
              : null,
  },
  {
    id: 'exp',
    title: t('¿Has ayunado antes?'),
    autoNext: true,
    render: (p) =>
      `<div class="opts" role="radiogroup" aria-labelledby="sv-title">${Object.entries(EXPERIENCE)
        .map(([k, v]) => choice('exp', k, v.label, p.experience === k, t`Empiezas con ${plainProtocol(resolveProtocol(v.protocolId))}`))
        .join('')}</div>`,
    read: (el) => ({ experience: el.querySelector('input[name=exp]:checked')?.value }),
    valid: (p) => (p.experience ? null : [t('Elige una opción.'), 'input[name=exp]']),
  },
  {
    id: 'health',
    title: t('¿Te aplica alguna de estas?'),
    render: (p) => {
      const list = HEALTH_FLAGS.filter((f) => !f.femaleOnly || p.sex === 'female');
      return `<div class="opts" role="group" aria-labelledby="sv-title">
          <label class="opt"><input type="checkbox" name="none" ${p.flags && !p.flags.length && p.healthAnswered ? 'checked' : ''}>
            <span class="opt-body">${t`<b>Ninguna</b>`}</span><span class="opt-mark sq"></span></label>
          ${list
            .map(
              (f) => `<label class="opt"><input type="checkbox" name="flag" value="${f.id}" ${(p.flags ?? []).includes(f.id) ? 'checked' : ''}>
              <span class="opt-body"><b>${esc(f.text)}</b></span><span class="opt-mark sq"></span></label>`,
            )
            .join('')}
        </div>`;
    },
    mount(el) {
      el.addEventListener('change', (e) => {
        if (e.target.name === 'none' && e.target.checked) el.querySelectorAll('input[name=flag]').forEach((i) => (i.checked = false));
        if (e.target.name === 'flag' && e.target.checked) el.querySelector('input[name=none]').checked = false;
      });
    },
    read: (el) => ({
      flags: [...el.querySelectorAll('input[name=flag]:checked')].map((i) => i.value),
      healthAnswered: el.querySelector('input[name=none]').checked || !!el.querySelector('input[name=flag]:checked'),
    }),
    valid: (p) => (p.healthAnswered ? null : [t('Marca al menos una opción, o «Ninguna».'), 'input[name=none]']),
  },
  {
    id: 'result',
    title: (p) => {
      const r = evaluate(p);
      return r.status === 'stop' ? t('Antes, habla con tu médico') : t`Empieza con ${resolveProtocol(r.protocolId).fastHours} h de ayuno`;
    },
    render: (p) => {
      const r = evaluate(p);
      const proto = r.protocolId ? resolveProtocol(r.protocolId) : null;
      const statusCard = {
        ok: '',
        doctor: `<div class="sv-status doctor">${t`<b>Habla con tu médico antes de empezar.</b>${reasonsList(r.reasons)}`}</div>`,
        stop: `<div class="sv-status stop">${t`<b>No se recomienda ayunar sin tu médico.</b>${reasonsList(r.reasons)}`}</div>`,
      }[r.status];
      return `
        ${proto ? `<p class="sv-lead">${t`${esc(plainProtocol(proto))}. Dormir cuenta.`}</p>` : ''}
        ${statusCard}
        <div class="card alert"><h2>${t`Detente ya si notas`}</h2><ul class="list">${safety.STOP_NOW.map((s) => `<li>${esc(s)}</li>`).join('')}</ul><p class="action">${esc(safety.STOP_NOW_ACTION)}</p></div>
        <p class="muted small sv-note">${esc(SCIENCE_HINT)}</p>
        <p class="muted small sv-note">${esc(safety.DISCLAIMER)}</p>`;
    },
  },
];

export const SURVEY_STEPS = STEPS.length;

export function runSurvey({ initial = {}, dismissable = false, onDone }) {
  let profile = { ...initial, healthAnswered: initial.flags ? true : false };
  let i = 0;
  let busy = false;
  const root = document.createElement('div');
  root.className = 'survey';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'sv-title');
  document.body.appendChild(root);
  document.body.classList.add('no-scroll');
  // Keep keyboard and screen-reader focus inside the survey.
  const behind = [document.getElementById('app'), document.querySelector('.tabbar')].filter(Boolean);
  behind.forEach((el) => (el.inert = true));

  const close = () => {
    root.classList.add('closing');
    document.body.classList.remove('no-scroll');
    behind.forEach((el) => (el.inert = false));
    setTimeout(() => root.remove(), 280);
  };

  // Pregnancy only applies to the female path; drop it if sex changed.
  const tidy = (p) => (p.sex === 'female' ? p : { ...p, flags: (p.flags ?? []).filter((f) => f !== 'pregnant') });

  function show(dir = 1) {
    const step = STEPS[i];
    const last = i === STEPS.length - 1;
    busy = false;
    profile = tidy(profile);
    const title = typeof step.title === 'function' ? step.title(profile) : step.title;
    root.innerHTML = `
      <div class="sv-top">
        ${i > 0 ? `<button type="button" class="icon-btn" id="sv-back" aria-label="${t`Atrás`}">‹</button>` : '<span></span>'}
        <div class="sv-progress" role="img" aria-label="${t`Paso ${i + 1} de ${STEPS.length}`}"><span style="width:${((i + 1) / STEPS.length) * 100}%"></span></div>
        ${dismissable ? `<button type="button" class="icon-btn" id="sv-close" aria-label="${t`Cerrar`}">✕</button>` : '<span></span>'}
      </div>
      <form class="sv-form" novalidate>
        <div class="sv-step" style="--dir:${dir}">
          <h1 id="sv-title" tabindex="-1">${esc(title)}</h1>
          ${step.render(profile)}
          <p class="sv-error" id="sv-error" role="alert"></p>
        </div>
        <div class="sv-bottom"><button type="submit" class="cta start" id="sv-next">${last ? t('Entiendo. Guardar') : t('Continuar')}</button></div>
      </form>`;
    const body = root.querySelector('.sv-step');
    step.mount?.(body);

    const advance = () => {
      if (busy) return;
      if (step.read) {
        profile = { ...profile, ...step.read(body) };
        const err = step.valid?.(profile);
        if (err) {
          const [msg, sel] = err;
          root.querySelector('#sv-error').textContent = msg;
          const field = body.querySelector(sel);
          field?.setAttribute('aria-describedby', 'sv-error');
          if (field?.matches('.input')) field.setAttribute('aria-invalid', 'true');
          field?.focus();
          return;
        }
      }
      busy = true;
      if (last) {
        profile = tidy(profile);
        const result = evaluate(profile);
        const clean = { ...profile };
        delete clean.healthAnswered;
        close();
        onDone?.(clean, result);
        return;
      }
      i += 1;
      show(1);
    };

    root.querySelector('.sv-form').addEventListener('submit', (e) => {
      e.preventDefault();
      advance();
    });
    body.addEventListener('input', (e) => {
      e.target.removeAttribute?.('aria-invalid');
      root.querySelector('#sv-error').textContent = '';
    });
    // One tap is enough on single-choice steps.
    if (step.autoNext) body.addEventListener('change', () => setTimeout(advance, 220));
    root.querySelector('#sv-back')?.addEventListener('click', () => {
      if (step.read) profile = { ...profile, ...step.read(body) };
      i -= 1;
      show(-1);
    });
    root.querySelector('#sv-close')?.addEventListener('click', close);
    root.scrollTop = 0;
    // Focus the heading (not a field): screen readers announce the step and the keyboard does not cover the form.
    root.querySelector('#sv-title').focus({ preventScroll: true });
  }
  show();
  return close;
}

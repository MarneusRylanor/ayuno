// Full-screen step-by-step survey. Pure UI; logic lives in core/survey.js.
import { SEX, GOALS, EXPERIENCE, HEALTH_FLAGS, LIMITS, bmi, evaluate } from '../core/survey.js';
import { resolveProtocol } from '../core/protocols.js';
import * as safety from '../content/safety.js';
import { CLASSES, resourceFor, heroWord } from '../core/game.js';
import { hydrateRive, pruneRive } from './rive.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const choice = (name, value, label, checked, sub = '') =>
  `<label class="opt"><input type="radio" name="${name}" value="${esc(value)}" ${checked ? 'checked' : ''}>
    <span class="opt-body"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="opt-mark"></span></label>`;

const STEPS = [
  {
    id: 'intro',
    render: () => `
      <div class="sv-hero sv-logo rive-slot" data-rive="logo" data-size="160"><img src="img/logo/logo-256.jpg" width="160" height="160" alt="Fastheim"></div>
      <h1>Hagamos tu plan</h1>
      <p class="muted">Siete pasos rápidos para sugerirte cómo empezar y avisarte si conviene hablar antes con tu médico.</p>
      <p class="muted small">${esc(safety.DISCLAIMER)} Tus respuestas se quedan solo en este dispositivo.</p>`,
  },
  {
    id: 'basics',
    title: 'Sobre ti',
    render: (p) => `
      <label class="field" for="sv-age">Edad</label>
      <div class="unit-input"><input class="input" id="sv-age" type="number" inputmode="numeric" min="${LIMITS.age[0]}" max="${LIMITS.age[1]}" value="${p.age ?? ''}" placeholder="30"><span>años</span></div>
      <label class="field">Sexo</label>
      <div class="opts">${Object.entries(SEX).map(([k, v]) => choice('sex', k, v, p.sex === k)).join('')}</div>`,
    read: (el) => ({ age: Number(el.querySelector('#sv-age').value), sex: el.querySelector('input[name=sex]:checked')?.value }),
    valid: (p) => (p.age >= LIMITS.age[0] && p.age <= LIMITS.age[1] ? (p.sex ? null : 'Elige una opción de sexo.') : 'Escribe tu edad.'),
  },
  {
    id: 'body',
    title: 'Tu cuerpo',
    render: (p) => `
      <label class="field" for="sv-h">Estatura</label>
      <div class="unit-input"><input class="input" id="sv-h" type="number" inputmode="numeric" min="${LIMITS.heightCm[0]}" max="${LIMITS.heightCm[1]}" value="${p.heightCm ?? ''}" placeholder="175"><span>cm</span></div>
      <label class="field" for="sv-w">Peso</label>
      <div class="unit-input"><input class="input" id="sv-w" type="number" inputmode="decimal" step="0.1" min="${LIMITS.weightKg[0]}" max="${LIMITS.weightKg[1]}" value="${p.weightKg ?? ''}" placeholder="80"><span>kg</span></div>
      <div class="bmi-live" id="sv-bmi"></div>`,
    mount(el) {
      const upd = () => {
        const v = bmi(el.querySelector('#sv-h').value, el.querySelector('#sv-w').value);
        el.querySelector('#sv-bmi').innerHTML = v && v > 5 && v < 120 ? `IMC <b>${v.toFixed(1)}</b>` : '';
      };
      el.addEventListener('input', upd);
      upd();
    },
    read: (el) => ({ heightCm: Number(el.querySelector('#sv-h').value), weightKg: Number(el.querySelector('#sv-w').value) }),
    valid: (p) =>
      p.heightCm >= LIMITS.heightCm[0] && p.heightCm <= LIMITS.heightCm[1]
        ? p.weightKg >= LIMITS.weightKg[0] && p.weightKg <= LIMITS.weightKg[1]
          ? null
          : 'Escribe tu peso en kilogramos.'
        : 'Escribe tu estatura en centímetros.',
  },
  {
    id: 'goal',
    title: '¿Qué buscas?',
    render: (p) => `<div class="opts">${Object.entries(GOALS).map(([k, v]) => choice('goal', k, v, p.goal === k)).join('')}</div>`,
    read: (el) => ({ goal: el.querySelector('input[name=goal]:checked')?.value }),
    valid: (p) => (p.goal ? null : 'Elige un objetivo.'),
  },
  {
    id: 'exp',
    title: 'Tu experiencia',
    render: (p) =>
      `<div class="opts">${Object.entries(EXPERIENCE)
        .map(([k, v]) => choice('exp', k, v.label, p.experience === k, `Empezarías con ${resolveProtocol(v.protocolId).name}`))
        .join('')}</div>`,
    read: (el) => ({ experience: el.querySelector('input[name=exp]:checked')?.value }),
    valid: (p) => (p.experience ? null : 'Elige una opción.'),
  },
  {
    id: 'health',
    title: '¿Te aplica alguna de estas?',
    render: (p) => {
      const list = HEALTH_FLAGS.filter((f) => !f.femaleOnly || p.sex === 'female');
      return `<p class="muted small" style="margin-top:0">Marca todas las que apliquen.</p>
        <div class="opts">
          <label class="opt"><input type="checkbox" name="none" ${p.flags && !p.flags.length && p.healthAnswered ? 'checked' : ''}>
            <span class="opt-body"><b>Ninguna</b></span><span class="opt-mark sq"></span></label>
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
    valid: (p) => (p.healthAnswered ? null : 'Marca al menos una opción, o «Ninguna».'),
  },
  {
    id: 'hero',
    title: 'Elige tu clase',
    render: (p) => `<p class="muted small" style="margin-top:0">En las Tierras de la Vela, cada hora de ayuno da poder a tu ${heroWord(p.sex === 'female' ? 'female' : 'male')}. Ninguna gana más por pasar de 16 h; cambia cómo ganan. Podrás cambiarla cada semana.</p>
      <div class="opts">${Object.values(CLASSES)
        .map((c) => choice('hero', c.id, `${c.icon}  ${c.names[p.sex === 'female' ? 'female' : 'male']}`, (p.heroClass ?? 'brasas') === c.id, `${c.blurb} ${c.resource}: ${resourceFor(c.id, 12)} con 12 h.${c.recommended ? ' Recomendada al empezar.' : ''}`))
        .join('')}</div>`,
    read: (el) => ({ heroClass: el.querySelector('input[name=hero]:checked')?.value }),
    valid: (p) => (p.heroClass ? null : 'Elige una clase.'),
  },
  {
    id: 'result',
    render: (p) => {
      const r = evaluate(p.sex === 'female' ? p : { ...p, flags: (p.flags ?? []).filter((f) => f !== 'pregnant') });
      const proto = r.protocolId ? resolveProtocol(r.protocolId) : null;
      const statusCard = {
        ok: `<div class="sv-status ok"><b>Puedes empezar con calma.</b><span>Ninguna de tus respuestas pide supervisión médica.</span></div>`,
        doctor: `<div class="sv-status doctor"><b>Habla con tu médico antes de empezar.</b><span>Por:</span><ul>${r.reasons.map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul></div>`,
        stop: `<div class="sv-status stop"><b>No se recomienda ayunar sin tu médico.</b><span>Por:</span><ul>${r.reasons.map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul><span>Puedes usar la app para informarte y registrar, siempre con tu médico.</span></div>`,
      }[r.status];
      return `
        <h1>Tu punto de partida</h1>
        <div class="sv-metrics">
          <div class="stat"><div class="n">${r.bmi?.toFixed(1) ?? '—'}</div><div class="l">IMC</div></div>
          <div class="stat"><div class="n">${proto ? esc(proto.name) : '—'}</div><div class="l">Sugerido para empezar</div></div>
        </div>
        ${statusCard}
        ${
          proto
            ? `<div class="card"><h2>Cómo avanzar</h2><ol class="sv-plan">${r.plan.map((s) => `<li><b>${esc(s.when)}:</b> ${esc(s.text)}</li>`).join('')}</ol>
              <div class="src">Fuente: informe general §5, progresión basada en la práctica de los ensayos (fuentes sin comprobar una por una).</div></div>`
            : ''
        }
        <div class="card alert"><h2>Detente ya si notas</h2><ul class="list">${safety.STOP_NOW.map((s) => `<li>${esc(s)}</li>`).join('')}</ul><p class="action">${esc(safety.STOP_NOW_ACTION)}</p></div>
        <label class="check"><input type="checkbox" id="sv-ack"> Entiendo que la app informa y no sustituye a mi médico.</label>`;
    },
    mount(el, setNextEnabled) {
      const cb = el.querySelector('#sv-ack');
      setNextEnabled(false);
      cb.addEventListener('change', () => setNextEnabled(cb.checked));
    },
  },
];

export function runSurvey({ initial = {}, dismissable = false, onDone }) {
  let profile = { ...initial, healthAnswered: initial.flags ? true : false };
  let i = 0;
  const root = document.createElement('div');
  root.className = 'survey';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  document.body.appendChild(root);
  document.body.classList.add('no-scroll');

  const close = () => {
    root.classList.add('closing');
    document.body.classList.remove('no-scroll');
    setTimeout(() => root.remove(), 280);
  };

  function show(dir = 1) {
    const step = STEPS[i];
    const last = i === STEPS.length - 1;
    const pct = (i / (STEPS.length - 1)) * 100;
    root.innerHTML = `
      <div class="sv-top">
        ${i > 0 ? '<button class="icon-btn" id="sv-back" aria-label="Atrás">‹</button>' : '<span></span>'}
        <div class="sv-progress" aria-hidden="true"><span style="width:${pct}%"></span></div>
        ${dismissable ? '<button class="icon-btn" id="sv-close" aria-label="Cerrar">✕</button>' : '<span></span>'}
      </div>
      <div class="sv-step" style="--dir:${dir}">
        ${step.title ? `<h1>${esc(step.title)}</h1>` : ''}
        ${step.render(profile)}
        <p class="sv-error" id="sv-error" role="alert"></p>
      </div>
      <div class="sv-bottom"><button class="cta start" id="sv-next">${i === 0 ? 'Empezar' : last ? 'Guardar mi plan' : 'Continuar'}</button></div>`;
    const body = root.querySelector('.sv-step');
    const next = root.querySelector('#sv-next');
    step.mount?.(body, (on) => (next.disabled = !on));
    pruneRive();
    hydrateRive(root);
    root.querySelector('#sv-back')?.addEventListener('click', () => {
      if (step.read) profile = { ...profile, ...step.read(body) };
      i -= 1;
      show(-1);
    });
    root.querySelector('#sv-close')?.addEventListener('click', close);
    next.addEventListener('click', () => {
      if (step.read) {
        profile = { ...profile, ...step.read(body) };
        const err = step.valid?.(profile);
        if (err) {
          root.querySelector('#sv-error').textContent = err;
          return;
        }
      }
      if (last) {
        // Pregnancy flag only applies to the female path; drop it if sex changed.
        if (profile.sex !== 'female') profile.flags = profile.flags.filter((f) => f !== 'pregnant');
        const result = evaluate(profile);
        const clean = { ...profile };
        delete clean.healthAnswered;
        close();
        onDone?.(clean, result);
        return;
      }
      i += 1;
      show(1);
    });
    root.scrollTop = 0;
    body.querySelector('input:not([type=radio]):not([type=checkbox])')?.focus({ preventScroll: true });
  }
  show();
  return close;
}

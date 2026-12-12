// Initial survey: profile, BMI, health filter and suggested starting protocol.
//
// Sources:
// - Health filter lists: Fasting/informe-general-ayuno-intermitente.md §15 (via content/safety.js).
// - Starting progression (12:12 → 14:10 → 16:8): same file, §5 "Progresión sugerida" [B],
//   "basada en práctica de los ensayos". Lowest-authority file: shown as a suggestion, never as a prescription.
// The app informs; it does not diagnose or prescribe.

import { t } from '../i18n/index.js';

export const SEX = { male: t('Hombre'), female: t('Mujer') };

export const GOALS = {
  lose: t('Perder peso'),
  maintain: t('Mantener mi peso'),
  habit: t('Crear un hábito y ordenar horarios'),
};

export const EXPERIENCE = {
  none: { label: t('Nunca he ayunado'), protocolId: '12-12' },
  some: { label: t('Lo he probado algunas veces'), protocolId: '14-10' },
  regular: { label: t('Ayuno con regularidad (14 h o más)'), protocolId: '16-8' },
};

// Health filter. `level: 'stop'` = no recomendado; `level: 'doctor'` = solo con supervisión médica.
export const HEALTH_FLAGS = [
  { id: 'pregnant', level: 'stop', text: t('Embarazo o lactancia'), femaleOnly: true },
  { id: 'ed', level: 'stop', text: t('Antecedentes de trastorno de la conducta alimentaria') },
  { id: 'frail', level: 'stop', text: t('Edad avanzada con fragilidad o con sarcopenia') },
  { id: 'dm1', level: 'doctor', text: t('Diabetes tipo 1') },
  { id: 'dm2meds', level: 'doctor', text: t('Diabetes tipo 2 tratada con insulina, sulfonilureas o inhibidores de SGLT2') },
  { id: 'kidneyLiver', level: 'doctor', text: t('Enfermedad renal o hepática avanzada') },
  { id: 'gout', level: 'doctor', text: t('Gota activa') },
  { id: 'gallstones', level: 'doctor', text: t('Cálculos biliares con síntomas') },
  { id: 'heart', level: 'doctor', text: t('Enfermedad cardiaca o arritmias') },
  { id: 'cancer', level: 'doctor', text: t('Cáncer activo') },
  { id: 'immuno', level: 'doctor', text: t('Inmunosupresión') },
  { id: 'epilepsy', level: 'doctor', text: t('Epilepsia') },
  { id: 'lithium', level: 'doctor', text: t('Tratamiento con litio') },
  { id: 'chronicMeds', level: 'doctor', text: t('Otro medicamento de uso diario') },
  { id: 'riskyJob', level: 'doctor', text: t('Trabajo de riesgo (conducir, alturas, maquinaria)') },
];

export const LIMITS = { age: [10, 110], heightCm: [100, 250], weightKg: [25, 400] };

export function bmi(heightCm, weightKg) {
  const h = Number(heightCm) / 100;
  const w = Number(weightKg);
  if (!(h > 0) || !(w > 0)) return null;
  return Math.round((w / (h * h)) * 10) / 10;
}

export function validateProfile(p) {
  const errors = {};
  const inRange = (v, [min, max]) => Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max;
  if (!inRange(p.age, LIMITS.age)) errors.age = t`Edad entre ${LIMITS.age[0]} y ${LIMITS.age[1]}.`;
  if (!SEX[p.sex]) errors.sex = t('Elige una opción.');
  if (!inRange(p.heightCm, LIMITS.heightCm)) errors.heightCm = t('Estatura en centímetros, entre 100 y 250.');
  if (!inRange(p.weightKg, LIMITS.weightKg)) errors.weightKg = t('Peso en kilogramos, entre 25 y 400.');
  // The goal is optional: the entry flow no longer asks for it.
  if (p.goal != null && !GOALS[p.goal]) errors.goal = t('Elige un objetivo.');
  if (!EXPERIENCE[p.experience]) errors.experience = t('Elige una opción.');
  return errors;
}

// Returns the evaluation shown at the end of the survey.
// status: 'ok' | 'doctor' (talk to a doctor first) | 'stop' (not recommended without a doctor).
export function evaluate(p) {
  const flags = HEALTH_FLAGS.filter((f) => (p.flags ?? []).includes(f.id));
  const value = bmi(p.heightCm, p.weightKg);
  const reasons = [];
  if (Number(p.age) < 18) reasons.push({ level: 'stop', text: t('Tener menos de 18 años') });
  if (value !== null && value < 18.5) reasons.push({ level: 'stop', text: t('Bajo peso (IMC menor de 18.5)') });
  for (const f of flags) reasons.push({ level: f.level, text: f.text });

  const status = reasons.some((r) => r.level === 'stop') ? 'stop' : reasons.length ? 'doctor' : 'ok';
  const base = EXPERIENCE[p.experience]?.protocolId ?? '12-12';
  // With any medical flag, start at the gentlest step.
  const protocolId = status === 'ok' ? base : '12-12';

  return {
    bmi: value,
    status,
    reasons,
    protocolId: status === 'stop' ? null : protocolId,
    plan: planFor(protocolId),
  };
}

// Suggested progression from the general report §5.
export function planFor(protocolId) {
  const steps = [
    { id: '12-12', when: t('Semana 1'), text: t('12:12, sin calorías líquidas ni picoteo nocturno.') },
    { id: '14-10', when: t('Semanas 2 y 3'), text: '14:10.' },
    { id: '16-8', when: t('Semana 4 en adelante'), text: t('16:8 si te sientes bien; quedarte en 14:10 también es válido.') },
  ];
  const start = Math.max(0, steps.findIndex((s) => s.id === protocolId));
  return steps.slice(start);
}

export function cleanProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const p = {
    age: Number(raw.age),
    sex: raw.sex,
    heightCm: Number(raw.heightCm),
    weightKg: Number(raw.weightKg),
    goal: GOALS[raw.goal] ? raw.goal : null,
    experience: raw.experience,
    flags: Array.isArray(raw.flags) ? raw.flags.filter((f) => HEALTH_FLAGS.some((h) => h.id === f)) : [],
    heroClass: typeof raw.heroClass === 'string' ? raw.heroClass : null,
    completedAt: Number.isFinite(raw.completedAt) ? raw.completedAt : null,
  };
  return Object.keys(validateProfile(p)).length ? null : p;
}

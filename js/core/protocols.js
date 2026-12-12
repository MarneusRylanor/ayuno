// Fasting protocols. Hours are the fasting window; the rest of the 24 h is the eating window.
// Source for definitions: Fasting/informe-general-ayuno-intermitente.md §1 and §4.
// Any protocol with fastHours >= MEDICAL_WARNING_HOURS requires explicit acknowledgement
// of the medical-supervision warning before it can start (project safety rule).

import { t } from '../i18n/index.js';

export const MEDICAL_WARNING_HOURS = 48;

export const PROTOCOLS = [
  {
    id: '12-12',
    name: '12:12',
    fastHours: 12,
    level: t('Inicio', 'level'),
    description: t('Punto de partida: sin picoteo nocturno.'),
  },
  {
    id: '14-10',
    name: '14:10',
    fastHours: 14,
    level: t('Inicio', 'level'),
    description: t('Buen escalón; compatible con entrenar.'),
  },
  {
    id: '16-8',
    name: '16:8',
    fastHours: 16,
    level: t('Intermedio'),
    description: t('El protocolo de ventana diaria más estudiado.'),
  },
  {
    id: '18-6',
    name: '18:6',
    fastHours: 18,
    level: t('Intermedio'),
    description: t('Poca evidencia propia; procura llegar a tu meta de proteína.'),
  },
  {
    id: '20-4',
    name: '20:4',
    fastHours: 20,
    level: t('Avanzado'),
    description: t('Poca evidencia; difícil comer suficiente proteína.'),
  },
  {
    id: 'omad',
    name: t('OMAD 23:1'),
    fastHours: 23,
    level: t('Avanzado'),
    description: t('Una comida al día. Poca evidencia; más riesgo de atracón.'),
  },
  {
    id: '24h',
    name: '24 h',
    fastHours: 24,
    level: t('Avanzado'),
    description: t('Opcional, máximo una vez por semana, en días sin ejercicio largo.'),
  },
  {
    id: '36h',
    name: '36 h',
    fastHours: 36,
    level: t('Avanzado'),
    description: t('Ayuno largo: evita el ejercicio intenso y toma agua y sal.'),
  },
  {
    id: '48h',
    name: '48 h',
    fastHours: 48,
    level: t('Supervisión médica'),
    description: t('Solo con supervisión médica.'),
  },
  {
    id: '72h',
    name: '72 h',
    fastHours: 72,
    level: t('Supervisión médica'),
    description: t('Solo con supervisión médica.'),
  },
];

export const MIN_CUSTOM_HOURS = 1;
export const MAX_CUSTOM_HOURS = 168;

export function getProtocol(id) {
  return PROTOCOLS.find((p) => p.id === id) ?? null;
}

export function customProtocol(hours) {
  const h = Math.round(Number(hours));
  if (!Number.isFinite(h) || h < MIN_CUSTOM_HOURS || h > MAX_CUSTOM_HOURS) {
    throw new RangeError(`Custom fast must be between ${MIN_CUSTOM_HOURS} and ${MAX_CUSTOM_HOURS} hours`);
  }
  return {
    id: `custom-${h}`,
    name: t`${h} h`,
    fastHours: h,
    level: h >= MEDICAL_WARNING_HOURS ? t('Supervisión médica') : t('Personalizado'),
    description: t('Ayuno personalizado.'),
  };
}

export function resolveProtocol(id) {
  const known = getProtocol(id);
  if (known) return known;
  const m = /^custom-(\d+)$/.exec(String(id));
  if (m) return customProtocol(Number(m[1]));
  return null;
}

export function needsMedicalWarning(hours) {
  return Number(hours) >= MEDICAL_WARNING_HOURS;
}

export function eatingWindowHours(fastHours) {
  return fastHours < 24 ? 24 - fastHours : 0;
}

// Safety content. Source: Fasting/informe-general-ayuno-intermitente.md §15 and §16
// (lowest-authority file, but it is the list the project rules require the app to show).

import { t } from '../i18n/index.js';

export const DISCLAIMER = t('Esta app informa; no diagnostica ni receta. Consulta a tu médico antes de empezar a ayunar.');

export const NOT_RECOMMENDED = [
  t('Embarazo o lactancia'),
  t('Tener menos de 18 años'),
  t('Bajo peso (IMC menor de 18.5)'),
  t('Antecedentes de trastorno de la conducta alimentaria'),
  t('Edad avanzada con fragilidad o con sarcopenia'),
];

export const MEDICAL_SUPERVISION = [
  t('Diabetes tipo 1'),
  t('Diabetes tipo 2 tratada con insulina, sulfonilureas o inhibidores de SGLT2'),
  t('Enfermedad renal o hepática avanzada'),
  t('Gota activa'),
  t('Cálculos biliares con síntomas'),
  t('Enfermedad cardiaca o arritmias'),
  t('Cáncer activo'),
  t('Inmunosupresión'),
  t('Epilepsia'),
  t('Trastorno psiquiátrico tratado con litio'),
  t('Trabajo de riesgo (conducir, alturas, maquinaria) durante las primeras semanas'),
  t('Tomar cualquier medicamento de forma crónica: revísalo con tu médico y no lo suspendas por tu cuenta'),
];

export const STOP_NOW = [
  t('Mareo intenso al levantarte o sensación de desmayo'),
  t('Palpitaciones o latidos irregulares'),
  t('Temblor, sudor frío o confusión'),
  t('Calambres intensos o debilidad marcada'),
  t('Dolor de cabeza que no se quita con agua y sal'),
  t('Náuseas o vómitos persistentes'),
];
export const STOP_NOW_ACTION = t('Suspende el ayuno de inmediato y come o bebe algo con sal.');

export const EMERGENCY = [
  t('Desmayo, dolor en el pecho o falta de aire'),
  t('Confusión, convulsión o dolor de cabeza intenso con vómitos'),
  t('Temperatura alta con piel caliente y conducta alterada'),
  t('Dolor intenso en la parte superior derecha del abdomen, fiebre o piel amarilla'),
  t('Dolor e hinchazón repentinos en una articulación'),
  t('Orina muy escasa y oscura, o de color refresco de cola después de un esfuerzo'),
  t('Respiración rápida, aliento afrutado y vómitos'),
];
export const EMERGENCY_ACTION = t('Busca atención médica urgente.');

export const MEDICAL_WARNING =
  t('Los ayunos de 48 horas o más solo deben hacerse con supervisión médica. Fuera de una clínica no hay datos de seguridad comparables, y pasar más de 5 días con una ingesta mínima expone al riesgo de síndrome de realimentación.');

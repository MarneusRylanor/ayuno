// Safety content. Source: Fasting/informe-general-ayuno-intermitente.md §15 and §16
// (lowest-authority file, but it is the list the project rules require the app to show).

export const DISCLAIMER = 'Esta app informa; no diagnostica ni receta. Consulta a tu médico antes de empezar a ayunar.';

export const NOT_RECOMMENDED = [
  'Embarazo y lactancia',
  'Menores de 18 años',
  'Bajo peso (IMC menor de 18.5)',
  'Antecedentes de trastorno de la conducta alimentaria',
  'Adultos mayores frágiles o con sarcopenia',
];

export const MEDICAL_SUPERVISION = [
  'Diabetes tipo 1',
  'Diabetes tipo 2 con insulina, sulfonilureas o inhibidores SGLT2',
  'Enfermedad renal o hepática avanzada',
  'Gota activa',
  'Cálculos biliares con síntomas',
  'Enfermedad cardiaca o arritmias',
  'Cáncer activo',
  'Inmunosupresión',
  'Epilepsia',
  'Trastornos psiquiátricos tratados con litio',
  'Trabajos de riesgo (conducir, alturas, maquinaria) en las primeras semanas',
  'Cualquier medicamento crónico: revísalo con tu médico, sin suspenderlo por tu cuenta',
];

export const STOP_NOW = [
  'Mareo intenso al levantarte o sensación de desmayo',
  'Palpitaciones o latidos irregulares',
  'Temblor, sudor frío o confusión',
  'Calambres intensos o debilidad marcada',
  'Dolor de cabeza que no cede con agua y sal',
  'Náuseas o vómitos persistentes',
];
export const STOP_NOW_ACTION = 'Suspende el ayuno y come o bebe algo con sal de inmediato.';

export const EMERGENCY = [
  'Desmayo, dolor en el pecho o falta de aire',
  'Confusión, convulsión o dolor de cabeza intenso con vómitos',
  'Temperatura alta con piel caliente y conducta alterada',
  'Dolor intenso en la parte alta derecha del abdomen, fiebre o piel amarilla',
  'Dolor e hinchazón súbita en una articulación',
  'Orina muy escasa y oscura, o color refresco de cola tras esfuerzo',
  'Respiración rápida, aliento afrutado y vómitos',
];
export const EMERGENCY_ACTION = 'Busca atención médica urgente.';

export const MEDICAL_WARNING =
  'Los ayunos de 48 horas o más solo deben hacerse con supervisión médica. Fuera de una clínica no hay datos de seguridad equivalentes, y más de 5 días con ingesta mínima expone a riesgo de síndrome de realimentación.';

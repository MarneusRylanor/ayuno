// Fasting phases shown while the timer runs.
//
// Every statement comes from Fasting/linea-de-tiempo-del-ayuno.md ("Tabla resumen para la app"
// and the per-phase bullet lists). Labels are copied as written there; never upgrade them.
// Numbers from sources read only as abstracts ("(no leído completo)") are provisional and are
// NOT used here (project rule). Only Anton 2017, Jordan 2019 and Pietzner 2024 were read in
// full text passages, so only their figures appear.
//
// `read: 'resumen'` marks a source read only as an abstract; the UI shows that to the user.
// `at` (full-text sources only) is where the finding is in the article: section heading and paragraph
// number as counted in the PubMed Central full text. Citation and DOI live in content/evidence.js.

import { t } from '../i18n/index.js';

export const LABELS = {
  MEDIDO: t('Medido directamente en personas.'),
  PARCIAL: t('Datos humanos indirectos, pequeños o de interpretación dudosa.'),
  ANIMAL: t('Demostrado en ratones o células; en personas no.'),
  CREENCIA: t('Se suele creer; sin evidencia que lo respalde como se enuncia.'),
  'REGLA DE ENSAYO': t('Lo que permitieron los ensayos clínicos, sin comparar contra otra opción.'),
  'SIN ESTUDIO DIRECTO': t('No se encontró ningún estudio en personas.'),
};

// Label names as shown on screen. The Spanish name stays the identifier (LABELS keys, CSS class);
// other languages translate the word and keep its exact meaning. Never upgrade a label.
export const LABEL_NAMES = {
  MEDIDO: t('MEDIDO'),
  PARCIAL: t('PARCIAL'),
  ANIMAL: t('ANIMAL'),
  CREENCIA: t('CREENCIA'),
  'REGLA DE ENSAYO': t('REGLA DE ENSAYO'),
  'SIN ESTUDIO DIRECTO': t('SIN ESTUDIO DIRECTO'),
};

export const PHASES = [
  {
    id: 'p0',
    fromHour: 0,
    toHour: 12,
    title: t('Usando tu última comida'),
    color: '#FFB547',
    facts: [
      {
        label: 'MEDIDO',
        text: t('La insulina va bajando. El hígado mantiene la glucosa con su glucógeno y fabricando glucosa nueva desde el principio.'),
        sources: [{ ref: 'Rothman 1991', read: 'resumen' }],
      },
    ],
    myths: [
      t('A las 8 a 12 horas se agota el glucógeno. No hay tal punto: su aporte baja poco a poco durante más de un día.'),
      t('Hasta la hora 12 no se quema grasa. El cuerpo oxida grasa todo el tiempo; lo que cambia es la proporción.'),
    ],
  },
  {
    id: 'p1',
    fromHour: 12,
    toHour: 18,
    title: t('Cambio de combustible'),
    color: '#3DDC97',
    facts: [
      {
        label: 'MEDIDO',
        text: t('La movilización de grasa empieza a subir; las cetonas todavía están bajas.'),
        sources: [{ ref: 'Klein 1993', read: 'resumen' }],
      },
      {
        label: 'MEDIDO',
        text: t('La revisión más citada sitúa este «interruptor metabólico» entre las 12 y las 36 horas, según el glucógeno inicial y la actividad física.'),
        sources: [{ ref: 'Anton 2017', read: 'completo', at: { section: /* i18n-ignore */ 'Introduction', paragraph: 5 } }],
      },
    ],
    myths: [
      t('Cetosis a las 12 horas. Los datos la sitúan más tarde y con mucha variación.'),
      t('La autofagia empieza a las 12, 14 o 16 horas. Nadie ha medido una hora de inicio en personas.'),
    ],
  },
  {
    id: 'p2',
    fromHour: 18,
    toHour: 24,
    title: t('Movilizando grasa'),
    color: '#2EC5E8',
    facts: [
      {
        label: 'MEDIDO',
        text: t('Aquí ocurre el mayor salto en la movilización de grasa. En muchas personas aparece una cetosis leve, antes si hiciste ejercicio.'),
        sources: [
          { ref: 'Klein 1993', read: 'resumen' },
          { ref: 'Deru 2021', read: 'resumen' },
        ],
      },
      {
        label: 'PARCIAL',
        text: t('Tras 19 horas de ayuno, 12 voluntarios sanos tenían menos monocitos (células inflamatorias) en sangre. Es un cambio en un análisis, no un beneficio clínico demostrado.'),
        sources: [{ ref: 'Jordan 2019', read: 'completo', at: { section: /* i18n-ignore */ 'Results: Fasting Reduces the Pool of Circulating Monocytes in Healthy Humans and in Mice', paragraph: 1 } }],
      },
    ],
    myths: [
      t('Cetosis profunda o pico de autofagia. Ninguna de esas horas está medida en personas.'),
      t('La insulina cae un 70 % a las 24 horas. Es una lectura errónea del estudio original.'),
    ],
  },
  {
    id: 'p3',
    fromHour: 24,
    toHour: 48,
    title: t('Ayuno largo'),
    color: '#8B7CFF',
    facts: [
      {
        label: 'MEDIDO',
        text: t('La hormona de crecimiento sube sin cambio en IGF-1; casi toda la glucosa viene de glucosa nueva fabricada por el hígado.'),
        sources: [{ ref: 'Hartman 1992', read: 'resumen' }],
      },
    ],
    myths: [
      t('La hormona de crecimiento del ayuno construye músculo. Sube, pero sin el IGF-1 que mediaría ese efecto.'),
      t('A las 24 a 48 horas el cerebro funciona con cetonas. Ese cambio se midió tras semanas.'),
    ],
  },
  {
    id: 'p4',
    fromHour: 48,
    toHour: 72,
    title: t('Solo con supervisión médica'),
    color: '#FF8A5C',
    medical: true,
    facts: [
      {
        label: 'MEDIDO',
        text: t('El gasto en reposo sube algo en personas delgadas (dato pequeño y de corta duración). Hay pérdida neta de proteína muscular.'),
        sources: [
          { ref: 'Zauner 2000', read: 'resumen' },
          { ref: 'Vendelbo 2014', read: 'resumen' },
        ],
      },
    ],
    myths: [
      t('Ayunar acelera el metabolismo. Solo los primeros días y en un estudio pequeño; en ayunos largos acaba bajando.'),
      t('Autofagia máxima a las 48 a 72 horas. Sin hora medida en personas.'),
    ],
  },
  {
    id: 'p5',
    fromHour: 72,
    toHour: Infinity,
    title: t('Solo con supervisión médica'),
    color: '#FF5C7A',
    medical: true,
    facts: [
      {
        label: 'MEDIDO',
        text: t('Los cambios amplios en las proteínas de la sangre aparecen a partir del tercer día. En 7 días solo con agua, 12 voluntarios perdieron 5.7 kg de media: 3.6 kg de masa magra y 1.6 kg de grasa. La masa magra se recuperó casi entera al volver a comer; la grasa perdida se mantuvo.'),
        sources: [{ ref: 'Pietzner 2024', read: 'completo', at: { section: /* i18n-ignore */ 'Results: Study design', paragraph: 2 } }],
      },
    ],
    myths: [
      t('A las 72 horas tienes un sistema inmune nuevo. No demostrado en personas.'),
      t('Cada hora de ayuno largo es grasa quemada. La báscula baja sobre todo por agua y tejido magro.'),
    ],
  },
];

export const PHASE_NOTE =
  t('Horas aproximadas: vienen de estudios pequeños, casi todos en hombres jóvenes y delgados. Se adelantan con ejercicio y con una última comida baja en carbohidratos; se retrasan con una cena abundante.');

export function phaseAt(hours) {
  const h = Math.max(0, Number(hours) || 0);
  return PHASES.find((p) => h >= p.fromHour && h < p.toHour) ?? PHASES[PHASES.length - 1];
}

export function phaseIndexAt(hours) {
  return PHASES.indexOf(phaseAt(hours));
}

// Phases relevant to a target length: every phase that starts before the target.
export function phasesForTarget(targetHours) {
  return PHASES.filter((p) => p.fromHour < Math.max(targetHours, 1));
}

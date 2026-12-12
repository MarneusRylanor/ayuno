// "¿Rompe mi ayuno?" Source: Fasting/que-rompe-el-ayuno.md ("Resumen para la app").
// Labels copied as written. Products with calories are classified by composition: only the
// high-fat shake was measured, so the rest carry SIN ESTUDIO DIRECTO (never raise a label).
// `sources` point to content/evidence.js. All of them were read only as abstracts, so the UI shows
// them as PROVISIONAL (hollow science mark), not as backing.

import { t } from '../i18n/index.js';

export const BREAKS = [
  {
    level: 'ok',
    title: t('Permitido'),
    items: [
      { name: t('Agua natural, mineral o con gas'), label: 'REGLA DE ENSAYO' },
      { name: t('Café solo'), label: 'MEDIDO', note: t('Una taza no cambia la glucosa en ayunas.'), sources: [{ ref: 'Sciarrillo 2021', read: 'resumen' }] },
      { name: t('Té e infusiones sin nada'), label: 'REGLA DE ENSAYO' },
      { name: t('Sal'), label: 'SIN ESTUDIO DIRECTO', note: t('No aporta energía.') },
    ],
  },
  {
    level: 'gray',
    title: t('Zona gris'),
    items: [
      { name: t('Edulcorantes sin calorías'), label: 'MEDIDO', note: t('Sin efecto agudo en glucosa ni insulina; sin estudios dentro del ayuno.'), sources: [{ ref: 'Greyling 2020', read: 'resumen' }] },
      { name: t('Refrescos sin azúcar'), label: 'MEDIDO', note: t('Igual que los edulcorantes.'), sources: [{ ref: 'Greyling 2020', read: 'resumen' }] },
      { name: t('Chicle sin azúcar'), label: 'MEDIDO', note: t('Sin cambio en la glucosa en ayunas.'), sources: [{ ref: 'Kresge 2015', read: 'resumen' }] },
      { name: t('Electrolitos sin azúcar'), label: 'SIN ESTUDIO DIRECTO', note: t('Revisa la etiqueta: muchos llevan azúcar.') },
    ],
  },
  {
    level: 'break',
    title: t('Interrumpe'),
    items: [
      { name: t('Cualquier alimento'), label: 'MEDIDO' },
      { name: t('Leche, crema o bebida vegetal en el café'), label: 'SIN ESTUDIO DIRECTO', note: t('Aporta calorías; nadie ha medido el efecto de cantidades pequeñas.') },
      { name: t('Café con mantequilla o aceite MCT'), label: 'SIN ESTUDIO DIRECTO', note: t('Medido con un batido alto en grasa: baja las cetonas y sube la insulina.'), sources: [{ ref: 'Deru 2024', read: 'resumen' }] },
      { name: t('Caldo de huesos'), label: 'SIN ESTUDIO DIRECTO' },
      { name: t('Proteína, BCAA o colágeno'), label: 'SIN ESTUDIO DIRECTO' },
      { name: t('Jugos, refrescos con azúcar o bebidas deportivas'), label: 'SIN ESTUDIO DIRECTO' },
      { name: t('Alcohol'), label: 'SIN ESTUDIO DIRECTO' },
    ],
  },
];

export const BREAKS_MYTH = t('CREENCIA: «menos de 50 kcal no rompe el ayuno». No hay ningún estudio detrás.');

// Shown when the user picks a protocol >= 24 h or ends a long fast.
// Source: informe general §8 (lowest authority; practical guidance, not a health claim).
export const BREAK_FAST_TIPS = {
  daily: t('Abre con una comida normal que priorice proteína y verduras; evita abrir con dulces o una comida gigante.'),
  long: t('Tras 24 h o más: comida moderada y de fácil digestión, no un festín. Luego vuelve a tu patrón.'),
};

export const MOTIVATION = [
  t('Cada hora cuenta. Vas bien.'),
  t('La constancia gana a la intensidad.'),
  t('Escucha a tu cuerpo: parar también es una buena decisión.'),
  t('Agua cerca, mente tranquila.'),
  t('Un ayuno a la vez.'),
  t('Lo que repites se vuelve fácil.'),
  t('Tu ritmo es el correcto.'),
  t('Hoy eliges tú.'),
];

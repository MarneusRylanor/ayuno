// "¿Rompe mi ayuno?" Source: Fasting/que-rompe-el-ayuno.md ("Resumen para la app").
// Labels copied as written. Products with calories are classified by composition: only the
// high-fat shake was measured, so the rest carry SIN ESTUDIO DIRECTO (never raise a label).

export const BREAKS = [
  {
    level: 'ok',
    title: 'Permitido',
    items: [
      { name: 'Agua natural, mineral o con gas', label: 'REGLA DE ENSAYO' },
      { name: 'Café solo', label: 'MEDIDO', note: 'Una taza no cambia la glucosa en ayunas.' },
      { name: 'Té e infusiones sin nada', label: 'REGLA DE ENSAYO' },
      { name: 'Sal', label: 'SIN ESTUDIO DIRECTO', note: 'No aporta energía.' },
    ],
  },
  {
    level: 'gray',
    title: 'Zona gris',
    items: [
      { name: 'Edulcorantes sin calorías', label: 'MEDIDO', note: 'Sin efecto agudo en glucosa ni insulina; sin estudios dentro del ayuno.' },
      { name: 'Refrescos sin azúcar', label: 'MEDIDO', note: 'Igual que los edulcorantes.' },
      { name: 'Chicle sin azúcar', label: 'MEDIDO', note: 'Sin cambio en la glucosa en ayunas.' },
      { name: 'Electrolitos sin azúcar', label: 'SIN ESTUDIO DIRECTO', note: 'Revisa la etiqueta: muchos llevan azúcar.' },
    ],
  },
  {
    level: 'break',
    title: 'Interrumpe',
    items: [
      { name: 'Cualquier alimento', label: 'MEDIDO' },
      { name: 'Leche, crema o bebida vegetal en el café', label: 'SIN ESTUDIO DIRECTO', note: 'Aporta calorías; nadie ha medido el efecto de cantidades pequeñas.' },
      { name: 'Café con mantequilla o aceite MCT', label: 'SIN ESTUDIO DIRECTO', note: 'Medido con un batido alto en grasa: baja las cetonas y sube la insulina.' },
      { name: 'Caldo de huesos', label: 'SIN ESTUDIO DIRECTO' },
      { name: 'Proteína, BCAA o colágeno', label: 'SIN ESTUDIO DIRECTO' },
      { name: 'Jugos, refrescos con azúcar o bebidas deportivas', label: 'SIN ESTUDIO DIRECTO' },
      { name: 'Alcohol', label: 'SIN ESTUDIO DIRECTO' },
    ],
  },
];

export const BREAKS_MYTH = 'CREENCIA: «menos de 50 kcal no rompe el ayuno». No hay ningún estudio detrás.';

// Shown when the user picks a protocol >= 24 h or ends a long fast.
// Source: informe general §8 (lowest authority; practical guidance, not a health claim).
export const BREAK_FAST_TIPS = {
  daily: 'Abre con una comida normal que priorice proteína y verduras; evita abrir con dulces o una comida gigante.',
  long: 'Tras 24 h o más: comida moderada y de fácil digestión, no un festín. Luego vuelve a tu patrón.',
};

export const MOTIVATION = [
  'Cada hora cuenta. Vas bien.',
  'La constancia gana a la intensidad.',
  'Escucha a tu cuerpo: parar también es una buena decisión.',
  'Agua cerca, mente tranquila.',
  'Un ayuno a la vez.',
  'Lo que repites se vuelve fácil.',
  'Tu ritmo es el correcto.',
  'Hoy eliges tú.',
];

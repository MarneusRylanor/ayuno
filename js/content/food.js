// Mesa content: what the evidence backs, portion words and meal ideas.
//
// Every health statement below comes from a full-text study summary in Fasting/fichas/ and keeps
// its label as written there (never raise a label). Sources point to the registry in evidence.js;
// `at` is the section and paragraph in the PubMed Central full text, as written in the ficha.
// Design: Fasting/calorias-y-comidas.md.

import { t } from '../i18n/index.js';

export const EVIDENCE = {
  noCount: {
    label: 'MEDIDO',
    text: t('En un ensayo de 12 meses con 90 adultos con obesidad, comer en una ventana de 8 horas sin contar calorías bajó el peso 4.61 kg frente al grupo control; contar calorías, 5.42 kg. La diferencia entre ambos no fue significativa.'),
    sources: [{ ref: 'Lin 2023', read: 'completo', at: { section: /* i18n-ignore */ 'Results: Weight Loss and Body Composition', paragraph: 1, table: 2 } }],
  },
  kcalRange: {
    label: 'REGLA DE ENSAYO',
    text: t('Las intervenciones clínicas para perder peso prescriben normalmente de 1200 a 1500 kcal al día en mujeres y de 1500 a 1800 en hombres. Menos de 800 kcal al día, solo en un entorno médico.'),
    sources: [{ ref: 'Jensen 2014', read: 'completo', at: { section: /* i18n-ignore */ '3.3.1. Overall Dietary Intervention and Composition—Creating Reduced Dietary Energy Intake', paragraph: 1, table: 4 } }],
  },
  proteinMeal: {
    label: 'PARCIAL',
    text: t('Para personas que hacen ejercicio, la Sociedad Internacional de Nutrición Deportiva recomienda de 20 a 40 g de proteína por comida.'),
    sources: [{ ref: 'Jager 2017', read: 'completo', at: { section: /* i18n-ignore */ 'Position statement', paragraph: 6 } }],
  },
  foodOrder: {
    label: 'PARCIAL',
    text: t('En 11 adultos con diabetes tipo 2, comer primero la proteína y la verdura y dejar el carbohidrato para el final redujo la subida de glucosa de las dos horas siguientes.'),
    sources: [{ ref: 'Shukla 2015', read: 'completo', at: { section: t('Carta, sin secciones'), paragraph: 4, table: 1 } }],
  },
  trackers: {
    label: 'PARCIAL',
    text: t('En una encuesta a 105 personas con un trastorno de la conducta alimentaria, el 73 % de quienes habían usado una app para contar calorías sintió que contribuyó a su trastorno.'),
    sources: [{ ref: 'Levinson 2017', read: 'completo', at: { section: /* i18n-ignore */ 'Results: Did you feel that My Fitness Pal contributed to your eating disorder in any way?', paragraph: 1, table: 1 } }],
  },
};

// Who should not count calories. Same wording as the safety list of the app.
export const NO_COUNT_FOR = [
  t('Antecedentes de trastorno de la conducta alimentaria'),
  t('Tener menos de 18 años'),
  t('Bajo peso (IMC menor de 18.5)'),
  t('Embarazo o lactancia'),
];

// Portion words: [one, many].
export const UNITS = {
  pieza: [t('pieza'), t('piezas')],
  taza: [t('taza'), t('tazas')],
  rebanada: [t('rebanada'), t('rebanadas')],
  cucharada: [t('cucharada'), t('cucharadas')],
  cucharadita: [t('cucharadita'), t('cucharaditas')],
  filete: [t('filete'), t('filetes')],
  envase: [t('envase'), t('envases')],
  lata: [t('lata'), t('latas')],
  copa: [t('copa'), t('copas')],
  barra: [t('barra'), t('barras')],
  porción: [t('porción'), t('porciones')],
};

export const CATEGORIES = {
  protein: t('Proteína'),
  legume: t('Leguminosas'),
  veg: t('Verduras'),
  carb: t('Cereales y tubérculos'),
  fruit: t('Fruta'),
  dairy: t('Lácteos'),
  fat: t('Grasas y semillas'),
  other: t('Otros'),
};

// Meal ideas for the eating window: a protein, a vegetable and a carbohydrate. They are examples,
// not prescriptions. `portions` multiplies the table portion of each food; energy and protein are
// computed from the USDA table at run time (nothing is typed here).
export const IDEAS = [
  {
    id: 'huevos-frijoles',
    name: t('Huevos con frijoles, nopales y tortillas'),
    tags: ['veg'],
    items: [
      { food: 'u01132', portions: 3 },
      { food: 'u16015', portions: 0.5 },
      { food: 'u11964', portions: 1 },
      { food: 'u18449', portions: 2 },
      { food: 'u06164', portions: 1 },
    ],
  },
  {
    id: 'pollo-arroz',
    name: t('Pollo con arroz y brócoli'),
    tags: [],
    items: [
      { food: 'u05064', portions: 1.2 },
      { food: 'u20045', portions: 1 },
      { food: 'u11091', portions: 2 },
      { food: 'u04053', portions: 0.5 },
    ],
  },
  {
    id: 'tacos-bistec',
    name: t('Tacos de bistec con aguacate'),
    tags: [],
    items: [
      { food: 'u13454', portions: 1.2 },
      { food: 'u18449', portions: 3 },
      { food: 'u11529', portions: 0.5 },
      { food: 'u09037', portions: 0.25 },
      { food: 'u06164', portions: 1 },
    ],
  },
  {
    id: 'tostadas-atun',
    name: t('Tostadas de atún'),
    tags: [],
    items: [
      { food: 'u15121', portions: 1.2 },
      { food: 'u18952', portions: 3 },
      { food: 'u11529', portions: 0.5 },
      { food: 'u11205', portions: 1 },
      { food: 'u09037', portions: 0.25 },
    ],
  },
  {
    id: 'salmon-papa',
    name: t('Salmón con papa y ejotes'),
    tags: [],
    items: [
      { food: 'u15237', portions: 1.2 },
      { food: 'u11367', portions: 2 },
      { food: 'u11053', portions: 1 },
    ],
  },
  {
    id: 'tilapia-ensalada',
    name: t('Tilapia con arroz y ensalada'),
    tags: [],
    items: [
      { food: 'u15262', portions: 1.5 },
      { food: 'u20045', portions: 1 },
      { food: 'u11251', portions: 2 },
      { food: 'u11529', portions: 0.5 },
      { food: 'u04053', portions: 1 },
    ],
  },
  {
    id: 'lentejas-arroz',
    name: t('Lentejas con arroz y espinaca'),
    tags: ['vegan'],
    items: [
      { food: 'u16070', portions: 1.5 },
      { food: 'u20045', portions: 0.5 },
      { food: 'u11457', portions: 2 },
      { food: 'u04053', portions: 1 },
    ],
  },
  {
    id: 'tofu-integral',
    name: t('Tofu con arroz integral y pimiento'),
    tags: ['vegan'],
    items: [
      { food: 'u16426', portions: 1.5 },
      { food: 'u20037', portions: 1 },
      { food: 'u11821', portions: 1 },
      { food: 'u11478', portions: 1 },
      { food: 'u04053', portions: 0.5 },
    ],
  },
  {
    id: 'garbanzo-ensalada',
    name: t('Ensalada de garbanzo con queso fresco'),
    tags: ['veg'],
    items: [
      { food: 'u16057', portions: 1 },
      { food: 'u01228', portions: 2 },
      { food: 'u11205', portions: 2 },
      { food: 'u11529', portions: 1 },
      { food: 'u04053', portions: 1 },
    ],
  },
  {
    id: 'yogur-fruta',
    name: t('Yogur griego con fresas, avena y nuez'),
    tags: ['veg', 'quick'],
    items: [
      { food: 'u01256', portions: 1.5 },
      { food: 'u09316', portions: 1 },
      { food: 'u08120', portions: 0.25 },
      { food: 'u12155', portions: 0.5 },
    ],
  },
  {
    id: 'avena-cacahuate',
    name: t('Avena con leche, plátano y crema de cacahuate'),
    tags: ['veg', 'quick'],
    items: [
      { food: 'u08120', portions: 0.5 },
      { food: 'u01079', portions: 1.5 },
      { food: 'u09040', portions: 0.5 },
      { food: 'u16398', portions: 1 },
    ],
  },
  {
    id: 'sandwich-pavo',
    name: t('Sándwich de pavo con aguacate'),
    tags: ['quick'],
    items: [
      { food: 'u18075', portions: 2 },
      { food: 'u05220', portions: 1 },
      { food: 'u11251', portions: 1 },
      { food: 'u11529', portions: 0.5 },
      { food: 'u09037', portions: 0.25 },
    ],
  },
];

export const IDEA_TAGS = { veg: t('Sin carne'), vegan: t('Vegana'), quick: t('Rápida') };

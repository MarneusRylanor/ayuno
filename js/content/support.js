// "Cuándo cuesta más": what the studies say about the hard hours of a fast, and the words of the
// support card and nudge. Source: Fasting/cuando-flaquea-la-voluntad.md and the fichas it cites.
// Labels are copied from the fichas; never upgrade them. Figures exactly as in the fichas.

import { t } from '../i18n/index.js';

export const SUPPORT_FACTS = {
  clock: {
    label: 'MEDIDO',
    text: t('El hambre tiene reloj propio: sube hacia las 20 h y baja hacia las 8 h, hayas comido o no. Estudio de laboratorio con 12 adultos sanos.'),
    sources: [{ ref: 'Scheer 2013', read: 'completo', at: { section: /* i18n-ignore */ 'Results', paragraph: 1 } }],
  },
  lapses: {
    label: 'PARCIAL',
    text: t('En un programa de dieta con 189 adultos, los deslices fueron más frecuentes de 18 a 21 h, en casa y en fin de semana. Era una dieta, no un ayuno.'),
    sources: [{ ref: 'Forman 2017', read: 'completo', at: { section: /* i18n-ignore */ 'Results: Lapse Type, Timing, and Location', paragraph: 1, table: 2 } }],
  },
  hungerLapse: {
    label: 'PARCIAL',
    text: t('En ese mismo programa, a más hambre en un momento dado, más probable fue el desliz siguiente (unas 1.3 veces por cada punto de hambre).'),
    sources: [{ ref: 'Forman 2017', read: 'completo', at: { section: /* i18n-ignore */ 'Results: Within-subject effects', paragraph: 1 } }],
  },
  twoWeeks: {
    label: 'PARCIAL',
    text: t('En 16 adultos con obesidad que hacían ayuno modificado en días alternos, el hambre del día de ayuno fue alta la primera semana y bajó tras dos semanas.'),
    sources: [{ ref: 'Klempel 2010', read: 'completo', at: { section: /* i18n-ignore */ 'Results: Hunger, satisfaction with diet, and fullness', paragraph: 1 } }],
  },
  weeks: {
    label: 'PARCIAL',
    text: t('21 personas con meses de ventana diaria contaron que el hambre y el estar mirando el reloj cedieron entre las 3 y las 8 semanas. Les sirvió tomar agua o café solo y mantenerse ocupadas. Son testimonios.'),
    sources: [{ ref: 'Rathomi 2025', read: 'completo', at: { section: /* i18n-ignore */ 'Discussion', paragraph: 4 } }],
  },
  bedtime: {
    label: 'MEDIDO',
    text: t('Con ventana temprana (comer de 8 a 14 h), 11 adultos con sobrepeso tuvieron menos apetito a mediodía y más a la hora de acostarse. Fueron 4 días.'),
    sources: [{ ref: 'Ravussin 2019', read: 'completo', at: { section: /* i18n-ignore */ 'Results: Appetite and Energy Level by VAS', paragraph: 1 } }],
  },
};

export const SUPPORT_ORDER = ['clock', 'lapses', 'hungerLapse', 'twoWeeks', 'weeks', 'bedtime'];

export const SUPPORT_CARD = {
  title: t('Hora difícil'),
  evening: t('A esta hora el hambre suele subir. Luego baja.'),
  weekend: t('En fin de semana cuesta más.'),
  early: t('Las primeras semanas son las más duras.'),
  tip: t('Agua o café solo, y algo que te ocupe.'),
};

export const SUPPORT_NUDGE = {
  title: t('Hora difícil'),
  body: t('A esta hora el hambre suele subir; luego baja. Agua y algo que te ocupe. Si te sientes mal, detente.'),
};

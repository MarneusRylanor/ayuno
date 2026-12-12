// The Order of the Keepers of the Flame ("La Orden de la Vela") and its Council.
// Solemn knights who guard the Tree and bear witness at key moments.
// Original design: no real-world orders, religious symbols or film quotes.
// Every line must pass cards.isSafeCardText (no health claims, no weight, ≤16 h).

export const ORDER = {
  name: 'La Orden de la Vela',
  council: 'El Alto Consejo',
  motto: 'Mientras la Vela arda, la Orden vela.',
  about:
    'Caballeros de armadura blanca que custodian el Árbol de la Vela desde antes de la Niebla. Nadie conoce sus rostros. El Alto Consejo da fe de cada juramento, de cada guardia y de cada jefe caído.',
};

// Each member of El Alto Consejo presides over one kind of moment.
export const COUNCIL = {
  custodio: { id: 'custodio', title: 'El Gran Custodio', seat: 'Guardián del Árbol', crest: 'flame' },
  juez: { id: 'juez', title: 'La Jueza del Juramento', seat: 'Custodia de las Clases', crest: 'scales' },
  heraldo: { id: 'heraldo', title: 'El Heraldo de la Guardia', seat: 'Testigo de cada ayuno', crest: 'horn' },
  centinela: { id: 'centinela', title: 'La Centinela de la Niebla', seat: 'Vigía de los jefes', crest: 'eye' },
  maestre: { id: 'maestre', title: 'El Maestre de Armas', seat: 'Custodio de los Rangos', crest: 'sword' },
};

// moment → { by: council member id, lines: [...] }. «{name}» is replaced by context.
export const MOMENTS = {
  welcome: {
    by: 'custodio',
    lines: [
      '{hero}, la Orden te ha visto llegar. El Alto Consejo te recibe. Que tu Vela no se apague.',
      'Has cruzado la puerta del Árbol. Desde hoy, El Alto Consejo da fe de cada una de tus guardias.',
    ],
  },
  classChosen: {
    by: 'juez',
    lines: [
      'Elección digna, {name}. El Alto Consejo la sella con cera y fuego.',
      'El Alto Consejo ha deliberado: tu camino es justo. Que así quede escrito.',
      'Has escogido con juicio. La Orden reconoce tu juramento como {name}.',
      'Prudente elección. La Vela arde más firme en manos que saben lo que buscan.',
    ],
  },
  fastDone: {
    by: 'heraldo',
    lines: [
      'Guardia cumplida. El Heraldo lo proclama ante El Alto Consejo.',
      'Tu Vela ardió hasta el final. La Orden inclina la espada ante ti.',
      'Que conste en la Crónica: {la} {hero} sostuvo su guardia.',
      'El Alto Consejo ha visto tu constancia. Así se forjan los guardianes.',
    ],
  },
  fastShort: {
    by: 'heraldo',
    lines: [
      'Retirarse a tiempo también es honor. El Alto Consejo no juzga la hora, sino la intención.',
      'Las horas hechas quedan escritas. El Fuego del Campamento te espera, {hero}.',
      'Ningún caballero carga solo con su guardia. Mañana la Vela se enciende otra vez.',
    ],
  },
  bossDown: {
    by: 'centinela',
    lines: [
      '{name} ha caído. La Centinela lo anuncia desde la muralla: la Niebla retrocede.',
      'El Alto Consejo da fe: {name} ya no acecha el Reino. Sus restos alimentarán al Árbol.',
    ],
  },
  rankUp: {
    by: 'maestre',
    lines: [
      'Arrodíllate, {hero}. Te levantas como {name}.',
      'El Maestre de Armas te entrega tu nuevo rango: {name}. Llévalo con templanza.',
    ],
  },
  rankStay: {
    by: 'maestre',
    lines: ['Conocer el propio paso es sabiduría de veterano. El Alto Consejo honra tu decisión.'],
  },
  rest: {
    by: 'custodio',
    lines: [
      'Descansa bajo el Árbol. La Orden monta guardia mientras recobras fuerzas.',
      'El Árbol te bendice. Nadie cruzará mientras duermes, {hero}.',
    ],
  },
};

// Deterministic pick so the same event always shows the same line.
// vars.gender ('male'|'female') picks «Velador»/«Veladora» for {hero} and «el»/«la» for {la}.
export function pickLine(moment, seed = 0, vars = {}) {
  const female = vars.gender === 'female';
  vars = { hero: female ? 'Veladora' : 'Velador', la: female ? 'la' : 'el', ...vars };
  const m = MOMENTS[moment];
  if (!m) throw new Error(`Unknown moment: ${moment}`);
  const n = Math.abs(hash(String(seed))) % m.lines.length;
  const text = m.lines[n].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  return { text, member: COUNCIL[m.by] };
}

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}

// Launch calendar: 5 seasons, 22 weekly bosses (Fasting/lore/jefes-de-lanzamiento.md).
// Off by default: the current act-by-rank bosses stay as they are until SEASON_CONFIG.enabled
// is true AND a launch Monday is set. Then every player faces the same boss in the same week;
// HP still scales with each player's rank and class (game.js bossMaxHp).
//
// Safety (lore/reglas-de-tono.md): no boss stands for food, hunger or the body; weaknesses
// reward constancy (same hour, reaching the rank goal, resting, habits), never longer fasts.

// ---------- Flag ----------
// launch: 'YYYY-MM-DD' (any day; the calendar starts that week's Monday). null = not scheduled.
export const SEASON_CONFIG = Object.freeze({ enabled: false, launch: null });

// ---------- Weaknesses (constancy, +10 % damage on that boss) ----------
export const WEAKNESS_BONUS = 0.1;
export const WEAKNESSES = {
  hora: { id: 'hora', name: 'A la hora', hint: 'Empieza tu ayuno a la misma hora que el anterior (±1 h).' },
  meta: { id: 'meta', name: 'Guardia completa', hint: 'Llega a la meta de tu rango. Pasar de ella no suma.' },
  fuego: { id: 'fuego', name: 'Fuego honrado', hint: 'El primer ayuno después de un día de descanso.' },
  habitos: { id: 'habitos', name: 'Bien entrenado', hint: 'Marca al menos 2 hábitos ese día.' },
  arbol: { id: 'arbol', name: 'Bendición del Árbol', hint: 'Descansa en el Árbol antes del ayuno.' },
};

// ---------- Roster ----------
// fasts: HP = fasts × class resource at the rank goal. 4 = weekly boss, 5 = season final.
const B = (id, name, icon, story, weakness, restos, chapter, extra = {}) => ({ id, name, icon, story, weakness, restos, chapter, fasts: 4, ...extra });
const FINAL = { fasts: 5, final: true };

export const SEASONS = [
  {
    id: 's1',
    name: 'Temporada I: Las Campanas Mudas',
    region: 'La Linde',
    weeks: 4,
    bosses: [
      B('grumbo', 'Grumbo, el Trasgo de las Velas Apagadas', '👺', 'Roba las velas del campamento.', 'meta', 'cabos de vela',
        'Grumbo suelta su saco. Rueda un cabo de vela todavía tibio. Alguien en la Linde lo estaba esperando.'),
      B('polilla', 'La Polilla de Ceniza', '🦋', 'Apaga la luz en cuanto el guardia se distrae.', 'hora', 'polvo de ceniza',
        'Sus alas se deshacen en polvo gris. Por primera vez en años, una lámpara de la Linde arde toda la noche.'),
      B('bruma', 'Bruma, el Lobo sin Sombra', '🐺', 'Merodea la linde de noche.', 'fuego', 'colmillo de niebla',
        'El lobo se tiende junto al Fuego y, por fin, proyecta una sombra. Era solo un lobo cansado.'),
      B('badajo', 'Madre Badajo, la Ladrona de Campanas', '🔕', 'Arrancó el badajo de cada campana de la Linde. Desde entonces nadie sabe qué hora es.', 'hora', 'badajo de bronce',
        'Los badajos vuelven a su sitio. Suena la primera campana de la Linde y los niños salen a cantar la rima.', FINAL),
    ],
  },
  {
    id: 's2',
    name: 'Temporada II: El Paso de Hierro',
    region: 'El Paso de Hierro y las Torres de los Cuervos',
    weeks: 5,
    bosses: [
      B('ortiga', 'Ortiga, la Bruja del Puente', '🧙', 'Cobra peaje con acertijos.', 'habitos', 'hoja de ortiga',
        'Ortiga deja pasar y cuenta, a su manera, la historia de Mordaín: no quería poder; quería que lo admiraran.'),
      B('golem', 'El Gólem de Pizarra', '🗿', 'Lento, pero no se rinde.', 'meta', 'lasca de pizarra',
        'La pizarra se agrieta. Adentro, una piedra tibia, como si alguien la hubiera tenido en la mano mucho tiempo.'),
      B('varkha', 'Varkha, Reina de los Cuervos', '🐦‍⬛', 'Espía el reino desde las torres.', 'fuego', 'pluma de cuervo',
        'Los cuervos dejan las torres. Desde arriba se ve, entre la niebla, la silueta de Audkast.'),
      B('tizne', 'Tizne, el Topo de las Minas Hondas', '⛏️', 'Cava galerías tan hondas que ahí no llega ninguna campana. Quien baja, olvida subir.', 'arbol', 'veta de cobre',
        'Tizne sale a la superficie y parpadea ante el sol. Había olvidado que arriba amanece.'),
      B('hueco', 'El Caballero Hueco', '⚔️', 'Armadura vacía que custodia el paso.', 'hora', 'yelmo hueco',
        'La armadura se arrodilla y se apaga en paz. El Paso de Hierro queda abierto.', FINAL),
    ],
  },
  {
    id: 's3',
    name: 'Temporada III: La Ciudadela de Niebla',
    region: 'Audkast',
    weeks: 4,
    bosses: [
      B('sirvaeth', 'Sirvaeth, la Sierpe del Foso', '🐍', 'Se enrosca en el foso y susurra que la guardia nunca termina.', 'meta', 'escama del foso',
        'La sierpe se hunde en el foso. Su susurro se apaga a mitad de la frase.'),
      B('heraldo', 'El Heraldo de las Mil Campanas', '🔔', 'Confunde con ruido: toca todas las campanas a deshoras.', 'hora', 'campanilla rota',
        'Callan las mil campanas a la vez. En el silencio se oye una sola, a su hora.'),
      B('ilvara', 'Ilvara, la Dama de los Espejos', '🪞', 'Sus espejos muestran las guardias de los demás, siempre más largas que la tuya. Quien mira mucho, olvida la propia.', 'habitos', 'esquirla de espejo',
        'Los espejos se rompen y en cada esquirla aparece un rostro distinto, ninguno mejor que otro. La Comparación pierde su casa.'),
      B('mordain', 'Mordaín, Señor de la Niebla', '🌫️', 'Juró una guardia sin término. Su llama se volvió humo.', 'fuego', 'humo de vela',
        'En el Muro de Signos, la última inscripción de Mordaín: tenía miedo de que el Árbol lo olvidara. El Árbol no olvida. Audkast vuelve a ser la Fortaleza del Alba.', FINAL),
    ],
  },
  {
    id: 's4',
    name: 'Temporada IV: Las Canciones Perdidas',
    region: 'Los Hornos del Sur y el Bosque Viejo',
    weeks: 4,
    bosses: [
      B('hollin', 'Hollín, el Fuelle que Ahoga', '💨', 'Sopla ceniza fría sobre los braseros del Sur para que nadie encienda el Fuego del Campamento.', 'fuego', 'ceniza de fuelle',
        'El fuelle se rasga. Los braseros del Sur se encienden uno tras otro, y en la plaza se vuelve a compartir el pan.'),
      B('raiz', 'La Raíz Celosa', '🪵', 'Ahoga a los árboles jóvenes del Bosque Viejo para ser la más alta.', 'arbol', 'astilla de raíz',
        'La raíz afloja. A su sombra brotan cien retoños, cada uno a su paso.'),
      B('gemelos', 'Antes y Después, los Gemelos del Reloj', '⏳', 'Uno adelanta los relojes de arena; el otro los atrasa. Entre los dos, nadie llega a tiempo.', 'hora', 'arena de reloj',
        'Los gemelos sueltan el reloj. La arena cae a su ritmo, ni antes ni después.'),
      B('yunque', 'Yunque Negro, el Fundidor de Campanas', '🔨', 'En los Siglos de la Campana fundió las campanas del reino para forjar cadenas.', 'meta', 'eslabón fundido',
        'Las cadenas se funden de nuevo en campanas. Con la primera que suena vuelve una canción perdida: la del Pacto de las Horas.', FINAL),
    ],
  },
  {
    id: 's5',
    name: 'Temporada V: El Mar de Niebla',
    region: 'La costa oeste y el Mar de Niebla',
    weeks: 5,
    bosses: [
      B('nave', 'La Nave sin Puerto', '⛵', 'Navega la Niebla y nunca atraca. Su tripulación ya no recuerda la tierra.', 'fuego', 'cabo de amarre',
        'La nave echa el ancla por primera vez. Su tripulación baja a la orilla y enciende un fuego.'),
      B('faro', 'El Faro Ciego', '🗼', 'Da una luz falsa que lleva a los barcos mar adentro, lejos de cualquier orilla.', 'arbol', 'lente empañada',
        'El faro se apaga. Arriba, en el alba, queda una estrella pequeña que siempre señaló el puerto.'),
      B('marea', 'La Marea de Una Hora Más', '🌊', 'Canta a cada guardia: «una hora más». Nunca dice cuándo parar.', 'meta', 'concha que canta',
        'La marea baja. En la arena queda escrito lo que la Orden repite: toda guardia tiene término.'),
      B('ulmvard', 'Ulmvard, el Guardián de la Niebla', '🗡️', 'Viste una armadura como la de la Orden, pero vela por la Niebla. Promete fuerza a quien nunca descanse.', 'habitos', 'placa gris',
        'La armadura gris cae y está vacía, como siempre estuvo. Sus promesas también.'),
      B('corazon', 'El Corazón de la Niebla', '🌑', 'En el centro del mar late el miedo a ser olvidado. De ahí nace toda la Niebla.', 'fuego', 'gota de alba',
        'El Corazón deja de latir. La Niebla se levanta del mar y, al oeste, aparece una orilla con luz de alba. El Árbol recuerda cada guardia, también las cortas.', { fasts: 5, final: true, grand: true }),
    ],
  },
];

// Art (docs/img/bosses/README.md). Bosses without art show their emoji.
const ART = new Set([
  'grumbo', 'polilla', 'bruma', 'badajo', 'ortiga', 'golem', 'varkha', 'tizne', 'hueco', 'sirvaeth', 'heraldo', 'ilvara', 'mordain',
  'hollin', 'raiz', 'gemelos', 'yunque', 'corazon',
]);
export const bossImg = (id) => (ART.has(id) ? `img/bosses/${id}-512.webp` : null);
for (const s of SEASONS) for (const b of s.bosses) if (ART.has(b.id)) b.img = bossImg(b.id);

export const CALENDAR = SEASONS.flatMap((s, si) => s.bosses.map((boss, bi) => ({ season: si, seasonId: s.id, boss, final: !!boss.final, indexInSeason: bi })));
export const CALENDAR_WEEKS = CALENDAR.length; // 22

// Monday 00:00 local of the launch week, or null.
export function launchMonday(config = SEASON_CONFIG) {
  if (!config?.enabled || !config.launch) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(config.launch);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

// Calendar slot for the week starting at ws (local Monday), or null when seasons are off
// or the week is before launch. After week 22 the calendar starts over (loop counts the turns).
export function seasonWeek(ws, config = SEASON_CONFIG) {
  const start = launchMonday(config);
  if (start === null || ws < start) return null;
  const n = Math.round((ws - start) / (7 * 24 * 3600 * 1000)); // DST-safe rounding
  const slot = CALENDAR[n % CALENDAR_WEEKS];
  return { ...slot, week: n + 1, loop: Math.floor(n / CALENDAR_WEEKS), seasonName: SEASONS[slot.season].name };
}

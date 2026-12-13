// Launch calendar: 5 seasons, 22 weekly bosses (Fasting/lore/jefes-de-lanzamiento.md).
// Off by default: the current act-by-rank bosses stay as they are until SEASON_CONFIG.enabled
// is true AND a launch Monday is set. Then every player faces the same boss in the same week;
// HP still scales with each player's rank and class (game.js bossMaxHp).
//
// Safety (lore/reglas-de-tono.md): no boss stands for food, hunger or the body; weaknesses
// reward constancy (same hour, reaching the rank goal, resting, habits), never longer fasts.

// ---------- Flag ----------
// launch: 'YYYY-MM-DD' (any day; the calendar starts that week's Monday). null = not scheduled.
import { t } from '../i18n/index.js';

export const SEASON_CONFIG = Object.freeze({ enabled: false, launch: null });

// ---------- Weaknesses (constancy, +10 % damage on that boss) ----------
export const WEAKNESS_BONUS = 0.1;
export const WEAKNESSES = {
  hora: { id: 'hora', name: t('A la hora'), hint: t('Empieza tu ayuno a la misma hora que el anterior (±1 h).') },
  meta: { id: 'meta', name: t('Guardia completa'), hint: t('Llega a la meta de tu rango. Pasar de ella no suma.') },
  fuego: { id: 'fuego', name: t('Fuego honrado'), hint: t('El primer ayuno después de un día de descanso.') },
  habitos: { id: 'habitos', name: t('Bien entrenado'), hint: t('Marca al menos 2 hábitos ese día.') },
  arbol: { id: 'arbol', name: t('Bendición del Árbol'), hint: t('Descansa en el Árbol antes del ayuno.') },
};

// ---------- Roster ----------
// fasts: HP = fasts × class resource at the rank goal. 4 = weekly boss, 5 = season final.
const B = (id, name, icon, story, weakness, restos, chapter, extra = {}) => ({ id, name, icon, story, weakness, restos, chapter, fasts: 4, ...extra });
const FINAL = { fasts: 5, final: true };

export const SEASONS = [
  {
    id: 's1',
    name: t('Temporada I: Las Campanas Mudas'),
    region: t('La Linde'),
    weeks: 4,
    bosses: [
      B('grumbo', t('Grumbo, el Trasgo de las Velas Apagadas'), '👺', t('Roba las velas del campamento.'), 'meta', t('cabos de vela'),
        t('Grumbo suelta su saco. Rueda un cabo de vela todavía tibio. Alguien en la Linde lo estaba esperando.')),
      B('polilla', t('La Polilla de Ceniza'), '🦋', t('Apaga la luz en cuanto el guardia se distrae.'), 'hora', t('polvo de ceniza'),
        t('Sus alas se deshacen en polvo gris. Por primera vez en años, una lámpara de la Linde arde toda la noche.')),
      B('bruma', t('Bruma, el Lobo sin Sombra'), '🐺', t('Merodea la linde de noche.'), 'fuego', t('colmillo de niebla'),
        t('El lobo se tiende junto al Fuego y, por fin, proyecta una sombra. Era solo un lobo cansado.')),
      B('badajo', t('Madre Badajo, la Ladrona de Campanas'), '🔕', t('Arrancó el badajo de cada campana de la Linde. Desde entonces nadie sabe qué hora es.'), 'hora', t('badajo de bronce'),
        t('Los badajos vuelven a su sitio. Suena la primera campana de la Linde y los niños salen a cantar la rima.'), FINAL),
    ],
  },
  {
    id: 's2',
    name: t('Temporada II: El Paso de Hierro'),
    region: t('El Paso de Hierro y las Torres de los Cuervos'),
    weeks: 5,
    bosses: [
      B('ortiga', t('Ortiga, la Bruja del Puente'), '🧙', t('Cobra peaje con acertijos.'), 'habitos', t('hoja de ortiga'),
        t('Ortiga deja pasar y cuenta, a su manera, la historia de Mordaín: no quería poder; quería que lo admiraran.')),
      B('golem', t('El Gólem de Pizarra'), '🗿', t('Lento, pero no se rinde.'), 'meta', t('lasca de pizarra'),
        t('La pizarra se agrieta. Adentro, una piedra tibia, como si alguien la hubiera tenido en la mano mucho tiempo.')),
      B('varkha', t('Varkha, Reina de los Cuervos'), '🐦‍⬛', t('Espía el reino desde las torres.'), 'fuego', t('pluma de cuervo'),
        t('Los cuervos dejan las torres. Desde arriba se ve, entre la niebla, la silueta de Audkast.')),
      B('tizne', t('Tizne, el Topo de las Minas Hondas'), '⛏️', t('Cava galerías tan hondas que ahí no llega ninguna campana. Quien baja, olvida subir.'), 'arbol', t('veta de cobre'),
        t('Tizne sale a la superficie y parpadea ante el sol. Había olvidado que arriba amanece.')),
      B('hueco', t('El Caballero Hueco'), '⚔️', t('Armadura vacía que custodia el paso.'), 'hora', t('yelmo hueco'),
        t('La armadura se arrodilla y se apaga en paz. El Paso de Hierro queda abierto.'), FINAL),
    ],
  },
  {
    id: 's3',
    name: t('Temporada III: La Ciudadela de Niebla'),
    region: t('Audkast'),
    weeks: 4,
    bosses: [
      B('sirvaeth', t('Sirvaeth, la Sierpe del Foso'), '🐍', t('Se enrosca en el foso y susurra que la guardia nunca termina.'), 'meta', t('escama del foso'),
        t('La sierpe se hunde en el foso. Su susurro se apaga a mitad de la frase.')),
      B('heraldo', t('El Heraldo de las Mil Campanas'), '🔔', t('Confunde con ruido: toca todas las campanas a deshoras.'), 'hora', t('campanilla rota'),
        t('Callan las mil campanas a la vez. En el silencio se oye una sola, a su hora.')),
      B('ilvara', t('Ilvara, la Dama de los Espejos'), '🪞', t('Sus espejos muestran las guardias de los demás, siempre más largas que la tuya. Quien mira mucho, olvida la propia.'), 'habitos', t('esquirla de espejo'),
        t('Los espejos se rompen y en cada esquirla aparece un rostro distinto, ninguno mejor que otro. La Comparación pierde su casa.')),
      B('mordain', t('Mordaín, Señor de la Niebla'), '🌫️', t('Juró una guardia sin término. Su llama se volvió humo.'), 'fuego', t('humo de vela'),
        t('En el Muro de Signos, la última inscripción de Mordaín: tenía miedo de que el Árbol lo olvidara. El Árbol no olvida. Audkast vuelve a ser la Fortaleza del Alba.'), FINAL),
    ],
  },
  {
    id: 's4',
    name: t('Temporada IV: Las Canciones Perdidas'),
    region: t('Los Hornos del Sur y el Bosque Viejo'),
    weeks: 4,
    bosses: [
      B('hollin', t('Hollín, el Fuelle que Ahoga'), '💨', t('Sopla ceniza fría sobre los braseros del Sur para que nadie encienda el Fuego del Campamento.'), 'fuego', t('ceniza de fuelle'),
        t('El fuelle se rasga. Los braseros del Sur se encienden uno tras otro, y en la plaza se vuelve a compartir el pan.')),
      B('raiz', t('La Raíz Celosa'), '🪵', t('Ahoga a los árboles jóvenes del Bosque Viejo para ser la más alta.'), 'arbol', t('astilla de raíz'),
        t('La raíz afloja. A su sombra brotan cien retoños, cada uno a su paso.')),
      B('gemelos', t('Antes y Después, los Gemelos del Reloj'), '⏳', t('Uno adelanta los relojes de arena; el otro los atrasa. Entre los dos, nadie llega a tiempo.'), 'hora', t('arena de reloj'),
        t('Los gemelos sueltan el reloj. La arena cae a su ritmo, ni antes ni después.')),
      B('yunque', t('Yunque Negro, el Fundidor de Campanas'), '🔨', t('En los Siglos de la Campana fundió las campanas del reino para forjar cadenas.'), 'meta', t('eslabón fundido'),
        t('Las cadenas se funden de nuevo en campanas. Con la primera que suena vuelve una canción perdida: la del Pacto de las Horas.'), FINAL),
    ],
  },
  {
    id: 's5',
    name: t('Temporada V: El Mar de Niebla'),
    region: t('La costa oeste y el Mar de Niebla'),
    weeks: 5,
    bosses: [
      B('nave', t('La Nave sin Puerto'), '⛵', t('Navega la Niebla y nunca atraca. Su tripulación ya no recuerda la tierra.'), 'fuego', t('cabo de amarre'),
        t('La nave echa el ancla por primera vez. Su tripulación baja a la orilla y enciende un fuego.')),
      B('faro', t('El Faro Ciego'), '🗼', t('Da una luz falsa que lleva a los barcos mar adentro, lejos de cualquier orilla.'), 'arbol', t('lente empañada'),
        t('El faro se apaga. Arriba, en el alba, queda una estrella pequeña que siempre señaló el puerto.')),
      B('marea', t('La Marea de Una Hora Más'), '🌊', t('Canta a cada guardia: «una hora más». Nunca dice cuándo parar.'), 'meta', t('concha que canta'),
        t('La marea baja. En la arena queda escrito lo que la Orden repite: toda guardia tiene término.')),
      B('ulmvard', t('Ulmvard, el Guardián de la Niebla'), '🗡️', t('Viste una armadura como la de la Orden, pero vela por la Niebla. Promete fuerza a quien nunca descanse.'), 'habitos', t('placa gris'),
        t('La armadura gris cae y está vacía, como siempre estuvo. Sus promesas también.')),
      B('corazon', t('El Corazón de la Niebla'), '🌑', t('En el centro del mar late el miedo a ser olvidado. De ahí nace toda la Niebla.'), 'fuego', t('gota de alba'),
        t('El Corazón deja de latir. La Niebla se levanta del mar y, al oeste, aparece una orilla con luz de alba. El Árbol recuerda cada guardia, también las cortas.'), { fasts: 5, final: true, grand: true }),
    ],
  },
];

// Art (docs/img/bosses/README.md). Bosses without art show their emoji.
const ART = new Set([
  'grumbo', 'polilla', 'bruma', 'badajo', 'ortiga', 'golem', 'varkha', 'tizne', 'hueco', 'sirvaeth', 'heraldo', 'ilvara', 'mordain',
  'hollin', 'raiz', 'gemelos', 'yunque', 'nave', 'faro', 'marea', 'ulmvard', 'corazon',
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

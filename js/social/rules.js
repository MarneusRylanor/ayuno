// Pure rules for the social layer. Safety rules mirror the database (supabase/migrations).
// Design: Fasting/red-social-ayuno.md, Fasting/backend-social.md.

const HOUR = 3600000;

export const CAP_HOURS = 16; // the game never counts more than 16 h
export const NO_SHARE_HOURS = 48; // fasts of 48 h or more are never shared
export const MAX_DAMAGE = 45; // server cap per fast
export const MAX_TITLE = 80;
export const MAX_NOTE = 280;
export const MAX_COMMENT = 280;
export const DAYS_EDITABLE = 2; // server refuses fasts older than 2 days

export const VISIBILITY = {
  friends: 'Amigos',
  guild: 'Gremio',
  circles: 'Amigos y gremio',
  private: 'Solo yo',
};

// Local calendar day (YYYY-MM-DD) of a timestamp, in the device time zone.
export function localDay(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const fastHours = (fast) => Math.max(0, (fast.end - fast.start) / HOUR);

// Can this finished fast go to the social layer at all?
export function shareCheck(fast, now = Date.now()) {
  const hours = fastHours(fast);
  if (hours >= NO_SHARE_HOURS) return { ok: false, reason: 'ayuno_48h' };
  if (now - fast.end > (DAYS_EDITABLE + 1) * 24 * HOUR) return { ok: false, reason: 'fecha_invalida' };
  return { ok: true, hours };
}

// Payload for the record_fast RPC. Exact hours are sent only so the server can refuse ≥48 h;
// they are never stored. Damage comes from the game layer and is clamped to the server cap.
export function fastPayload(fast, { damage = 0, publish = true, title = '', note = '', visibility = 'friends' } = {}) {
  const check = shareCheck(fast);
  if (!check.ok) throw new SocialError(check.reason);
  const hours = Math.round(check.hours * 100) / 100;
  return {
    p_client_fast_id: String(fast.id).slice(0, 64),
    p_fast_day: localDay(fast.end),
    p_hours: hours,
    p_goal_met: Math.min(hours, CAP_HOURS) >= Math.min(fast.targetHours, CAP_HOURS),
    p_damage: Math.min(MAX_DAMAGE, Math.max(0, Math.round(Number(damage) * 100) / 100 || 0)),
    p_publish: Boolean(publish),
    p_title: String(title).trim().slice(0, MAX_TITLE),
    p_note: String(note).trim().slice(0, MAX_NOTE),
    p_visibility: VISIBILITY[visibility] ? visibility : 'friends',
  };
}

export const HANDLE_RE = /^[a-z0-9_]{3,20}$/;
export function cleanHandle(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 20);
}

// Error codes raised by the database → messages for people.
export const MESSAGES = {
  ayuno_48h: 'Los ayunos de 48 h o más no se publican ni cuentan para el juego. Hazlos solo con supervisión médica.',
  texto_bloqueado: 'Este texto no se puede publicar. Si el ayuno o la comida te están haciendo daño, busca apoyo.',
  dano_invalido: 'No se pudo registrar este ayuno.',
  fecha_invalida: 'Solo se pueden publicar ayunos de los últimos 2 días.',
  horas_invalidas: 'No se pudo registrar este ayuno.',
  limite_dia: 'Ya publicaste 3 ayunos este día.',
  limite_animos: 'Llegaste al límite de ánimos de hoy.',
  limite_comentarios: 'Llegaste al límite de comentarios de hoy.',
  animo_propio: 'No puedes darte ánimos a ti.',
  sin_vela: 'Esa vela ya no está encendida.',
  cuenta_suspendida: 'Tu cuenta está suspendida por romper las reglas del Gran Consejo. Puedes leer, pero no publicar.',
  ya_reportado: 'Ya reportaste esto. Gracias.',
  reporte_propio: 'No puedes reportar lo tuyo. Puedes borrarlo.',
  limite_reportes: 'Llegaste al límite de reportes de hoy.',
  no_encontrado: 'Ya no está disponible.',
  solo_moderador: 'Solo para moderación.',
  brasa_enviada: 'Ya le mandaste una brasa. Podrás mandar otra en unas horas.',
  codigo_no_existe: 'Ese código no existe.',
  codigo_propio: 'Ese es tu propio código.',
  sin_solicitud: 'No hay solicitud pendiente.',
  limite_solicitudes: 'Tienes muchas solicitudes sin responder. Espera a que te contesten.',
  gremio_lleno: 'Ese gremio ya tiene 12 miembros.',
  maximo_gremios: 'Puedes estar en 3 gremios como máximo.',
  solo_lider: 'Solo quien lidera el gremio puede hacer esto.',
  no_miembro: 'No eres parte de ese gremio.',
  sin_perfil: 'Primero crea tu perfil.',
  sin_sesion: 'Tu sesión terminó. Entra de nuevo.',
  codigo_invalido: 'Código incorrecto o vencido. Usa el del último correo o pide uno nuevo.',
  espera_reenvio: 'Espera un momento antes de pedir otro código.',
  limite_correos: 'Se enviaron muchos correos seguidos. Intenta de nuevo en un rato.',
  captcha: 'No pudimos comprobar que eres una persona. Inténtalo de nuevo.',
  correo_invalido: 'Revisa tu correo: parece que está mal escrito.',
  bloqueo_propio: 'No puedes bloquear tu propia cuenta.',
  handle_tomado: 'Ese nombre de usuario ya está en uso.',
  red: 'Sin conexión. Inténtalo más tarde.',
  desconocido: 'Algo salió mal. Inténtalo más tarde.',
};

export class SocialError extends Error {
  constructor(code, detail) {
    super(MESSAGES[code] ?? MESSAGES.desconocido);
    this.code = MESSAGES[code] ? code : 'desconocido';
    this.detail = detail;
  }
}

// Map a PostgREST / GoTrue error body to a SocialError.
export function toSocialError(status, body) {
  const msg = String(body?.message ?? body?.msg ?? body?.error_description ?? body?.error ?? '');
  if (MESSAGES[msg]) return new SocialError(msg);
  const code = String(body?.error_code ?? '');
  if (code === 'captcha_failed' || /captcha/i.test(msg)) return new SocialError('captcha', msg);
  if (code === 'otp_expired' || (/token has expired|invalid/i.test(msg) && /token|otp/i.test(msg))) return new SocialError('codigo_invalido', msg);
  if (code === 'over_email_send_rate_limit' || status === 429) {
    return /after \d+ seconds?/i.test(msg) ? new SocialError('espera_reenvio', msg) : new SocialError('limite_correos', msg);
  }
  if (code === 'email_address_invalid' || /email address .* invalid|unable to validate email/i.test(msg)) return new SocialError('correo_invalido', msg);
  if (body?.code === '23505' && /handle/.test(msg + (body?.details ?? ''))) return new SocialError('handle_tomado');
  if (status === 401 || /JWT expired/i.test(msg)) return new SocialError('sin_sesion', msg);
  return new SocialError('desconocido', `${status} ${msg}`.trim());
}

// «Leyenda de la Vela» label for a row of legend_board.
export function legendLabel(row) {
  if (!row || !row.days) return 'Aún no hay días cumplidos en las últimas 4 semanas';
  const d = row.days === 1 ? '1 día cumplido' : `${row.days} días cumplidos`;
  return row.is_legend ? `Leyenda de la Vela · ${d}` : d;
}

// Boss bar for guild_week rows (all rows share the boss columns).
export function bossProgress(rows) {
  const r = rows?.[0];
  if (!r || !r.max_hp) return { maxHp: 0, dealt: 0, left: 0, ratio: 0, defeated: false, bossKey: null };
  const dealt = Number(r.damage_total) || 0;
  return {
    bossKey: r.boss_key,
    maxHp: r.max_hp,
    dealt,
    left: Math.max(0, Math.round((r.max_hp - dealt) * 100) / 100),
    ratio: Math.min(1, dealt / r.max_hp),
    defeated: Boolean(r.defeated_at),
  };
}

// «Velas encendidas»: preset nudges («brasas»). Index = embers.kind on the server (0–5). No health claims.
export const EMBERS = [
  { icon: '🔥', text: '¡Arde, Velador/a!' },
  { icon: '🛡️', text: 'La Orden vela contigo.' },
  { icon: '🌅', text: 'Ya viene el alba.' },
  { icon: '⚔️', text: 'Hoy la Niebla no gana.' },
  { icon: '🍲', text: '¡Guardia cumplida! Buen Fuego.' },
  { icon: '🕯️', text: 'Descansar no es falta.' },
];

// Which nudges fit a vigil state ('encendida' | 'meta' | 'cumplida').
export function embersFor(state) {
  if (state === 'encendida') return [0, 1, 2, 3, 5];
  return [4, 1];
}

// Label for a vigil row. Never hours: only the state and a coarse share of the person's own goal.
export function vigilLabel(row) {
  if (!row) return '';
  if (row.state === 'cumplida') return 'Guardia cumplida';
  if (row.state === 'meta') return 'Meta cumplida';
  const p = Number(row.progress) || 0;
  if (p >= 75) return 'Ya casi llega a su meta';
  if (p >= 50) return 'A mitad de su guardia';
  if (p >= 25) return 'Un cuarto del camino';
  return 'Recién encendida';
}

// Should the device tell the server about a vigil change? key = 'start|targetHours' or ''.
export function vigilKey(active) {
  return active ? `${active.start}|${active.targetHours}` : '';
}

// From the previous key, decide how a vigil ended: goal met if the time since start reached the goal.
export function vigilEndedCompleted(prevKey, nowMs = Date.now()) {
  const [start, target] = String(prevKey).split('|').map(Number);
  if (!start || !target) return false;
  return (nowMs - start) / 36e5 >= target;
}

// Gendered titles: 'Tejedor/a de Brasas' -> 'Tejedor de Brasas' (male) or 'Tejedora de Brasas' (female);
// 'Escudero/a' -> 'Escudero' / 'Escudera'. Unknown gender keeps the text as is.
export const GENDERS = ['male', 'female'];
export function gendered(text, gender) {
  if (!GENDERS.includes(gender)) return String(text ?? '');
  return String(text ?? '').replace(/(\p{L}+)\/a\b/gu, (_, w) => {
    if (gender === 'male') return w;
    return /o$/.test(w) ? `${w.slice(0, -1)}a` : `${w}a`;
  });
}

// Local survey value -> profile gender shared with the Council ('male' | 'female' | null).
export const genderFromSex = (sex) => (GENDERS.includes(sex) ? sex : null);

// Community rules of «El Gran Consejo». Shown before joining and in Perfil.
export const COMMUNITY_RULES = [
  'Respeto. Nada de insultos, burlas sobre el cuerpo, acoso ni odio.',
  'Nada que empuje a ayunar de más: no retes ni presumas ayunos extremos ni des trucos para aguantar sin comer.',
  'No des consejos médicos ni vendas productos o «curas».',
  'Cuida la privacidad: no publiques datos ni fotos de otras personas.',
  'Solo mayores de 18 años.',
  'Si algo te preocupa, repórtalo. Lo que reciben 3 personas se oculta hasta que moderación lo revise.',
];
export const RULES_CONSEQUENCES =
  'Quien rompe las reglas puede perder lo que publicó y su cuenta puede quedar suspendida por un tiempo o para siempre.';
export const REPORT_REASONS = [
  'Insulto o acoso',
  'Empuja a ayunar de más',
  'Consejo médico o venta',
  'Datos de otra persona',
  'Otro',
];

// ---- Sign-in helpers ----
export const RESEND_SECONDS = 60;
export const normalizeEmail = (e) => String(e ?? '').trim().toLowerCase();
export const looksLikeEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(e));
export const onlyDigits = (s, max = 6) => String(s ?? '').replace(/\D/g, '').slice(0, max);

// Seconds left before another code can be requested (sentAt = ms of the last send).
export const resendWait = (sentAt, now = Date.now()) =>
  sentAt ? Math.max(0, Math.ceil((sentAt + RESEND_SECONDS * 1000 - now) / 1000)) : 0;

const COMMON_DOMAINS = ['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com', 'yahoo.com.mx', 'icloud.com', 'live.com', 'live.com.mx', 'hotmail.es', 'me.com', 'protonmail.com'];
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
// «ana@gmial.com» -> «ana@gmail.com». Returns null when the domain looks fine or is unknown.
export function suggestEmail(email) {
  const e = normalizeEmail(email);
  const at = e.lastIndexOf('@');
  if (at < 1) return null;
  const domain = e.slice(at + 1);
  if (!domain || COMMON_DOMAINS.includes(domain)) return null;
  let best = null;
  for (const d of COMMON_DOMAINS) {
    const dist = distance(domain, d);
    if (dist <= 2 && (!best || dist < best.dist)) best = { d, dist };
  }
  return best ? `${e.slice(0, at)}@${best.d}` : null;
}

// Minimal Supabase client (Auth + PostgREST) over fetch. No dependencies, so the PWA keeps
// working without a build step. Only the anon key is used; RLS protects every row.
import { SocialError, toSocialError } from './rules.js';

export const SESSION_KEY = 'ayuno.social.session.v1';

export function createClient({ url, anonKey, fetchFn = globalThis.fetch?.bind(globalThis), storage = globalThis.localStorage, now = () => Date.now() }) {
  const base = String(url).replace(/\/+$/, '');
  let session = readSession();

  function readSession() {
    try {
      const s = JSON.parse(storage?.getItem(SESSION_KEY) ?? 'null');
      return s && s.access_token && s.refresh_token ? s : null;
    } catch {
      return null;
    }
  }
  function writeSession(s) {
    session = s
      ? {
          access_token: s.access_token,
          refresh_token: s.refresh_token,
          expires_at: s.expires_at ?? Math.floor(now() / 1000) + (s.expires_in ?? 3600),
          user: s.user ? { id: s.user.id, email: s.user.email } : session?.user ?? null,
        }
      : null;
    if (session) storage?.setItem(SESSION_KEY, JSON.stringify(session));
    else storage?.removeItem(SESSION_KEY);
  }

  async function call(path, { method = 'GET', body, auth = true, headers = {} } = {}) {
    const h = { apikey: anonKey, 'Content-Type': 'application/json', ...headers };
    if (auth) {
      const token = await accessToken();
      if (!token) throw new SocialError('sin_sesion');
      h.Authorization = `Bearer ${token}`;
    }
    // Without a session only the apikey header is sent (works with legacy anon and new publishable keys).
    let res;
    try {
      res = await fetchFn(`${base}${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      throw new SocialError('red');
    }
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { message: text };
    }
    if (!res.ok) throw toSocialError(res.status, data);
    return data;
  }

  async function accessToken() {
    if (!session) return null;
    if (session.expires_at - 60 > now() / 1000) return session.access_token;
    try {
      const s = await call('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        auth: false,
        body: { refresh_token: session.refresh_token },
      });
      writeSession(s);
      return session.access_token;
    } catch (err) {
      if (err.code !== 'red') writeSession(null);
      throw err.code === 'red' ? err : new SocialError('sin_sesion');
    }
  }

  const enc = encodeURIComponent;

  return {
    get session() {
      return session;
    },
    get userId() {
      return session?.user?.id ?? null;
    },
    isSignedIn: () => Boolean(session),

    // Auth: a 6-digit code by email (works inside an installed PWA, unlike a magic link).
    // Sends a sign-in email. With a custom template it carries a 6-digit code; with the default one, a link
    // that comes back to `redirectTo` with the session in the URL hash (see consumeRedirect).
    sendCode: (email, redirectTo) =>
      call(`/auth/v1/otp${redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : ''}`, {
        method: 'POST',
        auth: false,
        body: { email: String(email).trim(), create_user: true },
      }),
    // Reads a session from a magic-link return (#access_token=…&refresh_token=…). Returns true if signed in.
    async consumeRedirect(hash) {
      const p = new URLSearchParams(String(hash ?? '').replace(/^#/, ''));
      const access = p.get('access_token');
      const refresh = p.get('refresh_token');
      if (!access || !refresh) return false;
      writeSession({ access_token: access, refresh_token: refresh, expires_in: Number(p.get('expires_in')) || 3600, user: null });
      try {
        const user = await call('/auth/v1/user');
        if (user?.id) writeSession({ ...session, user: { id: user.id, email: user.email } });
      } catch {
        /* keep tokens; the next call refreshes or signs out */
      }
      return Boolean(session?.user?.id);
    },
    async verifyCode(email, code) {
      const s = await call('/auth/v1/verify', {
        method: 'POST',
        auth: false,
        body: { type: 'email', email: String(email).trim(), token: String(code).trim() },
      });
      writeSession(s);
      return session;
    },
    async signOut() {
      try {
        if (session) await call('/auth/v1/logout', { method: 'POST' });
      } catch {
        /* local sign-out still happens */
      }
      writeSession(null);
    },

    rpc: (fn, args = {}) => call(`/rest/v1/rpc/${enc(fn)}`, { method: 'POST', body: args }),
    select: (table, query = 'select=*') => call(`/rest/v1/${enc(table)}?${query}`),
    insert: (table, row) => call(`/rest/v1/${enc(table)}`, { method: 'POST', body: row, headers: { Prefer: 'return=representation' } }),
    update: (table, filter, patch) =>
      call(`/rest/v1/${enc(table)}?${filter}`, { method: 'PATCH', body: patch, headers: { Prefer: 'return=representation' } }),
    remove: (table, filter) => call(`/rest/v1/${enc(table)}?${filter}`, { method: 'DELETE' }),
  };
}

// ---- Typed calls used by the UI ----
export function socialApi(client) {
  const eq = (v) => `eq.${encodeURIComponent(v)}`;
  return {
    client,
    async myProfile() {
      const rows = await client.select('profiles', `select=*&id=${eq(client.userId)}`);
      return rows?.[0] ?? null;
    },
    createProfile: ({ handle, displayName, heroClass = 'brasas', rank = 'aprendiz', gender = null, timezone }) => {
      const at = new Date().toISOString();
      return client.insert('profiles', {
        id: client.userId,
        handle,
        display_name: displayName,
        hero_class: heroClass,
        rank,
        gender,
        timezone: timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Mexico_City',
        adult_confirmed_at: at,
        safety_ack_at: at,
      });
    },
    updateProfile: (patch) => client.update('profiles', `id=${eq(client.userId)}`, patch),
    feed: (limit = 30) =>
      client.select(
        'chronicles',
        `select=id,author,fast_day,goal_met,damage,hero_class,title,note,visibility,created_at,hidden_at,` +
          `profiles!chronicles_author_fkey(handle,display_name,gender),cheers(user_id),comments(id,author,body,created_at,hidden_at)` +
          `&order=created_at.desc&limit=${limit}`,
      ),
    recordFast: (payload) => client.rpc('record_fast', payload),
    cheer: (chronicleId) => client.insert('cheers', { chronicle_id: chronicleId, user_id: client.userId }),
    uncheer: (chronicleId) => client.remove('cheers', `chronicle_id=${eq(chronicleId)}&user_id=${eq(client.userId)}`),
    comment: (chronicleId, body) => client.insert('comments', { chronicle_id: chronicleId, author: client.userId, body }),
    deleteChronicle: (id) => client.remove('chronicles', `id=${eq(id)}`),
    friends: () => client.rpc('my_friends'),
    requestFriend: (code) => client.rpc('request_friend', { p_code: code }),
    respondFriend: (other, accept) => client.rpc('respond_friend', { p_other: other, p_accept: accept }),
    block: (other) => client.rpc('block_user', { p_other: other }),
    report: ({ chronicleId = null, commentId = null, reason }) =>
      client.insert('reports', { reporter: client.userId, chronicle_id: chronicleId, comment_id: commentId, reason }),
    guilds: () => client.select('guilds', 'select=id,name,invite_code,tree_points,guild_members(user_id,role)&order=created_at'),
    createGuild: (name) => client.rpc('create_guild', { p_name: name }),
    joinGuild: (code) => client.rpc('join_guild', { p_code: code }),
    leaveGuild: (id) => client.rpc('leave_guild', { p_guild: id }),
    rotateGuildCode: (id) => client.rpc('rotate_guild_code', { p_guild: id }),
    guildWeek: (id) => client.rpc('guild_week', { p_guild: id }),
    legend: (guildId = null) => client.rpc('legend_board', { p_guild: guildId }),
    lightVigil: (startMs, goalHours) =>
      client.rpc('light_vigil', { p_started_at: new Date(startMs).toISOString(), p_goal_hours: goalHours }),
    endVigil: (completed) => client.rpc('end_vigil', { p_completed: Boolean(completed) }),
    vigils: () => client.rpc('council_vigils'),
    sendEmber: (to, kind) => client.rpc('send_ember', { p_to: to, p_kind: kind }),
    myEmbers: () => client.rpc('my_embers'),
    markEmbersSeen: () => client.rpc('mark_embers_seen'),
    amModerator: () => client.rpc('am_moderator'),
    modQueue: () => client.rpc('mod_queue'),
    modResolve: (item, action) => client.rpc('mod_resolve', { p_item: item, p_action: action }),
    modSuspend: (user, days) => client.rpc('mod_suspend', { p_user: user, p_days: days }),
    deleteAccount: async () => {
      await client.rpc('delete_my_account');
      await client.signOut();
    },
  };
}

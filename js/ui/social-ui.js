// «El Gran Consejo»: social layer UI (friends, feed, cheers, guilds, legend board).
// Logic: social/rules.js and social/client.js. Server: supabase/migrations. Design: Fasting/red-social-ayuno.md.
// Weight, body data, health answers and exact hours never leave the phone.
import * as config from '../social/config.js';
import { createClient, socialApi } from '../social/client.js';
import * as R from '../social/rules.js';
import * as G from '../core/game.js';
import * as safety from '../content/safety.js';
import { hpBar } from './realm.js';
import { mountCaptcha } from './captcha.js';
import { t, locale } from '../i18n/index.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (Math.round(Number(n) * 10) / 10).toLocaleString(locale());
const PREFS_KEY = 'ayuno.social.prefs.v1';
// Titles follow each person's gender. Other people's rows carry `gender` once the
// social layer publishes it; until then their titles use the masculine form.
const genderOf = (row, own = false) => (own ? G.currentGender() : row?.gender === 'female' ? 'female' : 'male');
const rankLabel = (id, gender) => (G.RANKS.some((r) => r.id === id) ? G.rankName(id, gender) : '');

let api = null;
function getApi() {
  if (!config.isConfigured()) return null;
  if (!api) api = socialApi(createClient({ url: config.SUPABASE_URL, anonKey: config.SUPABASE_ANON_KEY }));
  return api;
}

export const isReady = () => Boolean(getApi()?.client.isSignedIn());

// Where a sign-in link should return: this page, opened on the Reino tab.
const returnUrl = () => `${location.origin}${location.pathname}`;

// Call once at startup: finishes a magic-link sign-in and cleans the URL. Resolves true if it signed in.
export async function handleAuthRedirect() {
  if (!/access_token=/.test(location.hash) && !/error_description=/.test(location.hash)) return false;
  const hash = location.hash;
  history.replaceState(null, '', `${location.pathname}${location.search}#realm`);
  const a = getApi();
  if (!a || /error_description=/.test(hash)) return false;
  try {
    return await a.client.consumeRedirect(hash);
  } catch {
    return false;
  }
}

// «Velas encendidas»: tell the server when a fast starts or ends (only if signed in; the server
// ignores it unless the person turned sharing on). Call after every state change; cheap when nothing changed.
const VIGIL_KEY = 'ayuno.social.vigil.v1';
let vigilBusy = false;
export async function syncVigil(active) {
  const a = getApi();
  if (!a?.client.isSignedIn() || vigilBusy) return;
  const key = R.vigilKey(active);
  const prev = localStorage.getItem(VIGIL_KEY) ?? '';
  if (key === prev) return;
  vigilBusy = true;
  try {
    if (active) await a.lightVigil(active.start, active.targetHours);
    else await a.endVigil(R.vigilEndedCompleted(prev));
    localStorage.setItem(VIGIL_KEY, key);
  } catch {
    /* retried on the next change or app start */
  } finally {
    vigilBusy = false;
  }
}
const resetVigilSync = () => localStorage.removeItem(VIGIL_KEY);

function prefs() {
  try {
    return { visibility: 'friends', ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') };
  } catch {
    return { visibility: 'friends' };
  }
}
function savePrefs(p) {
  localStorage.setItem(PREFS_KEY, JSON.stringify({ ...prefs(), ...p }));
}

const classLabel = (spec, gender = G.currentGender()) => {
  const c = G.classInfo(spec || 'brasas', gender);
  return `${c.icon} ${esc(c.name)}`;
};
const bossName = (key) => G.ACTS.flatMap((a) => a.bosses).find((b) => b.id === key) ?? { name: t('Jefe del gremio'), icon: '👹' };
const treeIndex = (defeated) => Math.max(0, G.TREE_STAGES.indexOf(G.TREE_STAGES.filter((t) => defeated >= t.min).pop()));

// Entry card for the Reino tab.
export function entryCard() {
  return `<button class="card social-entry" id="social-btn">
    <div class="ro-i">🕯️</div>
    <div>${t`<b>El Gran Consejo</b>`}<div class="small muted">${t`Amigos, gremios y crónicas.`}</div></div>
  </button>`;
}

// ---------------------------------------------------------------------------
// Main sheet
// ---------------------------------------------------------------------------
export function openSocial(ctx, derived, { tab = 'feed' } = {}) {
  const askSupport = tab === 'vigils';
  const ui = { tab, step: null, email: prefs().lastEmail ?? '', sentAt: 0, profile: null, busy: false };
  ctx.openSheet(`<div id="soc" class="soc"></div>`, {
    onMount(sheet, close) {
      const root = sheet.querySelector('#soc');
      const show = (html) => {
        root.innerHTML = html;
      };
      const fail = (err) => ctx.toast(err?.message || R.MESSAGES.desconocido);
      const run = async (fn) => {
        if (ui.busy) return;
        ui.busy = true;
        try {
          await fn();
        } catch (err) {
          fail(err);
          if (err?.code === 'sin_sesion') ui.step = null;
        } finally {
          ui.busy = false;
        }
      };

      async function render() {
        const a = getApi();
        if (!a) return show(notConfigured());
        if (!a.client.isSignedIn()) return renderGate();
        if (!ui.profile) {
          try {
            ui.profile = await a.myProfile();
          } catch (err) {
            fail(err);
            if (!a.client.isSignedIn()) return renderGate();
            return show(`<h2>${t`El Gran Consejo`}</h2><p class="muted">${esc(err.message)}</p><div class="actions"><button class="btn" data-close>${t`Cerrar`}</button></div>`);
          }
        }
        if (!ui.profile) return renderCreateProfile();
        await syncGame(a);
        syncVigil(ctx.state?.active);
        return renderMain();
      }

      // Keep public game data (class, rank, Power, tree, bosses) in sync. Never weight or hours.
      async function syncGame(a) {
        if (!derived) return;
        const patch = {
          hero_class: derived.classId,
          rank: derived.rankId,
          gender: R.genderFromSex(ctx.state?.profile?.sex),
          power: Math.max(ui.profile.power ?? 0, derived.power),
          tree_stage: Math.max(ui.profile.tree_stage ?? 0, treeIndex(derived.defeated)),
          bosses_defeated: Math.max(ui.profile.bosses_defeated ?? 0, derived.defeated),
        };
        const changed = Object.keys(patch).some((k) => patch[k] !== ui.profile[k]);
        if (!changed) return;
        try {
          const rows = await a.updateProfile(patch);
          if (rows?.[0]) ui.profile = rows[0];
        } catch {
          /* not critical */
        }
      }

      // ---- Gate: safety, age, privacy, email code ----
      function renderGate() {
        if (ui.step === 'code') return renderCode();
        const returning = prefs().gateAccepted === true;
        const notices = `
          <div class="card soc-safety">
            ${t`<b>Antes de entrar</b>`}
            <p class="small" style="margin:6px 0">${t`No ayunes sin supervisión de tu médico si estás en alguno de estos casos:`}</p>
            <ul class="small">${[...safety.NOT_RECOMMENDED, ...safety.MEDICAL_SUPERVISION].map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
            <p class="small" style="margin:6px 0">${t`<b>Detente ya</b> si notas:`} ${esc(safety.STOP_NOW.join('; ').toLowerCase())}. ${esc(safety.STOP_NOW_ACTION)}</p>
          </div>
          <div class="card small">
            ${t`<b>Tu privacidad</b>`}
            <ul>
              <li>${t`Tu peso, tus medidas y tus respuestas de salud nunca salen de este teléfono.`}</li>
              <li>${t`Tus amigos y tu gremio ven tu personaje, tus jefes, tu Árbol y si cumpliste tu meta. Nunca tus horas exactas.`}</li>
              <li>${t`Puedes borrar tu cuenta social cuando quieras.`}</li>
            </ul>
          </div>
          ${rulesBlock()}`;
        show(`<h2>${t`El Gran Consejo`}</h2>
          <p class="muted">${t`Comparte la historia de tu personaje con amigos y gremios. Aquí nadie compite por horas: solo cuenta la constancia.`}</p>
          ${
            returning
              ? `<details class="card small"><summary>${t`<b>Avisos de salud, privacidad y reglas</b>`}</summary>${notices}</details>`
              : `${notices}
          <label class="opt"><input type="checkbox" id="soc-adult"><span class="opt-body">${t`<b>Tengo 18 años o más</b>`}</span><span class="opt-mark"></span></label>
          <label class="opt"><input type="checkbox" id="soc-ack"><span class="opt-body">${t`<b>Leí quién no debe ayunar sin médico, las señales para detenerme y las reglas</b>`}</span><span class="opt-mark"></span></label>`
          }
          <form id="soc-email-form" novalidate>
            <label class="field" for="soc-email">${t`Tu correo`}</label>
            <input class="input" style="width:100%" id="soc-email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="${t`tu@correo.com`}" value="${esc(ui.email)}">
            <div class="small soc-suggest" id="soc-suggest" aria-live="polite"></div>
            <p class="small muted" style="margin:6px 0 0">${t`Te mandamos un código de 6 dígitos. Sin contraseñas.`}</p>
            <div id="soc-captcha" style="margin-top:10px"></div>
            <div class="actions"><button class="btn primary" type="submit" id="soc-send" disabled>${t`Enviar código`}</button><button class="btn" type="button" data-close>${t`Ahora no`}</button></div>
          </form>`);
        const send = root.querySelector('#soc-send');
        const emailEl = root.querySelector('#soc-email');
        const suggestEl = root.querySelector('#soc-suggest');
        const accepted = () => returning || (root.querySelector('#soc-adult').checked && root.querySelector('#soc-ack').checked);
        const captcha = mountCaptcha(root.querySelector('#soc-captcha'), config.TURNSTILE_SITE_KEY, () => upd());
        const upd = () => {
          send.disabled = !(accepted() && R.looksLikeEmail(emailEl.value) && (!captcha.enabled || captcha.token()));
          const sug = R.suggestEmail(emailEl.value);
          suggestEl.innerHTML = sug ? `${t`¿Quisiste decir`} <button type="button" class="link" id="soc-sug">${esc(sug)}</button>?` : '';
          suggestEl.querySelector('#soc-sug')?.addEventListener('click', () => {
            emailEl.value = sug;
            upd();
          });
        };
        root.querySelectorAll('#soc-adult, #soc-ack, #soc-email').forEach((el) => el?.addEventListener('input', upd));
        root.querySelectorAll('#soc-adult, #soc-ack').forEach((el) => el.addEventListener('change', upd));
        upd();
        root.querySelector('#soc-email-form').addEventListener('submit', (e) => {
          e.preventDefault();
          if (send.disabled) return;
          run(async () => {
            ui.email = R.normalizeEmail(emailEl.value);
            send.disabled = true;
            send.textContent = t('Enviando…');
            try {
              await getApi().client.sendCode(ui.email, returnUrl(), captcha.token());
            } finally {
              send.textContent = t('Enviar código');
              send.disabled = false;
              captcha.reset();
            }
            savePrefs({ gateAccepted: true, lastEmail: ui.email });
            ui.sentAt = Date.now();
            ui.step = 'code';
            renderGate();
          });
        });
      }

      // ---- Code step: show where it went, accept paste, resend with a countdown ----
      function renderCode() {
        show(`<h2>${t`Revisa tu correo`}</h2>
          <p>${t`Mandamos un código a`}</p>
          <div class="soc-email-sent"><b>${esc(ui.email)}</b> <button class="link" id="soc-back">${t`Cambiar`}</button></div>
          <p class="small muted">${t`Busca el correo «Tu código para El Gran Consejo». Si no llega en un minuto, revisa Spam.`}</p>
          <form id="soc-code-form" novalidate>
            <label class="field" for="soc-code">${t`Código de 6 dígitos`}</label>
            <input class="input soc-otp" id="soc-code" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" placeholder="••••••" autofocus>
            <div class="actions"><button class="btn primary" type="submit" id="soc-verify" disabled>${t`Entrar`}</button></div>
          </form>
          <div id="soc-captcha" style="margin:10px 0"></div>
          <button class="btn block" id="soc-resend" disabled></button>
          <p class="small muted">${t`¿Te llegó un enlace en lugar de código? Ábrelo en este mismo dispositivo.`}</p>`);
        const code = root.querySelector('#soc-code');
        const verify = root.querySelector('#soc-verify');
        const resend = root.querySelector('#soc-resend');
        const captcha = mountCaptcha(root.querySelector('#soc-captcha'), config.TURNSTILE_SITE_KEY, () => tick());
        const tick = () => {
          if (!resend.isConnected) return clearInterval(timer);
          const wait = R.resendWait(ui.sentAt);
          resend.disabled = wait > 0 || (captcha.enabled && !captcha.token());
          resend.textContent = wait > 0 ? t`Enviar de nuevo en ${wait} s` : t('Enviar de nuevo');
          return undefined;
        };
        const timer = setInterval(tick, 1000);
        tick();
        const submit = () =>
          run(async () => {
            verify.disabled = true;
            verify.textContent = t('Entrando…');
            try {
              await getApi().client.verifyCode(ui.email, code.value);
            } catch (err) {
              code.value = '';
              code.focus();
              throw err;
            } finally {
              verify.textContent = t('Entrar');
              verify.disabled = R.onlyDigits(code.value).length !== 6;
            }
            clearInterval(timer);
            ui.step = null;
            await render();
          });
        code.addEventListener('input', () => {
          code.value = R.onlyDigits(code.value);
          verify.disabled = code.value.length !== 6;
          if (code.value.length === 6) submit();
        });
        root.querySelector('#soc-code-form').addEventListener('submit', (e) => {
          e.preventDefault();
          if (R.onlyDigits(code.value).length === 6) submit();
        });
        resend.addEventListener('click', () =>
          run(async () => {
            resend.disabled = true;
            resend.textContent = t('Enviando…');
            try {
              await getApi().client.sendCode(ui.email, returnUrl(), captcha.token());
              ui.sentAt = Date.now();
              ctx.toast(t('Código nuevo enviado. Usa el del último correo.'));
            } finally {
              captcha.reset();
              tick();
            }
          }),
        );
        root.querySelector('#soc-back').addEventListener('click', () => {
          clearInterval(timer);
          ui.step = null;
          renderGate();
        });
        setTimeout(() => code.focus(), 50);
      }

      // ---- Create profile ----
      function renderCreateProfile() {
        show(`<h2>${t`Tu personaje en el Consejo`}</h2>
          <p class="muted">${t`Tu clase, rango y Poder salen del juego. Elige cómo te verán.`}</p>
          <label class="field" for="soc-name">${t`Nombre visible`}</label>
          <input class="input" style="width:100%" id="soc-name" maxlength="40" placeholder="${t`Ana la Valiente`}">
          <label class="field" for="soc-handle">${t`Usuario`}</label>
          <input class="input" style="width:100%" id="soc-handle" maxlength="20" placeholder="${t`ana_vela`}" autocapitalize="off">
          <p class="small muted">${t`3 a 20 letras, números o guion bajo.`}</p>
          <div class="actions"><button class="btn primary" id="soc-create">${t`Crear perfil`}</button><button class="btn" data-close>${t`Cancelar`}</button></div>`);
        const handle = root.querySelector('#soc-handle');
        handle.addEventListener('input', () => (handle.value = R.cleanHandle(handle.value)));
        root.querySelector('#soc-create').addEventListener('click', () =>
          run(async () => {
            const h = R.cleanHandle(handle.value);
            const name = root.querySelector('#soc-name').value.trim();
            if (!R.HANDLE_RE.test(h) || !name) throw new Error(t('Escribe un nombre y un usuario válidos.'));
            const rows = await getApi().createProfile({
              handle: h,
              displayName: name,
              heroClass: derived?.classId ?? 'brasas',
              rank: derived?.rankId ?? 'aprendiz',
              gender: R.genderFromSex(ctx.state?.profile?.sex),
            });
            ui.profile = rows?.[0] ?? (await getApi().myProfile());
            await render();
          }),
        );
      }

      // ---- Main tabs ----
      async function renderMain() {
        const tabs = { feed: t('Muro'), vigils: t('Velas'), friends: t('Amigos'), guilds: t('Gremios'), me: t('Perfil') };
        show(`<div class="soc-head"><h2>${t`El Gran Consejo`}</h2><span class="chip">${classLabel(ui.profile.hero_class, ui.profile.gender)}</span></div>
          <div class="seg soc-tabs" role="tablist">${Object.entries(tabs)
            .map(([k, v]) => `<button role="tab" class="btn ${ui.tab === k ? 'primary' : ''}" data-tab="${k}" aria-selected="${ui.tab === k}">${v}</button>`)
            .join('')}</div>
          <div id="soc-embers"></div>
          <div id="soc-body"><p class="muted">${t`Cargando…`}</p></div>`);
        showEmbers(root.querySelector('#soc-embers'));
        root.querySelectorAll('[data-tab]').forEach((b) =>
          b.addEventListener('click', () => {
            ui.tab = b.dataset.tab;
            renderMain();
          }),
        );
        const body = root.querySelector('#soc-body');
        try {
          if (ui.tab === 'feed') await renderFeed(body);
          else if (ui.tab === 'vigils') await renderVigils(body);
          else if (ui.tab === 'mod') await renderMod(body);
          else if (ui.tab === 'friends') await renderFriends(body);
          else if (ui.tab === 'guilds') await renderGuilds(body);
          else renderMe(body);
        } catch (err) {
          body.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
          if (err?.code === 'sin_sesion') setTimeout(render, 600);
        }
      }

      async function renderFeed(body) {
        const a = getApi();
        const rows = await a.feed();
        if (!rows.length) {
          body.innerHTML = `<div class="empty">${t`Aún no hay crónicas. Termina un ayuno y publícalo, o agrega amigos con tu código.`}</div>`;
          return;
        }
        body.innerHTML = rows.map((c) => chronicleCard(c, a.client.userId)).join('');
        body.querySelectorAll('[data-cheer]').forEach((b) =>
          b.addEventListener('click', () =>
            run(async () => {
              const id = b.dataset.cheer;
              if (b.dataset.on === '1') await a.uncheer(id);
              else await a.cheer(id);
              await renderMain();
            }),
          ),
        );
        body.querySelectorAll('[data-comment]').forEach((form) =>
          form.addEventListener('submit', (e) => {
            e.preventDefault();
            const input = form.querySelector('input');
            const text = input.value.trim().slice(0, R.MAX_COMMENT);
            if (!text) return;
            run(async () => {
              await a.comment(form.dataset.comment, text);
              await renderMain();
            });
          }),
        );
        body.querySelectorAll('[data-more]').forEach((b) => b.addEventListener('click', () => moreMenu(b.dataset.more, b.dataset.author, b.dataset.own === '1')));
        body.querySelectorAll('[data-repc]').forEach((b) => b.addEventListener('click', () => reportMenu({ commentId: b.dataset.repc })));
      }

      function reportMenu(target) {
        const body = root.querySelector('#soc-body');
        body.querySelector('.soc-menu')?.remove();
        body.insertAdjacentHTML(
          'afterbegin',
          `<div class="card soc-menu">${t`<b>¿Por qué lo reportas?</b>`}${R.REPORT_REASONS.map((r) => `<button class="btn block" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}<button class="btn block" id="r-x">${t`Cancelar`}</button></div>`,
        );
        body.querySelector('#r-x').addEventListener('click', renderMain);
        body.querySelectorAll('[data-reason]').forEach((b) =>
          b.addEventListener('click', () =>
            run(async () => {
              await getApi().report({ ...target, reason: b.dataset.reason });
              ctx.toast(t('Gracias. El equipo de moderación lo revisará.'));
              await renderMain();
            }),
          ),
        );
      }

      function moreMenu(chronicleId, author, own) {
        const body = root.querySelector('#soc-body');
        body.insertAdjacentHTML(
          'afterbegin',
          `<div class="card soc-menu">${
            own
              ? `<button class="btn danger block" id="m-del">${t`Borrar esta crónica`}</button>`
              : `<button class="btn block" id="m-rep">${t`Reportar`}</button><button class="btn danger block" id="m-block">${t`Bloquear a esta persona`}</button>`
          }<button class="btn block" id="m-x">${t`Cancelar`}</button></div>`,
        );
        body.querySelector('#m-x').addEventListener('click', renderMain);
        body.querySelector('#m-del')?.addEventListener('click', () =>
          run(async () => {
            await getApi().deleteChronicle(chronicleId);
            await renderMain();
          }),
        );
        body.querySelector('#m-rep')?.addEventListener('click', () => reportMenu({ chronicleId }));
        body.querySelector('#m-block')?.addEventListener('click', () =>
          run(async () => {
            await getApi().block(author);
            ctx.toast(t('Listo: ya no verán nada el uno del otro.'));
            await renderMain();
          }),
        );
      }

      // Brasas received since last time: shown once, then marked as seen.
      async function showEmbers(box) {
        if (!box) return;
        try {
          const rows = await getApi().myEmbers();
          if (!rows?.length) return;
          box.innerHTML = `<div class="card soc-embers">${rows
            .slice(0, 5)
            .map((e) => {
              const m = R.EMBERS[e.kind] ?? R.EMBERS[0];
              const who = R.isSupportReply(e.kind) ? t`<b>${esc(e.display_name)}</b> responde a tu llamado` : t`<b>${esc(e.display_name)}</b> te manda una brasa`;
              return `<div class="row"><span style="font-size:22px">${m.icon}</span><div style="flex:1">${who}<div class="small">${esc(R.gendered(m.text, ui.profile?.gender))}</div></div></div>`;
            })
            .join('')}${rows.length > 5 ? `<div class="small muted">${t`y ${rows.length - 5} más`}</div>` : ''}</div>`;
          await getApi().markEmbersSeen();
        } catch {
          /* not critical */
        }
      }

      async function renderVigils(body) {
        const a = getApi();
        const p = ui.profile;
        const mine = ctx.state?.active;
        if (!p.share_vigil || p.visibility !== 'friends') {
          body.innerHTML = `
            <div class="card">
              ${t`<b>🕯️ Velas encendidas</b>`}
              <p class="small" style="margin:6px 0">${t`Tus amigos y tu gremio verán cuándo tienes la vela encendida y qué tan cerca vas de tu propia meta, para mandarte brasas de ánimo. Nunca ven tu hora de inicio ni tus horas.`}</p>
              <p class="small muted" style="margin:6px 0">${t`Si rompes el ayuno antes, tu vela solo se apaga: nadie ve que no llegaste. Las guardias de 48 h o más nunca se muestran.`}</p>
              ${p.visibility !== 'friends' ? `<p class="small">${t`Tu perfil está en «Solo yo». Cámbialo en Perfil para compartir tu vela.`}</p>` : `<button class="btn primary block" id="v-on">${t`Compartir mi vela`}</button>`}
            </div>
            <div id="v-list"></div>`;
          body.querySelector('#v-on')?.addEventListener('click', () =>
            run(async () => {
              const rows = await a.updateProfile({ share_vigil: true });
              if (rows?.[0]) ui.profile = rows[0];
              resetVigilSync();
              await syncVigil(ctx.state?.active);
              ctx.toast(t('Tu vela ya se ve en tu Consejo.'));
              await renderMain();
            }),
          );
        } else {
          body.innerHTML = `<div class="card small">${mine ? t('🕯️ Tu vela está encendida: tu Consejo la ve.') : t('Tu vela está apagada. Cuando empieces un ayuno, tu Consejo lo verá.')}</div><div id="v-list"></div>`;
        }
        body.insertAdjacentHTML('afterbegin', '<div id="v-support"></div>');
        await renderSupport(body.querySelector('#v-support'));
        const rows = await a.vigils();
        const list = body.querySelector('#v-list');
        const lit = rows.filter((r) => r.state !== 'cumplida');
        const done = rows.filter((r) => r.state === 'cumplida');
        const row = (r) => {
          const seg = [25, 50, 75, 100].map((t) => `<i class="${Number(r.progress) >= t ? 'on' : ''}"></i>`).join('');
          const opts = R.embersFor(r.state);
          return `<div class="card vigil ${r.state}">
            <div class="row"><span class="vigil-flame">${r.state === 'cumplida' ? '🍲' : '🕯️'}</span>
              <div style="flex:1"><b>${esc(r.display_name)}</b> <span class="small muted">${classLabel(r.hero_class, genderOf(r))}${r.in_guild ? t(' · gremio') : ''}</span>
                <div class="small">${esc(R.vigilLabel(r))}</div>
                ${r.state === 'cumplida' ? '' : `<div class="vigil-bar" aria-hidden="true">${seg}</div>`}
              </div></div>
            ${
              r.ember_sent
                ? `<div class="small muted" style="margin-top:6px">${t`Brasa enviada 🔥`}</div>`
                : `<div class="vigil-embers">${opts.map((k) => `<button class="ember-chip" data-ember="${k}" data-to="${esc(r.user_id)}" title="${esc(R.gendered(R.EMBERS[k].text, r.gender))}">${R.EMBERS[k].icon} ${esc(R.gendered(R.EMBERS[k].text, r.gender))}</button>`).join('')}</div>`
            }
          </div>`;
        };
        list.innerHTML = `
          <div class="section-title">${t`En vela ahora (${lit.length})`}</div>
          ${lit.length ? lit.map(row).join('') : `<div class="empty">${t`Nadie de tu Consejo tiene la vela encendida.`}</div>`}
          ${done.length ? `<div class="section-title">${t`Guardias cumplidas hoy`}</div>${done.map(row).join('')}` : ''}
          <button class="btn block" id="v-refresh">${t`Actualizar`}</button>
          <p class="small muted">${t`Solo amigos y gremio que comparten su vela. Se ve qué tan cerca va cada quien de su propia meta, nunca sus horas: en la Orden no hay comparación.`}</p>`;
        list.querySelector('#v-refresh').addEventListener('click', () => run(renderMain));
        list.querySelectorAll('[data-ember]').forEach((b) =>
          b.addEventListener('click', () =>
            run(async () => {
              await a.sendEmber(b.dataset.to, Number(b.dataset.ember));
              ctx.toast(t('Brasa enviada.'));
              await renderMain();
            }),
          ),
        );
      }

      // «Pedir refuerzos»: ask friends and guild for support in a hard moment, and answer theirs.
      async function renderSupport(box) {
        const a = getApi();
        const p = ui.profile;
        const [mine, calls] = await Promise.all([a.mySupportCall(), a.supportCalls()]);
        const stopBlock = `<div class="soc-stop small">${t`<b>Detente ya</b> si notas:`} ${esc(safety.STOP_NOW.join('; ').toLowerCase())}. ${esc(safety.STOP_NOW_ACTION)}</div>`;
        let own;
        if (mine) {
          const r = R.SUPPORT_REASONS[mine.reason] ?? R.SUPPORT_REASONS[0];
          const n = Number(mine.answers) || 0;
          own = `<div class="card support mine">
            <div class="row"><span class="vigil-flame">🛡️</span><div style="flex:1">${t`<b>Pediste refuerzos</b>`}
              <div class="small">${r.icon} ${esc(r.text)} · ${n === 0 ? t('Tu Consejo ya lo ve.') : n === 1 ? t('1 respondió.') : t`${n} respondieron.`}</div></div></div>
            ${mine.reason === R.FEELING_BAD ? stopBlock : `<p class="small muted" style="margin:6px 0 0">${t`Si te sientes mal, rompe el ayuno: comer no es derrota.`}</p>`}
            <button class="btn block" id="s-close" style="margin-top:8px">${t`Ya estoy bien`}</button>
          </div>`;
        } else if (p.visibility !== 'friends') {
          own = '';
        } else {
          own = `<details class="card support" ${askSupport ? 'open' : ''}>
            <summary>${t`<b>🛡️ ¿Te está costando?</b> Pide refuerzos`}</summary>
            <p class="small muted" style="margin:6px 0">${t`Tus amigos y tu gremio te mandan ánimo. Nunca ven tus horas.`}</p>
            <div class="vigil-embers">${R.SUPPORT_REASONS.map((r, i) => `<button class="ember-chip" data-reason="${i}">${r.icon} ${esc(r.text)}</button>`).join('')}</div>
          </details>`;
        }
        const callRow = (c) => {
          const r = R.SUPPORT_REASONS[c.reason] ?? R.SUPPORT_REASONS[0];
          return `<div class="card support call">
            <div class="row"><span class="vigil-flame">🛡️</span>
              <div style="flex:1"><b>${esc(c.display_name)}</b> <span class="small muted">${classLabel(c.hero_class, genderOf(c))}${c.in_guild ? t(' · gremio') : ''}</span>
                <div class="small">${r.icon} ${esc(r.text)}</div></div></div>
            ${
              c.answered
                ? `<div class="small muted" style="margin-top:6px">${t`Respondiste 🛡️`}</div>`
                : `<div class="vigil-embers">${R.supportRepliesFor(c.reason)
                    .map((k) => `<button class="ember-chip" data-answer="${k}" data-call="${esc(c.call_id)}">${R.EMBERS[k].icon} ${esc(R.gendered(R.EMBERS[k].text, c.gender))}</button>`)
                    .join('')}</div>`
            }
          </div>`;
        };
        box.innerHTML = `${own}${calls?.length ? `<div class="section-title">${t`Piden refuerzos (${calls.length})`}</div>${calls.map(callRow).join('')}` : ''}`;
        box.querySelectorAll('[data-reason]').forEach((b) =>
          b.addEventListener('click', () =>
            run(async () => {
              await a.callForSupport(Number(b.dataset.reason));
              ctx.toast(t('Tu Consejo ya lo sabe.'));
              await renderMain();
            }),
          ),
        );
        box.querySelector('#s-close')?.addEventListener('click', () =>
          run(async () => {
            await a.closeSupport();
            await renderMain();
          }),
        );
        box.querySelectorAll('[data-answer]').forEach((b) =>
          b.addEventListener('click', () =>
            run(async () => {
              await a.answerSupport(b.dataset.call, Number(b.dataset.answer));
              ctx.toast(t('Respuesta enviada.'));
              await renderMain();
            }),
          ),
        );
      }

      // Moderator panel: open reports grouped by item.
      async function renderMod(body) {
        const a = getApi();
        const rows = await a.modQueue();
        const until = (t) => (t && new Date(t) > new Date() ? new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }) : null);
        body.innerHTML = `
          <div class="section-title">${rows.length === 1 ? t`Moderación · ${rows.length} pendiente` : t`Moderación · ${rows.length} pendientes`}</div>
          ${
            rows.length
              ? rows
                  .map((r) => {
                    const sus = until(r.author_suspended_until);
                    return `<div class="card mod-item">
                <div class="small muted">${t`${r.item_type === 'comentario' ? t('Comentario') : t('Crónica')} de <b>${esc(r.author_name)}</b> @${esc(r.author_handle)} · ${r.reports === 1 ? t`${r.reports} reporte` : t`${r.reports} reportes`}${r.hidden ? t(' · oculto') : ''}${sus ? t` · suspendido hasta ${esc(sus)}` : ''}`}</div>
                <p style="margin:6px 0">${esc(r.body)}</p>
                <div class="small muted">${t`Motivos:`} ${esc((r.reasons ?? []).join(', '))}</div>
                <div class="vigil-embers">
                  <button class="ember-chip" data-mod="hide" data-item="${esc(r.item_id)}">${t`Ocultar`}</button>
                  <button class="ember-chip" data-mod="restore" data-item="${esc(r.item_id)}">${t`Mostrar de nuevo`}</button>
                  ${
                    sus
                      ? `<button class="ember-chip" data-sus="0" data-user="${esc(r.author_id)}">${t`Quitar suspensión`}</button>`
                      : `<button class="ember-chip" data-sus="7" data-user="${esc(r.author_id)}">${t`Suspender 7 días`}</button><button class="ember-chip" data-sus="3650" data-user="${esc(r.author_id)}">${t`Suspender para siempre`}</button>`
                  }
                </div></div>`;
                  })
                  .join('')
              : `<div class="empty">${t`No hay reportes pendientes.`}</div>`
          }
          <button class="btn block" id="mod-back">${t`Volver a Perfil`}</button>`;
        body.querySelector('#mod-back').addEventListener('click', () => {
          ui.tab = 'me';
          renderMain();
        });
        body.querySelectorAll('[data-mod]').forEach((b) =>
          b.addEventListener('click', () =>
            run(async () => {
              await a.modResolve(b.dataset.item, b.dataset.mod);
              ctx.toast(b.dataset.mod === 'hide' ? t('Oculto.') : t('Visible de nuevo.'));
              await renderMain();
            }),
          ),
        );
        body.querySelectorAll('[data-sus]').forEach((b) =>
          b.addEventListener('click', () => {
            if (b.dataset.confirm !== '1') {
              b.dataset.confirm = '1';
              b.textContent = t('¿Confirmas?');
              return;
            }
            run(async () => {
              await a.modSuspend(b.dataset.user, Number(b.dataset.sus));
              ctx.toast(b.dataset.sus === '0' ? t('Suspensión quitada.') : t('Cuenta suspendida.'));
              await renderMain();
            });
          }),
        );
      }

      async function renderFriends(body) {
        const a = getApi();
        const [list, legend] = await Promise.all([a.friends(), a.legend(null)]);
        const incoming = list.filter((f) => f.status === 'pending' && f.incoming);
        const outgoing = list.filter((f) => f.status === 'pending' && !f.incoming);
        const friends = list.filter((f) => f.status === 'accepted');
        body.innerHTML = `
          <div class="card">
            <div class="small muted">${t`Tu código de amistad`}</div>
            <div class="soc-code">${esc(ui.profile.friend_code)}</div>
            <button class="btn block" id="f-share">${t`Compartir mi código`}</button>
          </div>
          <div class="row"><input class="input" style="flex:1" id="f-code" placeholder="${t`Código de un amigo`}" autocapitalize="characters" maxlength="12"><button class="btn primary" id="f-add">${t`Agregar`}</button></div>
          ${incoming.length ? `<div class="section-title">${t`Solicitudes`}</div>${incoming.map((f) => `<div class="card row"><div style="flex:1"><b>${esc(f.display_name)}</b><div class="small muted">@${esc(f.handle)}</div></div><button class="btn primary" data-accept="${esc(f.user_id)}">${t`Aceptar`}</button><button class="btn" data-reject="${esc(f.user_id)}">${t`No`}</button></div>`).join('')}` : ''}
          <div class="section-title">${t`Leyenda de la Vela`}</div>
          <p class="small muted">${t`Días con tu meta cumplida en las últimas 4 semanas. La única tabla del Consejo: cuenta días, nunca horas.`}</p>
          ${legendList(legend)}
          <div class="section-title">${t`Amigos (${friends.length})`}</div>
          ${friends.length ? friends.map(friendRow).join('') : `<div class="empty">${t`Comparte tu código para sumar amigos.`}</div>`}
          ${outgoing.length ? `<div class="section-title">${t`Enviadas`}</div>${outgoing.map((f) => `<div class="card small">${t`@${esc(f.handle)} · pendiente`}</div>`).join('')}` : ''}`;
        body.querySelector('#f-share').addEventListener('click', () =>
          shareText(t`Únete al Gran Consejo de Fastheim. Mi código de amistad: ${ui.profile.friend_code}`),
        );
        body.querySelector('#f-add').addEventListener('click', () =>
          run(async () => {
            const st = await a.requestFriend(body.querySelector('#f-code').value.trim());
            ctx.toast(st === 'accepted' ? t('¡Ahora son amigos!') : t('Solicitud enviada.'));
            await renderMain();
          }),
        );
        body.querySelectorAll('[data-accept],[data-reject]').forEach((b) =>
          b.addEventListener('click', () =>
            run(async () => {
              await a.respondFriend(b.dataset.accept ?? b.dataset.reject, Boolean(b.dataset.accept));
              await renderMain();
            }),
          ),
        );
      }

      async function renderGuilds(body) {
        const a = getApi();
        const guilds = await a.guilds();
        const weeks = await Promise.all(guilds.map((g) => a.guildWeek(g.id).catch(() => [])));
        const legends = await Promise.all(guilds.map((g) => a.legend(g.id).catch(() => [])));
        body.innerHTML = `
          ${guilds
            .map((g, i) => {
              const p = R.bossProgress(weeks[i]);
              const boss = bossName(p.bossKey);
              const me = g.guild_members?.find((m) => m.user_id === a.client.userId);
              const tree = G.treeStage(g.tree_points);
              return `<div class="card guild">
                <div class="row"><div style="flex:1"><b class="epic">${esc(g.name)}</b><div class="small muted">${t`${g.guild_members?.length ?? 1}/12 · Árbol del gremio:`} <img class="tree-mini" src="${G.treeImage(tree, 256)}" alt=""> ${esc(tree.name)}</div></div></div>
                <div class="section-title">${t`Jefe de la semana`}</div>
                ${p.maxHp
                  ? `<div class="row"><span style="font-size:28px">${boss.icon}</span><div style="flex:1"><b>${esc(boss.name)}</b>${p.defeated ? `<div class="small" style="color:var(--mint)">${t`¡Vencido! Sus restos alimentan el Árbol del gremio.`}</div>` : ''}</div></div>${hpBar(p.left, p.maxHp)}`
                  : `<p class="small muted">${t`El jefe aparece con el primer ayuno de la semana.`}</p>`}
                <p class="small muted">${t`Cada miembro golpea una vez al día. Un ayuno más largo no pega más fuerte.`}</p>
                ${(weeks[i] ?? []).map((m) => `<div class="row small"><span style="flex:1"><b>${esc(m.display_name)}</b> <span class="muted">${G.classInfo(m.hero_class || 'brasas').icon}</span></span><span>${t`${m.days} ${m.days === 1 ? t('día') : t('días')} · ${fmt(m.damage)} de daño`}</span></div>`).join('')}
                <div class="section-title">${t`Leyenda del gremio`}</div>
                ${legendList(legends[i])}
                <div class="row" style="margin-top:10px">
                  <button class="btn" style="flex:1" data-invite="${esc(g.invite_code)}" data-name="${esc(g.name)}">${t`Invitar (${esc(g.invite_code)})`}</button>
                  ${me?.role === 'owner' ? `<button class="btn" data-rotate="${esc(g.id)}">${t`Nuevo código`}</button>` : ''}
                  <button class="btn danger" data-leave="${esc(g.id)}">${t`Salir`}</button>
                </div>
              </div>`;
            })
            .join('')}
          ${guilds.length ? '' : `<div class="empty">${t`Aún no estás en un gremio. Crea uno o únete con un código.`}</div>`}
          <div class="card">
            ${t`<b>Crear gremio</b>`}
            <div class="row" style="margin-top:8px"><input class="input" style="flex:1" id="g-name" maxlength="30" placeholder="${t`Guardia del Alba`}"><button class="btn primary" id="g-create">${t`Crear`}</button></div>
            <b style="display:block;margin-top:14px">${t`Unirme con código`}</b>
            <div class="row" style="margin-top:8px"><input class="input" style="flex:1" id="g-code" maxlength="12" autocapitalize="characters" placeholder="${t`Código del gremio`}"><button class="btn" id="g-join">${t`Unirme`}</button></div>
            <p class="small muted">${t`3 a 12 personas. Tus ayunos golpean al jefe del gremio: el gremio ve el día y el daño, nunca tus horas ni tu peso.`}</p>
          </div>`;
        body.querySelector('#g-create').addEventListener('click', () =>
          run(async () => {
            await a.createGuild(body.querySelector('#g-name').value.trim());
            await renderMain();
          }),
        );
        body.querySelector('#g-join').addEventListener('click', () =>
          run(async () => {
            await a.joinGuild(body.querySelector('#g-code').value.trim());
            ctx.toast(R.gendered(t('¡Bienvenido/a al gremio!'), ui.profile?.gender));
            await renderMain();
          }),
        );
        body.querySelectorAll('[data-invite]').forEach((b) =>
          b.addEventListener('click', () => shareText(t`Únete a mi gremio «${b.dataset.name}» en Fastheim. Código: ${b.dataset.invite}`)),
        );
        body.querySelectorAll('[data-rotate]').forEach((b) =>
          b.addEventListener('click', () =>
            run(async () => {
              await a.rotateGuildCode(b.dataset.rotate);
              await renderMain();
            }),
          ),
        );
        body.querySelectorAll('[data-leave]').forEach((b) =>
          b.addEventListener('click', () => {
            if (b.dataset.confirm !== '1') {
              b.dataset.confirm = '1';
              b.textContent = t('¿Confirmas?');
              return;
            }
            run(async () => {
              await a.leaveGuild(b.dataset.leave);
              await renderMain();
            });
          }),
        );
      }

      function renderMe(body) {
        const p = ui.profile;
        const pr = prefs();
        body.innerHTML = `
          <div class="card">
            <b>${esc(p.display_name)}</b> <span class="muted">@${esc(p.handle)}</span>
            <div class="small" style="margin-top:6px">${t`${classLabel(p.hero_class)} · ${esc(rankLabel(p.rank, genderOf(p, true)) || p.rank)} · Poder ${Number(p.power).toLocaleString(locale())} · ${p.bosses_defeated} jefes`}</div>
          </div>
          <label class="field" for="me-vis">${t`Quién ve mi perfil`}</label>
          <select class="input" style="width:100%" id="me-vis">
            <option value="friends" ${p.visibility === 'friends' ? 'selected' : ''}>${t`Amigos y gremio`}</option>
            <option value="private" ${p.visibility === 'private' ? 'selected' : ''}>${t`Solo yo`}</option>
          </select>
          <label class="opt"><input type="checkbox" id="me-vigil" ${p.share_vigil ? 'checked' : ''}><span class="opt-body">${t`<b>Compartir mi vela</b>`}<span class="small muted">${t`Tu Consejo ve cuándo ayunas y qué tan cerca vas de tu meta. Nunca tus horas.`}</span></span><span class="opt-mark"></span></label>
          <label class="field" for="me-post">${t`Mis crónicas, por defecto`}</label>
          <select class="input" style="width:100%" id="me-post">${visibilityOptions(pr.visibility)}</select>
          <div class="card small" style="margin-top:14px">
            ${t`Nunca se comparten: peso, medidas, respuestas de salud ni horas exactas. Los ayunos de 48 h o más no se publican.`}
          </div>
          ${rulesBlock()}
          <div id="me-mod"></div>
          <div class="actions">
            <button class="btn" id="me-out">${t`Cerrar sesión`}</button>
            <button class="btn danger" id="me-del">${t`Borrar mi cuenta social`}</button>
          </div>`;
        body.querySelector('#me-vis').addEventListener('change', (e) =>
          run(async () => {
            const rows = await getApi().updateProfile({ visibility: e.target.value });
            if (rows?.[0]) ui.profile = rows[0];
            ctx.toast(t('Guardado.'));
          }),
        );
        body.querySelector('#me-vigil').addEventListener('change', (e) =>
          run(async () => {
            const rows = await getApi().updateProfile({ share_vigil: e.target.checked });
            if (rows?.[0]) ui.profile = rows[0];
            if (!e.target.checked) await getApi().endVigil(false);
            resetVigilSync();
            if (e.target.checked) await syncVigil(ctx.state?.active);
            ctx.toast(t('Guardado.'));
          }),
        );
        body.querySelector('#me-post').addEventListener('change', (e) => {
          savePrefs({ visibility: e.target.value });
          ctx.toast(t('Guardado.'));
        });
        getApi()
          .amModerator()
          .then((isMod) => {
            const box = body.querySelector('#me-mod');
            if (!isMod || !box) return;
            box.innerHTML = `<button class="btn block" id="me-modbtn">${t`🛡️ Moderación`}</button>`;
            box.querySelector('#me-modbtn').addEventListener('click', () => {
              ui.tab = 'mod';
              renderMain();
            });
          })
          .catch(() => {});
        body.querySelector('#me-out').addEventListener('click', () =>
          run(async () => {
            await getApi().client.signOut();
            resetVigilSync();
            ui.profile = null;
            await render();
          }),
        );
        const del = body.querySelector('#me-del');
        del.addEventListener('click', () => {
          if (del.dataset.confirm !== '1') {
            del.dataset.confirm = '1';
            del.textContent = t('Sí, borrar todo lo publicado');
            return;
          }
          run(async () => {
            await getApi().deleteAccount();
            resetVigilSync();
            ui.profile = null;
            ctx.toast(t('Cuenta social borrada. Tus datos del teléfono siguen aquí.'));
            await close();
          });
        });
      }

      render();
    },
  });
}

function notConfigured() {
  return `<h2>${t`El Gran Consejo`}</h2>
    <p class="muted">${t`La red social todavía no está conectada. Pronto podrás sumar amigos y gremios.`}</p>
    <div class="actions"><button class="btn" data-close>${t`Cerrar`}</button></div>`;
}

function visibilityOptions(selected) {
  return Object.entries(R.VISIBILITY)
    .map(([k, v]) => `<option value="${k}" ${k === selected ? 'selected' : ''}>${v}</option>`)
    .join('');
}

function rulesBlock(open = false) {
  return `<details class="card small soc-rules" ${open ? 'open' : ''}><summary>${t`<b>Reglas del Gran Consejo</b>`}</summary>
    <ol>${R.COMMUNITY_RULES.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>
    <p class="muted" style="margin:6px 0 0">${esc(R.RULES_CONSEQUENCES)}</p></details>`;
}

function chronicleCard(c, me) {
  const cheered = (c.cheers ?? []).some((x) => x.user_id === me);
  const own = c.author === me;
  const comments = c.comments ?? [];
  return `<div class="card chronicle">
    <div class="row"><div style="flex:1"><b>${esc(c.profiles?.display_name ?? G.heroWord(genderOf(c.profiles)))}</b> <span class="small muted">${classLabel(c.hero_class, genderOf(c.profiles))}</span>
      <div class="small muted">${esc(new Date(`${c.fast_day}T12:00:00`).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' }))}</div></div>
      <button class="btn" aria-label="${t`Más opciones`}" data-more="${esc(c.id)}" data-author="${esc(c.author)}" data-own="${own ? 1 : 0}">⋯</button></div>
    ${c.title ? `<div class="epic" style="margin-top:8px;font-size:18px">${esc(c.title)}</div>` : ''}
    ${c.note ? `<p style="margin:6px 0">${esc(c.note)}</p>` : ''}
    <div class="row small" style="margin-top:8px">
      ${c.goal_met ? `<span class="chip">${t`✅ Meta cumplida`}</span>` : `<span class="chip">${t`🌙 Cada hora cuenta`}</span>`}
      <span class="chip">${t`⚔️ ${fmt(c.damage)} de daño`}</span>
    </div>
    ${own && c.hidden_at ? `<div class="small soc-hidden" style="margin-top:8px">${t`🕯️ En revisión: varias personas la reportaron. Por ahora solo tú la ves.`}</div>` : ''}
    ${comments
      .map(
        (m) => `<div class="small row" style="margin-top:6px;gap:6px"><span class="muted">💬</span><span style="flex:1">${esc(m.body)}${m.hidden_at ? ` <span class="muted">${t`(en revisión)`}</span>` : ''}</span>${
          m.author !== me ? `<button class="soc-flag" aria-label="${t`Reportar comentario`}" data-repc="${esc(m.id)}" data-author="${esc(m.author)}">⚑</button>` : ''
        }</div>`,
      )
      .join('')}
    <div class="row" style="margin-top:10px">
      <button class="btn ${cheered ? 'primary' : ''}" data-cheer="${esc(c.id)}" data-on="${cheered ? 1 : 0}" ${own ? 'disabled' : ''}>🔥 ${(c.cheers ?? []).length || t('Ánimo')}</button>
      <form data-comment="${esc(c.id)}" class="row" style="flex:1"><input class="input" style="flex:1" maxlength="${R.MAX_COMMENT}" placeholder="${t`Comentar`}"></form>
    </div>
  </div>`;
}

function friendRow(f) {
  const tree = G.TREE_STAGES[f.tree_stage ?? 0] ?? G.TREE_STAGES[0];
  return `<div class="card row"><div style="flex:1"><b>${esc(f.display_name)}</b> <span class="small muted">@${esc(f.handle)}</span>
    <div class="small">${classLabel(f.hero_class, genderOf(f))} · ${esc(rankLabel(f.rank, genderOf(f)))}</div></div>
    <div class="small" style="text-align:right">${t`Poder ${Number(f.power ?? 0).toLocaleString(locale())}<br>`}<img class="tree-mini" src="${G.treeImage(tree, 256)}" alt="${esc(tree.name)}"> ${t`${f.bosses_defeated ?? 0} jefes`}</div></div>`;
}

function legendList(rows) {
  if (!rows?.length) return `<div class="empty small">${t`Sin datos aún.`}</div>`;
  return rows
    .map(
      (r) => `<div class="row small legend ${r.is_legend ? 'is-legend' : ''}"><span style="flex:1">${r.is_legend ? '👑 ' : ''}<b>${esc(r.display_name)}</b> <span class="muted">${G.classInfo(r.hero_class || 'brasas').icon}</span></span><span>${esc(R.legendLabel(r))}</span></div>`,
    )
    .join('');
}

async function shareText(text) {
  try {
    if (navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      const el = document.createElement('div');
      el.className = 'toast glass';
      el.textContent = t('Copiado.');
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 2000);
    }
  } catch {
    /* cancelled */
  }
}

// ---------------------------------------------------------------------------
// After a fast: record it for the guild boss (private) and offer to publish a chronicle.
// ---------------------------------------------------------------------------
export function publishBlock(fast, damage) {
  if (!isReady() || !R.shareCheck(fast).ok) return '';
  return `<div class="card soc-publish" style="text-align:left;margin-top:16px" data-fast="${esc(fast.id)}" data-damage="${esc(damage ?? 0)}">
    <h2>${t`Crónica para el Consejo`}</h2>
    <p class="small muted">${t`Se comparte tu personaje, el daño y si cumpliste tu meta. Nunca tus horas ni tu peso.`}</p>
    <input class="input" style="width:100%" id="pub-title" maxlength="${R.MAX_TITLE}" placeholder="${t`Título (ej. Primer jefe sin ayuda)`}">
    <input class="input" style="width:100%;margin-top:8px" id="pub-note" maxlength="${R.MAX_NOTE}" placeholder="${t`Nota (opcional)`}">
    <select class="input" style="width:100%;margin-top:8px" id="pub-vis">${visibilityOptions(prefs().visibility === 'private' ? 'friends' : prefs().visibility)}</select>
    <button class="btn primary block" id="pub-go">${t`Publicar crónica`}</button>
  </div>`;
}

export function bindPublish(sheet, fast, damage, toast) {
  const box = sheet.querySelector('.soc-publish');
  const a = getApi();
  if (!a || !a.client.isSignedIn() || !R.shareCheck(fast).ok) return;
  // Always count the fast for the guild boss, privately, even if not published.
  const recorded = a.recordFast(R.fastPayload(fast, { damage, publish: false })).catch((err) => {
    if (err?.code !== 'sin_perfil') toast(err.message);
    return null;
  });
  if (!box) return;
  box.querySelector('#pub-go').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      const id = await recorded;
      if (!id) throw new R.SocialError('desconocido');
      const title = box.querySelector('#pub-title').value.trim().slice(0, R.MAX_TITLE);
      const note = box.querySelector('#pub-note').value.trim().slice(0, R.MAX_NOTE);
      const visibility = box.querySelector('#pub-vis').value;
      await a.client.update('chronicles', `id=eq.${encodeURIComponent(id)}`, { title, note, visibility });
      box.innerHTML = `<p style="margin:0">${t`📜 Crónica publicada en el Consejo.`}</p>`;
    } catch (err) {
      toast(err.message);
      e.target.disabled = false;
    }
  });
}

// "Reino" screen and game sheets. Logic: core/game.js. Design: Fasting/mundo-fantasia-ayuno.md.
import * as G from '../core/game.js';
import * as safety from '../content/safety.js';
import { HOUR } from '../core/time.js';
import { LUZ, FORJA, ASEDIO, RUNE_NAMES, playsLeft, canPlayLuz, canPlayForja, canPlayAsedio } from '../core/minigames.js';
import { guardianSheet } from './guardian.js';
import { currentStreak } from '../core/stats.js';
import { vitality } from '../core/tree-life.js';
import { WEAKNESSES } from '../core/seasons.js';
import { t, locale } from '../i18n/index.js';

// Boss art: Rive slot (key boss-<id>, inputs hit/victory) over the PNG or emoji fallback.
export function bossArt(boss, cls = '') {
  const still = boss.img ? `<img src="${esc(boss.img)}" alt="" class="boss-img">` : `<span>${boss.icon}</span>`;
  return `<div class="boss-art rive-slot ${cls}" data-rive="boss-${esc(boss.id)}">${still}</div>`;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString(locale());
const dayFmt = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' });

export function hpBar(hp, max, { id = '', from = null } = {}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  const fromPct = from === null ? pct : Math.max(0, Math.min(100, (from / max) * 100));
  return `<div class="hp" ${id ? `id="${id}"` : ''} role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${hp}" aria-label="${t`Vida del jefe`}">
    <div class="hp-ghost" style="width:${fromPct}%"></div><div class="hp-fill" style="width:${fromPct}%" data-to="${pct}"></div>
    <span class="hp-txt">${fmt(hp)} / ${fmt(max)}</span></div>`;
}

// Animate bars rendered with hpBar(from=…) toward their target.
export function animateHp(root) {
  requestAnimationFrame(() =>
    setTimeout(() => {
      root.querySelectorAll('.hp-fill[data-to]').forEach((el) => (el.style.width = `${el.dataset.to}%`));
      root.querySelectorAll('.hp-ghost').forEach((el) => setTimeout(() => (el.style.width = el.nextElementSibling.dataset.to + '%'), 500));
    }, 250),
  );
}

export function viewRealm(state, d, now = Date.now()) {
  const cls = G.classInfo(d.classId);
  const rank = G.rankInfo(d.rankId);
  const w = d.week;
  const act = G.ACTS[w.act];
  const prev = d.history[d.history.length - 2];
  const returned = prev && !prev.won && prev.boss.id === w.boss.id;
  const perFast = G.resourceFor(d.classId, rank.goal);
  const left = w.won ? 0 : Math.max(1, Math.ceil(w.hp / Math.max(perFast, 1)));
  const todayHabits = state.game.habits[dayKeyLocal(now)] ?? [];
  const habitBonus = Math.round(Math.min(G.HABIT_BONUS_MAX, todayHabits.length * G.HABIT_BONUS_EACH) * 100);
  const tree = d.tree;
  const treeProgress = tree.next ? t`${d.defeated}/${tree.next.min} jefes para ${tree.next.name}` : t('Etapa máxima');
  const fasting = !!state.active;
  const treeIdx = Math.max(0, G.TREE_STAGES.findIndex((t) => t.name === tree.name));
  const sap = treeVitality(state, todayHabits.length, d.weekStreak, now);

  const mg = state.game.minigames;
  const closed = d.history.filter((h) => !h.current || h.won);
  const lock = (can) => (can.ok ? '<span class="gc-go" aria-hidden="true">▶</span>' : '<span class="gc-go off" aria-hidden="true">🔒</span>');
  const luzCan = canPlayLuz(mg, fasting, now);
  const asedioCan = canPlayAsedio(mg, now);
  const forjaCan = canPlayForja(fasting);

  const header = `
    <header class="topbar"><div><h1 class="epic" tabindex="-1">${t`Reino`}</h1><div class="sub">${esc(w.season ? t`${w.season.name} · semana ${w.season.week}` : act.name)}${w.loop ? t(' · Guardia del Reino') : ''}</div></div>
      ${d.weekStreak ? `<span class="chip" role="img" aria-label="${d.weekStreak} ${d.weekStreak === 1 ? t('semana cumplida') : t('semanas cumplidas')}"><span aria-hidden="true">🛡️ ${d.weekStreak} ${d.weekStreak === 1 ? t('semana') : t('semanas')}</span></span>` : ''}</header>`;

  const hero = `
    <div class="card hero-card">
      <div class="hero-row">
        <div class="hero-avatar rive-slot" data-rive="${esc(String(d.classId).split('+')[0])}">${cls.icon}</div>
        <div class="hero-main">
          <div class="hero-class epic">${esc(cls.name)}</div>
          <div class="muted small">${t`${esc(rank.name)} · meta ${rank.goal} h`}</div>
          <div class="xp"><span style="width:${(d.level.into / d.level.needed) * 100}%"></span></div>
          <div class="muted small">${t`Nivel ${d.level.level} · ${d.level.into}/${d.level.needed} XP`}</div>
        </div>
        <div class="hero-power"><div class="n" data-count="${d.power}">${d.power.toLocaleString(locale())}</div><div class="l">${t`Poder`}</div></div>
      </div>
      <div class="row" style="margin-top:12px">
        <button class="btn" id="class-btn" style="flex:1">${t`Clase`}</button>
        <button class="btn" id="rank-btn" style="flex:1">${t`Rango`}</button>
        <button class="btn" id="share-btn" aria-label="${t`Compartir`}"><span aria-hidden="true">📤</span></button>
      </div>
    </div>

    ${
      d.rankOffer
        ? `<button class="card rank-offer" id="rank-offer"><div class="ro-i rank-helm rive-slot" data-rive="yelmo" data-size="48"><img src="img/rank/yelmo-128.jpg" width="48" height="48" alt=""></div><div>${t`<b>Listo para ${esc(d.rankOffer.name)}</b>`}<div class="small muted">${t`Meta de ${d.rankOffer.goal} h.`}</div></div></button>`
        : ''
    }`;

  const boss = `
    <h2 class="section-title">${t`Jefe de la semana`}</h2>
    <div class="card boss-card ${w.won ? 'won' : ''}">
      ${returned && !w.won ? `<div class="boss-tag">${t`Regresó de la niebla`}</div>` : ''}
      ${w.season?.final ? `<div class="boss-tag final">${w.boss.grand ? t('Jefe final') : t('Jefe de temporada')}</div>` : ''}
      ${bossArt(w.boss)}
      <div class="boss-name epic">${esc(w.boss.name)}</div>
      <p class="muted small boss-story">${esc(w.won && w.boss.chapter ? w.boss.chapter : w.boss.story)}</p>
      ${w.season && !w.won && WEAKNESSES[w.boss.weakness] ? `<p class="small boss-weak">${t`<b>Debilidad: ${esc(WEAKNESSES[w.boss.weakness].name)}.</b> ${esc(WEAKNESSES[w.boss.weakness].hint)} +10 % de daño.`}</p>` : ''}
      ${hpBar(w.hp, w.maxHp)}
      <p class="small boss-status">${
        w.won
          ? `${t`¡Vencido! Restos: <b>${esc(w.loot.restos)}</b> · ${esc(w.loot.item)}`}`
          : t`Cada ayuno lo golpea. Faltan ~${left} ${left === 1 ? t('ayuno') : t('ayunos')} de ${rank.goal} h. Se retira el domingo.`
      }</p>
      ${returned && !w.won && !w.hits.length ? `<button class="btn block" id="skip-boss">${t`Pasar al siguiente jefe`}</button>` : ''}
    </div>`;

  const habits = `
    <h2 class="section-title">${t`Hábitos de hoy`}</h2>
    <div class="card">
      <p class="small muted" style="margin:0 0 10px" id="habit-bonus" aria-live="polite">${habitBonusText(habitBonus)}</p>
      <div class="habits">${G.HABITS.map(
        (h) => `<button class="habit ${todayHabits.includes(h.id) ? 'on' : ''}" data-habit="${h.id}" aria-pressed="${todayHabits.includes(h.id)}"><span aria-hidden="true">${h.icon}</span>${esc(h.name)}<small>${esc(h.attr)}</small></button>`,
      ).join('')}</div>
      <div class="attrs">${Object.entries(d.attributes).map(([k, v]) => `<div><b>${v}</b><span>${esc(k)}</span></div>`).join('')}</div>
    </div>`;

  const games = `
    <h2 class="section-title">${t`Minijuegos`}</h2>
    <button class="card game-card ${luzCan.ok ? '' : 'locked'}" id="luz-btn">
      <div class="gc-art" aria-hidden="true">✨</div>
      <div class="gc-main"><b class="epic">${esc(LUZ.name)}</b>
        <div class="small muted">${fasting ? t`${playsLeft(mg)} de ${LUZ.perDay} partidas hoy · 60 s` : t('Durante el ayuno')}</div>
        ${mg.luz.best ? `<div class="small muted">${t`Récord ${mg.luz.best} · 🍃 ${mg.luz.leaves} hojas`}</div>` : ''}</div>
      ${lock(luzCan)}
    </button>
    <button class="card game-card asedio-card ${asedioCan.ok ? '' : 'locked'}" id="asedio-btn">
      <div class="gc-art" aria-hidden="true">🏰</div>
      <div class="gc-main"><b class="epic">${esc(ASEDIO.name)}</b>
        <div class="small muted">${[0, 6].includes(new Date(now).getDay()) ? t('Hoy hay asedio · 1 partida') : t('Sábado y domingo')}</div>
        ${mg.asedio.wins ? `<div class="small muted">${t`Defensas ganadas: ${mg.asedio.wins} · mejor ${'★'.repeat(mg.asedio.bestStars) || '—'}`}</div>` : ''}</div>
      ${lock(asedioCan)}
    </button>
    <button class="card game-card forja-card ${forjaCan.ok ? '' : 'locked'}" id="forja-btn">
      <div class="gc-art" aria-hidden="true">ᚱ</div>
      <div class="gc-main"><b class="epic">${esc(FORJA.name)}</b>
        <div class="small muted">${t`En tu ventana de comida`}</div>
        ${mg.forja.bestTier ? `<div class="small muted">${t`Mejor runa: ${esc(RUNE_NAMES[mg.forja.bestTier - 1] ?? '—')}`}</div>` : ''}</div>
      ${lock(forjaCan)}
    </button>`;

  const treeCard = `
    <h2 class="section-title">${t`El Árbol de la Vela`}</h2>
    <div class="card tree-card">
      <div class="tree-stage" id="tree-life" data-stage="${treeIdx}" data-vitality="${sap}" role="img" aria-label="${t`${esc(tree.name)}, savia ${Math.round(sap * 100)} %`}">
        <div class="tree-art rive-slot" data-rive="arbol" data-size="240" data-rive-etapa="${treeIdx}"><img src="${G.treeImage(tree)}" width="240" height="240" alt="" decoding="async"></div>
      </div>
      <p class="tree-flow small" aria-live="polite"></p>
      <div class="epic tree-name">${esc(tree.name)}</div>
      <div class="small muted">${esc(treeProgress)}</div>
      <div class="sap"><span style="width:${Math.round(sap * 100)}%"></span></div>
      <div class="small muted">${t`Savia ${Math.round(sap * 100)} %`}</div>
      ${d.loot.length ? `<div class="loot">${lootChips(d.loot)}</div>` : ''}
      ${
        d.blessingPending
          ? `<p class="small" style="color:var(--mint)">${t`Bendición del Árbol activa: +5 % en tu próximo ayuno.`}</p>`
          : !fasting && d.canRest
            ? `<button class="btn block" id="rest-btn">${t`🕯️ Descansar en el Árbol`}</button>`
            : ''
      }
    </div>`;

  const chronicle = closed.length
    ? `
    <details class="fold card"><summary>${t`Jefes anteriores (${closed.length})`}</summary>${closed
      .slice()
      .reverse()
      .slice(0, 8)
      .map(
        (h) => `<div class="hist"><span class="ok ${h.won ? 'y' : 'n'}" aria-hidden="true">${h.boss.icon}</span>
          <div class="main"><b>${esc(h.boss.name)}</b><div class="when">${t`Semana del ${esc(dayFmt.format(new Date(h.weekStart)))} · ${h.won ? t('Vencido') : t('Se retiró a la niebla')}`}</div></div></div>`,
      )
      .join('')}</details>`
    : '';

  // Order by daily use: who you are, friends, this week's boss, today's habits, then the rest.
  return `
  <section class="view realm">${header}${hero}<!--social-->${boss}${habits}${games}${treeCard}${chronicle}
  </section>`;
}

export function habitBonusText(pct) {
  return pct ? `<b style="color:var(--mint)">${t`+${pct} % de daño`}</b> ${t`en tu próximo ayuno.`}` : t`Hasta +${Math.round(G.HABIT_BONUS_MAX * 100)} % de daño.`;
}

// Latest loot, repeated items grouped as «×2».
function lootChips(loot) {
  const count = new Map();
  for (const l of loot.slice(-6).reverse()) count.set(l.item, (count.get(l.item) ?? 0) + 1);
  return [...count].map(([item, n]) => `<span class="chip">${esc(item)}${n > 1 ? ` ×${n}` : ''}</span>`).join('');
}

// How alive the Tree looks (0.15–1): day streak, week streak, today's hours and habits.
export function treeVitality(state, habitsToday, weekStreak, now = Date.now()) {
  const today = dayKeyLocal(now);
  let todayHours = state.active ? Math.max(0, (now - state.active.start) / HOUR) : 0;
  for (const f of state.fasts ?? []) if (dayKeyLocal(f.end) === today) todayHours += (f.end - f.start) / HOUR;
  return vitality({ dayStreak: currentStreak(state.fasts ?? [], now), weekStreak, todayHours, habitsToday });
}

function dayKeyLocal(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ---------- Sheets ----------
export function classSheet(ctx) {
  const { state, openSheet, commit, toast } = ctx;
  const now = Date.now();
  const game = state.game;
  const current = G.currentClass(game, now);
  const can = G.canChangeClass(game, now);
  const mix = G.canMix(game, now);
  const card = (spec) => {
    const c = G.classInfo(spec);
    const goal = G.rankInfo(G.currentRank(game)).goal;
    return `<button class="class-opt ${current === c.id ? 'sel' : ''}" data-class="${c.id}" ${can && current !== c.id ? '' : 'disabled'}>
      <span class="ci">${c.icon}</span><span class="cb"><b class="epic">${esc(c.name)}</b>${c.recommended ? ` <span class="tag">${t`Al empezar`}</span>` : ''}
      <small>${esc(c.blurb)}</small><small class="muted">${t`${esc(c.resource)}: ${fmt(G.resourceFor(spec, goal))} con tu meta de ${goal} h`}</small></span></button>`;
  };
  openSheet(
    `<h2 class="epic">${t`Elige tu clase`}</h2>
    <p class="muted small">${can ? t('Un cambio por semana.') : t('Ya cambiaste esta semana. Podrás cambiar el lunes.')}</p>
    <div class="class-list">${Object.keys(G.CLASSES).map(card).join('')}</div>
    <h2 class="epic" style="font-size:19px;margin-top:20px">${t`Clases dobles`}</h2>
    <p class="muted small">${mix ? t('La mejor curva de cada tramo de dos clases, con un 10 % menos.') : t`Se desbloquean al llegar a ${G.rankName('escudero')}.`}</p>
    ${mix ? `<div class="class-list">${Object.keys(G.MIXES).map(card).join('')}</div>` : ''}
    <div class="actions"><button class="btn" data-close>${t`Cerrar`}</button></div>`,
    {
      onMount(sheet, close) {
        sheet.addEventListener('click', async (e) => {
          const spec = e.target.closest('[data-class]')?.dataset.class;
          if (!spec) return;
          try {
            const next = G.setClass(game, spec, Date.now());
            await close();
            commit({ ...ctx.state, game: next });
            guardianSheet(ctx.openSheet, 'classChosen', `${spec}:${G.weekStart(Date.now())}`, { name: G.classInfo(spec).name }, { cta: t('Acepto el juramento') });
          } catch (err) {
            toast(err.message);
          }
        });
      },
    },
  );
}

export function rankSheet(ctx) {
  const { state, openSheet, commit, toast } = ctx;
  const current = G.currentRank(state.game);
  const idx = G.RANKS.findIndex((r) => r.id === current);
  openSheet(
    `<div class="rank-helm rank-helm-lg rive-slot" data-rive="yelmo" data-size="120"><img src="img/rank/yelmo-256.jpg" width="120" height="120" alt="${t`Yelmo del Guardián`}"></div>
    <h2 class="epic">${t`Rango`}</h2>
    <p class="muted small">${t`Subir pide un chequeo. Bajar es libre.`}</p>
    <div class="class-list">${G.RANKS.map(
      (r, i) => `<button class="class-opt ${r.id === current ? 'sel' : ''}" data-rank="${r.id}" ${i < idx ? '' : 'disabled'}>
        <span class="ci">${['🕯️', '🗡️', '👑'][i]}</span><span class="cb"><b class="epic">${esc(r.name)}</b><small>${t`Meta de ${r.goal} h`}</small></span></button>`,
    ).join('')}</div>
    <div class="actions"><button class="btn" data-close>${t`Cerrar`}</button></div>`,
    {
      onMount(sheet, close) {
        sheet.addEventListener('click', async (e) => {
          const id = e.target.closest('[data-rank]')?.dataset.rank;
          if (!id) return;
          const r = G.rankInfo(id);
          await close();
          commit({ ...ctx.state, game: G.setRank(ctx.state.game, id), settings: { ...ctx.state.settings, protocolId: protocolForGoal(r.goal) } });
          toast(t`Rango: ${r.name}. Meta de ${r.goal} h.`);
        });
      },
    },
  );
}

export function readyCheckSheet(ctx, offer) {
  const { openSheet, commit, toast } = ctx;
  openSheet(
    `<h2 class="epic">${t`¿Listo para ${esc(offer.name)}?`}</h2>
    <p class="muted small">${t`Marca solo lo que sea cierto.`}</p>
    ${G.READY_CHECK.map((t, i) => `<label class="check"><input type="checkbox" data-rc="${i}"> ${esc(t)}</label>`).join('')}
    <div class="src">${t`Fuente: informe general §6, criterios para escalar.`}</div>
    <div class="actions"><button class="cta start" id="rc-go">${t`Subir a ${esc(offer.name)}`}</button><button class="btn" id="rc-stay">${t`Me quedo en mi rango`}</button></div>`,
    {
      onMount(sheet, close) {
        const boxes = [...sheet.querySelectorAll('[data-rc]')];
        const go = sheet.querySelector('#rc-go');
        const upd = () => (go.disabled = !boxes.every((b) => b.checked));
        boxes.forEach((b) => b.addEventListener('change', upd));
        upd();
        go.addEventListener('click', async () => {
          await close();
          commit({ ...ctx.state, game: G.setRank(ctx.state.game, offer.id), settings: { ...ctx.state.settings, protocolId: protocolForGoal(offer.goal) } });
          toast(t`Tu meta ahora es ${offer.goal} h.`);
          guardianSheet(ctx.openSheet, 'rankUp', offer.id, { name: offer.name }, { cta: t('Me levanto') });
        });
        sheet.querySelector('#rc-stay').addEventListener('click', async () => {
          await close();
          commit({ ...ctx.state, game: G.declineRank(ctx.state.game) });
          guardianSheet(ctx.openSheet, 'rankStay', 'stay');
        });
      },
    },
  );
}

export function stopSheet(ctx, onEnd) {
  const li = (arr) => arr.map((s) => `<li>${esc(s)}</li>`).join('');
  ctx.openSheet(
    `<h2>${t`¿Te sientes mal?`}</h2>
    <div class="card alert"><h2>${t`Detente ya si notas`}</h2><ul class="list">${li(safety.STOP_NOW)}</ul><p class="action">${esc(safety.STOP_NOW_ACTION)}</p></div>
    <div class="card alert"><h2>${t`Urgencias`}</h2><ul class="list">${li(safety.EMERGENCY)}</ul><p class="action">${esc(safety.EMERGENCY_ACTION)}</p></div>
    <p class="muted">${t`Las horas hechas cuentan igual.`}</p>
    <div class="actions"><button class="cta start" id="stop-end">${t`Terminar el ayuno ahora`}</button><button class="btn" data-close>${t`Estoy bien, seguir`}</button></div>`,
    {
      onMount(sheet, close) {
        sheet.querySelector('#stop-end').addEventListener('click', async () => {
          await close();
          onEnd();
        });
      },
    },
  );
}

export function protocolForGoal(goal) {
  return { 12: '12-12', 14: '14-10', 16: '16-8' }[goal] ?? '16-8';
}

// Live game strip for the timer screen.
export function liveStrip(state, d, now = Date.now()) {
  const a = state.active;
  const hours = (now - a.start) / HOUR;
  const cls = G.classInfo(d.classId);
  if (hours >= G.EXCLUDED_FROM_HOURS) {
    return `<div class="live-strip out"><span aria-hidden="true">⚕️</span><div>${t`Este ayuno ya está fuera del juego.`}</div></div>`;
  }
  const goal = G.rankInfo(d.rankId).goal;
  const res = Math.floor(G.resourceFor(d.classId, Math.min(hours, goal)));
  const guard = hours >= goal;
  const w = d.week;
  return `<div class="live-strip">
    <span class="ls-icon">${cls.icon}</span>
    <div class="ls-main"><b id="ls-res">+${res} ${esc(cls.resource)}</b>
      <div class="small muted" id="ls-sub">${guard ? t('Guardia completa.') : w.won ? t('Jefe vencido. Este ayuno suma Poder.') : t`Contra ${esc(w.boss.name.split(',')[0])}: le quedan ${fmt(w.hp)}`}</div></div>
    <span class="ls-boss">${w.won ? '🏆' : w.boss.icon}</span>
  </div>`;
}

export function updateLiveStrip(state, d, now = Date.now()) {
  const el = document.getElementById('ls-res');
  if (!el || !state.active) return;
  const hours = (now - state.active.start) / HOUR;
  if (hours >= G.EXCLUDED_FROM_HOURS) return;
  const scored = Math.min(hours, G.rankInfo(d.rankId).goal);
  el.textContent = `+${Math.floor(G.resourceFor(d.classId, scored))} ${G.classInfo(d.classId).resource}`;
}

// Boss defeated by this fast, or null.
export function bossFelledBy(after, fastId) {
  const hit = after.history.flatMap((h) => h.hits.map((x) => ({ ...x, boss: h.boss }))).find((x) => x.fastId === fastId);
  return hit && hit.hpAfter <= 0 ? hit.boss : null;
}

// Battle result block for the end-of-fast celebration.
export function battleResult(before, after, fastId, hours = 0) {
  const s = after.scores.get(fastId);
  if (!s) {
    // Not scored: either a 48 h+ fast (excluded by design) or one that ended before the character existed.
    return hours >= G.EXCLUDED_FROM_HOURS ? `<div class="card" style="text-align:left"><h2>${t`Fuera del juego`}</h2><p style="margin:0">${t`Los ayunos de 48 h o más no cuentan en el juego.`}</p></div>` : '';
  }
  const hit = after.history.flatMap((h) => h.hits.map((x) => ({ ...x, week: h }))).find((x) => x.fastId === fastId);
  if (!hit) {
    return `<div class="card battle"><div class="small muted">${t`+${s.xp} XP · +${fmt(s.power)} Poder · jefe ya vencido`}</div></div>`;
  }
  const from = hit.hpAfter + hit.damage;
  const won = hit.hpAfter <= 0;
  return `<div class="card battle ${won ? 'won' : ''}">
    <div class="battle-boss ${hit.week.boss.img ? 'has-portrait' : ''}"><span class="bb-icon ${won ? 'down' : 'hit'} ${hit.week.boss.img ? 'portrait' : ''}" data-rive="boss-${esc(hit.week.boss.id)}">${hit.week.boss.img ? `<img src="${esc(hit.week.boss.img)}" alt="">` : hit.week.boss.icon}</span><span class="dmg">−${fmt(hit.damage)}</span></div>
    <div class="epic" style="font-size:17px;margin:4px 0 8px">${esc(hit.week.boss.name)}</div>
    ${hpBar(hit.hpAfter, hit.week.maxHp, { from })}
    <div class="small muted" style="margin-top:8px">${t`+${s.xp} XP · +${fmt(s.power)} Poder${s.habitMult ? t` · hábitos +${Math.round(s.habitMult * 100)} %` : ''}${s.blessed ? t(' · Bendición +5 %') : ''}${hit.weakness ? ` · ${esc(WEAKNESSES[hit.weakness].name)} +10 %` : ''}`}</div>
    ${won ? `<div class="loot-drop">${t`🏆 ¡Jefe vencido! Restos: <b>${esc(hit.week.loot.restos)}</b> · ${esc(hit.week.loot.item)}`}</div><button class="btn block" id="share-boss">${t`📤 Compartir victoria`}</button>` : ''}
    ${after.level.level > before.level.level ? `<div class="loot-drop">${t`⭐ ¡Nivel ${after.level.level}!`}</div>` : ''}
  </div>`;
}

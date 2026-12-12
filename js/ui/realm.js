// "Reino" screen and game sheets. Logic: core/game.js. Design: Fasting/mundo-fantasia-ayuno.md.
import * as G from '../core/game.js';
import * as safety from '../content/safety.js';
import { HOUR } from '../core/time.js';
import { LUZ, FORJA, ASEDIO, RUNE_NAMES, playsLeft } from '../core/minigames.js';
import { guardianSheet, orderBanner } from './guardian.js';
import { currentStreak } from '../core/stats.js';
import { vitality } from '../core/tree-life.js';
import { WEAKNESSES } from '../core/seasons.js';

// Boss art: Rive slot (key boss-<id>, inputs hit/victory) over the PNG or emoji fallback.
export function bossArt(boss, cls = '') {
  const still = boss.img ? `<img src="${esc(boss.img)}" alt="" class="boss-img">` : `<span>${boss.icon}</span>`;
  return `<div class="boss-art rive-slot ${cls}" data-rive="boss-${esc(boss.id)}">${still}</div>`;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString('es-MX');
const dayFmt = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' });

export function hpBar(hp, max, { id = '', from = null } = {}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  const fromPct = from === null ? pct : Math.max(0, Math.min(100, (from / max) * 100));
  return `<div class="hp" ${id ? `id="${id}"` : ''} role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${hp}" aria-label="Vida del jefe">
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
  const treeProgress = tree.next ? `${d.defeated}/${tree.next.min} jefes para ${tree.next.name}` : 'Etapa máxima';
  const fasting = !!state.active;
  const treeIdx = Math.max(0, G.TREE_STAGES.findIndex((t) => t.name === tree.name));
  const sap = treeVitality(state, todayHabits.length, d.weekStreak, now);

  return `
  <section class="view realm">
    <header class="topbar"><div><h1 class="epic">Reino</h1><div class="sub">${esc(w.season ? `${w.season.name} · semana ${w.season.week}` : act.name)}${w.loop ? ' · Guardia del Reino' : ''}</div></div>
      <span class="chip" title="Semanas con 4 ayunos o más">🛡️ ${d.weekStreak} ${d.weekStreak === 1 ? 'semana' : 'semanas'}</span></header>

    <div class="card hero-card">
      <div class="hero-row">
        <div class="hero-avatar rive-slot" data-rive="${esc(String(d.classId).split('+')[0])}">${cls.icon}</div>
        <div class="hero-main">
          <div class="hero-class epic">${esc(cls.name)}</div>
          <div class="muted small">${esc(rank.name)} · meta ${rank.goal} h · ${esc(cls.resource)}</div>
          <div class="xp"><span style="width:${(d.level.into / d.level.needed) * 100}%"></span></div>
          <div class="muted small">Nivel ${d.level.level} · ${d.level.into}/${d.level.needed} XP</div>
        </div>
        <div class="hero-power"><div class="n" data-count="${d.power}">${d.power.toLocaleString('es-MX')}</div><div class="l">Poder</div></div>
      </div>
      <div class="row" style="margin-top:12px">
        <button class="btn" id="class-btn" style="flex:1">Clase</button>
        <button class="btn" id="rank-btn" style="flex:1">Rango</button>
        <button class="btn" id="share-btn" aria-label="Compartir">📤</button>
      </div>
    </div>

    ${
      d.rankOffer
        ? `<button class="card rank-offer" id="rank-offer"><div class="ro-i rank-helm rive-slot" data-rive="yelmo" data-size="48"><img src="img/rank/yelmo-128.jpg" width="48" height="48" alt=""></div><div><b>Listo para ${esc(d.rankOffer.name)}</b><div class="small muted">Meta de ${d.rankOffer.goal} h. Antes, un chequeo rápido.</div></div></button>`
        : ''
    }

    <div class="section-title">Jefe de la semana</div>
    <div class="card boss-card ${w.won ? 'won' : ''}">
      ${returned && !w.won ? '<div class="boss-tag">Regresó de la niebla</div>' : ''}
      ${w.season?.final ? `<div class="boss-tag final">${w.boss.grand ? 'Jefe final' : 'Jefe de temporada'}</div>` : ''}
      ${bossArt(w.boss)}
      <div class="boss-name epic">${esc(w.boss.name)}</div>
      <p class="muted small boss-story">${esc(w.won && w.boss.chapter ? w.boss.chapter : w.boss.story)}</p>
      ${w.season && !w.won && WEAKNESSES[w.boss.weakness] ? `<p class="small boss-weak"><b>Debilidad: ${esc(WEAKNESSES[w.boss.weakness].name)}.</b> ${esc(WEAKNESSES[w.boss.weakness].hint)} +10 % de daño.</p>` : ''}
      ${hpBar(w.hp, w.maxHp)}
      <p class="small boss-status">${
        w.won
          ? `¡Vencido! Restos: <b>${esc(w.loot.restos)}</b> · ${esc(w.loot.item)}`
          : `Faltan ~${left} ${left === 1 ? 'ayuno' : 'ayunos'} de ${rank.goal} h. ${w.season ? 'El domingo se retira y llega el siguiente; no pierdes nada.' : 'Se retira el domingo; no pierdes nada.'}`
      }</p>
      ${returned && !w.won && !w.hits.length ? '<button class="btn block" id="skip-boss">Pasar al siguiente jefe</button>' : ''}
    </div>

    <div class="section-title">Minijuegos</div>
    <button class="card game-card" id="luz-btn">
      <div class="gc-art">✨</div>
      <div class="gc-main"><b class="epic">${esc(LUZ.name)}</b>
        <div class="small muted">${fasting ? `${playsLeft(state.game.minigames)} de ${LUZ.perDay} partidas hoy · 60 s` : 'Se juega durante el ayuno'}</div>
        <div class="small muted">Récord ${state.game.minigames.luz.best} · 🍃 ${state.game.minigames.luz.leaves} hojas</div></div>
      <span class="gc-go">▶</span>
    </button>
    <button class="card game-card asedio-card" id="asedio-btn">
      <div class="gc-art">🏰</div>
      <div class="gc-main"><b class="epic">${esc(ASEDIO.name)}</b>
        <div class="small muted">${[0, 6].includes(new Date(now).getDay()) ? 'Hoy hay asedio · 1 partida' : 'Sábado y domingo'}</div>
        <div class="small muted">Defensas ganadas: ${state.game.minigames.asedio.wins} · mejor ${'★'.repeat(state.game.minigames.asedio.bestStars) || '—'}</div></div>
      <span class="gc-go">▶</span>
    </button>
    <button class="card game-card forja-card" id="forja-btn">
      <div class="gc-art">ᚱ</div>
      <div class="gc-main"><b class="epic">${esc(FORJA.name)}</b>
        <div class="small muted">${fasting ? 'Se enciende en tu ventana de comida' : 'Junta runas iguales · ventana de comida'}</div>
        <div class="small muted">Mejor runa: ${esc(RUNE_NAMES[state.game.minigames.forja.bestTier - 1] ?? '—')}</div></div>
      <span class="gc-go">▶</span>
    </button>
    <p class="small muted" style="margin:-4px 4px 0">Los minijuegos dan récords y adornos; el daño al jefe sale solo de tus horas y hábitos.</p>

    <div class="section-title">Hábitos de hoy</div>
    <div class="card">
      <p class="small muted" style="margin:0 0 10px">Tus buenos hábitos entrenan a tu ${G.heroWord()}. ${habitBonus ? `<b style="color:var(--mint)">+${habitBonus} % de daño</b> en tu próximo golpe.` : 'Hasta +15 % de daño.'}</p>
      <div class="habits">${G.HABITS.map(
        (h) => `<button class="habit ${todayHabits.includes(h.id) ? 'on' : ''}" data-habit="${h.id}" aria-pressed="${todayHabits.includes(h.id)}"><span>${h.icon}</span>${esc(h.name)}<small>${esc(h.attr)}</small></button>`,
      ).join('')}</div>
      <div class="attrs">${Object.entries(d.attributes).map(([k, v]) => `<div><b>${v}</b><span>${esc(k)}</span></div>`).join('')}</div>
    </div>

    <div class="section-title">El Árbol de la Vela</div>
    <div class="card tree-card">
      ${orderBanner()}
      <div class="tree-stage" id="tree-life" data-stage="${treeIdx}" data-vitality="${sap}" role="img" aria-label="${esc(tree.name)}, savia ${Math.round(sap * 100)} %">
        <div class="tree-art rive-slot" data-rive="arbol" data-size="240" data-rive-etapa="${treeIdx}"><img src="${G.treeImage(tree)}" width="240" height="240" alt="" decoding="async"></div>
      </div>
      <p class="tree-flow small" aria-live="polite"></p>
      <div class="epic tree-name">${esc(tree.name)}</div>
      <div class="small muted">${esc(treeProgress)}</div>
      <div class="sap" title="La savia sube con tu constancia: racha de días, horas y hábitos de hoy"><span style="width:${Math.round(sap * 100)}%"></span></div>
      <div class="small muted">Savia ${Math.round(sap * 100)} % · crece con tu constancia</div>
      ${
        d.loot.length
          ? `<div class="loot">${d.loot.slice(-6).reverse().map((l) => `<span class="chip">${esc(l.item)}</span>`).join('')}</div>`
          : '<p class="small muted">Vence jefes para alimentar el Árbol con sus restos.</p>'
      }
      ${
        d.blessingPending
          ? '<p class="small" style="color:var(--mint)">Bendición del Árbol activa: +5 % en tu próximo ayuno.</p>'
          : fasting
            ? '<p class="small muted">Vuelve a descansar aquí en tu ventana de comida.</p>'
            : d.canRest
              ? '<button class="btn block" id="rest-btn">🕯️ Descansar en el Árbol</button>'
              : '<p class="small muted">Ya descansaste aquí 2 veces esta semana.</p>'
      }
    </div>

    <div class="section-title">Crónica</div>
    <div class="card">${d.history
      .slice()
      .reverse()
      .slice(0, 8)
      .map(
        (h) => `<div class="hist"><span class="ok ${h.won ? 'y' : 'n'}">${h.boss.icon}</span>
          <div class="main"><b>${esc(h.boss.name)}</b><div class="when">Semana del ${esc(dayFmt.format(new Date(h.weekStart)))} · ${h.current && !h.won ? 'En curso' : h.won ? 'Vencido' : 'Se retiró a la niebla'}</div></div></div>`,
      )
      .join('')}</div>
    <p class="footer-note">El juego cuenta hasta 16 h por ayuno. Los ayunos de 48 h o más quedan fuera del juego. Detenerte o comer nunca te quita nada.</p>
  </section>`;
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
    const r16 = G.resourceFor(spec, 16);
    const r12 = G.resourceFor(spec, 12);
    return `<button class="class-opt ${current === c.id ? 'sel' : ''}" data-class="${c.id}" ${can && current !== c.id ? '' : 'disabled'}>
      <span class="ci">${c.icon}</span><span class="cb"><b class="epic">${esc(c.name)}</b>${c.recommended ? ' <span class="tag MEDIDO">Al empezar</span>' : ''}
      <small>${esc(c.blurb)}</small><small class="muted">${esc(c.resource)}: ${fmt(r12)} con 12 h · ${fmt(r16)} con 16 h</small></span></button>`;
  };
  openSheet(
    `<h2 class="epic">Elige tu clase</h2>
    <p class="muted small">${can ? 'Puedes cambiar una vez por semana. No pierdes nivel, Poder ni Árbol.' : 'Ya cambiaste esta semana. Podrás cambiar el lunes.'}</p>
    <div class="class-list">${Object.keys(G.CLASSES).map(card).join('')}</div>
    <h2 class="epic" style="font-size:19px;margin-top:20px">Clases dobles</h2>
    <p class="muted small">${mix ? 'La mejor curva de cada tramo de dos clases, con un 10 % menos.' : `Se desbloquean al llegar a ${G.rankName('escudero')}.`}</p>
    ${mix ? `<div class="class-list">${Object.keys(G.MIXES).map(card).join('')}</div>` : ''}
    <div class="actions"><button class="btn" data-close>Cerrar</button></div>`,
    {
      onMount(sheet, close) {
        sheet.addEventListener('click', async (e) => {
          const spec = e.target.closest('[data-class]')?.dataset.class;
          if (!spec) return;
          try {
            const next = G.setClass(game, spec, Date.now());
            await close();
            commit({ ...ctx.state, game: next });
            guardianSheet(ctx.openSheet, 'classChosen', `${spec}:${G.weekStart(Date.now())}`, { name: G.classInfo(spec).name }, { cta: 'Acepto el juramento' });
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
    `<div class="rank-helm rank-helm-lg rive-slot" data-rive="yelmo" data-size="120"><img src="img/rank/yelmo-256.jpg" width="120" height="120" alt="Yelmo del Guardián"></div>
    <h2 class="epic">Rango</h2>
    <p class="muted small">Subir requiere un chequeo y nunca es automático. Bajar es libre: quedarte o bajar también es victoria.</p>
    <div class="class-list">${G.RANKS.map(
      (r, i) => `<button class="class-opt ${r.id === current ? 'sel' : ''}" data-rank="${r.id}" ${i < idx ? '' : 'disabled'}>
        <span class="ci">${['🕯️', '🗡️', '👑'][i]}</span><span class="cb"><b class="epic">${esc(r.name)}</b><small>Meta de ${r.goal} h · Poder ×${r.factor}</small></span></button>`,
    ).join('')}</div>
    <div class="actions"><button class="btn" data-close>Cerrar</button></div>`,
    {
      onMount(sheet, close) {
        sheet.addEventListener('click', async (e) => {
          const id = e.target.closest('[data-rank]')?.dataset.rank;
          if (!id) return;
          const r = G.rankInfo(id);
          await close();
          commit({ ...ctx.state, game: G.setRank(ctx.state.game, id), settings: { ...ctx.state.settings, protocolId: protocolForGoal(r.goal) } });
          toast(`Rango: ${r.name}. Meta de ${r.goal} h.`);
        });
      },
    },
  );
}

export function readyCheckSheet(ctx, offer) {
  const { openSheet, commit, toast } = ctx;
  openSheet(
    `<h2 class="epic">¿Listo para ${esc(offer.name)}?</h2>
    <p class="muted small">Marca solo lo que sea cierto. Si algo no se cumple, quedarte en tu rango también es victoria.</p>
    ${G.READY_CHECK.map((t, i) => `<label class="check"><input type="checkbox" data-rc="${i}"> ${esc(t)}</label>`).join('')}
    <div class="src">Fuente: informe general §6, criterios para escalar.</div>
    <div class="actions"><button class="cta start" id="rc-go">Subir a ${esc(offer.name)}</button><button class="btn" id="rc-stay">Me quedo en mi rango</button></div>`,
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
          toast(`Tu meta ahora es ${offer.goal} h.`);
          guardianSheet(ctx.openSheet, 'rankUp', offer.id, { name: offer.name }, { cta: 'Me levanto' });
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
    `<h2>Detente</h2>
    <div class="card alert"><h2>Detente ya si notas</h2><ul class="list">${li(safety.STOP_NOW)}</ul><p class="action">${esc(safety.STOP_NOW_ACTION)}</p></div>
    <div class="card alert"><h2>Urgencias</h2><ul class="list">${li(safety.EMERGENCY)}</ul><p class="action">${esc(safety.EMERGENCY_ACTION)}</p></div>
    <p class="muted">Retirada a tiempo. El Fuego del Campamento te espera. Las horas hechas cuentan igual.</p>
    <div class="actions"><button class="cta start" id="stop-end">Terminar el ayuno ahora</button><button class="btn" data-close>Estoy bien, seguir</button></div>`,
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
    return `<div class="live-strip out"><span>⚕️</span><div>Este ayuno ya está fuera del juego. ${esc(safety.MEDICAL_WARNING)}</div></div>`;
  }
  const res = G.resourceFor(d.classId, hours);
  const guard = hours >= G.CAP_HOURS;
  const w = d.week;
  return `<div class="live-strip">
    <span class="ls-icon">${cls.icon}</span>
    <div class="ls-main"><b id="ls-res">+${fmt(res)} ${esc(cls.resource)}</b>
      <div class="small muted" id="ls-sub">${guard ? 'Guardia completa. Desde aquí el juego ya no suma.' : `Contra ${esc(w.boss.name.split(',')[0])}: ${fmt(w.hp)} de vida`}</div></div>
    <span class="ls-boss">${w.won ? '🏆' : w.boss.icon}</span>
  </div>`;
}

export function updateLiveStrip(state, d, now = Date.now()) {
  const el = document.getElementById('ls-res');
  if (!el || !state.active) return;
  const hours = (now - state.active.start) / HOUR;
  if (hours >= G.EXCLUDED_FROM_HOURS) return;
  el.textContent = `+${fmt(G.resourceFor(d.classId, hours))} ${G.classInfo(d.classId).resource}`;
}

// Boss defeated by this fast, or null.
export function bossFelledBy(after, fastId) {
  const hit = after.history.flatMap((h) => h.hits.map((x) => ({ ...x, boss: h.boss }))).find((x) => x.fastId === fastId);
  return hit && hit.hpAfter <= 0 ? hit.boss : null;
}

// Battle result block for the end-of-fast celebration.
export function battleResult(before, after, fastId) {
  const s = after.scores.get(fastId);
  if (!s) {
    return `<div class="card" style="text-align:left"><h2>Fuera del juego</h2><p style="margin:0">Los ayunos de 48 h o más no cuentan en el juego. ${esc(safety.MEDICAL_WARNING)}</p></div>`;
  }
  const hit = after.history.flatMap((h) => h.hits.map((x) => ({ ...x, week: h }))).find((x) => x.fastId === fastId);
  if (!hit) {
    return `<div class="card battle"><div class="small muted">+${fmt(s.resource)} · +${s.xp} XP · +${fmt(s.power)} Poder</div><p class="small muted" style="margin:6px 0 0">El jefe de esa semana ya estaba vencido. Lo ganado suma a tu Poder.</p></div>`;
  }
  const from = hit.hpAfter + hit.damage;
  const won = hit.hpAfter <= 0;
  return `<div class="card battle ${won ? 'won' : ''}">
    <div class="battle-boss ${hit.week.boss.img ? 'has-portrait' : ''}"><span class="bb-icon ${won ? 'down' : 'hit'} ${hit.week.boss.img ? 'portrait' : ''}" data-rive="boss-${esc(hit.week.boss.id)}">${hit.week.boss.img ? `<img src="${esc(hit.week.boss.img)}" alt="">` : hit.week.boss.icon}</span><span class="dmg">−${fmt(hit.damage)}</span></div>
    <div class="epic" style="font-size:17px;margin:4px 0 8px">${esc(hit.week.boss.name)}</div>
    ${hpBar(hit.hpAfter, hit.week.maxHp, { from })}
    <div class="small muted" style="margin-top:8px">+${s.xp} XP · +${fmt(s.power)} Poder${s.habitMult ? ` · hábitos +${Math.round(s.habitMult * 100)} %` : ''}${s.blessed ? ' · Bendición +5 %' : ''}${hit.weakness ? ` · ${esc(WEAKNESSES[hit.weakness].name)} +10 %` : ''}</div>
    ${won ? `<div class="loot-drop">🏆 ¡Jefe vencido! Restos: <b>${esc(hit.week.loot.restos)}</b> · ${esc(hit.week.loot.item)}</div><button class="btn block" id="share-boss">📤 Compartir victoria</button>` : ''}
    ${after.level.level > before.level.level ? `<div class="loot-drop">⭐ ¡Nivel ${after.level.level}!</div>` : ''}
  </div>`;
}

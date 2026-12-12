// Mesa: water, meal ideas and the optional calorie log. Design: Fasting/calorias-y-comidas.md.
//
// Rules this screen keeps:
// - Numbers (kcal, protein) show only while the user has calorie counting on.
// - No "left to eat", no colour or message for going over a target, no rating of foods.
// - Nothing here touches the game or the social layer.
// - While fasting the card shows water only.

import * as food from '../core/food.js';
import { FOODS } from '../content/foods.js';
import { EVIDENCE, IDEAS, IDEA_TAGS, NO_COUNT_FOR, UNITS } from '../content/food.js';
import { LABELS, LABEL_NAMES } from '../core/phases.js';
import { dayKey, formatClock } from '../core/time.js';
import { t, locale } from '../i18n/index.js';
import { sciMark } from './science.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat(locale());
const nf1 = new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 });
const tag = (label) => `<span class="tag ${label.split(' ')[0]}" title="${esc(LABELS[label] ?? '')}">${esc(LABEL_NAMES[label] ?? label)}</span>`;

// A backed statement: label, text and the science mark (opens the citation, the place in the
// article and the link to the official paper).
export function fact(key) {
  const e = EVIDENCE[key];
  return `<div class="fact">${tag(e.label)}${esc(e.text)}${sciMark(e)}</div>`;
}

const FRACTIONS = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
function qty(n) {
  const whole = Math.floor(n);
  const frac = FRACTIONS[Math.round((n - whole) * 100) / 100];
  if (frac) return `${whole || ''}${frac}`;
  return nf1.format(n);
}

// "2 piezas", "½ taza", "120 g".
export function portionText(item, portions = 1) {
  const p = item.portion;
  if (p.unit === 'g') return t`${nf1.format(food.portionGrams(item, portions))} g`;
  const n = p.n * portions;
  return `${qty(n)} ${UNITS[p.unit][n <= 1 ? 0 : 1]}`;
}

const kcalText = (n) => t`${nf.format(n)} kcal`;
const proteinText = (n) => t`${nf1.format(n)} g de proteína`;
const numbers = (x) => `${kcalText(x.kcal)} · ${proteinText(x.protein)}`;

const glassesText = (n) => (n === 1 ? t('1 vaso') : t`${n} vasos`);

// ---------- card on the Ayuno tab ----------

export function mesaCard(state, { fasting, now = Date.now() }) {
  const key = dayKey(now);
  const glasses = food.waterFor(state, key);
  const water = `<div class="mesa-water">
      <span class="mesa-k"><span aria-hidden="true">💧 </span>${t`Agua hoy`}</span>
      <b class="mesa-n" id="water-n" aria-live="polite">${glassesText(glasses)}</b>
      <button class="icon-btn" id="water-minus" aria-label="${t`Quitar un vaso`}" ${glasses ? '' : 'disabled'}>−</button>
      <button class="btn small-btn" id="water-plus" aria-label="${t`Añadir un vaso de agua`}">${t`＋ vaso`}</button>
    </div>`;
  if (fasting) return `<div class="card mesa" id="mesa">${water}</div>`;

  let log = '';
  if (food.isCounting(state)) {
    const today = food.entriesForDay(state, key);
    const sum = food.totals(today);
    const target = state.food.kcalTarget;
    log = `<div class="mesa-totals">
        <div><b class="big-num">${nf.format(sum.kcal)}</b><span class="muted"> ${target ? t`de ${nf.format(target)} kcal` : t('kcal')}</span></div>
        <div><b class="big-num">${nf1.format(sum.protein)}</b><span class="muted"> ${t`g de proteína`}</span></div>
      </div>
      <div class="row"><button class="btn primary" style="flex:1" id="food-add">${t`＋ Añadir comida`}</button>
      ${today.length ? `<button class="btn" id="food-day">${t`Hoy (${today.length})`}</button>` : ''}</div>`;
  }
  return `<h2 class="section-title">${t`Mesa`}</h2>
    <div class="card mesa" id="mesa">${water}${log}
      <button class="btn block" id="ideas-btn">${t`Ideas para abrir el ayuno`}</button>
    </div>`;
}

// ---------- settings block on the Perfil tab ----------

export function settingsCard(state) {
  const block = food.countingBlock(state.profile);
  if (block === 'no-profile') return '';
  const head = `<h2 class="section-title">${t`Comida`}</h2>`;
  if (block === 'health') {
    return `${head}<div class="card"><p class="muted small" style="margin:0">${t`Según tus respuestas, contar calorías no está disponible. Las ideas de comida siguen en la pestaña Ayuno.`}</p></div>`;
  }
  const on = food.isCounting(state);
  const target = state.food.kcalTarget;
  return `${head}<div class="card">
      <button class="btn block" style="margin-top:0" id="count-toggle" aria-pressed="${on}">${on ? t('Contar calorías: encendido') : t('Contar calorías: apagado')}</button>
      ${
        on
          ? `<form id="target-form"><label class="field" for="target-input">${t`Meta diaria en kcal (opcional): la que te dio tu médico o nutriólogo`}</label>
        <div class="row"><input class="input" id="target-input" type="text" inputmode="numeric" autocomplete="off" value="${target ?? ''}" placeholder="${t`Sin meta`}">
        <button class="btn" type="submit">${t`Guardar`}</button></div></form>
        <p class="muted small" style="margin:8px 2px 0">${t`La app no calcula cuánto debes comer.`}</p>
        ${food.targetNeedsNote(target) ? fact('kcalRange') : ''}`
          : ''
      }
    </div>`;
}

// ---------- sheets ----------

// Shown once, the first time counting is turned on.
function introSheet(ctx) {
  ctx.openSheet(
    `<h2>${t`Antes de contar`}</h2>
    <p>${t`Contar calorías es opcional. El ayuno funciona igual sin contarlas.`}</p>
    ${fact('noCount')}
    <p style="margin-bottom:6px"><b>${t`No cuentes calorías si tienes:`}</b></p>
    <ul class="list">${NO_COUNT_FOR.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    ${fact('trackers')}
    <div class="actions"><button class="btn primary" id="count-go">${t`Contar calorías`}</button><button class="btn" data-close>${t`No contar`}</button></div>`,
    {
      onMount(sheet, close) {
        sheet.querySelector('#count-go').addEventListener('click', async () => {
          await close();
          turnOn(ctx);
        });
      },
    },
  );
}

function turnOn(ctx) {
  try {
    ctx.commit(food.setCounting(ctx.get(), true));
    ctx.toast(t('Contador encendido. Está en la pestaña Ayuno.'));
  } catch (err) {
    ctx.toast(err.message);
  }
}

function ideaHtml(idea, counting) {
  const lines = food.ideaLines(idea, FOODS);
  const sum = food.totals(lines);
  const tags = idea.tags.map((k) => `<span class="chip mini">${esc(IDEA_TAGS[k])}</span>`).join('');
  return `<details class="fold idea" data-tags="${idea.tags.join(' ')}">
      <summary><span><span class="fold-title">${esc(idea.name)}</span>${counting ? `<span class="muted small">${numbers(sum)}</span>` : ''}</span></summary>
      ${tags ? `<div class="idea-tags">${tags}</div>` : ''}
      <ul class="idea-lines">${lines
        .map((l) => `<li><span>${esc(l.item.name)}</span><span class="muted">${esc(portionText(l.item, l.portions))}${counting ? ` · ${kcalText(l.kcal)}` : ''}</span></li>`)
        .join('')}</ul>
      ${counting ? `<button class="btn block" data-idea="${idea.id}">${t`Añadir a hoy`}</button>` : ''}
    </details>`;
}

export function ideasSheet(ctx) {
  const counting = food.isCounting(ctx.get());
  const filters = [['', t('Todas')], ...Object.entries(IDEA_TAGS)];
  ctx.openSheet(
    `<h2>${t`Ideas para abrir el ayuno`}</h2>
    <p class="muted small" style="margin-top:0">${t`Ejemplos con proteína, verdura y carbohidrato. Ajusta las porciones a tu hambre.`}</p>
    <div class="idea-filters" role="group" aria-label="${t`Filtrar ideas`}">${filters
      .map(([k, name], i) => `<button class="chip ${i === 0 ? 'sel' : ''}" data-filter="${k}" aria-pressed="${i === 0}">${esc(name)}</button>`)
      .join('')}</div>
    <div id="idea-list">${IDEAS.map((i) => ideaHtml(i, counting)).join('')}</div>
    <details class="fold card" style="margin-top:14px"><summary>${t`Proteína y verdura primero`}</summary>${fact('foodOrder')}</details>
    <div class="src">${t`Calorías y proteína: tabla de alimentos del USDA (SR28).`}</div>
    <div class="actions"><button class="btn" data-close>${t`Cerrar`}</button></div>`,
    {
      onMount(sheet, close) {
        sheet.querySelectorAll('[data-filter]').forEach((b) =>
          b.addEventListener('click', () => {
            sheet.querySelectorAll('[data-filter]').forEach((x) => {
              x.classList.toggle('sel', x === b);
              x.setAttribute('aria-pressed', String(x === b));
            });
            sheet.querySelectorAll('.idea').forEach((d) => {
              d.hidden = !!b.dataset.filter && !d.dataset.tags.split(' ').includes(b.dataset.filter);
            });
          }),
        );
        sheet.querySelectorAll('[data-idea]').forEach((b) =>
          b.addEventListener('click', async () => {
            const idea = IDEAS.find((i) => i.id === b.dataset.idea);
            const entries = food.ideaLines(idea, FOODS).map((l) => ({ name: l.item.name, kcal: l.kcal, protein: l.protein, grams: l.grams, foodId: l.item.id }));
            await close();
            ctx.commit(food.addEntries(ctx.get(), entries));
            ctx.toast(t('Añadido a hoy.'));
          }),
        );
      },
    },
  );
}

const resultRow = (attr, id, name, sub) =>
  `<button class="food-row" ${attr}="${esc(id)}"><span class="food-name">${esc(name)}</span><span class="muted small">${sub}</span></button>`;

function addSheet(ctx) {
  const state = ctx.get();
  const recent = food.recents(state);
  const mine = state.food.custom;
  const home = `${
    mine.length
      ? `<h3 class="mini-title">${t`Mis alimentos`}</h3>${mine.map((c) => resultRow('data-custom', c.id, c.name, `${c.portion ? `${esc(c.portion)} · ` : ''}${numbers(c)}`)).join('')}`
      : ''
  }${recent.length ? `<h3 class="mini-title">${t`Recientes`}</h3>${recent.map((e) => resultRow('data-recent', e.id, e.name, numbers(e))).join('')}` : ''}`;
  ctx.openSheet(
    `<h2>${t`Añadir comida`}</h2>
    <form id="food-search" class="row"><input class="input" id="food-q" type="search" autocomplete="off" placeholder="${t`Buscar alimento`}" aria-label="${t`Buscar alimento`}"></form>
    <div id="food-results" aria-live="polite">${home || `<p class="empty">${t`Busca un alimento o crea el tuyo con los datos de la etiqueta.`}</p>`}</div>
    <div class="src">${t`Valores por 100 g: tabla de alimentos del USDA (SR28).`}</div>
    <div class="actions"><button class="btn" id="custom-new">${t`＋ Mi alimento (de la etiqueta)`}</button><button class="btn" data-close>${t`Cerrar`}</button></div>`,
    {
      onMount(sheet, close) {
        const box = sheet.querySelector('#food-results');
        const input = sheet.querySelector('#food-q');
        const show = () => {
          const q = input.value.trim();
          if (!q) {
            box.innerHTML = home || `<p class="empty">${t`Busca un alimento o crea el tuyo con los datos de la etiqueta.`}</p>`;
            return;
          }
          const found = food.searchFoods(FOODS, q);
          box.innerHTML = found.length
            ? found.map((f) => resultRow('data-food', f.id, f.name, `${esc(portionText(f))} · ${numbers(food.nutrientsFor(f, f.portion.g))}`)).join('')
            : `<p class="empty">${t`No está en la tabla. Créalo con «Mi alimento».`}</p>`;
        };
        input.addEventListener('input', show);
        sheet.querySelector('#food-search').addEventListener('submit', (e) => e.preventDefault());
        box.addEventListener('click', async (e) => {
          const row = e.target.closest('.food-row');
          if (!row) return;
          await close();
          if (row.dataset.food) return portionSheet(ctx, FOODS.find((f) => f.id === row.dataset.food));
          const now = ctx.get();
          const src = row.dataset.custom ? now.food.custom.find((c) => c.id === row.dataset.custom) : now.food.entries.find((x) => x.id === row.dataset.recent);
          if (!src) return undefined;
          ctx.commit(food.addEntry(now, { name: src.name, kcal: src.kcal, protein: src.protein, grams: src.grams ?? null, foodId: src.foodId ?? null }));
          return ctx.toast(t('Añadido a hoy.'));
        });
        sheet.querySelector('#custom-new').addEventListener('click', async () => {
          await close();
          customSheet(ctx);
        });
      },
    },
  );
}

function portionSheet(ctx, item) {
  const byGram = item.portion.unit === 'g';
  ctx.openSheet(
    `<h2>${esc(item.name)}</h2>
    <p class="muted small" style="margin-top:0">${t`Por 100 g: ${numbers(item)}`}</p>
    <form id="portion-form">
      ${
        byGram
          ? ''
          : `<div class="seg" role="group" aria-label="${t`Unidad`}">
        <button type="button" class="chip sel" data-unit="portion" aria-pressed="true">${esc(portionText(item))} (${t`${nf1.format(item.portion.g)} g`})</button>
        <button type="button" class="chip" data-unit="g" aria-pressed="false">${t`Gramos`}</button></div>`
      }
      <label class="field" for="amount" id="amount-label">${byGram ? t('Gramos') : t('Cuántas porciones')}</label>
      <input class="input" style="width:100%" id="amount" type="text" inputmode="decimal" autocomplete="off" value="${byGram ? item.portion.g : 1}">
      <p class="portion-sum" id="portion-sum" aria-live="polite"></p>
      <div class="actions"><button class="btn primary" type="submit">${t`Añadir a hoy`}</button><button type="button" class="btn" data-close>${t`Cancelar`}</button></div>
    </form>`,
    {
      onMount(sheet, close) {
        let unit = byGram ? 'g' : 'portion';
        const input = sheet.querySelector('#amount');
        const out = sheet.querySelector('#portion-sum');
        const grams = () => {
          const n = Number(String(input.value).replace(',', '.'));
          if (!(n > 0)) return 0;
          return unit === 'g' ? n : food.portionGrams(item, n);
        };
        const update = () => {
          const g = grams();
          out.textContent = g > 0 && g <= 5000 ? `${t`${nf1.format(g)} g`} · ${numbers(food.nutrientsFor(item, g))}` : '';
        };
        sheet.querySelectorAll('[data-unit]').forEach((b) =>
          b.addEventListener('click', () => {
            unit = b.dataset.unit;
            sheet.querySelectorAll('[data-unit]').forEach((x) => {
              x.classList.toggle('sel', x === b);
              x.setAttribute('aria-pressed', String(x === b));
            });
            sheet.querySelector('#amount-label').textContent = unit === 'g' ? t('Gramos') : t('Cuántas porciones');
            input.value = unit === 'g' ? item.portion.g : 1;
            update();
          }),
        );
        input.addEventListener('input', update);
        update();
        sheet.querySelector('#portion-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const g = grams();
          if (!(g > 0) || g > 5000) return ctx.toast(t('Escribe una cantidad.'));
          await close();
          ctx.commit(food.addEntry(ctx.get(), { name: item.name, ...food.nutrientsFor(item, g), grams: g, foodId: item.id }));
          return ctx.toast(t('Añadido a hoy.'));
        });
      },
    },
  );
}

function customSheet(ctx) {
  ctx.openSheet(
    `<h2>${t`Mi alimento`}</h2>
    <p class="muted small" style="margin-top:0">${t`Copia los datos de la etiqueta, por porción.`}</p>
    <form id="custom-form">
      <label class="field" for="c-name">${t`Nombre`}</label><input class="input" style="width:100%" id="c-name" type="text" maxlength="80" autocomplete="off">
      <label class="field" for="c-portion">${t`Porción (opcional), por ejemplo «1 barra»`}</label><input class="input" style="width:100%" id="c-portion" type="text" maxlength="30" autocomplete="off">
      <label class="field" for="c-kcal">${t`Calorías (kcal)`}</label><input class="input" style="width:100%" id="c-kcal" type="text" inputmode="decimal" autocomplete="off">
      <label class="field" for="c-protein">${t`Proteína (g)`}</label><input class="input" style="width:100%" id="c-protein" type="text" inputmode="decimal" autocomplete="off">
      <div class="actions"><button class="btn primary" type="submit">${t`Guardar y añadir a hoy`}</button><button type="button" class="btn" data-close>${t`Cancelar`}</button></div>
    </form>`,
    {
      onMount(sheet, close) {
        sheet.querySelector('#custom-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const val = (id) => sheet.querySelector(id).value;
          const num = (id) => (val(id).trim() ? Number(val(id).replace(',', '.')) : NaN);
          try {
            const protein = val('#c-protein').trim() ? num('#c-protein') : 0;
            const { state, item } = food.addCustom(ctx.get(), { name: val('#c-name'), portion: val('#c-portion'), kcal: num('#c-kcal'), protein });
            const next = food.addEntry(state, { name: item.name, kcal: item.kcal, protein: item.protein });
            await close();
            ctx.commit(next);
            ctx.toast(t('Guardado y añadido a hoy.'));
          } catch (err) {
            ctx.toast(err.message);
          }
        });
      },
    },
  );
}

function dayHtml(state, key) {
  const list = food.meals(food.entriesForDay(state, key));
  if (!list.length) return `<p class="empty">${t`Aún no hay nada registrado hoy.`}</p>`;
  return list
    .map(
      (m, i) => `<div class="meal"><div class="meal-head"><b>${t`Comida ${i + 1}`}</b><span class="muted small">${esc(formatClock(m.at))} · ${numbers(m)}</span></div>
      ${m.entries
        .map(
          (e) => `<div class="hist"><div class="main"><b>${esc(e.name)}</b><div class="when">${e.grams ? `${t`${nf1.format(e.grams)} g`} · ` : ''}${numbers(e)}</div></div>
        <button class="icon-btn" data-del-entry="${esc(e.id)}" aria-label="${t`Borrar ${esc(e.name)}`}">✕</button></div>`,
        )
        .join('')}</div>`,
    )
    .join('');
}

function daySheet(ctx) {
  const key = dayKey(Date.now());
  ctx.openSheet(
    `<h2>${t`Hoy`}</h2><div id="day-list">${dayHtml(ctx.get(), key)}</div>
    <details class="fold card" style="margin-top:14px"><summary>${t`Proteína por comida`}</summary>${fact('proteinMeal')}</details>
    <div class="actions"><button class="btn" data-close>${t`Cerrar`}</button></div>`,
    {
      onMount(sheet) {
        const box = sheet.querySelector('#day-list');
        box.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-del-entry]');
          if (!btn) return;
          if (!btn.dataset.armed) {
            btn.dataset.armed = '1';
            btn.classList.add('armed');
            btn.textContent = t('Borrar');
            return;
          }
          ctx.commit(food.deleteEntry(ctx.get(), btn.dataset.delEntry));
          box.innerHTML = dayHtml(ctx.get(), key);
        });
      },
    },
  );
}

// ---------- wiring ----------

// ctx: { get() -> state, commit(next), openSheet(html, opts), toast(msg) }
export function bind(root, ctx) {
  const $ = (sel) => root.querySelector(sel);
  const key = () => dayKey(Date.now());
  // Water taps update in place: no full re-render for a counter.
  const water = (delta) => {
    ctx.commit(food.addWater(ctx.get(), key(), delta), { rerender: false });
    const n = food.waterFor(ctx.get(), key());
    $('#water-n').textContent = glassesText(n);
    $('#water-minus').disabled = n === 0;
  };
  $('#water-plus')?.addEventListener('click', () => water(1));
  $('#water-minus')?.addEventListener('click', () => water(-1));
  $('#ideas-btn')?.addEventListener('click', () => ideasSheet(ctx));
  $('#food-add')?.addEventListener('click', () => addSheet(ctx));
  $('#food-day')?.addEventListener('click', () => daySheet(ctx));
  $('#count-toggle')?.addEventListener('click', () => {
    const state = ctx.get();
    if (food.isCounting(state)) {
      ctx.commit(food.setCounting(state, false));
      return ctx.toast(t('Contador apagado. Tu registro se conserva.'));
    }
    return state.food.introSeenAt ? turnOn(ctx) : introSheet(ctx);
  });
  $('#target-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      ctx.commit(food.setKcalTarget(ctx.get(), $('#target-input').value));
      ctx.toast(ctx.get().food.kcalTarget ? t('Meta guardada.') : t('Sin meta.'));
    } catch (err) {
      ctx.toast(err.message);
    }
  });
}

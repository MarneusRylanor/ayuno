// Share-card renderer (canvas → PNG) and the share sheet.
import { APP_NAME, INVITE_URL, CAPTIONS, FORMATS, availableCards, isSafeCardText } from '../core/cards.js';
import { t } from '../i18n/index.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SERIF = /* i18n-ignore */ '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
const SANS = /* i18n-ignore */ '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function seeded(seed) {
  let s = 0;
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export function renderCard(card, format = 'story', caption = '') {
  const { w, h } = FORMATS[format];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const story = format === 'story';

  // Background: night sky with the card accent glowing from the center.
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#141832');
  bg.addColorStop(1, '#07080f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const cy = story ? h * 0.4 : h * 0.4;
  const glow = ctx.createRadialGradient(w / 2, cy, 10, w / 2, cy, w * 0.75);
  glow.addColorStop(0, `${card.accent}66`);
  glow.addColorStop(0.45, `${card.accent}18`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  const rnd = seeded(card.id);
  for (let i = 0; i < 90; i += 1) {
    ctx.globalAlpha = 0.15 + rnd() * 0.5;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, rnd() * 2.4 + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Frame.
  ctx.strokeStyle = `${card.accent}88`;
  ctx.lineWidth = 3;
  const m = 44;
  ctx.beginPath();
  ctx.roundRect(m, m, w - 2 * m, h - 2 * m, 48);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Kicker.
  ctx.fillStyle = card.accent;
  ctx.font = `700 ${story ? 40 : 34}px ${SANS}`;
  ctx.letterSpacing = '6px';
  ctx.fillText(card.kicker.toUpperCase(), w / 2, story ? 250 : 140);
  ctx.letterSpacing = '0px';

  // Icon(s).
  const iconSize = story ? 300 : 220;
  ctx.font = `${iconSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.shadowColor = card.accent;
  ctx.shadowBlur = 60;
  if (card.hero) {
    ctx.fillText(card.hero, w / 2 - iconSize * 0.55, cy);
    ctx.save();
    if (card.kind === 'boss') {
      ctx.translate(w / 2 + iconSize * 0.6, cy + iconSize * 0.2);
      ctx.rotate(-0.9);
      ctx.globalAlpha = 0.75;
      ctx.fillText(card.icon, 0, 0);
    } else ctx.fillText(card.icon, w / 2 + iconSize * 0.55, cy);
    ctx.restore();
  } else ctx.fillText(card.icon, w / 2, cy);
  ctx.shadowBlur = 0;

  // Title and subtitle.
  let y = cy + iconSize * 0.5 + (story ? 160 : 110);
  ctx.fillStyle = '#F5F7FF';
  ctx.font = `700 ${story ? 84 : 66}px ${SERIF}`;
  for (const line of wrap(ctx, card.title, w - 200)) {
    ctx.fillText(line, w / 2, y);
    y += story ? 96 : 76;
  }
  ctx.fillStyle = '#A9B0C7';
  ctx.font = `500 ${story ? 40 : 34}px ${SANS}`;
  for (const line of wrap(ctx, card.subtitle, w - 220)) {
    y += 8;
    ctx.fillText(line, w / 2, y);
    y += story ? 50 : 42;
  }

  // Caption (chosen or written by the person).
  if (caption) {
    y += story ? 70 : 30;
    ctx.fillStyle = '#F5F7FF';
    ctx.font = `italic 500 ${story ? 48 : 38}px ${SERIF}`;
    for (const line of wrap(ctx, `“${caption}”`, w - 240).slice(0, 3)) {
      ctx.fillText(line, w / 2, y);
      y += story ? 60 : 48;
    }
  }

  // Footer: app name + invite link.
  ctx.fillStyle = card.accent;
  ctx.font = `700 ${story ? 38 : 32}px ${SERIF}`;
  ctx.fillText(APP_NAME, w / 2, h - (story ? 190 : 130));
  ctx.fillStyle = '#A9B0C7';
  ctx.font = `500 ${story ? 32 : 28}px ${SANS}`;
  ctx.fillText(t`Únete: ${INVITE_URL}`, w / 2, h - (story ? 135 : 85));
  return c;
}

async function shareCanvas(canvas, name, toast) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  const file = new File([blob], `${name}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: t`Únete a la guardia: https://${INVITE_URL}/` });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast?.(t('Imagen guardada.'));
}

export function shareSheet(ctx, derived, { kind = null } = {}) {
  const cards = availableCards(ctx.state, derived);
  if (!cards.length) return ctx.toast(t('Aún no hay nada que compartir.'));
  let card = cards.find((c) => c.kind === kind) ?? cards[0];
  let format = 'story';
  let caption = CAPTIONS[0];
  ctx.openSheet(
    `<h2 class="epic">${t`Compartir`}</h2>
    <div class="share-kinds">${cards.map((c) => `<button class="chip ${c.id === card.id ? 'sel' : ''}" data-card="${esc(c.id)}">${c.icon} ${esc(c.kicker)}</button>`).join('')}</div>
    <div class="share-preview"><img id="sh-img" alt="${t`Vista previa de la tarjeta`}"></div>
    <div class="row" style="margin:10px 0">${Object.entries(FORMATS).map(([k, f]) => `<button class="btn ${k === format ? 'primary' : ''}" style="flex:1" data-format="${k}">${esc(f.label)}</button>`).join('')}</div>
    <label class="field" for="sh-cap">${t`Frase`}</label>
    <select class="input" id="sh-cap" style="width:100%">${CAPTIONS.map((t) => `<option>${esc(t)}</option>`).join('')}<option value="">${t`Sin frase`}</option><option value="__own">${t`Escribir la mía…`}</option></select>
    <input class="input" id="sh-own" maxlength="80" placeholder="${t`Tu frase (sin peso ni horas)`}" style="width:100%;margin-top:8px;display:none">
    <p class="muted small">${t`Las tarjetas nunca muestran tu peso ni ayunos de más de 16 h.`}</p>
    <div class="actions"><button class="cta start" id="sh-go">${t`Compartir`}</button><button class="btn" data-close>${t`Cerrar`}</button></div>`,
    {
      onMount(sheet) {
        const img = sheet.querySelector('#sh-img');
        const sel = sheet.querySelector('#sh-cap');
        const own = sheet.querySelector('#sh-own');
        let canvas;
        const draw = () => {
          canvas = renderCard(card, format, caption);
          img.src = canvas.toDataURL('image/png');
          img.style.aspectRatio = `${FORMATS[format].w} / ${FORMATS[format].h}`;
        };
        sheet.addEventListener('click', (e) => {
          const cid = e.target.closest('[data-card]')?.dataset.card;
          const fmt = e.target.closest('[data-format]')?.dataset.format;
          if (cid) {
            card = cards.find((c) => c.id === cid);
            sheet.querySelectorAll('[data-card]').forEach((b) => b.classList.toggle('sel', b.dataset.card === cid));
            draw();
          }
          if (fmt) {
            format = fmt;
            sheet.querySelectorAll('[data-format]').forEach((b) => b.classList.toggle('primary', b.dataset.format === fmt));
            draw();
          }
        });
        sel.addEventListener('change', () => {
          own.style.display = sel.value === '__own' ? 'block' : 'none';
          caption = sel.value === '__own' ? own.value : sel.value;
          draw();
        });
        own.addEventListener('input', () => {
          caption = own.value;
          draw();
        });
        sheet.querySelector('#sh-go').addEventListener('click', () => {
          if (!isSafeCardText(caption)) return ctx.toast(t('La frase no puede incluir peso, medidas, ayunos de más de 16 h ni temas de salud.'));
          shareCanvas(canvas, `ayuno-${card.kind}`, ctx.toast);
        });
        draw();
      },
    },
  );
}

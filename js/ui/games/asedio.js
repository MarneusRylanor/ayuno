// «Asedio de la Niebla»: weekend game in two phases (Fasting/mundo-fantasia-ayuno.md §10.2).
// Phase 1: tap mist fragments to gather rune stones. Phase 2: place towers of your class and hold 5 waves.
// Losing costs nothing. Only cosmetics.
import { ASEDIO, starsFor } from '../../core/minigames.js';
import { t } from '../../i18n/index.js';

const COLS = 7;
const ROWS = 11;
const PATH = [
  [3, 0], [3, 1], [3, 2], [2, 2], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [5, 5], [5, 6],
  [4, 6], [3, 6], [2, 6], [1, 6], [1, 7], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [5, 9], [5, 10],
];
const PATH_SET = new Set(PATH.map(([c, r]) => `${c},${r}`));

const TOWERS = {
  brasas: { icon: '🔥', name: t('Torre de fuego'), range: 2.2, dmg: 6, rate: 0.8, splash: 0.9, color: '#FF8A5C' },
  alba: { icon: '🏰', name: t('Balista'), range: 3, dmg: 14, rate: 1.4, color: '#FFB547' },
  oraculo: { icon: '🌳', name: t('Árbol sanador'), range: 2.1, dmg: 2.5, rate: 0.5, slow: 0.5, color: '#3DDC97' },
  cazador: { icon: '🏹', name: t('Arqueros'), range: 2.6, dmg: 4, rate: 0.4, color: '#2EC5E8' },
};
const CAMP_MAX = 10;
const GATHER_SECONDS = 20;

export function playAsedio({ classParts = ['brasas'], freeTowers = 0, onStop, onFinish }) {
  const types = classParts.map((p) => TOWERS[p] ?? TOWERS.brasas);
  let typeIdx = 0;
  const root = document.createElement('div');
  root.className = 'game-screen';
  root.innerHTML = `
    <canvas class="game-canvas"></canvas>
    <div class="game-hud">
      <div class="game-pill" id="as-a">🪨 0</div><div class="game-pill" id="as-b">🔥 ${CAMP_MAX}</div><div class="game-pill" id="as-c"></div>
      <button class="game-pill stop-chip" id="as-stop" style="margin-left:auto">✋</button>
    </div>
    <div class="game-bottom" id="as-bottom"></div>
    <div class="game-intro" id="as-intro">
      <div class="epic" style="font-size:28px">${t`Asedio de la Niebla`}</div>
      <p>${t`1. Toca los fragmentos de niebla para juntar piedras de runa (20 s).<br>2. Coloca torres junto al camino y resiste 5 oleadas.`}</p>
      <p class="small">${freeTowers ? t`Tus horas de la semana te regalan ${freeTowers} ${freeTowers === 1 ? t('torre') : t('torres')}.` : t('Ayuna esta semana para empezar con torres gratis.')}</p>
      <button class="cta start" id="as-go">${t`A las murallas`}</button>
    </div>`;
  document.body.appendChild(root);
  document.body.classList.add('no-scroll');
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W;
  let H;
  let cell;
  let ox;
  let oy;
  const resize = () => {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = Math.min((W - 24) / COLS, (H - 200) / ROWS);
    ox = (W - cell * COLS) / 2;
    oy = 80 + (H - 200 - cell * ROWS) / 2;
  };
  resize();
  window.addEventListener('resize', resize);
  const cx = (c) => ox + (c + 0.5) * cell;
  const cy = (r) => oy + (r + 0.5) * cell;

  let phase = 'intro';
  let stones = 0;
  let credits = freeTowers;
  let camp = CAMP_MAX;
  let wave = 0;
  let towers = [];
  let enemies = [];
  let shots = [];
  let frags = [];
  let toSpawn = 0;
  let spawnT = 0;
  let gatherLeft = GATHER_SECONDS;
  let last = 0;
  let raf = 0;
  let done = false;

  const hud = () => {
    root.querySelector('#as-a').textContent = `🪨 ${stones}${credits ? ` · 🎁 ${credits}` : ''}`;
    root.querySelector('#as-b').textContent = `🔥 ${camp}`;
    root.querySelector('#as-c').textContent = phase === 'gather' ? `⏳ ${Math.ceil(gatherLeft)}` : phase === 'intro' ? '' : t`Oleada ${Math.max(wave, 1)}/${ASEDIO.waves}`;
  };
  const bottom = () => {
    const b = root.querySelector('#as-bottom');
    if (phase === 'build' || phase === 'waves') {
      b.innerHTML = `${types.length > 1 ? types.map((t, i) => `<button class="game-pill ${i === typeIdx ? 'sel' : ''}" data-t="${i}">${t.icon} ${t.name}</button>`).join('') : `<span class="game-pill">${types[0].icon} ${types[0].name} · ${ASEDIO.towerCost} 🪨</span>`}
        ${phase === 'build' ? `<button class="cta start" id="as-wave" style="height:48px;margin-top:8px">${t`Empezar oleada`}</button>` : ''}`;
      b.querySelectorAll('[data-t]').forEach((x) => x.addEventListener('click', () => { typeIdx = Number(x.dataset.t); bottom(); }));
      b.querySelector('#as-wave')?.addEventListener('click', startWave);
    } else b.innerHTML = '';
  };

  function startWave() {
    wave += 1;
    toSpawn = 6 + wave * 2;
    spawnT = 0;
    phase = 'waves';
    bottom();
  }

  canvas.addEventListener('pointerdown', (e) => {
    const x = e.clientX;
    const y = e.clientY;
    if (phase === 'gather') {
      for (const f of frags) {
        if (!f.taken && Math.hypot(f.x - x, f.y - y) < f.r + 18) {
          f.taken = 0.3;
          stones += f.value;
        }
      }
      return;
    }
    if (phase !== 'build' && phase !== 'waves') return;
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS || PATH_SET.has(`${c},${r}`) || towers.some((t) => t.c === c && t.r === r)) return;
    if (credits > 0) credits -= 1;
    else if (stones >= ASEDIO.towerCost) stones -= ASEDIO.towerCost;
    else return;
    towers.push({ c, r, t: types[typeIdx], cd: 0 });
    hud();
  });

  const pathPos = (d) => {
    const i = Math.min(PATH.length - 1, Math.floor(d));
    const j = Math.min(PATH.length - 1, i + 1);
    const k = d - i;
    return [cx(PATH[i][0] + (PATH[j][0] - PATH[i][0]) * k), cy(PATH[i][1] + (PATH[j][1] - PATH[i][1]) * k)];
  };

  function update(dt) {
    if (phase === 'gather') {
      gatherLeft -= dt;
      if (Math.random() < dt * 3.2) {
        const big = Math.random() < 0.2;
        frags.push({ x: 30 + Math.random() * (W - 60), y: 110 + Math.random() * (H - 260), r: big ? 26 : 16, value: big ? 3 : 1, life: 2.2, ph: Math.random() * 6 });
      }
      for (const f of frags) {
        f.life -= dt;
        f.ph += dt * 3;
        if (f.taken) f.taken -= dt;
      }
      frags = frags.filter((f) => f.life > 0 && (f.taken === undefined || f.taken > 0));
      if (gatherLeft <= 0) {
        phase = 'build';
        frags = [];
        bottom();
      }
      return;
    }
    if (phase !== 'waves') return;
    spawnT -= dt;
    if (toSpawn > 0 && spawnT <= 0) {
      const hp = 10 + wave * 7;
      enemies.push({ d: 0, hp, max: hp, speed: 1.0 + wave * 0.12, slow: 0 });
      toSpawn -= 1;
      spawnT = 0.85;
    }
    for (const e of enemies) {
      e.slow = Math.max(0, e.slow - dt);
      e.d += dt * e.speed * (e.slow > 0 ? 0.5 : 1);
      [e.x, e.y] = pathPos(e.d);
    }
    for (const e of enemies.filter((x) => x.d >= PATH.length - 1)) {
      e.hp = 0;
      e.leaked = true;
      camp = Math.max(0, camp - 1);
    }
    for (const t of towers) {
      t.cd -= dt;
      if (t.cd > 0) continue;
      const tx = cx(t.c);
      const ty = cy(t.r);
      const target = enemies.filter((e) => e.hp > 0 && Math.hypot(e.x - tx, e.y - ty) <= t.t.range * cell).sort((a, b) => b.d - a.d)[0];
      if (!target) continue;
      t.cd = t.t.rate;
      shots.push({ x1: tx, y1: ty, x2: target.x, y2: target.y, color: t.t.color, life: 0.15 });
      if (t.t.splash) {
        for (const e of enemies) if (Math.hypot(e.x - target.x, e.y - target.y) <= t.t.splash * cell) e.hp -= t.t.dmg;
      } else target.hp -= t.t.dmg;
      if (t.t.slow) target.slow = 1.2;
    }
    for (const e of enemies) if (e.hp <= 0 && !e.leaked && !e.counted) { e.counted = true; stones += 1; }
    enemies = enemies.filter((e) => e.hp > 0);
    shots = shots.filter((s) => (s.life -= dt) > 0);
    if (camp <= 0) return end();
    if (toSpawn === 0 && enemies.length === 0) {
      if (wave >= ASEDIO.waves) return end();
      phase = 'build';
      bottom();
    }
  }

  function draw() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#120f26');
    bg.addColorStop(1, '#070a12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    if (phase === 'gather' || phase === 'intro') {
      for (const f of frags) {
        const a = f.taken ? f.taken / 0.3 : Math.min(1, f.life);
        ctx.globalAlpha = a;
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.6);
        g.addColorStop(0, f.value > 1 ? '#ffd27a' : '#c9c3ff');
        g.addColorStop(1, 'rgba(139,124,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (1.4 + Math.sin(f.ph) * 0.1) * (f.taken ? 1.6 : 1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }
    // Grid.
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        ctx.fillStyle = PATH_SET.has(`${c},${r}`) ? 'rgba(255,214,150,0.22)' : 'rgba(255,255,255,0.035)';
        ctx.beginPath();
        ctx.roundRect(ox + c * cell + 2, oy + r * cell + 2, cell - 4, cell - 4, 8);
        ctx.fill();
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${cell * 0.7}px sans-serif`;
    ctx.fillText('🌫️', cx(PATH[0][0]), cy(PATH[0][1]));
    const [ec, er] = PATH[PATH.length - 1];
    ctx.fillText('🏕️', cx(ec), cy(er));
    for (const t of towers) {
      ctx.fillStyle = `${t.t.color}22`;
      ctx.beginPath();
      ctx.arc(cx(t.c), cy(t.r), cell * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(t.t.icon, cx(t.c), cy(t.r));
    }
    for (const e of enemies) {
      const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, cell * 0.42);
      g.addColorStop(0, e.slow > 0 ? '#9ff5cf' : '#b3a9ff');
      g.addColorStop(1, 'rgba(139,124,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(e.x, e.y, cell * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5c7a';
      ctx.fillRect(e.x - cell * 0.3, e.y - cell * 0.45, cell * 0.6 * Math.max(0, e.hp / e.max), 3);
    }
    for (const s of shots) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = s.life / 0.15;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    update(dt);
    if (done) return;
    draw();
    hud();
    raf = requestAnimationFrame(loop);
  }

  function close() {
    done = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    document.body.classList.remove('no-scroll');
    root.remove();
  }
  function end() {
    if (done) return;
    const stars = starsFor(camp, CAMP_MAX);
    const reachedWave = wave;
    close();
    onFinish?.({ stars, wave: reachedWave, held: camp > 0 });
  }

  root.querySelector('#as-go').addEventListener('click', () => {
    root.querySelector('#as-intro').remove();
    phase = 'gather';
    last = performance.now();
    raf = requestAnimationFrame(loop);
  });
  root.querySelector('#as-stop').addEventListener('click', () => {
    close();
    onStop?.();
  });
  draw();
  hud();
  // Test hook: lets automated checks skip the gather timer.
  return { close, skipGather: () => (gatherLeft = 0) };
}

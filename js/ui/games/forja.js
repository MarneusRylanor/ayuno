// «Forja de Runas»: 4×4 merge board, played in the eating window. Cosmetic only.
import { RUNES, RUNE_NAMES, newBoard, addRandom, move, isStuck } from '../../core/minigames.js';
import { t } from '../../i18n/index.js';

const COLORS = ['#3a3f5c', '#FFB547', '#FF8A5C', '#FF5C7A', '#3DDC97', '#2EC5E8', '#8B7CFF', '#b3a9ff', '#ffd27a', '#7fffd4', '#ff9ec4', '#ffffff'];

export function playForja({ extra = 0, onFinish }) {
  let board = newBoard(Math.random, extra);
  let score = 0;
  const root = document.createElement('div');
  root.className = 'game-screen forja';
  root.innerHTML = `
    <div class="game-hud"><div class="game-pill" id="fj-score">✦ 0</div><div class="game-pill" id="fj-best"></div>
      <button class="game-pill" id="fj-end" style="margin-left:auto">${t`Terminar`}</button></div>
    <div class="fj-wrap"><div class="epic fj-title">${t`Forja de Runas`}</div>
      <p class="muted small fj-help">${t`Desliza para juntar dos runas iguales en una mayor. ${extra ? t`Empiezas con ${Math.min(extra, 4)} runas extra por los restos de tus jefes.` : ''}`}</p>
      <div class="fj-board" id="fj-board"></div></div>`;
  document.body.appendChild(root);
  document.body.classList.add('no-scroll');
  const el = root.querySelector('#fj-board');

  const maxTier = () => Math.max(...board);
  const draw = (merged = new Set()) => {
    el.innerHTML = board
      .map((v, i) => `<div class="fj-cell">${v ? `<div class="fj-tile ${merged.has(i) ? 'pop' : ''}" style="--c:${COLORS[Math.min(v, COLORS.length - 1)]}"><span>${RUNES[v - 1]}</span><small>${RUNE_NAMES[v - 1]}</small></div>` : ''}</div>`)
      .join('');
    root.querySelector('#fj-score').textContent = `✦ ${score}`;
    root.querySelector('#fj-best').textContent = t`Mejor: ${RUNE_NAMES[maxTier() - 1] ?? '—'}`;
  };

  const finish = () => {
    window.removeEventListener('keydown', onKey);
    document.body.classList.remove('no-scroll');
    root.remove();
    onFinish?.({ tier: maxTier(), score });
  };

  const go = (dir) => {
    const r = move(board, dir);
    if (!r.moved) return;
    const merged = new Set(r.board.map((v, i) => (v > board[i] && board[i] ? i : -1)).filter((i) => i >= 0));
    board = addRandom(r.board);
    score += r.gained;
    draw(merged);
    if (isStuck(board)) setTimeout(finish, 700);
  };

  let sx = 0;
  let sy = 0;
  el.addEventListener('pointerdown', (e) => {
    sx = e.clientX;
    sy = e.clientY;
  });
  el.addEventListener('pointerup', (e) => {
    const dx = e.clientX - sx;
    const dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  });
  const onKey = (e) => {
    const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    if (d) go(d);
  };
  window.addEventListener('keydown', onKey);
  root.querySelector('#fj-end').addEventListener('click', finish);
  draw();
}

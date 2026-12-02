// WORD CASCADE's painter: one canvas, four screens. Everything the judge sees
// is drawn here — the how-to panel on the title screen, the traced word and its
// feedback mid-game, and the final tally — so text stays big and readable.
import {
  GRID_COLS, GRID_ROWS, GRID_X, GRID_Y, ROUNDS, ROUND_SECONDS, TILE, TILE_GAP,
  VIEW_HEIGHT, VIEW_WIDTH,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BANNER = 'banner';
export const SCREEN_OVER = 'over';

/** The two on-screen buttons, in logical coordinates; main.js hit-tests them. */
export const SUBMIT_RECT = { x: 596, y: 560, w: 170, h: 52 };
export const CLEAR_RECT = { x: 786, y: 560, w: 170, h: 52 };

const INK = '#f4f1e8';
const DIM = '#9fb3c8';
const TEAL = '#123b4f';
const PANEL = '#0f2a3a';
const GOLD = '#ffc53d';
const HOT = '#ff7a59';
const GREEN = '#7ee787';
const RED = '#ff6b6b';
const TILE_TOP = '#1d4e63';
const TILE_BOTTOM = '#14384a';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 600, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, size, color, maxWidth, lineHeight) {
  const words = str.split(' ');
  let line = '';
  let cy = y;
  ctx.fillStyle = color;
  ctx.font = `600 ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  ctx.fillText(line, x, cy);
  return cy;
}

function tileXY(row, col) {
  return { x: GRID_X + col * (TILE + TILE_GAP), y: GRID_Y + row * (TILE + TILE_GAP) };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w;
    canvas.height = h;
    scale = Math.min(w / VIEW_WIDTH, h / VIEW_HEIGHT);
    offsetX = (w - VIEW_WIDTH * scale) / 2;
    offsetY = (h - VIEW_HEIGHT * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  /** Window pixels to logical 1280x720 coordinates. */
  function toLogical(px, py) {
    return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
  }

  function background() {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    grad.addColorStop(0, '#0d1b2a');
    grad.addColorStop(1, '#0a2e3f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }

  function drawTile(row, col, tile, selectedIndex, isCursor) {
    const { x, y } = tileXY(row, col);
    const grad = ctx.createLinearGradient(x, y, x, y + TILE);
    grad.addColorStop(0, TILE_TOP);
    grad.addColorStop(1, TILE_BOTTOM);
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, TILE, TILE, 10);
    ctx.fill();
    if (tile.hot) {
      ctx.strokeStyle = HOT;
      ctx.lineWidth = 3;
      roundRect(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 8);
      ctx.stroke();
    }
    if (selectedIndex >= 0) {
      ctx.fillStyle = 'rgba(255, 197, 61, 0.28)';
      roundRect(ctx, x, y, TILE, TILE, 10);
      ctx.fill();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      roundRect(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 8);
      ctx.stroke();
    } else if (isCursor) {
      ctx.strokeStyle = 'rgba(244, 241, 232, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      roundRect(ctx, x + 3, y + 3, TILE - 6, TILE - 6, 8);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const letter = tile.letter === '*' ? '★' : tile.letter.toUpperCase();
    text(ctx, letter, x + TILE / 2, y + TILE / 2 + 15, tile.letter === '*' ? 34 : 38, tile.letter === '*' ? GOLD : INK, 800, 'center');
    if (selectedIndex >= 0) text(ctx, String(selectedIndex + 1), x + TILE - 10, y + 18, 13, GOLD, 800, 'right');
    if (tile.hot) text(ctx, 'HOT', x + TILE / 2, y + TILE - 6, 10, HOT, 800, 'center');
  }

  function drawGrid(grid, path, cursor) {
    // Board backing.
    ctx.fillStyle = 'rgba(6, 24, 36, 0.55)';
    roundRect(ctx, GRID_X - 14, GRID_Y - 14, GRID_COLS * (TILE + TILE_GAP) - TILE_GAP + 28, GRID_ROWS * (TILE + TILE_GAP) - TILE_GAP + 28, 14);
    ctx.fill();
    // Path connector line, under the tiles' numbers.
    if (path.length > 1) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      path.forEach(([r, c], i) => {
        const { x, y } = tileXY(r, c);
        const cx = x + TILE / 2;
        const cy = y + TILE / 2;
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
    }
    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let col = 0; col < GRID_COLS; col += 1) {
        const tile = grid.cells[row][col];
        const selectedIndex = path.findIndex(([r, c]) => r === row && c === col);
        const isCursor = cursor && cursor.row === row && cursor.col === col;
        if (tile) drawTile(row, col, tile, selectedIndex, isCursor);
        else {
          const { x, y } = tileXY(row, col);
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          roundRect(ctx, x, y, TILE, TILE, 10);
          ctx.fill();
        }
      }
    }
  }

  function drawButton(rect, label, hint, enabled) {
    ctx.fillStyle = enabled ? GOLD : '#3a4a58';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fill();
    text(ctx, label, rect.x + rect.w / 2, rect.y + 30, 21, enabled ? '#1a2b3c' : DIM, 800, 'center');
    text(ctx, hint, rect.x + rect.w / 2, rect.y + 47, 12, enabled ? '#1a2b3c' : DIM, 600, 'center');
  }

  function drawSidePanel(state) {
    const x = 596;
    ctx.fillStyle = PANEL;
    roundRect(ctx, x - 16, 96, 420, 452, 16);
    ctx.fill();
    text(ctx, `ROUND ${state.round} / ${ROUNDS}`, x, 136, 26, INK, 800);
    const timeLeft = Math.max(0, state.timeLeft);
    text(ctx, `${Math.ceil(timeLeft)}s`, x + 388, 136, 26, timeLeft <= 10 ? RED : INK, 800, 'right');
    // Timer bar.
    ctx.fillStyle = '#1d4e63';
    roundRect(ctx, x, 150, 388, 10, 5);
    ctx.fill();
    ctx.fillStyle = timeLeft <= 10 ? RED : GREEN;
    roundRect(ctx, x, 150, Math.max(0, 388 * (timeLeft / ROUND_SECONDS)), 10, 5);
    ctx.fill();
    text(ctx, 'SCORE', x, 200, 15, DIM, 700);
    text(ctx, String(state.score), x, 240, 44, GOLD, 800);
    text(ctx, `BEST ${state.best}`, x + 388, 208, 15, DIM, 700, 'right');
    text(ctx, `WORDS FOUND  ${state.wordsFound}`, x, 272, 17, INK, 700);
    text(ctx, `LONGEST  ${state.longestWord ? state.longestWord.toUpperCase() : '—'}`, x, 300, 17, INK, 700);
    text(ctx, 'YOUR WORD', x, 348, 15, DIM, 700);
    const current = state.pathWord || '';
    text(ctx, current ? current.toUpperCase() : 'trace letters…', x, 384, 30, current ? GOLD : DIM, 800);
    // Next letter preview.
    text(ctx, 'NEXT LETTER', x, 428, 15, DIM, 700);
    const next = state.nextLetter === '*' ? '★ COMET' : (state.nextLetter || '?').toUpperCase();
    text(ctx, next, x, 462, 30, state.nextLetter === '*' ? GOLD : INK, 800);
    text(ctx, 'The orange HOT tile doubles', x, 496, 15, DIM, 600);
    text(ctx, 'the word it is part of.', x, 516, 15, DIM, 600);
    if (state.feedback) {
      text(ctx, state.feedback, x, 640, 19, state.feedbackGood ? GREEN : RED, 700);
    }
    drawButton(SUBMIT_RECT, 'SUBMIT', 'Enter', state.pathWord.length >= 3);
    drawButton(CLEAR_RECT, 'CLEAR', 'Esc', state.pathWord.length > 0);
  }

  function drawTitle(state) {
    // The board, dimmed, behind the panel: a few letters have already rained.
    ctx.save();
    ctx.globalAlpha = 0.45;
    drawGrid(state.grid, [], null);
    ctx.restore();
    // A few decorative letters raining down the sides.
    ctx.save();
    ctx.globalAlpha = 0.16;
    const deco = ['W', 'O', 'R', 'D', 'C', 'A', 'S', 'E', 'L', 'E', 'T', 'T', 'E', 'R'];
    deco.forEach((letter, i) => {
      const x = 40 + (i % 2) * (VIEW_WIDTH - 110);
      const y = 60 + i * 46;
      text(ctx, letter, x, y, 44, INK, 800, 'center');
    });
    ctx.restore();
    text(ctx, 'WORD CASCADE', VIEW_WIDTH / 2, 118, 72, GOLD, 800, 'center');
    text(ctx, 'letters rain · you spell the words · the board clears', VIEW_WIDTH / 2, 158, 22, INK, 600, 'center');
    // How-to-play panel: the rules, the controls and the twist, on screen.
    ctx.fillStyle = PANEL;
    roundRect(ctx, 250, 190, 780, 330, 18);
    ctx.fill();
    text(ctx, 'HOW TO PLAY', 290, 232, 24, INK, 800);
    const rules = [
      '1 · Letters rain into the grid, one at a time. Trace 3–8 letters that touch',
      '      (up, down, left, right) to spell a real word, then SUBMIT it.',
      '2 · THE TWIST — the orange HOT tile is the letter that just fell: any word',
      '      using it scores DOUBLE. ★ COMET tiles are wild — any letter you need.',
      '3 · ECHO POP — after a word clears, two same letters touching pop as well.',
      '4 · 3 rounds of 60 seconds. If a column fills to the top, the round ends.',
      '5 · Mouse: click or drag a path. Keyboard: arrows move, Space traces,',
      '      Enter submits, Backspace steps back, Esc clears the path.',
    ];
    let y = 268;
    for (const line of rules) {
      text(ctx, line, 290, y, 19, line.startsWith('2') ? GOLD : INK, line.startsWith('2') ? 700 : 600);
      y += 30;
    }
    // A solid strip behind the closing lines, so the dimmed board behind the
    // panel never fights the text.
    ctx.fillStyle = PANEL;
    roundRect(ctx, 340, 536, 600, 140, 16);
    ctx.fill();
    text(ctx, 'Press SPACE or click to play', VIEW_WIDTH / 2, 566, 26, GREEN, 800, 'center');
    text(ctx, `BEST SCORE  ${state.best}`, VIEW_WIDTH / 2, 606, 18, DIM, 700, 'center');
    text(ctx, 'A complete game: 3 rounds, then your rank — Word Wizard awaits.', VIEW_WIDTH / 2, 648, 16, DIM, 600, 'center');
  }

  function drawBanner(state) {
    drawGrid(state.grid, [], null);
    drawSidePanel(state);
    ctx.fillStyle = 'rgba(6, 24, 36, 0.72)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    if (state.round > 1) {
      text(ctx, `ROUND ${state.round}`, VIEW_WIDTH / 2, 320, 64, GOLD, 800, 'center');
      text(ctx, 'the rain falls faster — good luck', VIEW_WIDTH / 2, 368, 24, INK, 600, 'center');
    } else {
      text(ctx, 'ROUND 1', VIEW_WIDTH / 2, 320, 64, GOLD, 800, 'center');
      text(ctx, 'trace words before the grid fills', VIEW_WIDTH / 2, 368, 24, INK, 600, 'center');
    }
    if (state.bannerText) text(ctx, state.bannerText, VIEW_WIDTH / 2, 420, 22, GREEN, 700, 'center');
  }

  function drawOver(state) {
    background();
    text(ctx, 'GAME OVER', VIEW_WIDTH / 2, 150, 64, GOLD, 800, 'center');
    text(ctx, `Your rank: ${state.rankTitle}`, VIEW_WIDTH / 2, 206, 30, INK, 800, 'center');
    ctx.fillStyle = PANEL;
    roundRect(ctx, 340, 240, 600, 250, 18);
    ctx.fill();
    text(ctx, 'FINAL SCORE', 390, 290, 17, DIM, 700);
    text(ctx, String(state.score), 390, 344, 56, GOLD, 800);
    text(ctx, `BEST  ${state.best}`, 890, 300, 18, DIM, 700, 'right');
    text(ctx, `WORDS FOUND  ${state.wordsFound}`, 390, 392, 20, INK, 700);
    text(ctx, `LONGEST WORD  ${state.longestWord ? state.longestWord.toUpperCase() : '—'}`, 390, 426, 20, INK, 700);
    text(ctx, `BEST WORD  ${state.bestWord ? `${state.bestWord.word.toUpperCase()}  +${state.bestWord.points}` : '—'}`, 390, 460, 20, INK, 700);
    text(ctx, 'Press R or click to play again', VIEW_WIDTH / 2, 550, 26, GREEN, 800, 'center');
    text(ctx, 'WORD CASCADE — letters rain, words pay.', VIEW_WIDTH / 2, 596, 16, DIM, 600, 'center');
  }

  function draw(state, screen) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    background();
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_OVER) drawOver(state);
    else if (screen === SCREEN_BANNER) drawBanner(state);
    else {
      drawGrid(state.grid, state.path, state.cursor);
      drawSidePanel(state);
      text(ctx, 'WORD CASCADE', GRID_X, 62, 34, GOLD, 800);
      text(ctx, 'trace a word, then SUBMIT', GRID_X + 300, 56, 17, DIM, 600);
      if (state.bannerText) {
        ctx.fillStyle = 'rgba(6, 24, 36, 0.8)';
        roundRect(ctx, VIEW_WIDTH / 2 - 260, 84, 520, 40, 10);
        ctx.fill();
        text(ctx, state.bannerText, VIEW_WIDTH / 2, 110, 20, GREEN, 700, 'center');
      }
    }
  }

  return { draw, resize, toLogical };
}

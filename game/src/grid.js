// WORD CASCADE's grid: where letters land, how a traced path becomes a word,
// and what a scored word does to the board (clear, fall, echo pops).
import {
  COMET_BONUS, COMET_EVERY, DROP_EVERY, ECHO_POINTS, GRID_COLS, GRID_ROWS,
  HOT_MULTIPLIER, LENGTH_BONUS, MAX_WORD, MIN_WORD,
} from './config.js';
import { DROP_LETTERS, DROP_WEIGHTS, LETTER_VALUES, resolveWord } from './words.js';

/** A tile: its letter ('*' is a comet wild), whether it is the hot letter, and its drop id. */
function makeTile(letter, hot, id) {
  return { letter, hot, id };
}

export function createGrid(random) {
  const cells = [];
  for (let row = 0; row < GRID_ROWS; row += 1) cells.push(new Array(GRID_COLS).fill(null));
  let dropCount = 0;
  let nextId = 1;
  let hotId = -1;

  /** The column a new letter falls into: the least full column, ties broken by the seed. */
  function pickColumn() {
    let bestHeight = GRID_ROWS + 1;
    let best = [];
    for (let col = 0; col < GRID_COLS; col += 1) {
      let height = 0;
      for (let row = 0; row < GRID_ROWS; row += 1) if (cells[row][col]) height += 1;
      if (height < bestHeight) {
        bestHeight = height;
        best = [col];
      } else if (height === bestHeight) best.push(col);
    }
    return best[random.int(best.length)];
  }

  /** Drop one letter into the grid. `forcedLetter` plays the pre-rolled next
   * letter (so the side panel can preview it); without one the grid rolls its
   * own. Returns false when every column is full. */
  function dropLetter(round, forcedLetter) {
    const col = pickColumn();
    // A letter lands on the lowest empty cell of its column (gravity keeps
    // each column a solid stack from the bottom, so this is the stack's top).
    let land = GRID_ROWS - 1;
    while (land >= 0 && cells[land][col]) land -= 1;
    if (land < 0) return false;
    dropCount += 1;
    const isComet = forcedLetter ? forcedLetter === '*' : dropCount % COMET_EVERY === 0;
    const letter = forcedLetter ?? (isComet ? '*' : random.weighted(DROP_LETTERS, DROP_WEIGHTS));
    const tile = makeTile(letter, true, nextId);
    nextId += 1;
    hotId = tile.id;
    for (const r of cells) for (const t of r) if (t) t.hot = false;
    tile.hot = true;
    cells[land][col] = tile;
    return true;
  }

  /** Pull every column's tiles down to fill gaps. */
  function settle() {
    for (let col = 0; col < GRID_COLS; col += 1) {
      let write = GRID_ROWS - 1;
      for (let row = GRID_ROWS - 1; row >= 0; row -= 1) {
        if (cells[row][col]) {
          cells[write][col] = cells[row][col];
          if (write !== row) cells[row][col] = null;
          write -= 1;
        }
      }
    }
  }

  /** Tiles orthogonally next to (row, col) holding the same letter. */
  function sameNeighbours(row, col) {
    const letter = cells[row][col] ? cells[row][col].letter : null;
    if (!letter || letter === '*') return [];
    const out = [];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dr, dc] of dirs) {
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < GRID_ROWS && c >= 0 && c < GRID_COLS && cells[r][c] && cells[r][c].letter === letter) out.push([r, c]);
    }
    return out;
  }

  /**
   * Echo pops: after a word clears, any two touching tiles with the same letter
   * pop together for bonus points. Runs up to three passes, since a pop can
   * drop new pairs together.
   */
  function echoPops() {
    let points = 0;
    let popped = 0;
    for (let pass = 0; pass < 3; pass += 1) {
      const mark = new Set();
      for (let row = 0; row < GRID_ROWS; row += 1) {
        for (let col = 0; col < GRID_COLS; col += 1) {
          if (!cells[row][col]) continue;
          for (const [r, c] of sameNeighbours(row, col)) {
            mark.add(`${row},${col}`);
            mark.add(`${r},${c}`);
          }
        }
      }
      if (mark.size === 0) break;
      for (const key of mark) {
        const [r, c] = key.split(',').map(Number);
        cells[r][c] = null;
        popped += 1;
      }
      points += popped * ECHO_POINTS;
      settle();
    }
    return { points, popped };
  }

  return {
    cells,
    get dropCount() { return dropCount; },
    get hotId() { return hotId; },
    dropEvery(round) { return DROP_EVERY[Math.min(round, DROP_EVERY.length - 1)]; },
    dropLetter,
    /** True when any column has reached the top row: the round ends. */
    isFull() {
      for (let col = 0; col < GRID_COLS; col += 1) if (cells[0][col]) return true;
      return false;
    },
    /** Letters along a path of [row, col] cells, in order. */
    pathLetters(path) {
      return path.map(([r, c]) => (cells[r][c] ? cells[r][c].letter : '?'));
    },
    /** Is (row, col) orthogonally adjacent to the path's last cell? */
    isAdjacentToPath(path, row, col) {
      if (path.length === 0) return true;
      const [lr, lc] = path[path.length - 1];
      return Math.abs(lr - row) + Math.abs(lc - col) === 1;
    },
    /**
     * Score a traced path. Returns { ok, word, points, message } — ok is false
     * for a path too short or a word the list does not hold.
     */
    submitPath(path) {
      if (path.length < MIN_WORD) return { ok: false, word: '', points: 0, message: `Too short — words need ${MIN_WORD} letters` };
      if (path.length > MAX_WORD) return { ok: false, word: '', points: 0, message: `Too long — words cap at ${MAX_WORD} letters` };
      const letters = this.pathLetters(path);
      const word = resolveWord(letters);
      if (!word) return { ok: false, word: '', points: 0, message: `"${letters.join('').replaceAll('*', '★')}" is not in the word list` };
      let points = 0;
      let usedHot = false;
      let usedComet = false;
      for (let i = 0; i < path.length; i += 1) {
        const [r, c] = path[i];
        const tile = cells[r][c];
        if (!tile) continue;
        if (tile.hot) usedHot = true;
        if (tile.letter === '*') {
          usedComet = true;
          points += LETTER_VALUES[word[i]] ?? 1;
        } else points += LETTER_VALUES[tile.letter] ?? 1;
      }
      points += (word.length - MIN_WORD + 1) * LENGTH_BONUS;
      if (usedComet) points += COMET_BONUS;
      if (usedHot) points *= HOT_MULTIPLIER;
      for (const [r, c] of path) cells[r][c] = null;
      settle();
      const echo = echoPops();
      return {
        ok: true,
        word,
        points: points + echo.points,
        message: echo.popped > 0
          ? `${word.toUpperCase()} +${points}${usedHot ? ' — HOT LETTER ×2!' : ''} · ECHO POP +${echo.points}!`
          : `${word.toUpperCase()} +${points}${usedHot ? ' — HOT LETTER ×2!' : ''}${usedComet ? ' · COMET WILD!' : ''}`,
      };
    },
    /** Clear the whole board between rounds. */
    clear() {
      for (let row = 0; row < GRID_ROWS; row += 1) cells[row].fill(null);
      hotId = -1;
    },
  };
}

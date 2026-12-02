// WORD CASCADE input: mouse (click or drag a path of tiles, click the buttons)
// and keyboard (arrows move a cursor, Space traces, Enter submits, Esc clears).
// Both feed the same action bits, so the game never cares which hand played it.
import { GRID_COLS, GRID_ROWS, GRID_X, GRID_Y, TILE, TILE_GAP } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_SUBMIT = 2;
export const ACTION_CLEAR_PATH = 4;
export const ACTION_RESTART = 8;

/** Which tile, if any, sits under logical point (x, y); null outside the grid. */
export function tileAt(x, y) {
  const col = Math.floor((x - GRID_X) / (TILE + TILE_GAP));
  const row = Math.floor((y - GRID_Y) / (TILE + TILE_GAP));
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
  const withinX = x - (GRID_X + col * (TILE + TILE_GAP));
  const withinY = y - (GRID_Y + row * (TILE + TILE_GAP));
  if (withinX < 0 || withinX > TILE || withinY < 0 || withinY > TILE) return null;
  return { row, col };
}

export function createInput(canvas, toLogical) {
  let actions = 0;
  let path = [];
  let dragging = false;
  let cursor = { row: 3, col: 2 };
  let downAt = null;
  let lastClick = null;

  /** Add a tile to the traced path, or trim the path back to it when re-clicked. */
  function trace(tile) {
    const at = path.findIndex(([r, c]) => r === tile.row && c === tile.col);
    if (at >= 0) {
      path = path.slice(0, at);
      return;
    }
    path = [...path, [tile.row, tile.col]];
  }

  function logicalFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return toLogical(event.clientX - rect.left, event.clientY - rect.top);
  }

  function onDown(event) {
    const { x, y } = logicalFromEvent(event);
    downAt = { x, y };
    const tile = tileAt(x, y);
    if (tile) {
      dragging = true;
      path = [[tile.row, tile.col]];
      cursor = tile;
    }
  }

  function onMove(event) {
    if (!dragging) return;
    const { x, y } = logicalFromEvent(event);
    const tile = tileAt(x, y);
    if (!tile) return;
    const last = path[path.length - 1];
    if (last && last[0] === tile.row && last[1] === tile.col) return;
    const at = path.findIndex(([r, c]) => r === tile.row && c === tile.col);
    if (at >= 0) {
      path = path.slice(0, at + 1);
      return;
    }
    const [lr, lc] = path[path.length - 1];
    if (Math.abs(lr - tile.row) + Math.abs(lc - tile.col) === 1) path = [...path, [tile.row, tile.col]];
  }

  function onUp(event) {
    dragging = false;
    if (!downAt) return;
    const { x, y } = logicalFromEvent(event);
    const moved = Math.abs(x - downAt.x) + Math.abs(y - downAt.y) > 8;
    downAt = null;
    if (moved) return;
    lastClick = { x, y };
    // A still click with no tile under it is a confirm (start, next round, again).
    if (!tileAt(x, y)) actions |= ACTION_CONFIRM;
  }

  function onKey(event) {
    const key = event.key;
    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') {
      event.preventDefault();
      if (key === 'ArrowUp') cursor = { ...cursor, row: Math.max(0, cursor.row - 1) };
      if (key === 'ArrowDown') cursor = { ...cursor, row: Math.min(GRID_ROWS - 1, cursor.row + 1) };
      if (key === 'ArrowLeft') cursor = { ...cursor, col: Math.max(0, cursor.col - 1) };
      if (key === 'ArrowRight') cursor = { ...cursor, col: Math.min(GRID_COLS - 1, cursor.col + 1) };
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      trace(cursor);
      return;
    }
    if (key === 'Enter') {
      event.preventDefault();
      actions |= path.length > 0 ? ACTION_SUBMIT : ACTION_CONFIRM;
      return;
    }
    if (key === 'Escape') {
      path = [];
      actions |= ACTION_CLEAR_PATH;
      return;
    }
    if (key === 'Backspace') {
      event.preventDefault();
      path = path.slice(0, -1);
      return;
    }
    if (key === 'r' || key === 'R') actions |= ACTION_RESTART;
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('keydown', onKey);

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last still click's logical position, consumed once (for buttons). */
    takeClick() {
      const click = lastClick;
      lastClick = null;
      return click;
    },
    getPath() { return path; },
    setPath(next) { path = next; },
    clearPath() { path = []; },
    getCursor() { return cursor; },
    setCursor(next) { cursor = next; },
  };
}

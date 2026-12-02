// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh game for a fixed stretch of game time, steered by
// a simple autopilot that traces real words, so every frame is what a short
// game really looks like and the same seed always gives the same frame.
import { BANNER_SECONDS, GRID_COLS, GRID_ROWS, MAX_WORD, MIN_WORD, ROUNDS, ROUND_SECONDS, STEP } from './config.js';
import { PREFIX_SET, WORD_SET, resolveWord } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Find a word path on the grid: depth-first over adjacent tiles, pruned by prefixes. */
export function findWordPath(grid) {
  const used = new Set();
  const path = [];
  const letters = [];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function search(row, col) {
    const tile = grid.cells[row][col];
    if (!tile) return null;
    const key = `${row},${col}`;
    if (used.has(key)) return null;
    used.add(key);
    path.push([row, col]);
    letters.push(tile.letter);
    const word = letters.join('');
    if (letters.length >= MIN_WORD) {
      // A path with a comet wild resolves through the game's own word check.
      const resolved = word.includes('*') ? resolveWord(letters) : (WORD_SET.has(word) ? word : null);
      if (resolved) return path.slice();
    }
    if (letters.length < MAX_WORD) {
      // Prune dead prefixes — but never prune through a wild tile, since a
      // comet can stand for any letter the prefix needs.
      const alive = word.includes('*') || WORD_SET.has(word) || PREFIX_SET.has(word);
      if (alive) {
        for (const [dr, dc] of dirs) {
          const r = row + dr;
          const c = col + dc;
          if (r < 0 || r >= GRID_ROWS || c < 0 || c >= GRID_COLS) continue;
          const found = search(r, c);
          if (found) return found;
        }
      }
    }
    used.delete(key);
    path.pop();
    letters.pop();
    return null;
  }

  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const found = search(row, col);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Advance `game` (the object main.js builds: step, submitTraced, state) for
 * `seconds` of game time, letting the autopilot submit every word it finds.
 * Returns the last path it traced, so the play scene can leave it selected.
 */
export function autopilotPlay(game, seconds) {
  const steps = Math.round(seconds / STEP);
  let lastPath = null;
  let lastDrop = -1;
  for (let i = 0; i < steps; i += 1) {
    if (game.state.screen === SCREEN_OVER) break;
    game.step(STEP);
    if (game.state.screen !== SCREEN_PLAY) continue;
    // The board only changes when a letter drops, so only search then.
    if (game.state.path.length === 0 && game.state.grid.dropCount !== lastDrop) {
      lastDrop = game.state.grid.dropCount;
      const found = findWordPath(game.state.grid);
      if (found) {
        game.tracePath(found);
        lastPath = found;
        game.submitTraced();
      }
    }
  }
  return lastPath;
}

/**
 * Set the game to the named scene (start, play or end; any other name is start)
 * and return the screen to draw and the view state to draw it with.
 */
export function stageShot(name, game) {
  game.newGame();
  if (name !== 'play' && name !== 'end') {
    // Title scene: a few letters already rained, so the board behind the
    // how-to panel looks alive. The panel covers the middle; the board shows
    // at the edges of the frame.
    game.step(STEP);
    for (let i = 0; i < 8; i += 1) game.forceDrop();
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    game.beginRound();
    // Play until the board has paid at least once, so the frame shows a
    // lived-in game, then rain letters in without submitting until a word
    // is on the board and trace it. (autopilotPlay steps through the round
    // banner itself, so this loop must not gate on the screen being PLAY.)
    let guard = 0;
    while (game.state.score === 0 && guard < 8) {
      autopilotPlay(game, 5);
      guard += 1;
    }
    let found = findWordPath(game.state.grid);
    for (let tries = 0; tries < 24 && !found && game.state.screen === SCREEN_PLAY; tries += 1) {
      game.forceDrop();
      game.step(STEP);
      found = findWordPath(game.state.grid);
    }
    if (found) game.tracePath(found);
    return { screen: SCREEN_PLAY };
  }
  // End scene: play all three rounds through to the final tally. Each round
  // costs its banner plus its full 60 seconds, with a second to spare.
  game.beginRound();
  for (let round = 1; round <= ROUNDS; round += 1) {
    autopilotPlay(game, ROUND_SECONDS + BANNER_SECONDS + 1);
    if (game.state.screen === SCREEN_OVER) break;
    if (round < ROUNDS) game.beginRound();
  }
  return { screen: SCREEN_OVER };
}

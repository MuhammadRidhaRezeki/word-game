// WORD CASCADE tuning: every number the grid, the rounds and the scoring use.
// One small file so a balance change is one edit, never a hunt through the game.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const GRID_COLS = 6;
export const GRID_ROWS = 8;
export const TILE = 64;
export const TILE_GAP = 6;
export const GRID_X = 96;
export const GRID_Y = 108;
export const MIN_WORD = 3;
export const MAX_WORD = 8;
export const ROUNDS = 3;
export const ROUND_SECONDS = 60;
/** Seconds between letter drops, one per round (the rain gets faster). */
export const DROP_EVERY = [1.45, 1.25, 1.1];
/** Every Nth drop is a comet tile, a wild letter. */
export const COMET_EVERY = 13;
/** Points for each tile an echo pop clears. */
export const ECHO_POINTS = 10;
/** A word that uses the hot (just-dropped) letter scores double. */
export const HOT_MULTIPLIER = 2;
/** Bonus per letter past the third in a word. */
export const LENGTH_BONUS = 5;
/** A comet word pays a flat bonus on top. */
export const COMET_BONUS = 10;
/** How long feedback text stays on screen, in seconds. */
export const FEEDBACK_SECONDS = 2.2;
/** How long the round banner shows before play resumes. */
export const BANNER_SECONDS = 2.4;
/** Rank titles by total score at the end of round 3. */
export const RANKS = [
  { score: 900, title: 'WORD WIZARD' },
  { score: 600, title: 'CASCADE CRAFTER' },
  { score: 350, title: 'TILE TAMER' },
  { score: 150, title: 'WORD WANDERER' },
  { score: 0, title: 'LETTER SPROUT' },
];
export const BEST_KEY = 'word-cascade-best';
/** Fixed step for the game loop and for staged screenshot scenes. */
export const STEP = 1 / 60;

// WORD CASCADE boot and the one loop: input is read every frame, the game
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// The game moves between four screens: title, round banner, play and game over.
//
// ?seed=N fixes the rain. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BANNER_SECONDS, BEST_KEY, COMET_EVERY, FEEDBACK_SECONDS, MIN_WORD, RANKS, ROUNDS, ROUND_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGrid } from './grid.js';
import { DROP_LETTERS, DROP_WEIGHTS } from './words.js';
import { ACTION_CLEAR_PATH, ACTION_CONFIRM, ACTION_RESTART, ACTION_SUBMIT, createInput } from './input.js';
import { CLEAR_RECT, SCREEN_BANNER, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SUBMIT_RECT, createRenderer } from './render.js';
import { findWordPath, stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const grid = createGrid(random);
const renderer = createRenderer(canvas);
const input = createInput(canvas, (px, py) => renderer.toLogical(px, py));

let screen = SCREEN_TITLE;
let round = 1;
let timeLeft = ROUND_SECONDS;
let score = 0;
let best = readBest();
let wordsFound = 0;
let longestWord = '';
let bestWord = null;
let nextLetter = rollNext();
let feedback = '';
let feedbackGood = true;
let feedbackTimer = 0;
let dropTimer = grid.dropEvery(1);
let bannerTimer = 0;
let bannerText = '';
let bannerTextTimer = 0;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** The letter the next drop brings: a comet when the count says so, else a weighted roll. */
function rollNext() {
  return (grid.dropCount + 1) % COMET_EVERY === 0 ? '*' : random.weighted(DROP_LETTERS, DROP_WEIGHTS);
}

function rankFor(total) {
  for (const rank of RANKS) if (total >= rank.score) return rank.title;
  return RANKS[RANKS.length - 1].title;
}

/** The letters of the traced path, as the player sees them (comets as ★). */
function pathWord() {
  return grid.pathLetters(input.getPath()).join('').replaceAll('*', '★');
}

/** The view state the renderer draws: one object, rebuilt every frame. */
function viewState() {
  return {
    screen, grid, path: input.getPath(), cursor: input.getCursor(), round, timeLeft,
    score, best, wordsFound, longestWord, bestWord, nextLetter,
    feedback: feedbackTimer > 0 ? feedback : '', feedbackGood,
    pathWord: pathWord(),
    // During a round banner the reason the last round ended shows instead.
    bannerText: screen === SCREEN_BANNER ? bannerText : (bannerTextTimer > 0 ? bannerText : ''),
    rankTitle: rankFor(score),
  };
}

function newGame() {
  grid.clear();
  input.clearPath();
  screen = SCREEN_TITLE;
  round = 1;
  timeLeft = ROUND_SECONDS;
  score = 0;
  wordsFound = 0;
  longestWord = '';
  bestWord = null;
  feedback = '';
  feedbackTimer = 0;
  bannerText = '';
  bannerTextTimer = 0;
  nextLetter = rollNext();
  dropTimer = grid.dropEvery(1);
}

function beginRound() {
  grid.clear();
  input.clearPath();
  timeLeft = ROUND_SECONDS;
  dropTimer = grid.dropEvery(round);
  nextLetter = rollNext();
  bannerTimer = BANNER_SECONDS;
  screen = SCREEN_BANNER;
}

function endRound(reason) {
  input.clearPath();
  if (round >= ROUNDS) {
    screen = SCREEN_OVER;
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(`Game over. ${score} points, ${wordsFound} words. Rank: ${rankFor(score)}.`);
    return;
  }
  bannerText = reason === 'full'
    ? `Grid full — round ${round + 1} starts fresh!`
    : `Time! Round ${round + 1} — the rain falls faster.`;
  round += 1;
  beginRound();
}

function dropOne() {
  const letter = nextLetter;
  grid.dropLetter(round, letter);
  nextLetter = rollNext();
  dropTimer = grid.dropEvery(round);
}

/** One fixed step of game time; the loop and the shot scenes both call it. */
function step(dt) {
  if (screen === SCREEN_BANNER) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) {
      screen = SCREEN_PLAY;
      bannerText = `Round ${round} — spell away!`;
      bannerTextTimer = 2;
    }
    return;
  }
  if (screen !== SCREEN_PLAY) return;
  if (feedbackTimer > 0) feedbackTimer -= dt;
  if (bannerTextTimer > 0) bannerTextTimer -= dt;
  timeLeft -= dt;
  dropTimer -= dt;
  if (dropTimer <= 0) {
    dropOne();
    if (grid.isFull()) {
      endRound('full');
      return;
    }
  }
  if (timeLeft <= 0) endRound('time');
}

function submitTraced() {
  const path = input.getPath();
  if (path.length === 0) return;
  const result = grid.submitPath(path);
  feedback = result.message;
  feedbackGood = result.ok;
  feedbackTimer = FEEDBACK_SECONDS;
  if (!result.ok) {
    announce(result.message);
    return;
  }
  score += result.points;
  wordsFound += 1;
  if (result.word.length > longestWord.length) longestWord = result.word;
  if (!bestWord || result.points > bestWord.points) bestWord = { word: result.word, points: result.points };
  input.clearPath();
  announce(result.message);
}

/** The game object the screenshot scenes drive: the same rules, stepped by hand. */
const game = {
  state: {
    get screen() { return screen; },
    get grid() { return grid; },
    get path() { return input.getPath(); },
    get score() { return score; },
  },
  newGame,
  beginRound,
  step,
  forceDrop() { dropOne(); },
  tracePath(path) { input.setPath(path); },
  submitTraced,
};

function inRect(click, rect) {
  return click && click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h;
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(viewState(), scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  function announceMessage(message) {
    status.textContent = message;
  }

  function startGame() {
    newGame();
    beginRound();
    announceMessage(`Round 1. ${ROUNDS} rounds of ${ROUND_SECONDS} seconds. Trace words before the grid fills.`);
  }

  function handleInput() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (screen === SCREEN_PLAY) {
      if (click && inRect(click, SUBMIT_RECT) && input.getPath().length >= MIN_WORD) submitTraced();
      else if (click && inRect(click, CLEAR_RECT)) input.clearPath();
    }
    if (actions & ACTION_SUBMIT) submitTraced();
    if (actions & ACTION_CLEAR_PATH) input.clearPath();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_BANNER) {
        screen = SCREEN_PLAY;
        bannerText = `Round ${round} — spell away!`;
        bannerTextTimer = 2;
      }
    }
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) startGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    handleInput();
    while (accumulator >= STEP && (screen === SCREEN_BANNER || screen === SCREEN_PLAY)) {
      step(STEP);
      accumulator -= STEP;
    }
    if (screen !== SCREEN_BANNER && screen !== SCREEN_PLAY) accumulator = 0;
    renderer.draw(viewState(), screen);
  }

  // Leaving the tab pauses a running game rather than letting letters fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_BANNER;
      bannerTimer = BANNER_SECONDS;
      announceMessage('Paused.');
    }
  });

  announceMessage('WORD CASCADE. Press Space or click to play.');
  requestAnimationFrame(frame);
}

function announce(message) {
  status.textContent = message;
}

// A handle for the maker's own headless self-test: read the state, start a
// game, and drive it. It changes nothing about how the game plays.
window.__cascade = {
  get state() {
    return {
      screen, round, timeLeft, score, wordsFound, longestWord,
      path: input.getPath(),
      grid: grid.cells.map((row) => row.map((tile) => (tile ? tile.letter : null))),
      dropCount: grid.dropCount, nextLetter, feedback, feedbackGood,
    };
  },
  start() {
    newGame();
    beginRound();
    screen = SCREEN_PLAY;
  },
  submit: submitTraced,
  trace(path) { input.setPath(path); },
  /** A word path the autopilot finds, for the maker's headless self-test. */
  findWord() { return findWordPath(grid); },
};

if (shot) runShot(shot);
else runGame();

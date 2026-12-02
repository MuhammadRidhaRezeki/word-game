# WORD CASCADE

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/MuhammadRidhaRezeki/word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/MuhammadRidhaRezeki/word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

An original falling-letter word game built for make.fun's
[Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
bounty. Letters rain onto a 6×8 grid — trace words before the columns fill.
Play it in any desktop browser, offline, from the static files in `game/`.

## The game

- **Trace words**: drag across 3–8 orthogonally adjacent letters to spell a
  word, then submit it. Cleared letters pop and the letters above cascade down.
- **The twist**: the orange **HOT tile** — the letter that just fell —
  **doubles** any word that uses it. **★ COMET tiles are wild** and stand for
  any letter. **ECHO POP** clears touching identical letters after a word
  clears.
- **Three rounds × 60 seconds**: a round ends early if a column fills.
  The title screen carries the full how-to-play panel (rules, controls and
  the twist); the end screen shows total score, words found, longest and
  best word, and a rank title.
- **Controls**: mouse drag to trace, Enter to submit, Esc to clear; arrow
  keys + Space trace from the keyboard.
- **Feel**: cascading letters, pop effects, streak feedback and synthesised
  WebAudio sounds — no audio files, no network requests.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/` — the game: `index.html` plus `src/` modules
  (`config`, `grid`, `input`, `random`, `render`, `shots`, `words`, `main`).
- `screenshots/` — real renders of the game's own code, taken in a browser.
- `main.ts` — the entry program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## License

MIT — see `LICENSE`.

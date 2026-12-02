// A tiny seeded random source, so a ?seed=N game always rains the same letters:
// the same seed gives the same screenshots, and a player can replay a seed.
export function createRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  /** Mulberry32: a small, fast generator with a full 32-bit period. */
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** An integer in [0, count). */
    int(count) {
      return Math.floor(next() * count);
    },
    /** Pick one entry from an array. */
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
    /** Pick an entry weighted by the parallel weights array. */
    weighted(items, weights) {
      let total = 0;
      for (let i = 0; i < weights.length; i += 1) total += weights[i];
      let roll = next() * total;
      for (let i = 0; i < items.length; i += 1) {
        roll -= weights[i];
        if (roll <= 0) return items[i];
      }
      return items[items.length - 1];
    },
  };
}

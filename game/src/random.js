// Seeded random numbers (mulberry32): the same seed always gives the same stream, so the
// screenshot scenes and every cosmetic flicker are reproducible.

export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A deterministic pick from an array, consuming one random number. */
export function pick(random, array) {
  return array[Math.floor(random() * array.length)];
}

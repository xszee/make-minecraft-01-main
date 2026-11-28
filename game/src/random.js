// A small seeded random: the whole island, its trees and its crystals come from one integer, so the
// same ?seed=N always builds the same world and a screenshot taken from it always looks the same.

/** Turn a 32-bit seed into a generator returning floats in [0, 1) (mulberry32). */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [low, high). */
export function between(random, low, high) {
  return low + random() * (high - low);
}

/** An integer in [low, high]. */
export function pick(random, low, high) {
  return low + Math.floor(random() * (high - low + 1));
}

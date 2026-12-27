// Deterministic PRNG (mulberry32). State is an unsigned 32-bit integer.
export function createRng(seed = 1) {
  let state = (seed >>> 0) || 1;
  const api = {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(api.next() * (max - min + 1));
    },
    chance(p) {
      return api.next() < p;
    },
    getState() {
      return state >>> 0;
    },
    setState(value) {
      state = (value >>> 0) || 1;
    },
  };
  return api;
}

export function hashString(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

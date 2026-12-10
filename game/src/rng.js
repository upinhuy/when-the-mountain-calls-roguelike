// rng.js — deterministic seeded randomness: the same seed always builds the same pass,
// the same quest and the same clue, so a run can be shared and replayed by its seed number.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    range: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}
export function seedFromQuery() {
  const q = new URLSearchParams(location.search);
  const raw = q.get('seed');
  const n = raw === null ? Math.floor(Math.random() * 90000) + 1000 : parseInt(raw, 10);
  return Number.isFinite(n) ? Math.abs(n) : 1;
}

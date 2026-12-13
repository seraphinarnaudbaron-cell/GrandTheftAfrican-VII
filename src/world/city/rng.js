// Générateur pseudo-aléatoire déterministe (mulberry32) et hash de graine.
// Même graine => même ville à chaque partie.

export function mulberry32(seed) {
  let a = seed | 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mélange plusieurs entiers en une graine de 32 bits (FNV-1a). */
export function hashSeed(...values) {
  let h = 2166136261;
  for (const v of values) {
    h ^= v | 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

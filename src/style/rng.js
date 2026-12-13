// Générateur pseudo-aléatoire déterministe (mulberry32) : même graine, même suite. Jamais de Math.random dans le style.

/** @param {number} seed entier ; renvoie une fonction () => [0, 1[ */
export function makeRng(seed) {
  let a = (seed | 0) >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Élément au hasard d'un tableau non vide. */
export function pick(rng, arr) {
  return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
}

/** Tirage pondéré : items = [{ weight, ... }] ; renvoie l'item tiré. */
export function pickWeighted(rng, items) {
  let total = 0;
  for (const it of items) total += it.weight;
  let x = rng() * total;
  for (const it of items) { x -= it.weight; if (x < 0) return it; }
  return items[items.length - 1];
}

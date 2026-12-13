// Générateur pseudo-aléatoire déterministe (mulberry32) pour la bibliothèque de personnages.
// Même graine, même suite : indispensable pour tester et comparer (claude/art/DIRECTION-ARTISTIQUE.md §4).
// Aucune source d'aléa non déterministe n'est utilisée dans cette bibliothèque.

/** Transforme une graine (nombre ou chaîne) en entier 32 bits. */
export function hashSeed(seed) {
  const s = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** @returns {{ next():number, range(a:number,b:number):number, int(a:number,b:number):number, pick<T>(arr:T[]):T, chance(p:number):boolean }} */
export function createRng(seed) {
  let a = hashSeed(seed) || 0x9e3779b9;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}

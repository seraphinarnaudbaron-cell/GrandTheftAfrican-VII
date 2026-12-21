// Streaming du monde (Tom, D1) : fonctions pures sur une grille de cellules carrées, sans Three.js ni DOM (testables sous Node).
// Le monde est un carré centré sur l'origine, de demi-côté `half` m (src/world/terrain/map.js : size 2400, half 1200) ; une cellule fait `cell` m
// (200 m = la taille des chunks du terrain d'Elsa, `map.chunkSize`). Une cellule est identifiée par (cx, cz), 0 <= cx, cz < n, n = size / cell.

/** Nombre de cellules par côté. */
export const cellsPerSide = (half, cell) => Math.round((2 * half) / cell);

/** Clé texte d'une cellule (même forme que `userData.chunk` du terrain : « cx,cz »). */
export const cellKey = (cx, cz) => `${cx},${cz}`;

/** Cellule qui contient le point (x, z) ; les points hors carte sont ramenés sur la cellule de bord la plus proche. */
export function cellOf(x, z, half, cell) {
  const n = cellsPerSide(half, cell), clamp = (v) => Math.min(n - 1, Math.max(0, v));
  return { cx: clamp(Math.floor((x + half) / cell)), cz: clamp(Math.floor((z + half) / cell)) };
}

/** Centre (x, z) d'une cellule. */
export const cellCenter = (cx, cz, half, cell) => ({ x: -half + (cx + 0.5) * cell, z: -half + (cz + 0.5) * cell });

/**
 * Cellules dont la boîte est à moins de `radius` m du point (x, z) (distance du point à la boîte : 0 si le point est dedans),
 * triées de la plus proche à la plus lointaine (égalité : clé croissante, pour un ordre stable).
 * @returns {Array<{ cx, cz, key, d }>}
 */
export function cellsWithin(x, z, radius, half, cell) {
  const n = cellsPerSide(half, cell), out = [];
  const c0 = cellOf(x - radius, z - radius, half, cell), c1 = cellOf(x + radius, z + radius, half, cell);
  for (let cz = c0.cz; cz <= c1.cz; cz++) for (let cx = c0.cx; cx <= c1.cx; cx++) {
    const x0 = -half + cx * cell, z0 = -half + cz * cell;
    const dx = Math.max(x0 - x, 0, x - (x0 + cell)), dz = Math.max(z0 - z, 0, z - (z0 + cell));
    const d = Math.hypot(dx, dz);
    if (d <= radius && cx < n && cz < n) out.push({ cx, cz, key: cellKey(cx, cz), d });
  }
  return out.sort((a, b) => a.d - b.d || (a.key < b.key ? -1 : 1));
}

/**
 * Compare l'ensemble chargé à l'ensemble voulu avec HYSTÉRÉSIS : une cellule se charge quand elle entre dans `loadRadius`, et ne se
 * décharge que quand elle sort de `unloadRadius` (> loadRadius), pour ne pas charger/décharger en boucle sur une frontière.
 * @param {Set<string>} loaded clés chargées
 * @returns {{ load: Array<{cx,cz,key,d}>, unload: string[] }} `load` trié du plus proche au plus lointain
 */
export function diffCells(loaded, x, z, loadRadius, unloadRadius, half, cell) {
  if (!(unloadRadius >= loadRadius)) throw new Error("unloadRadius doit être >= loadRadius");
  const want = cellsWithin(x, z, loadRadius, half, cell);
  const keep = new Set(cellsWithin(x, z, unloadRadius, half, cell).map((c) => c.key));
  return { load: want.filter((c) => !loaded.has(c.key)), unload: [...loaded].filter((k) => !keep.has(k)) };
}

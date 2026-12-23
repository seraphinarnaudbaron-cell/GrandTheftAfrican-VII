// Où un PNJ peut marcher : ni eau, ni pente forte, ni dans un bâtiment. Sans Three.js ni DOM. Lit le terrain, ne le modifie pas.
const CELL = 16, key = (i, j) => i * 100003 + j;

function inPolygon(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** game.terrain (isWater, getNormalAt, real.batiments en Vercors) et game.city (Baie-Nova). maxSlope = 1 - normale.y. */
export function createWalkable(game, { maxSlope = 0.2 } = {}) {
  const t = game.terrain, grid = new Map();
  for (const b of t?.real?.batiments ?? []) {
    const xs = b.pts.map((p) => p[0]), zs = b.pts.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++)
      for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++)
        (grid.get(key(i, j)) ?? grid.set(key(i, j), []).get(key(i, j))).push(b.pts);
  }
  return (x, z) => {
    if (t.isWater(x, z) || 1 - t.getNormalAt(x, z).y > maxSlope) return false;
    if (grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)))?.some((pts) => inPolygon(x, z, pts))) return false;
    return !game.city?.isInsideBuilding?.(x, z);
  };
}

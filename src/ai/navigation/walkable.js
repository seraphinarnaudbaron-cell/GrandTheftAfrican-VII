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
  // Murs et autres boîtes de game.city (en Vercors aussi). Relu si des boîtes sont ajoutées en cours de partie.
  const boxes = new Map();
  let seen = 0;
  const index = () => {
    const list = game.city?.getColliders?.() ?? [];
    for (; seen < list.length; seen++) {
      const c = list[seen];
      for (let i = Math.floor(c.minX / CELL); i <= Math.floor(c.maxX / CELL); i++)
        for (let j = Math.floor(c.minZ / CELL); j <= Math.floor(c.maxZ / CELL); j++)
          (boxes.get(key(i, j)) ?? boxes.set(key(i, j), []).get(key(i, j))).push(c);
    }
  };
  // Bloque si la boîte barre le corps : dépasse de 0,5 m le sol et commence sous 1,8 m. Sans hauteur : bloque.
  const inBox = (x, z) => {
    index();
    return boxes.get(key(Math.floor(x / CELL), Math.floor(z / CELL)))?.some((c) => {
      if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) return false;
      const y = t.getHeightAt?.(x, z) ?? 0;
      return !(c.maxY < y + 0.5 || c.minY > y + 1.8);
    });
  };
  // Le trajet a -> b (moins d'une case) coupe-t-il une boîte ? Les murs sont plus fins que la grille.
  const passable = (ax, az, bx, bz) => {
    index();
    const dx = bx - ax, dz = bz - az, y = t.getHeightAt?.((ax + bx) / 2, (az + bz) / 2) ?? 0;
    const slab = (a, d, min, max) => {
      if (!d) return a >= min && a <= max ? [0, 1] : [1, 0];
      const u = (min - a) / d, v = (max - a) / d;
      return [Math.min(u, v), Math.max(u, v)];
    };
    for (let i = Math.floor(Math.min(ax, bx) / CELL); i <= Math.floor(Math.max(ax, bx) / CELL); i++)
      for (let j = Math.floor(Math.min(az, bz) / CELL); j <= Math.floor(Math.max(az, bz) / CELL); j++)
        for (const c of boxes.get(key(i, j)) ?? []) {
          if (c.maxY < y + 0.5 || c.minY > y + 1.8) continue;
          const [x0, x1] = slab(ax, dx, c.minX, c.maxX), [z0, z1] = slab(az, dz, c.minZ, c.maxZ);
          if (Math.max(x0, z0, 0) <= Math.min(x1, z1, 1)) return false;
        }
    return true;
  };
  const walkable = (x, z) => {
    if (t.isWater(x, z) || 1 - t.getNormalAt(x, z).y > maxSlope) return false;
    if (grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)))?.some((pts) => inPolygon(x, z, pts))) return false;
    return !inBox(x, z) && !game.city?.isInsideBuilding?.(x, z);
  };
  walkable.passable = passable;
  return walkable;
}

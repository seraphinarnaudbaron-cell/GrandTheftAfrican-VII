// Façades du Vercors (Luc, #729) : tant que la physique ne les connaît pas (#577), les gangs lisent eux-mêmes les boîtes de
// game.vercorsBatiments.getColliders() (Gaspard), en lecture seule. Grille au sol pour ne tester que les boîtes proches.
const CELL = 16;
export function createObstacles(boxes = []) {
  const grid = new Map(), key = (i, j) => i * 100003 + j, cell = (v) => Math.floor(v / CELL);
  for (const b of boxes) for (let i = cell(b.minX); i <= cell(b.maxX); i++) for (let j = cell(b.minZ); j <= cell(b.maxZ); j++) {
    const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b);
  }
  // Distance du premier obstacle entre a et b, ou null (test par tranches).
  function segment(a, b) {
    const d = [b.x - a.x, b.y - a.y, b.z - a.z], len = Math.hypot(...d);
    if (!len) return null;
    let best = Infinity;
    for (let i = cell(Math.min(a.x, b.x)); i <= cell(Math.max(a.x, b.x)); i++) for (let j = cell(Math.min(a.z, b.z)); j <= cell(Math.max(a.z, b.z)); j++) {
      for (const bx of grid.get(key(i, j)) || []) {
        let t0 = 0, t1 = Math.min(1, best);
        for (const [o, v, lo, hi] of [[a.x, d[0], bx.minX, bx.maxX], [a.y, d[1], bx.minY, bx.maxY], [a.z, d[2], bx.minZ, bx.maxZ]]) {
          if (!v) { if (o < lo || o > hi) t0 = 2; continue; }
          const u = (lo - o) / v, w = (hi - o) / v; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w));
        }
        if (t0 <= t1) best = Math.min(best, t0);
      }
    }
    return best === Infinity ? null : best * len;
  }
  const inside = (x, z, r = 0) => (grid.get(key(cell(x), cell(z))) || []).some((b) => x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r);
  return { segment, inside, size: boxes.length };
}

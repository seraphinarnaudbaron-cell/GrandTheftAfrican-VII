// Surcoût de chaussée pour l'A* : les PNJ longent les bords et ne traversent que si c'est utile.
// routes : terrain.real.routes, [{ pts: [[x, z], ...], largeur }] ; Baie-Nova n'en a pas (surcoût nul).
const CELL = 16, key = (i, j) => i * 100003 + j;

export function createRoadCost(routes = [], { factor = 4 } = {}) {
  const grid = new Map();
  for (const r of routes) {
    const half = (Number(r.largeur) || 4) / 2;
    for (let n = 1; n < r.pts.length; n++) {
      const [ax, az] = r.pts[n - 1], [bx, bz] = r.pts[n], s = [ax, az, bx, bz, half];
      for (let i = Math.floor((Math.min(ax, bx) - half) / CELL); i <= Math.floor((Math.max(ax, bx) + half) / CELL); i++)
        for (let j = Math.floor((Math.min(az, bz) - half) / CELL); j <= Math.floor((Math.max(az, bz) + half) / CELL); j++)
          (grid.get(key(i, j)) ?? grid.set(key(i, j), []).get(key(i, j))).push(s);
    }
  }
  return (x, z) => {
    for (const [ax, az, bx, bz, half] of grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < half) return factor;
    }
    return 1;
  };
}

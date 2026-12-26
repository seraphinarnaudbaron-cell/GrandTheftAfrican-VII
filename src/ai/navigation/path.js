// A* sur grille, exécuté par tranches pour tenir un budget par image (Issue #420). Sans Three.js ni DOM.
// walkable(x, z) -> booléen, en coordonnées monde, fourni par l'appelant.

const DIRS = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]];

export function createPathSearch({ walkable, start, goal, cell = 1, maxNodes = 20000, costAt = () => 1 }) {
  const gx = Math.round(goal.x / cell), gz = Math.round(goal.z / cell);
  const h = (x, z) => { const a = Math.abs(x - gx), b = Math.abs(z - gz); return Math.max(a, b) + (Math.SQRT2 - 1) * Math.min(a, b); };
  const id = (x, z) => x + "," + z;
  const seen = new Map(); // walkable() lit le terrain : un seul appel par point et par recherche
  const free = (x, z) => { const k = id(x, z); let v = seen.get(k); if (v === undefined) seen.set(k, (v = walkable(x * cell, z * cell))); return v; };
  const heap = [], nodes = new Map();
  const push = (n) => { let i = heap.push(n) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p].f <= n.f) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= last.f) break; heap[i] = heap[c]; i = c; }
      heap[i] = last;
    }
    return top;
  };

  const search = { status: "running", path: null, expanded: 0 };
  const sx = Math.round(start.x / cell), sz = Math.round(start.z / cell);
  if (!free(sx, sz) || !free(gx, gz)) search.status = "failed";
  else { const n = { x: sx, z: sz, g: 0, f: h(sx, sz), parent: null, closed: false }; nodes.set(id(sx, sz), n); push(n); }

  /** Développe au plus `budget` nœuds ; renvoie "running", "done" ou "failed". */
  search.step = (budget = 200) => {
    while (search.status === "running" && budget > 0) {
      if (!heap.length || search.expanded >= maxNodes) { search.status = "failed"; break; }
      const n = pop();
      if (n.closed) continue;
      n.closed = true; search.expanded++; budget--;
      if (n.x === gx && n.z === gz) {
        const path = [];
        for (let p = n; p; p = p.parent) path.push({ x: p.x * cell, z: p.z * cell });
        search.path = path.reverse(); search.status = "done"; break;
      }
      for (const [dx, dz, cost] of DIRS) {
        const x = n.x + dx, z = n.z + dz;
        if (!free(x, z) || (dx && dz && (!free(n.x + dx, n.z) || !free(n.x, n.z + dz)))) continue; // pas de coupe de coin
        const k = id(x, z), g = n.g + cost * Math.max(1, costAt(x * cell, z * cell)), old = nodes.get(k);
        if (old && (old.closed || old.g <= g)) continue;
        const next = { x, z, g, f: g + h(x, z), parent: n, closed: false };
        nodes.set(k, next); push(next);
      }
    }
    return search.status;
  };
  return search;
}

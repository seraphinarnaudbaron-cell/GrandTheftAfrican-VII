// Itinéraires sur le graphe de routes d'Elsa (terrain.getRoadGraph()) : logique pure.
// Interface utilisée : graph.nodes[{id,x,z}], graph.neighbors(id) → [{ node, edge }], graph.nearestNode(x, z).

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// A* entre deux nœuds. Renvoie la liste de nœuds (départ et arrivée inclus), ou null si aucun chemin.
export function findPath(graph, fromId, toId) {
  if (fromId === toId) return [graph.getNode(fromId)];
  const goal = graph.getNode(toId);
  const open = new Map([[fromId, 0]]), g = new Map([[fromId, 0]]), prev = new Map(), closed = new Set();
  while (open.size) {
    let cur = null, best = Infinity;
    for (const [id, f] of open) if (f < best) { best = f; cur = id; }
    if (cur === toId) {
      const path = [];
      for (let id = toId; id !== undefined; id = prev.get(id)) path.push(graph.getNode(id));
      return path.reverse();
    }
    open.delete(cur); closed.add(cur);
    for (const { node } of graph.neighbors(cur)) {
      if (closed.has(node.id)) continue;
      const cost = g.get(cur) + dist(graph.getNode(cur), node);
      if (cost < (g.get(node.id) ?? Infinity)) {
        g.set(node.id, cost); prev.set(node.id, cur);
        open.set(node.id, cost + dist(node, goal));
      }
    }
  }
  return null;
}

// Choisit un nœud de route entre `min` et `max` mètres de `center` (apparition hors de vue proche).
// `rng` : () => [0,1[ (graine pour les tests). Renvoie un nœud ou null.
export function pickNodeAround(graph, center, min, max, rng = Math.random, filter = null) {
  const ok = graph.nodes.filter(n => { const d = Math.hypot(n.x - center.x, n.z - center.z); return d >= min && d <= max && (!filter || filter(n)); });
  return ok.length ? ok[Math.floor(rng() * ok.length)] : null;
}

// Nœud de route devant `from` dans la direction `dir` (vecteur {x,z} quelconque), entre `min` et `max` mètres,
// à moins d'environ 37° de l'axe (cos ≥ 0,8). Renvoie un nœud ou null.
export function pickNodeAhead(graph, from, dir, min, max, rng = Math.random, filter = null) {
  const l = Math.hypot(dir.x, dir.z) || 1, ux = dir.x / l, uz = dir.z / l;
  const ok = graph.nodes.filter(n => {
    const dx = n.x - from.x, dz = n.z - from.z, d = Math.hypot(dx, dz);
    return d >= min && d <= max && (dx * ux + dz * uz) / (d || 1) >= 0.8 && (!filter || filter(n));
  });
  return ok.length ? ok[Math.floor(rng() * ok.length)] : null;
}

// Cap (convention de Dante : avant = (sin h, cos h)) pour aller de a vers b.
export const headingTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

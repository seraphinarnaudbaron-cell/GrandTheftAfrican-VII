// Réseau de trottoirs des piétons, dérivé du graphe de routes d'Elsa.
// Aucune dépendance à Three.js ni au DOM (tourne sous Node).
//
// Idée : un piéton marche le long d'une arête de route, décalé latéralement de
// (largeur/2 + écart) : c'est le trottoir. Aux nœuds, il choisit l'arête suivante.
// Convention : « droite » de l'arête a→b = (-uz, ux). Un piéton garde un côté s
// (+1 droite, -1 gauche) relatif à son sens de marche.

const WALKABLE = ["avenue", "street", "coastal"];

export function createNetwork(graph, { types = WALKABLE, sidewalkGap = 1.5 } = {}) {
  const allowed = new Set(types);
  const nodes = new Map();
  const edges = new Map();
  const adj = new Map();
  for (const n of graph.nodes || []) { nodes.set(n.id, n); adj.set(n.id, []); }
  for (const e of graph.edges || []) {
    if (!allowed.has(e.type)) continue;
    const a = nodes.get(e.a), b = nodes.get(e.b);
    if (!a || !b) continue;
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    if (length < 1) continue;
    const width = e.width ?? 10;
    edges.set(e.id, {
      id: e.id, a: e.a, b: e.b, type: e.type, width, length,
      ux: dx / length, uz: dz / length,
      ax: a.x, az: a.z, ay: a.y ?? 0, by: b.y ?? 0,
      offset: width / 2 + sidewalkGap,
    });
    adj.get(e.a).push(e.id);
    adj.get(e.b).push(e.id);
  }

  const out = { x: 0, y: 0, z: 0 };

  /** Point du trottoir à l'abscisse t (m depuis a), côté s, sens dir. Objet réutilisé. */
  function pointOn(e, t, s, dir) {
    const lat = s * dir * e.offset;
    out.x = e.ax + e.ux * t - e.uz * lat;
    out.z = e.az + e.uz * t + e.ux * lat;
    out.y = e.ay + (e.by - e.ay) * (t / e.length);
    return out;
  }

  /** Direction sortante de l'arête e depuis le nœud nodeId. */
  function outward(e, nodeId) {
    return nodeId === e.a ? [e.ux, e.uz] : [-e.ux, -e.uz];
  }

  /** Choisit l'arête suivante en arrivant à nodeId par fromId (tout droit favorisé). */
  function pickNext(nodeId, fromId, rng) {
    const from = edges.get(fromId);
    const list = (adj.get(nodeId) || []).filter((id) => id !== fromId);
    if (!list.length) return choice(from, nodeId, true);
    const [fx, fz] = outward(from, nodeId);
    const weights = list.map((id) => {
      const [cx, cz] = outward(edges.get(id), nodeId);
      const straight = -(fx * cx + fz * cz); // 1 = tout droit
      return straight > 0.7 ? 3 : straight > -0.7 ? 1.2 : 0.4;
    });
    let r = rng() * weights.reduce((s, w) => s + w, 0), k = 0;
    while (k < list.length - 1 && (r -= weights[k]) > 0) k++;
    return choice(edges.get(list[k]), nodeId, false);
  }

  /** Arête qui éloigne le plus du point (tx, tz) (fuite). */
  function pickAway(nodeId, fromId, tx, tz) {
    const n = nodes.get(nodeId);
    let best = null, bestScore = -Infinity;
    const list = (adj.get(nodeId) || []).filter((id) => id !== fromId);
    if (!list.length) return choice(edges.get(fromId), nodeId, true);
    const ax = n.x - tx, az = n.z - tz, d = Math.hypot(ax, az) || 1;
    for (const id of list) {
      const e = edges.get(id);
      const [cx, cz] = outward(e, nodeId);
      const score = (cx * ax + cz * az) / d;
      if (score > bestScore) { bestScore = score; best = e; }
    }
    return choice(best, nodeId, false);
  }

  function choice(e, nodeId, uturn) {
    const dir = nodeId === e.a ? 1 : -1;
    return { edgeId: e.id, dir, t: dir > 0 ? 0 : e.length, uturn };
  }

  /** Arête de trottoir la plus proche d'un point (balayage complet : à appeler peu). */
  function nearestEdge(x, z, maxDist = Infinity) {
    let best = null, bd = maxDist;
    for (const e of edges.values()) {
      const t = Math.max(0, Math.min(e.length, (x - e.ax) * e.ux + (z - e.az) * e.uz));
      const d = Math.hypot(x - (e.ax + e.ux * t), z - (e.az + e.uz * t));
      if (d < bd) { bd = d; best = { edge: e, t, distance: d }; }
    }
    return best;
  }

  // Passages piétons (Elsa, `graph.crosswalks`) : un par branche de carrefour à feux, a et b côté trottoir.
  const crosswalks = new Map();
  for (const c of graph.crosswalks || []) {
    if (c && c.a && c.b && Number.isFinite(c.a.x + c.a.z + c.b.x + c.b.z)) crosswalks.set(c.nodeId + ":" + c.edgeId, c);
  }
  /** Passage qui traverse la branche `edgeId` du nœud `nodeId`, ou null (le piéton traverse alors en diagonale). */
  const crosswalkAt = (nodeId, edgeId) => crosswalks.get(nodeId + ":" + edgeId) || null;

  return { nodes, edges, adj, pointOn, outward, pickNext, pickAway, nearestEdge, crosswalkAt, crosswalks };
}

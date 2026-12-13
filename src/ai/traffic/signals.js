// Feux tricolores : deux phases par carrefour (axe 0 = est-ouest, axe 1 = nord-sud).
// Les nœuds du graphe avec `signal: true` (Elsa) en sont équipés ; le déphasage varie d'un nœud à l'autre.

export const SIGNAL_DEFAULTS = { green: 10, yellow: 2, allRed: 1.5 };

export function createSignals(network, opts = {}) {
  const { green, yellow, allRed } = { ...SIGNAL_DEFAULTS, ...opts };
  const phase = green + yellow + allRed;
  const cycle = phase * 2;
  const offsets = new Map();
  const ids = [];
  for (const n of network.nodes.values()) if (n.signal) { ids.push(n.id); offsets.set(n.id, ((Math.imul(n.id + 1, 2654435761) >>> 0) / 4294967296) * cycle); }

  const axisOf = (edge) => (Math.abs(edge.dirX ?? (edge.bx - edge.ax)) >= Math.abs(edge.dirZ ?? (edge.bz - edge.az)) ? 0 : 1);

  /** État d'un axe au nœud à l'instant t : "green" | "yellow" | "red". */
  function stateOfAxis(nodeId, axis, t) {
    const off = offsets.get(nodeId);
    if (off === undefined) return null;
    let u = (t + off) % cycle;
    if (axis === 1) u = (u + phase) % cycle;
    if (u < green) return "green";
    if (u < green + yellow) return "yellow";
    return "red";
  }
  const hasSignal = (nodeId) => offsets.has(nodeId);
  /** État vu par un véhicule qui arrive sur `edge` au nœud (null = pas de feu). */
  const stateFor = (nodeId, edge, t) => stateOfAxis(nodeId, axisOf(edge), t);

  return { ids, cycle, hasSignal, stateOfAxis, stateFor, axisOf };
}

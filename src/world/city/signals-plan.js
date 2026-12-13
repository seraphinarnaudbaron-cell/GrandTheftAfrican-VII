// Feux tricolores : placement des poteaux et couleurs d'état (logique pure, testable sous Node).
//
// Entrée : `game.traffic.getSignalHeads(x, z, rayon)` de Gaia :
//   [{ nodeId, x, y, z, half, states:[axe0, axe1], approaches:[{ edgeId, axis, ux, uz }] }]
//   (ux, uz) = direction depuis le nœud le long de la route d'où arrivent les voitures.
// Un poteau par approche, au coin droit du conducteur, juste avant le carrefour, tête tournée vers lui.

export const POLE_HEIGHT = 5.2;
export const LENS_Y = { red: 5.05, yellow: 4.6, green: 4.15 }; // hauteur des feux au-dessus du sol (m)

/**
 * Un poteau par approche de chaque nœud à feux.
 * `heading` : avant du feu = (sin h, cos h) = direction d'où arrivent les voitures.
 */
export function planSignals(heads) {
  const poles = [];
  for (const h of heads) {
    const half = h.half ?? 7;
    for (const a of h.approaches) {
      const len = Math.hypot(a.ux, a.uz) || 1;
      const ux = a.ux / len, uz = a.uz / len;
      const rx = uz, rz = -ux; // droite du conducteur qui arrive (il roule vers -u)
      poles.push({
        key: `${h.nodeId}:${a.axis}`, nodeId: h.nodeId, axis: a.axis, edgeId: a.edgeId,
        x: h.x + ux * (half + 1) + rx * (half + 1.2),
        y: h.y ?? 0,
        z: h.z + uz * (half + 1) + rz * (half + 1.2),
        heading: Math.atan2(ux, uz),
        state: h.states?.[a.axis] ?? "red",
      });
    }
  }
  return poles;
}

/** Quel feu est allumé : [rouge, orange, vert] (booléens). État inconnu => rouge. */
export function lensOn(state) {
  return [state !== "green" && state !== "yellow", state === "yellow", state === "green"];
}

export const LENS_COLORS = [[1, 0.12, 0.08], [1, 0.75, 0.1], [0.1, 1, 0.3]];
export const LENS_OFF = 0.1; // facteur de luminosité d'un feu éteint

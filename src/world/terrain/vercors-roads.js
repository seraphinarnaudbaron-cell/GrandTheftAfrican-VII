// Graphe routier des routes RÉELLES du Vercors (BD TOPO, IGN ; Issue #334) : même forme que `roads.js` (nodes, edges, getEdge, nearestEdge...),
// pour la minimap, la circulation de Gaia et les autres modules. Pur (aucun Three.js).
// Seules les routes carrossables y entrent (goudron, empierrée, rond-point) : les chemins, sentiers et escaliers restent dans `terrain.real.routes`
// (visibles dans le maillage, utilisables à pied), jamais pour les voitures. Les tracés sont simplifiés (2 m) puis découpés en arêtes de 4 à 60 m.

import { ROAD_TYPES } from "./commun.js";
import { largeurChaussee } from "./vercors-profil.js";

/** Nature BD TOPO -> type de route du jeu (ROAD_TYPES) pour les routes carrossables. */
export const NATURE_TO_TYPE = { "Route à 1 chaussée": "street", "Route à 2 chaussées": "highway", "Type autoroutier": "highway", "Rond-point": "street", "Route empierrée": "country" };
const WIDTH_DEFAULT = { "Route à 1 chaussée": 6, "Route à 2 chaussées": 12, "Type autoroutier": 14, "Rond-point": 6, "Route empierrée": 4 };

/** Douglas-Peucker sur [[x, z], ...], tolérance `tol` (m). */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop(), [ax, az] = pts[i], [bx, bz] = pts[j], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    let m = -1, md = tol;
    for (let k = i + 1; k < j; k++) { const d = Math.abs((pts[k][0] - ax) * dz - (pts[k][1] - az) * dx) / l; if (d > md) { md = d; m = k; } }
    if (m >= 0) { keep[m] = 1; stack.push([i, m], [m, j]); }
  }
  return pts.filter((_, k) => keep[k]);
}

/** @param {Array} routes  `terrain.real.routes` (repère du jeu)  @param {(x:number,z:number)=>number} heightAt */
export function buildRealRoadGraph(routes, heightAt) {
  const nodes = [], edges = [], byKey = new Map();
  const nodeAt = (x, z) => {
    const k = `${Math.round(x)}:${Math.round(z)}`; // fusion des extrémités à 1 m près
    let n = byKey.get(k);
    if (!n) { n = { id: nodes.length, x, y: heightAt(x, z), z, edges: [], kind: "bend", signal: false }; nodes.push(n); byKey.set(k, n); }
    return n;
  };
  for (const r of routes) {
    const type = NATURE_TO_TYPE[r.nature];
    if (!type || r.pont) continue; // pas de pont : la hauteur du jeu est celle du sol, la voiture tomberait dans la vallée
    const T = ROAD_TYPES[type], width = r.largeurJeu ?? largeurChaussee(r); // une seule règle de largeur (vercors-profil.js, #515)
    const lanes = r.voies >= 1 ? Math.min(4, r.voies) : width >= 9 ? T.lanes : 2;
    let pts = simplify(r.pts, 2), dens = [pts[0]];
    for (let i = 1; i < pts.length; i++) { // découpe les longs tronçons en arêtes de 60 m au plus
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], k = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 60));
      for (let u = 1; u <= k; u++) dens.push([ax + ((bx - ax) * u) / k, az + ((bz - az) * u) / k]);
    }
    for (let i = 0; i + 1 < dens.length; i++) {
      let na = nodeAt(...dens[i]), nb = nodeAt(...dens[i + 1]);
      if (na === nb) continue;
      const inverse = r.sens === "Sens inverse";
      if (inverse) [na, nb] = [nb, na];
      const length = Math.hypot(nb.x - na.x, nb.z - na.z);
      const e = { id: edges.length, a: na.id, b: nb.id, type, width, lanes, speed: T.speed, flatten: false, length,
        ax: na.x, ay: na.y, az: na.z, bx: nb.x, by: nb.y, bz: nb.z, dirX: (nb.x - na.x) / length, dirZ: (nb.z - na.z) / length };
      if (r.sens === "Sens direct" || inverse) e.oneway = 1; // de a vers b seulement (convention de Gaia, voir roads.js)
      e.bd = { nature: r.nature, importance: r.importance, largeur: r.largeur, voies: r.voies, sens: r.sens }; // attributs BD TOPO bruts, lus par la règle de circulation de Gaia (#335, #459)
      na.edges.push(e.id); nb.edges.push(e.id); edges.push(e);
    }
  }
  for (const n of nodes) { const d = n.edges.length; n.kind = d >= 3 ? "intersection" : d === 2 ? "bend" : "end"; }

  // Hachage spatial (cases de 100 m) pour nearestEdge : plusieurs milliers d'arêtes, pas de balayage linéaire.
  const CELL = 100, cells = new Map(), key = (i, j) => `${i}:${j}`;
  for (const e of edges) {
    const m = e.width / 2 + 2;
    for (let i = Math.floor((Math.min(e.ax, e.bx) - m) / CELL); i <= Math.floor((Math.max(e.ax, e.bx) + m) / CELL); i++)
      for (let j = Math.floor((Math.min(e.az, e.bz) - m) / CELL); j <= Math.floor((Math.max(e.az, e.bz) + m) / CELL); j++) { const k = key(i, j); (cells.get(k) ?? cells.set(k, []).get(k)).push(e); }
  }
  const closest = (e, x, z) => {
    const t = Math.max(0, Math.min(1, ((x - e.ax) * e.dirX + (z - e.az) * e.dirZ) / e.length)), px = e.ax + e.dirX * e.length * t, pz = e.az + e.dirZ * e.length * t;
    return { t, x: px, y: e.ay + (e.by - e.ay) * t, z: pz, distance: Math.hypot(x - px, z - pz) };
  };
  // Impasses de sens unique (#536) : nœuds où l'on peut ARRIVER par une arête sans qu'aucune AUTRE arête permette d'en repartir légalement (`oneway` = a vers b).
  // L'orientation vient de `sens_de_circulation` de la BD TOPO (« Sens direct » = ordre de numérisation) : c'est la donnée, pas une erreur du graphe, mais elle
  // peut être inversée à la source ; un routeur doit éviter d'entrer dans ces arêtes sauf pour s'y rendre. Format : [{ node, arrivals: [id d'arêtes] }].
  const canLeave = (e, n) => !e.oneway || e.a === n, canEnter = (e, n) => !e.oneway || e.b === n;
  const traps = [];
  for (const n of nodes) {
    if (n.edges.length < 2) continue;
    const es = n.edges.map((id) => edges[id]), arrivals = es.filter((e) => canEnter(e, n.id) && !es.some((o) => o !== e && canLeave(o, n.id))).map((e) => e.id);
    if (arrivals.length) traps.push({ node: n.id, arrivals });
  }
  return {
    nodes, edges, traps, blocks: [], crosswalks: [], roundabouts: [], real: true,
    getNode: (id) => nodes[id], getEdge: (id) => edges[id],
    neighbors: (id) => nodes[id].edges.map((eid) => { const e = edges[eid]; return { node: nodes[e.a === id ? e.b : e.a], edge: e }; }),
    nearestNode(x, z, filter) { let best = null, bd = Infinity; for (const n of nodes) { if (filter && !filter(n)) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; } } return best; },
    /** Arête la plus proche (rayon de recherche ≈ 150 m) : { edge, t, x, y, z, distance } ou null. */
    nearestEdge(x, z) {
      let best = null;
      for (let r = 0; r <= 1 && !best; r++) {
        const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
        for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const e of cells.get(key(i, j)) ?? []) { const c = closest(e, x, z); if (!best || c.distance < best.distance) best = { edge: e, ...c }; }
      }
      return best;
    },
  };
}

// GPS (Enzo, #739) : calcul et suivi d'un itinéraire sur le graphe de routes. Logique pure, sans DOM ni Three.js.
// Réutilise l'A* de la police (src/ai/police/roads.js) sur terrain.getRoadGraph() (Elsa).
import { findPath } from "../../ai/police/roads.js";

export const CONFIG = {
  ecartMax: 35,   // m : au-delà de cette distance au tracé, on recalcule
  delaiMin: 1,    // s entre deux recalculs pour écart (hors changement de destination)
  arrivee: 12,    // m : plus de tracé quand on est sur place
};

// Renvoie { points: [{x,z}], longueur } de `depart` à `arrivee`, ou null si le réseau ne les relie pas.
export function calculerItineraire(graph, depart, arrivee) {
  const a = graph.nearestNode(depart.x, depart.z), b = graph.nearestNode(arrivee.x, arrivee.z);
  if (!a || !b) return null;
  const chemin = findPath(graph, a.id, b.id);
  if (!chemin) return null;
  const points = [depart, ...chemin, arrivee].map(p => ({ x: p.x, z: p.z }));
  return { points, longueur: longueur(points) };
}

export function longueur(points) {
  let l = 0;
  for (let i = 1; i < points.length; i++) l += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return l;
}

// Point du tracé le plus proche de p : { segment, x, z, distance }.
export function plusProche(points, p) {
  let best = null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const x = a.x + dx * t, z = a.z + dz * t, distance = Math.hypot(p.x - x, p.z - z);
    if (!best || distance < best.distance) best = { segment: i, x, z, distance };
  }
  return best;
}

// Suivi : update(graph, position, destination, dt) renvoie les points restant à parcourir ([] si rien à tracer).
export function createGps(config = CONFIG) {
  let route = null, cle = "", depuis = 0;
  return {
    update(graph, position, destination, dt = 0) {
      depuis += dt;
      if (!graph || !position || !destination || Math.hypot(destination.x - position.x, destination.z - position.z) < config.arrivee) {
        route = null; cle = ""; return [];
      }
      const c = `${destination.x.toFixed(1)},${destination.z.toFixed(1)}`;
      let proche = route && plusProche(route.points, position);
      if (c !== cle || (proche && proche.distance > config.ecartMax && depuis >= config.delaiMin)) {
        cle = c; depuis = 0;
        route = calculerItineraire(graph, position, destination);
        proche = route && plusProche(route.points, position);
      }
      if (!route) return [];
      route.points.splice(0, proche.segment - 1);   // la partie déjà parcourue disparaît
      return [{ x: proche.x, z: proche.z }, ...route.points.slice(1)];
    },
  };
}

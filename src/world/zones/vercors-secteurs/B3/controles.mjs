// Contrôles du secteur B3 (compte vi) : distances aux routes, bâtiments et eau des données réelles.
// `objets.json` ne reçoit que des objets réels, avec leur `source` (claude/vercors-details.md).
import { readFileSync } from "node:fs";

const lire = (n) => JSON.parse(readFileSync(new URL(`../../../terrain/data/villard-5m.${n}.json`, import.meta.url)));
export const ZONE = { x0: -800, x1: -400, z0: -400, z1: 0 };

const distSeg = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};
const dedans = (x, z, p) => {
  let d = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d;
  return d;
};
const distPoly = (x, z, p) => (dedans(x, z, p) ? 0 : Math.min(...p.map((a, i) => distSeg(x, z, a, p[(i + 1) % p.length]))));
const distLigne = (x, z, p) => Math.min(Infinity, ...p.slice(1).map((b, i) => distSeg(x, z, p[i], b)));

export function donnees() {
  const proche = (e) => e.pts.some(([x, z]) => x > ZONE.x0 - 100 && x < ZONE.x1 + 100 && z > ZONE.z0 - 100 && z < ZONE.z1 + 100);
  return { routes: lire("routes").filter(proche), bati: lire("bati").filter(proche), eau: lire("hydro").filter(proche) };
}
const demiLargeur = (r) => (r.largeur > 0 ? r.largeur : 3) / 2;

/** Distances du point au bord de la route, au mur et à l'eau les plus proches. */
export function ecarts(x, z, d) {
  return {
    route: Math.min(Infinity, ...d.routes.map((r) => distLigne(x, z, r.pts) - demiLargeur(r))),
    bati: Math.min(Infinity, ...d.bati.map((b) => distPoly(x, z, b.pts))),
    eau: Math.min(Infinity, ...d.eau.map((e) => distLigne(x, z, e.pts))),
  };
}

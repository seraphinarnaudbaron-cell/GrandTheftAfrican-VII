// Palmiers de Xavier (#166) : dans les parcs les plus proches de la mer, les arbres deviennent des palmiers (on remplace, on n'ajoute pas).
// L'arbre garde son identifiant, sa place et son collider de tronc (`getTrees()`), avec `species: "palm"` ; seul le dessin change.
import { buildPalm } from "../../art/props/index.js";
import { bakeByCell } from "./transit.js";

export const PALM_CAP = 70;          // exemplaires au plus (≈ 180 triangles chacun : ≤ 14 000)
export const PALM_COAST = 450;       // m : distance à l'eau au-delà de laquelle un parc garde ses arbres
export const PALM_SEEDS = [31, 35, 15, 6, 23, 9]; // graines choisies par Xavier : 156 à 180 triangles, hauteurs de 6 à 10 m
export const PALM_VARIANTS = PALM_SEEDS.length;

/** Distance (m, pas de 25) du point à l'eau la plus proche dans 8 directions ; Infinity au-delà de `max`. */
export function waterDistance(isWater, x, z, max = PALM_COAST) {
  let best = Infinity;
  for (let a = 0; a < 8; a++) {
    const dx = Math.cos(a * Math.PI / 4), dz = Math.sin(a * Math.PI / 4);
    for (let d = 25; d <= max && d < best; d += 25) if (isWater(x + dx * d, z + dz * d)) { best = d; break; }
  }
  return best;
}

/** Marque `species: "palm"` sur les arbres des parcs (`kind: "park"`) les plus proches de l'eau, parc entier, jusqu'à `cap`. Rend les arbres marqués. */
export function markPalms(parks, isWater, { cap = PALM_CAP } = {}) {
  if (typeof isWater !== "function") return [];
  const near = parks.filter((p) => p.kind === "park").map((p) => ({ p, d: waterDistance(isWater, p.cx, p.cz) }))
    .filter((q) => q.d < Infinity).sort((a, b) => a.d - b.d || a.p.id - b.p.id);
  const out = [];
  for (const { p } of near) {
    if (out.length + p.trees.length > cap) continue;
    for (const t of p.trees) { t.species = "palm"; out.push(t); }
  }
  return out;
}

export function buildPalms(palms) {
  const models = [];
  for (const seed of PALM_SEEDS) models.push(buildPalm(seed));
  const items = palms.map((t, i) => ({ x: t.x, y: t.y, z: t.z, ry: (i * 2.39996) % (Math.PI * 2), variant: i % PALM_VARIANTS }));
  return bakeByCell(items, models, { name: "city-palms", maxDistance: 500 });
}

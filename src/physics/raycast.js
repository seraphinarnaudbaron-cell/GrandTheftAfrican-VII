// Géométrie de rayons (Nils). Fonctions pures, sans dépendance au jeu : testables sous Node.
//
// Repère du jeu (voir src/vehicles/model.js) : Y vers le haut, avant d'un véhicule = (sin h, cos h),
// droite = (-cos h, sin h). Un rayon est { ox, oy, oz } + direction NORMALISÉE { dx, dy, dz }.
// Toutes les fonctions renvoient la distance le long du rayon, ou null si rien n'est touché
// avant `maxDist`. Origine déjà DANS un volume : distance 0.

const EPS = 1e-9;

/** Test « slab » rayon contre boîte alignée sur les axes. Boîte : { minX, maxX, minY, maxY, minZ, maxZ }. */
export function rayAabb(ox, oy, oz, dx, dy, dz, box, maxDist = Infinity) {
  let tMin = 0, tMax = maxDist;
  // X
  if (Math.abs(dx) < EPS) { if (ox < box.minX || ox > box.maxX) return null; }
  else {
    let t1 = (box.minX - ox) / dx, t2 = (box.maxX - ox) / dx;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }
  // Y
  if (Math.abs(dy) < EPS) { if (oy < box.minY || oy > box.maxY) return null; }
  else {
    let t1 = (box.minY - oy) / dy, t2 = (box.maxY - oy) / dy;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }
  // Z
  if (Math.abs(dz) < EPS) { if (oz < box.minZ || oz > box.maxZ) return null; }
  else {
    let t1 = (box.minZ - oz) / dz, t2 = (box.maxZ - oz) / dz;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }
  return tMin <= maxDist ? tMin : null;
}

/**
 * Rayon contre la boîte orientée d'un véhicule (état de Dante : x, y = pieds/sol, z, heading ;
 * taille `size` = { w, h, l } en m). Tangage et roulis ignorés (boîte posée à plat sur `y`).
 */
export function rayVehicle(ox, oy, oz, dx, dy, dz, state, size, maxDist = Infinity) {
  const s = Math.sin(state.heading), c = Math.cos(state.heading);
  // Repère local : x = droite (-c, s), z = avant (s, c).
  const rx = ox - state.x, rz = oz - state.z;
  const lox = -c * rx + s * rz, loz = s * rx + c * rz;
  const ldx = -c * dx + s * dz, ldz = s * dx + c * dz;
  return rayAabb(lox, oy - state.y, loz, ldx, dy, ldz,
    { minX: -size.w / 2, maxX: size.w / 2, minY: 0, maxY: size.h, minZ: -size.l / 2, maxZ: size.l / 2 }, maxDist);
}

/**
 * Rayon contre le terrain `heightAt(x, z)` par marche à pas croissant puis dichotomie.
 * Le pas grandit avec la distance (0,5 m près de l'origine) : un relief plus fin que le pas pourrait
 * être manqué à longue portée (acceptable pour un terrain lisse, pentes ≤ 0,45).
 * Origine sous le sol : distance 0.
 */
export function rayTerrain(ox, oy, oz, dx, dy, dz, heightAt, maxDist, step0 = 0.5) {
  if (oy <= heightAt(ox, oz)) return 0;
  let tPrev = 0, t = 0;
  while (t < maxDist) {
    t = Math.min(maxDist, t + step0 + t * 0.01);
    if (oy + dy * t <= heightAt(ox + dx * t, oz + dz * t)) {
      let lo = tPrev, hi = t;
      for (let i = 0; i < 12; i++) {
        const m = (lo + hi) / 2;
        if (oy + dy * m <= heightAt(ox + dx * m, oz + dz * m)) hi = m; else lo = m;
      }
      return hi;
    }
    tPrev = t;
    if (t >= maxDist) break;
  }
  return null;
}

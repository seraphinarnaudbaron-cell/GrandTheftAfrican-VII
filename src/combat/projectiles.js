// Contacts des projectiles (Iris) : rebond de la grenade et véhicules en mouvement.
// Fonctions sans état, testables sous Node. Repère des véhicules : celui de `src/physics/raycast.js`
// (avant = (sin h, 0, cos h), y = dessous de la caisse, taille `params.size` { w, h, l }).

export const BOUNCE = {
  restitution: 0.35,   // part de la vitesse conservée le long de la normale
  friction: 0.7,       // part de la vitesse conservée le long de la surface
  restSpeed: 1.5,      // sous cette vitesse sur une surface à peu près plate, la grenade s'immobilise (m/s)
  restNormalY: 0.7,
  offset: 0.03,        // décollement de la surface après un contact (m)
};

/** Le véhicule dont la boîte contient le point : { vehicle, normal, point } (face la plus proche) ou null. */
export function vehicleAt(vehicles, p, ignoreId) {
  for (const v of vehicles || []) {
    const s = v.state, size = v.params?.size;
    if (!s || !size || v.id === ignoreId) continue;
    const sin = Math.sin(s.heading), cos = Math.cos(s.heading);
    const rx = p.x - s.x, rz = p.z - s.z, ly = p.y - s.y;
    const lx = -cos * rx + sin * rz, lz = sin * rx + cos * rz;
    const hw = size.w / 2, hl = size.l / 2;
    if (Math.abs(lx) >= hw || Math.abs(lz) >= hl || ly <= 0 || ly >= size.h) continue;
    // Faces : profondeur d'enfoncement, normale locale (le dessous est ignoré : le sol est là).
    const faces = [[hw - lx, 1, 0, 0], [hw + lx, -1, 0, 0], [size.h - ly, 0, 1, 0], [hl - lz, 0, 0, 1], [hl + lz, 0, 0, -1]];
    const [depth, nx, ny, nz] = faces.reduce((a, b) => (b[0] < a[0] ? b : a));
    const normal = { x: -cos * nx + sin * nz, y: ny, z: sin * nx + cos * nz };
    return { vehicle: v, normal, point: { x: p.x + normal.x * depth, y: p.y + normal.y * depth, z: p.z + normal.z * depth } };
  }
  return null;
}

/** Normale d'une surface fixe touchée en partant de `from` dans la direction `dir`. */
export function surfaceNormal(game, hit, from, dir, len) {
  if (hit.kind === "terrain" && game.terrain?.getHeightAt) {
    const { x, z } = hit.point, h = game.terrain.getHeightAt, e = 0.25;
    const n = { x: (h(x - e, z) - h(x + e, z)) / (2 * e), y: 1, z: (h(x, z - e) - h(x, z + e)) / (2 * e) };
    const l = Math.hypot(n.x, n.y, n.z);
    return { x: n.x / l, y: n.y / l, z: n.z / l };
  }
  // Bâtiments (boîtes alignées sur les axes) : on sonde chaque axe séparément pour trouver la face touchée.
  const n = { x: 0, y: 0, z: 0 };
  for (const a of ["x", "y", "z"]) {
    if (Math.abs(dir[a]) < 1e-6) continue;
    const axis = { x: 0, y: 0, z: 0 };
    axis[a] = Math.sign(dir[a]);
    const probe = game.physics?.raycastHit?.(from, axis, Math.abs(dir[a]) * len + 0.05, {});
    if (probe && probe.kind === hit.kind && probe.id === hit.id) n[a] = -axis[a];
  }
  const l = Math.hypot(n.x, n.y, n.z);
  if (l > 0) return { x: n.x / l, y: n.y / l, z: n.z / l };
  return { x: -dir.x, y: -dir.y, z: -dir.z };   // arête ou coin : on repart d'où l'on vient
}

/** Fait rebondir `p` (position et vitesse) sur la surface de normale `n`, qui se déplace à (svx, 0, svz). */
export function bounce(p, n, svx = 0, svz = 0) {
  const rx = p.vx - svx, ry = p.vy, rz = p.vz - svz;
  const vn = rx * n.x + ry * n.y + rz * n.z;
  if (vn >= 0) return;   // s'éloigne déjà
  const f = BOUNCE.friction, k = -vn * BOUNCE.restitution;
  p.vx = (rx - vn * n.x) * f + n.x * k + svx;
  p.vy = (ry - vn * n.y) * f + n.y * k;
  p.vz = (rz - vn * n.z) * f + n.z * k + svz;
}

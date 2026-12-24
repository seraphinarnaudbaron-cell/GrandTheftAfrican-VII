// Règles de placement du centre de Villard-de-Lans (Bo) : un objet ne doit toucher ni route, ni bâtiment, ni cours d'eau.
// Données : BD TOPO (« Source : IGN », Licence Ouverte 2.0) lue via terrain.real (Elsa). Calculs purs, testés sous Node.
export const SECTEUR = { x0: -200, x1: 0, z0: 0, z1: 200 };   // C4b (claude/vercors-secteurs.md)

export function distSegment(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz);
}
export function dansPolygone(x, z, pts) {
  let dedans = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[j];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) dedans = !dedans;
  }
  return dedans;
}
/** Motif de refus (« hors secteur », « bâtiment », « route », « eau ») ou null. `r` : rayon de l'objet au sol (m). */
export function motifRefus(x, z, r, real) {
  if (x - r < SECTEUR.x0 || x + r > SECTEUR.x1 || z - r < SECTEUR.z0 || z + r > SECTEUR.z1) return 'hors secteur';
  for (const b of real.batiments) {
    if (dansPolygone(x, z, b.pts)) return 'bâtiment';
    for (let i = 0; i < b.pts.length; i++) if (distSegment(x, z, b.pts[i], b.pts[(i + 1) % b.pts.length]) < r) return 'bâtiment';
  }
  for (const v of real.routes) for (let i = 1; i < v.pts.length; i++) if (distSegment(x, z, v.pts[i - 1], v.pts[i]) < r + Math.max(v.largeur || 0, 3) / 2) return 'route';
  for (const c of real.hydro) for (let i = 1; i < c.pts.length; i++) if (distSegment(x, z, c.pts[i - 1], c.pts[i]) < r + 2) return 'eau';
  return null;
}

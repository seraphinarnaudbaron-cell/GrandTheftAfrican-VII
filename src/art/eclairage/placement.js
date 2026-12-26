// Calculs purs de l'éclairage de nuit du Vercors (Loïc) : aucun Three.js, aucun DOM, testable sous Node.
// Entrées : routes et emprises BD TOPO de `terrain.real` (repère du jeu : x Est, z Sud, mètres).
export function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }

const CARROSSABLE = new Set(["Route à 1 chaussée", "Route à 2 chaussées", "Rond-point"]);

function distSegment(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2)) : 0;
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz);
}

export function dansPolygone(x, z, pts) {
  let dedans = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) dedans = !dedans;
  }
  return dedans;
}

/** Positions de lampadaires : au bord des routes carrossables, seulement près d'au moins deux bâtiments, jamais sur une chaussée ni dans une emprise. */
export function placerLampadaires(routes, batiments, { pas = 32, proche = 35, ecart = 18, max = 400 } = {}) {
  const centres = (batiments ?? []).map((b) => b.pts.reduce((c, p) => [c[0] + p[0] / b.pts.length, c[1] + p[1] / b.pts.length], [0, 0]));
  const out = [];
  for (const r of routes ?? []) {
    if (!CARROSSABLE.has(r.nature) || r.pont) continue;
    let reste = pas / 2;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], l = Math.hypot(bx - ax, bz - az);
      if (l < 1e-6) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l, d = (r.largeur || 4) / 2 + 0.9;
      for (; reste < l; reste += pas) {
        const x = ax + ux * reste - uz * d, z = az + uz * reste + ux * d;
        let voisins = 0;
        for (const c of centres) if (Math.hypot(c[0] - x, c[1] - z) < proche && ++voisins >= 2) break;
        if (voisins < 2) continue;
        if (out.some((p) => Math.hypot(p.x - x, p.z - z) < ecart)) continue;
        if (routes.some((o) => CARROSSABLE.has(o.nature) && o.pts.some((p, k) => k && distSegment(x, z, o.pts[k - 1], p) < (o.largeur || 4) / 2 + 0.3))) continue;
        if (batiments.some((b) => dansPolygone(x, z, b.pts))) continue;
        out.push({ x, z, vx: uz, vz: -ux }); // (vx, vz) : direction vers la route
      }
      reste -= l;
    }
  }
  if (out.length <= max) return out;
  return out.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, max);
}

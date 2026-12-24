// Place une enseigne contre le mur d'une emprise BD TOPO : le côté (d'au moins 4 m) le plus proche d'une route, juste à l'extérieur.
export function dansPolygone(x, z, pts) {
  let dedans = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[j];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) dedans = !dedans;
  }
  return dedans;
}

export function placerEnseigne(pts, routes, ecart = 0.12) {
  let choix = null;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 4) continue;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    let nx = (bz - az) / L, nz = -(bx - ax) / L;
    if (dansPolygone(mx + nx * 0.2, mz + nz * 0.2, pts)) { nx = -nx; nz = -nz; }
    let d = Infinity;
    for (const r of routes) for (const [px, pz] of r.pts) d = Math.min(d, Math.hypot(px - mx, pz - mz));
    if (!choix || d < choix.d) choix = { d, x: mx + nx * ecart, z: mz + nz * ecart, rot: Math.atan2(nx, nz), largeur: Math.min(5, L * 0.8), nx, nz };
  }
  return choix;
}

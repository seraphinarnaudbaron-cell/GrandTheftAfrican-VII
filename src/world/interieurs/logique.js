// Logique pure des intérieurs (sans Three.js ni DOM) : façade sur rue, collisions de la pièce, sonde de caméra.
// facadeRue est adaptée du prototype d'Aristide (claude/reports/aristide/vercors-centre/devantures/devantures.js).

const distSegment = (px, pz, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
  const u = L ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L)) : 0;
  return Math.hypot(px - a[0] - u * dx, pz - a[1] - u * dz);
};
const dedans = (px, pz, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    if ((P[i][1] > pz) !== (P[j][1] > pz) && px < ((P[j][0] - P[i][0]) * (pz - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  }
  return c;
};

/** Façade de l'emprise `pts` qui regarde la rue la plus proche : milieu (mx, mz), normale sortante (nx, nz), longueur L. */
export function facadeRue(pts, routes, minL = 4) {
  let best = null;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < minL) return;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
    if (dedans(mx + nx * 0.4, mz + nz * 0.4, pts)) { nx = -nx; nz = -nz; }
    let d = Infinity;
    for (const r of routes) for (let k = 1; k < r.pts.length; k++) d = Math.min(d, distSegment(mx + nx * 3, mz + nz * 3, r.pts[k - 1], r.pts[k]));
    const score = d - Math.min(L, 12) * 0.3;
    if (!best || score < best.score) best = { mx, mz, nx, nz, L, score };
  });
  return best;
}

/**
 * Collisions à pied dans une pièce centrée sur (ox, oz). Renvoie resoudre(from, to, capsule) => {x,y,z},
 * au contrat de game.player.setCollisionResolver. Les axes sont testés séparément pour glisser le long des meubles.
 */
export function collisionsPiece(boites, piece, ox, oz) {
  const obst = boites.filter((q) => q.nom !== 'sol' && q.y < 1.7 && q.y + q.h > 0.15);
  const mx = piece.largeur / 2, mz = piece.profondeur / 2;
  const sortie = { x: 0, y: 0, z: 0 };
  return (from, to, capsule) => {
    const r = capsule?.radius ?? 0.3;
    const libre = (x, z) => !obst.some((q) => Math.abs(x - q.x) < q.l / 2 + r && Math.abs(z - q.z) < q.p / 2 + r);
    const borne = (v, m) => Math.max(-m + r, Math.min(m - r, v));
    const fx = from.x - ox, fz = from.z - oz;
    let x = borne(to.x - ox, mx), z = borne(to.z - oz, mz);
    if (!libre(x, fz)) x = fx;
    if (!libre(x, z)) z = fz;
    sortie.x = ox + x; sortie.y = to.y; sortie.z = oz + z;
    return sortie;
  };
}

/** Sonde de caméra (origin, dir, max) => distance au mur ou au plafond : la caméra reste dans la pièce. */
export function sondePiece(piece, ox, oy, oz, marge = 0.15) {
  const min = [ox - piece.largeur / 2 + marge, oy + marge, oz - piece.profondeur / 2 + marge];
  const max = [ox + piece.largeur / 2 - marge, oy + piece.hauteur - marge, oz + piece.profondeur / 2 - marge];
  return (o, d, maxDist) => {
    let t = Infinity;
    [[o.x, d.x], [o.y, d.y], [o.z, d.z]].forEach(([p, v], i) => {
      if (v > 1e-6) t = Math.min(t, Math.max(0, (max[i] - p) / v));
      else if (v < -1e-6) t = Math.min(t, Math.max(0, (min[i] - p) / v));
    });
    return t < maxDist ? t : null;
  };
}

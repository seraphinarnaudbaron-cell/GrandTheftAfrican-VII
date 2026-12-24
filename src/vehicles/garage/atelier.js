// Atelier du Vercors (Du) : la carte réelle n'a pas de ville, donc pas de POI « garage-mods ». On en place un sur la chaussée la plus proche du départ.
export function choisirPoint(routes, depart, min = 25) {
  let best = null, d2 = Infinity;
  for (const r of routes || []) {
    if (r.pont || !/chaussée|Route/i.test(r.nature)) continue;
    for (let i = 0; i < r.pts.length; i++) {
      const [x, z] = r.pts[i]; const d = (x - depart.x) ** 2 + (z - depart.z) ** 2;
      if (d < min * min || d >= d2) continue;
      const [ax, az] = r.pts[Math.max(0, i - 1)], [bx, bz] = r.pts[Math.min(r.pts.length - 1, i + 1)];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      d2 = d; best = { x, z, largeur: r.largeur || 5, nx: -(bz - az) / len, nz: (bx - ax) / len };   // normale à la route (pour poser le panneau à côté)
    }
  }
  return best;
}

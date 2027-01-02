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

// Garages réels de Villard-de-Lans (relevés par Io : claude/reports/io/positions.json ; © les contributeurs OpenStreetMap, ODbL). Repère du jeu : x Est, z Sud, mètres.
export const GARAGES_REELS = [{ nom: 'Garage de la Bourne', x: -288.9, z: -143.4 }, { nom: 'Garage des Bains', x: 53.1, z: 390.8 }];
/** Pour chaque garage, la zone est sur la chaussée la plus proche (on y accède au volant) ; sans route connue, au point réel. */
export const ateliersVercors = (routes) => GARAGES_REELS.map((g) => ({ ...(choisirPoint(routes, g, 0) || { x: g.x, z: g.z, largeur: 5, nx: 1, nz: 0 }), nom: g.nom }));

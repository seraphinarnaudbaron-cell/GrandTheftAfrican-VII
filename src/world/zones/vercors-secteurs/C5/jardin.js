// Jardin d'un chalet (écart 2 de la relecture #664) : clôture en bois autour, chemin de la porte à la route. Pur, testé sous Node.
// pose = { x, z, rot }, demiL / demiP = demi-emprise en plan. Renvoie des triangles [x, y, z] par couleur. `libre(x, z)` = false sur route ou bâtiment voisin.
export const BOIS = 0x7a5330, TERRE = 0x8b7355;
export function jardin(pose, demiL, demiP, route, hauteur, libre = () => true, marge = 3) {
  const c = Math.cos(pose.rot), s = Math.sin(pose.rot);
  const monde = (u, v) => [pose.x + u * c + v * s, pose.z - u * s + v * c];
  const tris = { [BOIS]: [], [TERRE]: [] };
  const quad = (couleur, a, b, d, e) => tris[couleur].push(a, b, d, a, d, e);
  const planche = (p, q, bas, haut) => quad(BOIS, [p[0], hauteur(...p) + bas, p[1]], [q[0], hauteur(...q) + bas, q[1]], [q[0], hauteur(...q) + haut, q[1]], [p[0], hauteur(...p) + haut, p[1]]);
  const L = demiL + marge, P = demiP + marge;
  const cotes = [[[-L, P], [-L, -P]], [[-L, -P], [L, -P]], [[L, -P], [L, P]], [[L, P], [1.4, P]], [[-1.4, P], [-L, P]]];   // portillon de 2,8 m devant la porte
  for (const [a, b] of cotes) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / 2));
    for (let i = 0; i < n; i++) {
      const p = monde(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n), q = monde(a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n);
      if (!libre(...p) || !libre(...q)) continue;
      planche(p, q, 0.35, 0.47); planche(p, q, 0.7, 0.82);
      const d = [p[0] + (q[0] - p[0]) * (0.12 / Math.hypot(q[0] - p[0], q[1] - p[1])), p[1] + (q[1] - p[1]) * (0.12 / Math.hypot(q[0] - p[0], q[1] - p[1]))];
      planche(p, d, -0.1, 1.0);   // poteau
    }
  }
  if (route) {
    const depart = monde(0, demiP), dx = route[0] - depart[0], dz = route[1] - depart[1], long = Math.hypot(dx, dz);
    if (long > 0.5 && long < 60) {
      const nx = (-dz / long) * 0.7, nz = (dx / long) * 0.7, n = Math.ceil(long);
      const pt = (t, k) => { const x = depart[0] + dx * t + nx * k, z = depart[1] + dz * t + nz * k; return [x, hauteur(x, z) + 0.06, z]; };
      for (let i = 0; i < n; i++) quad(TERRE, pt(i / n, -1), pt((i + 1) / n, -1), pt((i + 1) / n, 1), pt(i / n, 1));
    }
  }
  return tris;
}
export function routeLaPlusProche(x, z, routes) {
  let best = null, d = Infinity;
  for (const r of routes) for (let i = 0; i + 1 < r.pts.length; i++) {
    const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], l = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)) : 0;
    const q = [ax + t * (bx - ax), az + t * (bz - az)], k = Math.hypot(x - q[0], z - q[1]);
    if (k < d) { d = k; best = q; }
  }
  return best && { point: best, distance: d };
}

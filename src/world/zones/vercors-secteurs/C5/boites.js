// Boîtes alignées (format des colliders de la ville) couvrant l'emprise tournée d'un chalet, par tranches de `pas` m selon x. Pur, testé sous Node.
export function boitesEmprise(cx, cz, rot, demiL, demiP, minY, maxY, pas = 1) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const coins = [[-demiL, -demiP], [demiL, -demiP], [demiL, demiP], [-demiL, demiP]].map(([u, v]) => [cx + u * c + v * s, cz - u * s + v * c]);
  const x0 = Math.min(...coins.map((p) => p[0])), x1 = Math.max(...coins.map((p) => p[0]));
  const n = Math.max(1, Math.ceil((x1 - x0) / pas - 1e-9)), boites = [];
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, z = [];
    coins.forEach((p, k) => {                       // sommets dans la tranche + intersections des côtés avec ses bords
      const q = coins[(k + 1) % 4];
      if (p[0] >= a - 1e-9 && p[0] <= b + 1e-9) z.push(p[1]);
      for (const x of [a, b]) if ((p[0] - x) * (q[0] - x) < 0) z.push(p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]));
    });
    if (z.length) boites.push({ minX: a, maxX: b, minY, maxY, minZ: Math.min(...z), maxZ: Math.max(...z) });
  }
  return boites;
}

// Splines : lissage de polylignes (Catmull-Rom), partagé par les routes et la rivière.

/**
 * Densifie une polyligne par Catmull-Rom. Renvoie [{ x, z, ctrl }] : `ctrl` = indice du point de contrôle
 * si le point en est un (les points de contrôle sont conservés exactement), sinon -1.
 */
export function catmullRom(points, spacing) {
  const out = []; // { x, z, ctrl: indice du point de contrôle ou -1 }
  const n = points.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(i + 2, n - 1)];
    const steps = Math.max(1, Math.round(Math.hypot(p2.x - p1.x, p2.z - p1.z) / spacing));
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z), ctrl: s === 0 ? i : -1 });
    }
  }
  out.push({ x: points[n - 1].x, z: points[n - 1].z, ctrl: n - 1 });
  return out;
}

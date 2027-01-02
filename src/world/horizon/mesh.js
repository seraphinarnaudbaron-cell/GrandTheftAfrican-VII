// Géométrie du relief lointain (pure, testable sous Node).
export function buildHorizon(meta, grid) {
  const { colonnes: nx, lignes: nz, pas, x0, z0, trou, offsetY } = meta;
  const alt = (i, j) => grid[j * nx + i] / 10;
  const position = new Float32Array(nx * nz * 3), color = new Float32Array(nx * nz * 3), index = [];
  const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  const step = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const n = (j * nx + i) * 3, h = alt(i, j);
    position.set([x0 + i * pas, h - offsetY, z0 + j * pas], n);
    const dx = alt(Math.min(i + 1, nx - 1), j) - alt(Math.max(i - 1, 0), j);
    const dz = alt(i, Math.min(j + 1, nz - 1)) - alt(i, Math.max(j - 1, 0));
    const slope = Math.hypot(dx, dz) / (2 * pas);
    // Été, comme les captures de juin 2025 : massifs boisés, roche dans les pentes raides, pas de neige.
    let c = mix([0.17, 0.20, 0.09], [0.025, 0.065, 0.035], step(0.08, 0.25, slope));   // prairie -> sapins
    c = mix(c, [0.25, 0.24, 0.22], step(0.7, 1.05, slope));                            // roche
    color.set(c, n);
  }
  const inHole = (i, j) => Math.abs(x0 + (i + 0.5) * pas) < trou && Math.abs(z0 + (j + 0.5) * pas) < trou;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (inHole(i, j)) continue;
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  // Jupe verticale autour du trou : ferme le jour entre le maillage fin et le grossier.
  const pos = Array.from(position), col = Array.from(color), ci = Math.round((-trou - x0) / pas), cj = Math.round((-trou - z0) / pas), m = Math.round(2 * trou / pas);
  const ring = [];
  for (let k = 0; k < m; k++) ring.push([ci + k, cj]);
  for (let k = 0; k < m; k++) ring.push([ci + m, cj + k]);
  for (let k = 0; k < m; k++) ring.push([ci + m - k, cj + m]);
  for (let k = 0; k < m; k++) ring.push([ci, cj + m - k]);
  const low = pos.length / 3;
  for (const [i, j] of ring) {
    const n = (j * nx + i) * 3;
    pos.push(position[n], position[n + 1] - 60, position[n + 2]);
    col.push(color[n], color[n + 1], color[n + 2]);
  }
  ring.forEach(([i, j], k) => {
    const next = (k + 1) % ring.length, [i2, j2] = ring[next];
    const a = j * nx + i, b = j2 * nx + i2, c = low + k, d = low + next;
    index.push(a, b, c, b, d, c);
  });
  return { position: new Float32Array(pos), color: new Float32Array(col), index: new Uint32Array(index) };
}

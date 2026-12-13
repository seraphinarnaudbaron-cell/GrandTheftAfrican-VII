// Image de minimap : fond hillshadé + routes, en RGBA brut (Uint8ClampedArray).
// Pur (pas de DOM, pas de Three.js) : l'appelant en fait un ImageData / une texture.
//
//   const m = renderMapImage(terrain, { size: 512 });
//   ctx.putImageData(new ImageData(m.data, m.width, m.height), 0, 0);
//   const { px, py } = m.worldToPixel(x, z);       // position du joueur sur l'image
//
// Le haut de l'image est -z (nord), la droite est +x (est).

const ZONE_RGB = {
  downtown: [150, 150, 145], residential: [135, 148, 108], beach: [220, 205, 150],
  countryside: [120, 150, 80], hills: [130, 135, 85], mountain: [125, 118, 108], lake: [60, 125, 145], desert: [215, 180, 120], river: [60, 125, 145], military: [112, 118, 98],
};
const ROAD_RGB = { avenue: [70, 70, 76], street: [95, 95, 100], highway: [240, 195, 70], coastal: [200, 200, 205], country: [235, 160, 80] };
const LIGHT = (() => { const v = [-0.5, 0.8, -0.35]; const l = Math.hypot(...v); return v.map((c) => c / l); })();

/**
 * @param {object} t  terrain (createTerrain ou module index)
 * @param {{ size?: number, roads?: boolean, region?: {minX:number,maxX:number,minZ:number,maxZ:number} }} [opts]
 *   size : côté de l'image en pixels (défaut 512). region : zone du monde à montrer (défaut : toute la carte).
 */
export function renderMapImage(t, opts = {}) {
  const N = opts.size ?? 512;
  const r = opts.region ?? t.bounds;
  const w = r.maxX - r.minX, h = r.maxZ - r.minZ, mppX = w / N, mppY = h / N;
  const data = new Uint8ClampedArray(N * N * 4);

  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const x = r.minX + (px + 0.5) * mppX, z = r.minZ + (py + 0.5) * mppY;
    const ht = t.getHeightAt(x, z), n = t.getNormalAt(x, z), zone = t.getZoneAt(x, z);
    const shade = Math.max(0.35, n.x * LIGHT[0] + n.y * LIGHT[1] + n.z * LIGHT[2]);
    let c;
    if (zone === "sea") { const d = Math.min(1, -ht / 20); c = [60 - 40 * d, 130 - 70 * d, 180 - 60 * d]; }
    else c = ZONE_RGB[zone].map((v) => v * (0.55 + 0.6 * shade));
    const o = (py * N + px) * 4;
    data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
  }

  const worldToPixel = (x, z) => ({ px: (x - r.minX) / mppX, py: (z - r.minZ) / mppY });
  const pixelToWorld = (px, py) => ({ x: r.minX + px * mppX, z: r.minZ + py * mppY });

  if (opts.roads !== false) {
    for (const e of t.roads.edges) {
      const rad = Math.max(0.8, e.width / 2 / Math.min(mppX, mppY));
      const col = ROAD_RGB[e.type];
      for (let s = 0; s <= e.length; s += Math.min(mppX, mppY) / 2) {
        const { px: cx, py: cy } = worldToPixel(e.ax + e.dirX * s, e.az + e.dirZ * s);
        const R = Math.ceil(rad);
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
          if (dx * dx + dy * dy > rad * rad) continue;
          const X = Math.floor(cx) + dx, Y = Math.floor(cy) + dy;
          if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
          const o = (Y * N + X) * 4;
          data[o] = col[0]; data[o + 1] = col[1]; data[o + 2] = col[2];
        }
      }
    }
  }
  return { width: N, height: N, data, region: r, metersPerPixel: { x: mppX, z: mppY }, worldToPixel, pixelToWorld };
}

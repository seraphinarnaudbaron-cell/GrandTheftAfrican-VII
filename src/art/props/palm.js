// Palmier stylisé (silhouette typique du sud de la Californie : tronc élancé et légèrement courbé, couronne de palmes retombantes).
// Idée de d5 non sourcée par la recherche (Issue #166). `buildPalm(seed)` -> { geometry, height, triangles } : fonction pure et
// déterministe. Origine au pied du tronc, +y vers le haut, mètres. Géométrie fusionnée à couleurs par sommet (position, normal, color).
import * as THREE from '../../render/three.js';
import { mulberry32, hashSeed, hashString } from '../vehicles/rng.js';
import { accumulator, triangleCount } from './build.js';

const TRUNK = [[0.46, 0.38, 0.30], [0.40, 0.33, 0.26]];   // deux teintes de bagues, alternées
const FROND_BASE = [0.22, 0.46, 0.2], FROND_TIP = [0.34, 0.6, 0.27], FROND_OLD = [0.5, 0.42, 0.2];

export function buildPalm(seed = 0) {
  const rng = mulberry32(hashSeed(seed, hashString('palm')));
  const rH = rng(), rLean = rng(), rAz = rng(), rN = rng(), rCoco = rng(), rRot = rng();
  const H = 5.5 + 4.5 * rH;                                  // 5,5 à 10 m
  const lean = 0.35 + 1.1 * rLean, az = rAz * Math.PI * 2;   // flèche du tronc (m) au sommet et direction
  const a = accumulator();

  // --- tronc : tube effilé à 6 pans, 5 tronçons, courbe quadratique en x/z ---
  const rings = 6, sides = 6, ringPts = [], ringNor = [];
  const at = (s) => { const k = lean * s * s; return [k * Math.cos(az), H * s, k * Math.sin(az)]; };
  for (let i = 0; i < rings; i++) {
    const s = i / (rings - 1), c = at(s), r = 0.28 - 0.12 * s;
    const pts = [], nrs = [];
    for (let j = 0; j < sides; j++) { const t = (j / sides) * Math.PI * 2 + rRot; pts.push([c[0] + r * Math.cos(t), c[1], c[2] + r * Math.sin(t)]); nrs.push([Math.cos(t), 0, Math.sin(t)]); }
    ringPts.push(pts); ringNor.push(nrs);
  }
  for (let i = 0; i < rings - 1; i++) {
    const C = TRUNK[i % 2];
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides, A = ringPts[i][j], B = ringPts[i][k], Cc = ringPts[i + 1][k], D = ringPts[i + 1][j];
      const nA = ringNor[i][j], nB = ringNor[i][k], nC = ringNor[i + 1][k], nD = ringNor[i + 1][j];
      a.tri([A, D, B], [nA, nD, nB], [C, C, C]);
      a.tri([B, D, Cc], [nB, nD, nC], [C, C, C]);
    }
  }

  // --- couronne : palmes en bandes courbes (3 tronçons), des deux faces ---
  const top = at(1), nF = 8 + Math.floor(rN * 3);            // 8 à 10 palmes
  for (let f = 0; f < nF; f++) {
    const ang = (f / nF) * Math.PI * 2 + rRot + (rng() - 0.5) * 0.35, L = 2.6 + 0.9 * rng(), old = f === 0 && rng() < 0.5;
    const dir = [Math.cos(ang), Math.sin(ang)], perp = [-dir[1], dir[0]];
    const path = [], widths = [];
    for (let k = 0; k <= 3; k++) {
      const t = k / 3, d = L * t, y = L * (0.5 * t - (old ? 1.5 : 0.95) * t * t);   // arc puis retombée (palme morte : retombe plus)
      path.push([top[0] + dir[0] * d, top[1] + 0.15 + y, top[2] + dir[1] * d]);
      widths.push(0.5 * Math.pow(1 - t, 0.7) + 0.02);
    }
    const colAt = (t) => (old ? FROND_OLD : FROND_BASE.map((c, i) => c + (FROND_TIP[i] - c) * t));
    for (let k = 0; k < 3; k++) {
      const p0 = path[k], p1 = path[k + 1], w0 = widths[k], w1 = widths[k + 1];
      const L0 = [p0[0] + perp[0] * w0, p0[1], p0[2] + perp[1] * w0], R0 = [p0[0] - perp[0] * w0, p0[1], p0[2] - perp[1] * w0];
      const L1 = [p1[0] + perp[0] * w1, p1[1], p1[2] + perp[1] * w1], R1 = [p1[0] - perp[0] * w1, p1[1], p1[2] - perp[1] * w1];
      const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], e2 = [perp[0], 0, perp[1]];
      let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const ln = Math.hypot(...n) || 1; n = n.map((v) => v / ln); if (n[1] < 0) n = n.map((v) => -v);   // dessus vers le haut
      const nb = n.map((v) => -v), c0 = colAt(k / 3), c1 = colAt((k + 1) / 3);
      a.tri([L0, R0, L1], [n, n, n], [c0, c0, c1]); a.tri([R0, R1, L1], [n, n, n], [c0, c1, c1]);       // dessus
      a.tri([L0, L1, R0], [nb, nb, nb], [c0, c1, c0]); a.tri([R0, L1, R1], [nb, nb, nb], [c0, c1, c1]);  // dessous
    }
  }

  // --- noix de coco (une graine sur deux) : 3 octaèdres sous la couronne ---
  if (rCoco < 0.5) for (let i = 0; i < 3; i++) a.geo(new THREE.OctahedronGeometry(0.12, 0).translate(top[0] + 0.2 * Math.cos(i * 2.1), top[1] - 0.15, top[2] + 0.2 * Math.sin(i * 2.1)), [0.3, 0.24, 0.12]);

  const geometry = a.build();
  return { geometry, height: H, triangles: triangleCount(geometry) };
}

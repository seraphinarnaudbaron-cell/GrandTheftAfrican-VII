// Lili : mobilier urbain du secteur D5 (potelet, jardinière, bac de tri). Couleurs aux sommets, une géométrie par modèle (mêmes formes que assets/decor/lili/).
import * as THREE from '../../../../render/three.js';
import { accumulator, triangleCount } from '../../../../art/props/build.js';

const fini = (a, height, radius) => { const geometry = a.build(); return { geometry, height, radius, triangles: triangleCount(geometry) }; };
const cyl = (a, rh, rb, h, y, c) => a.geo(new THREE.CylinderGeometry(rh, rb, h, 8, 1).translate(0, y + h / 2, 0), c);

export function potelet() {
  const a = accumulator(), noir = [0.12, 0.12, 0.13];
  cyl(a, 0.09, 0.09, 0.04, 0, noir); cyl(a, 0.04, 0.045, 0.76, 0.04, noir); cyl(a, 0.042, 0.042, 0.07, 0.8, [0.9, 0.9, 0.9]); cyl(a, 0.065, 0.04, 0.12, 0.87, noir);
  return fini(a, 0.99, 0.09);
}
export function jardiniere() {
  const a = accumulator(), bois = [0.45, 0.3, 0.19], vert = [0.25, 0.48, 0.22], fleurs = [[0.8, 0.15, 0.15], [0.92, 0.74, 0.08], [0.8, 0.35, 0.55]];
  a.box(1, 0.34, 0.4, 0, 0.23, 0, bois); a.box(0.1, 0.43, 0.42, -0.46, 0.215, 0, bois); a.box(0.1, 0.43, 0.42, 0.46, 0.215, 0, bois);
  for (let i = 0; i < 8; i++) {
    const x = -0.35 + i * 0.1, z = i % 2 ? 0.07 : -0.07;
    a.geo(new THREE.ConeGeometry(0.08, 0.16, 4).translate(x, 0.48, z), vert); a.box(0.05, 0.04, 0.05, x, 0.56, z, fleurs[i % 3]);
  }
  return fini(a, 0.58, 0.54);
}
export function bac_de_tri() {
  const a = accumulator(), noir = [0.12, 0.12, 0.12];
  for (const [x, cuve, couv] of [[-0.34, [0.55, 0.56, 0.58], [0.91, 0.72, 0]], [0.34, [0.18, 0.42, 0.24], [0.18, 0.42, 0.24]]]) {
    a.box(0.6, 0.9, 0.6, x, 0.55, 0, cuve); a.box(0.64, 0.09, 0.64, x, 1.045, 0, couv); a.box(0.28, 0.07, 0.02, x, 0.865, 0.305, noir);
    a.box(0.5, 0.1, 0.1, x, 0.05, -0.2, noir);
  }
  return fini(a, 1.09, 0.75);
}
export const PIECES = { potelet, jardiniere, bac_de_tri };

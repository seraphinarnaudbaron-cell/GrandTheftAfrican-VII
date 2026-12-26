// Wa : clôtures, murets, portails et haie. Géométries ORIGINALES écrites en code (boîtes colorées), aucun fichier ni texture externes.
// Repère d'une pièce : longueur le long de X (centrée), base à y = 0. Budget : 300 triangles au plus par pièce (assets/decor/README.md).
import * as THREE from '../../../src/render/three.js';

function piece(boites) {
  const pos = [], nor = [], col = [];
  for (const [l, h, e, x, y, z, couleur, rz = 0] of boites) {
    const b = new THREE.BoxGeometry(l, h, e).toNonIndexed();
    if (rz) b.rotateZ(rz);
    b.translate(x, y, z);
    const c = new THREE.Color(couleur);
    pos.push(...b.attributes.position.array); nor.push(...b.attributes.normal.array);
    for (let i = 0; i < b.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    b.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return { geometry: g };
}
const serie = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const BOIS = '#8a6a45', BOIS2 = '#6f5336', METAL = '#3d4448', PIERRE = ['#9a948a', '#87827a', '#a8a296'], FEUILLE = '#3f6b32';

export const PIECES = {
  wa_cloture_bois: () => piece([...serie(9, (i) => [0.12, 1.0, 0.03, -0.96 + i * 0.24, 0.55, 0.03, BOIS]), [2, 0.08, 0.04, 0, 0.35, 0, BOIS2], [2, 0.08, 0.04, 0, 0.85, 0, BOIS2]]),
  wa_cloture_lisses: () => piece([[0.12, 1.1, 0.12, -0.94, 0.55, 0, BOIS2], [0.12, 1.1, 0.12, 0.94, 0.55, 0, BOIS2], [2, 0.12, 0.05, 0, 0.45, 0, BOIS], [2, 0.12, 0.05, 0, 0.9, 0, BOIS]]),
  wa_grillage: () => piece([[0.07, 1.5, 0.07, -0.96, 0.75, 0, METAL], [0.07, 1.5, 0.07, 0.96, 0.75, 0, METAL], ...serie(5, (i) => [2, 0.02, 0.02, 0, 0.2 + i * 0.3, 0, METAL]), ...serie(11, (i) => [0.015, 1.25, 0.015, -0.8 + i * 0.16, 0.8, 0, METAL])]),
  wa_muret_pierre: () => piece([...serie(12, (i) => [0.48, 0.24, 0.4, -0.75 + (i % 4) * 0.5 + (Math.floor(i / 4) % 2) * 0.01, 0.12 + Math.floor(i / 4) * 0.25, 0, PIERRE[(i * 5) % 3]]), [2.02, 0.08, 0.48, 0, 0.79, 0, PIERRE[2]]]),
  wa_pilier_pierre: () => piece([...serie(4, (i) => [0.5, 0.3, 0.5, 0, 0.15 + i * 0.31, 0, PIERRE[i % 3]]), [0.62, 0.1, 0.62, 0, 1.3, 0, PIERRE[1]]]),
  wa_portail_bois: () => piece([[0.18, 1.4, 0.18, -1.5, 0.7, 0, BOIS2], [0.18, 1.4, 0.18, 1.5, 0.7, 0, BOIS2], ...serie(14, (i) => [0.14, 1.05, 0.04, -1.3 + i * 0.2, 0.65, 0.02, BOIS]), [2.8, 0.09, 0.05, 0, 0.3, 0, BOIS2], [2.8, 0.09, 0.05, 0, 1.0, 0, BOIS2]]),
  wa_portail_metal: () => piece([[0.14, 1.7, 0.14, -1.5, 0.85, 0, METAL], [0.14, 1.7, 0.14, 1.5, 0.85, 0, METAL], ...serie(15, (i) => [0.04, 1.3, 0.04, -1.33 + i * 0.19, 0.8, 0, METAL]), [2.85, 0.07, 0.06, 0, 0.2, 0, METAL], [2.85, 0.07, 0.06, 0, 1.4, 0, METAL]]),
  // Haie (retouche demandée par d5, #592) : verts plus clairs, blocs de tailles, hauteurs et profondeurs inégales ; une seule pièce, aucun appel de plus.
  wa_haie: () => piece([[2.02, 0.6, 0.55, 0, 0.3, 0, '#76a852'], ...[[-0.78, 0.52, 0.46, 0.62, '#5c8c3e'], [-0.36, 0.44, 0.66, 0.52, '#6a9a47'], [0.04, 0.5, 0.38, 0.66, '#4f7d36'], [0.46, 0.46, 0.58, 0.56, '#639343'], [0.82, 0.4, 0.3, 0.6, '#57873a']].map(([x, l, h, e, c], i) => [l, h, e, x, 0.55 + h / 2, (i % 2 ? 0.03 : -0.03), c])]),
};
export const triangles = (g) => g.attributes.position.count / 3;

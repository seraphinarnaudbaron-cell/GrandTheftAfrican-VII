// Pièces rurales du secteur E1 (Nino) : géométries procédurales originales (CC0, aucun fichier importé, aucune texture).
// Origine au sol, au centre ; la longueur suit l'axe X. Couleurs par sommet.
import * as THREE from '../../../src/render/three.js';
import { mergeGeometries, colored } from '../../../src/art/vehicles/geom.js';
import { PIECES as WA } from '../../decor/wa/pieces.mjs';

const box = (w, h, d, x, y, z, c, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); return colored(g.translate(x, y, z), c); };
const cyl = (r, len, x, y, z, c, axe = 'y', seg = 7) => {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  if (axe === 'x') g.rotateZ(Math.PI / 2); if (axe === 'z') g.rotateX(Math.PI / 2);
  return colored(g.translate(x, y, z), c);
};
const fin = (parts) => ({ geometry: mergeGeometries(parts) });

export const E1_PIECES = {
  e1_tas_bois: () => { const p = [], bois = [0x8a5a34, 0x9b6a3f, 0x76482a];   // bûches empilées sous une planche
    for (let rang = 0; rang < 3; rang++) for (let i = 0; i < 7 - rang; i++) p.push(cyl(0.13, 0.5, -0.81 + rang * 0.135 + i * 0.27, 0.13 + rang * 0.23, 0, bois[(i + rang) % 3], 'z', 6));
    p.push(box(2.1, 0.05, 0.7, 0, 0.78, 0, 0x4a4d50)); return fin(p); },
  e1_boite_lettres: () => fin([box(0.09, 1, 0.09, 0, 0.5, 0, 0x5c4632), box(0.34, 0.26, 0.24, 0, 1.12, 0, 0x2f5d46), box(0.36, 0.04, 0.27, 0, 1.27, 0, 0x24473a), box(0.2, 0.025, 0.01, 0, 1.17, 0.126, 0x111111)]),
  e1_bacs: () => fin([-0.36, 0.36].flatMap((x, i) => [box(0.58, 0.95, 0.6, x, 0.52, 0, i ? 0x4b4f55 : 0x2f6b3a), box(0.62, 0.08, 0.66, x, 1.04, 0, i ? 0xd2b32c : 0x255630), cyl(0.09, 0.62, x, 0.09, -0.25, 0x141414, 'x', 6)])),
  e1_potager: () => { const p = [box(3.2, 0.12, 2, 0, 0.06, 0, 0x4d3726)];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) p.push(colored(new THREE.ConeGeometry(0.12, 0.2 + 0.12 * ((i + r) % 3), 5).translate(-1.35 + i * 0.385, 0.24, -0.72 + r * 0.48), r % 2 ? 0x5f8f3a : 0x3f7a35));
    return fin(p); },
  e1_botte_foin: () => fin([cyl(0.6, 1.2, 0, 0.6, 0, 0xc2a24e, 'x', 12), cyl(0.42, 1.22, 0, 0.6, 0, 0xab8c3f, 'x', 10), cyl(0.2, 1.24, 0, 0.6, 0, 0xc2a24e, 'x', 8)]),
  e1_abreuvoir: () => fin([box(1.6, 0.4, 0.6, 0, 0.4, 0, 0x8b8f92), box(1.46, 0.02, 0.46, 0, 0.605, 0, 0x44708a), box(0.12, 0.2, 0.55, -0.65, 0.1, 0, 0x6b6e70), box(0.12, 0.2, 0.55, 0.65, 0.1, 0, 0x6b6e70)]),
  e1_remorque: () => fin([box(2.6, 0.08, 1.5, 0, 0.72, 0, 0x6d4a2c), box(2.6, 0.45, 0.07, 0, 0.98, 0.72, 0x7c5533), box(2.6, 0.45, 0.07, 0, 0.98, -0.72, 0x7c5533), box(0.07, 0.45, 1.5, -1.27, 0.98, 0, 0x7c5533),
    cyl(0.42, 0.2, -0.35, 0.42, 0.86, 0x17181a, 'z', 10), cyl(0.42, 0.2, -0.35, 0.42, -0.86, 0x17181a, 'z', 10), cyl(0.17, 0.22, -0.35, 0.42, 0.87, 0x9a3b2c, 'z', 8), cyl(0.17, 0.22, -0.35, 0.42, -0.87, 0x9a3b2c, 'z', 8),
    box(1.3, 0.08, 0.09, 1.9, 0.7, 0, 0x33363a), box(0.07, 0.66, 0.07, 2.4, 0.36, 0, 0x33363a)]),
  e1_bouteilles_gaz: () => fin([-0.19, 0.19].flatMap((x, i) => [cyl(0.155, 0.55, x, 0.3, 0, i ? 0x2b5ea8 : 0xb3342a, 'y', 10), cyl(0.06, 0.1, x, 0.62, 0, 0x55585c, 'y', 6)])),
};

export const PIECES = { ...E1_PIECES, wa_cloture_lisses: WA.wa_cloture_lisses, wa_cloture_bois: WA.wa_cloture_bois, wa_muret_pierre: WA.wa_muret_pierre, wa_haie: WA.wa_haie };

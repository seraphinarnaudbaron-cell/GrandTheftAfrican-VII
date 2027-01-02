// Voitures garées de D2 : modèles du jeu (src/art/vehicles), fusionnés par type de matériau pour limiter les appels de dessin.
// Décor seulement : pas de collision, on ne peut pas monter dedans.
import * as THREE from "../../../../render/three.js";
import { buildVehicle } from "../../../../art/vehicles/index.js";

const TAILLES = { city_hatch: { l: 3.9, w: 1.7, h: 1.5 }, sport_coupe: { l: 4.4, w: 1.9, h: 1.3 }, suv: { l: 4.6, w: 2, h: 1.8 }, van: { l: 4.8, w: 2, h: 2.2 } };
const PEINTURES = [0xb8bcc2, 0x23252a, 0xf2f2f2, 0x8e2b25, 0x2e4d7a];
const signature = (m) => [m.type, m.color?.getHex(), m.roughness, m.metalness, m.transparent, m.opacity, m.vertexColors, m.side, m.emissive?.getHex()].join("|");
// Les peintures ne diffèrent que par la teinte (et un peu la rugosité) : la teinte passe dans les couleurs de sommets, un seul matériau.
const estPeinture = (m) => m.vertexColors && m.color.getHex() !== 0xffffff;

export function fusionnerVoitures(liste, hauteur) {
  const lots = new Map();
  liste.forEach((v, i) => {
    const voiture = buildVehicle({ type: v.modele, size: TAILLES[v.modele], color: v.couleur ?? PEINTURES[i % PEINTURES.length], seed: 7919 * (i + 1) });
    if (!voiture) return;
    voiture.position.set(v.x, hauteur(v.x, v.z), v.z); voiture.rotation.set(0, v.rot, 0);
    voiture.updateMatrixWorld(true);
    voiture.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      geo.applyMatrix4(o.matrixWorld);
      const peinture = estPeinture(o.material);
      if (peinture) {
        const c = geo.attributes.color, t = o.material.color, teinte = new Float32Array(c.count * 3);
        for (let j = 0; j < c.count; j++) { teinte[j * 3] = c.getX(j) * t.r; teinte[j * 3 + 1] = c.getY(j) * t.g; teinte[j * 3 + 2] = c.getZ(j) * t.b; }
        geo.setAttribute("color", new THREE.BufferAttribute(teinte, 3));
      }
      const k = peinture ? "peinture" : signature(o.material);
      let lot = lots.get(k);
      if (!lot) {
        const material = peinture ? o.material.clone() : o.material;
        if (peinture) { material.color.set(0xffffff); material.roughness = 0.48; material.metalness = 0.06; }
        lot = { material, geos: [] };
      }
      lot.geos.push(geo); lots.set(k, lot);
    });
  });
  const groupe = new THREE.Group(); groupe.name = "voitures-D2";
  for (const { material, geos } of lots.values()) {
    const geometry = new THREE.BufferGeometry();
    for (const nom of ["position", "normal", "color"]) {
      if (!geos[0].attributes[nom]) continue;
      const taille = geos[0].attributes[nom].itemSize, tout = new Float32Array(geos.reduce((n, g) => n + g.attributes.position.count * taille, 0));
      let ou = 0;
      for (const g of geos) { const a = g.attributes[nom]; for (let i = 0; i < a.count; i++) for (let c = 0; c < taille; c++) tout[ou++] = a.getComponent(i, c); }
      geometry.setAttribute(nom, new THREE.BufferAttribute(tout, taille));
    }
    geos.forEach((g) => g.dispose());
    groupe.add(new THREE.Mesh(geometry, material));
  }
  return groupe;
}

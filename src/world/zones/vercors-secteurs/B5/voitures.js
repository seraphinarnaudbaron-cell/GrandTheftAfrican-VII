// Véhicules garés de B5 : fusion reprise de D2/voitures.js (Ty), avec teintes de parc et boue en bas de caisse (Te).
// Décor seulement : pas de collision, on ne peut pas monter dedans.
import * as THREE from "../../../../render/three.js";
import { buildVehicle } from "../../../../art/vehicles/index.js";

const TAILLES = { city_hatch: { l: 3.9, w: 1.7, h: 1.5 }, sport_coupe: { l: 4.4, w: 1.9, h: 1.3 }, suv: { l: 4.6, w: 2, h: 1.8 }, van: { l: 4.8, w: 2, h: 2.2 } };
const PEINTURES = [0xe9e9e6, 0xe9e9e6, 0x9a9da0, 0x55585c, 0xe9e9e6, 0x1f3a66];
const BOUE = new THREE.Color(0x4a3a28);
const signature = (m) => [m.type, m.color?.getHex(), m.roughness, m.metalness, m.transparent, m.opacity, m.vertexColors, m.side, m.emissive?.getHex()].join("|");
// Les peintures ne diffèrent que par la teinte (et un peu la rugosité) : la teinte passe dans les couleurs de sommets, un seul matériau.
const estPeinture = (m) => m.vertexColors && m.color.getHex() !== 0xffffff;

export function fusionnerVoitures(liste, hauteur) {
  const lots = new Map();
  liste.forEach((v, i) => {
    const voiture = buildVehicle({ type: v.modele, size: TAILLES[v.modele], color: PEINTURES[i % PEINTURES.length], seed: 7919 * (i + 1) });
    if (!voiture) return;
    voiture.position.set(v.x, hauteur(v.x, v.z), v.z); voiture.rotation.set(0, v.rot, 0);
    voiture.updateMatrixWorld(true);
    voiture.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      geo.applyMatrix4(o.matrixWorld);
      const sale = i % 5 < 2;
      const peinture = estPeinture(o.material);
      if (peinture) {
        const c = geo.attributes.color, t = o.material.color, teinte = new Float32Array(c.count * 3);
        for (let j = 0; j < c.count; j++) { teinte[j * 3] = c.getX(j) * t.r; teinte[j * 3 + 1] = c.getY(j) * t.g; teinte[j * 3 + 2] = c.getZ(j) * t.b; }
        if (sale) {
          const p = geo.attributes.position, sol = hauteur(v.x, v.z);
          for (let j = 0; j < p.count; j++) {
            const bord = 0.55 + 0.12 * Math.sin(p.getX(j) * 9 + i) * Math.sin(p.getZ(j) * 11);
            const k = Math.min(1, Math.max(0, (bord - (p.getY(j) - sol)) / 0.25)) * 0.85;
            teinte[j * 3] += (BOUE.r - teinte[j * 3]) * k; teinte[j * 3 + 1] += (BOUE.g - teinte[j * 3 + 1]) * k; teinte[j * 3 + 2] += (BOUE.b - teinte[j * 3 + 2]) * k;
          }
        }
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
  const groupe = new THREE.Group(); groupe.name = "voitures-B5";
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

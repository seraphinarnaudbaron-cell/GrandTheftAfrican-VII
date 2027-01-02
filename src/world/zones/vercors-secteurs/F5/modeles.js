// Sa, secteur F5 : véhicules garés (mes GLB de assets/vehicules/sa/, convertis en géométrie à couleurs de sommets pour l'instanciation).
import * as THREE from "../../../../render/three.js";

const BLANC = [0.72, 0.74, 0.76], GRIS = [0.22, 0.23, 0.25], BLEU = [0.03, 0.07, 0.2], ROUGE = [0.28, 0.03, 0.02];
export const PARC = { gare_suv: ["suv-compact", BLANC], gare_4x4: ["4x4-refuge", GRIS], gare_utilitaire: ["pickup-double", BLANC],
  gare_pickup: ["pickup-ferme", ROUGE], gare_break: ["suv-long", BLEU] };

/** Lit un GLB produit par generer.mjs (positions et normales float, sans index) et fusionne ses nœuds. */
export function geometrieGlb(ab, peinture) {
  const dv = new DataView(ab), nj = dv.getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, nj))), debut = 20 + nj + 8;
  const lire = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView]; return new Float32Array(ab.slice(debut + v.byteOffset, debut + v.byteOffset + v.byteLength)); };
  const pos = [], nor = [], col = [];
  for (const n of j.nodes) for (const p of j.meshes[n.mesh].primitives) {
    const m = j.materials[p.material], c = m.name === "paint" ? peinture : m.pbrMetallicRoughness.baseColorFactor;
    const P = lire(p.attributes.POSITION), N = lire(p.attributes.NORMAL), t = n.translation || [0, 0, 0];
    for (let i = 0; i < P.length; i += 3) { pos.push(P[i] + t[0], P[i + 1] + t[1], P[i + 2] + t[2]); nor.push(N[i], N[i + 1], N[i + 2]); col.push(c[0], c[1], c[2]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export async function chargerModeles(lire = async (u) => (await fetch(u)).arrayBuffer()) {
  const modeles = {};
  for (const [id, [nom, couleur]] of Object.entries(PARC)) {
    const g = geometrieGlb(await lire(new URL(`../../../../../assets/vehicules/sa/${nom}.glb`, import.meta.url)), couleur);
    modeles[id] = () => ({ geometry: g.clone(), triangles: g.getAttribute("position").count / 3 });
  }
  return modeles;
}

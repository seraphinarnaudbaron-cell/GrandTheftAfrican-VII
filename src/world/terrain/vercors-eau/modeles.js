// Pose des modèles de ponts de Wi (`assets/ponts/wi/ponts.mjs`, générés par code, aucun asset tiers) sur les ponts BD TOPO (Soren).
// Au lieu d'un groupe par pont (`versThree` : environ 3 appels de dessin chacun), toutes les boîtes sont regroupées : un InstancedMesh par matériau.
// La pente du tablier est un cisaillement (y += pente·x / L) appliqué ici : les appuis et poteaux restent verticaux.
// Un tracé courbe (écart à la corde > `DROIT`) ne convient pas à ces modèles droits : il garde la dalle de `mesh.js`.

import * as THREE from "../../../render/three.js";
import { COULEURS, creerPont, typePour } from "../../../../assets/ponts/wi/ponts.mjs";

export const DROIT = 0.6; // m : écart maximal du tracé à la corde pour poser un modèle droit
const RETRAIT = 0.12, RETRAIT_BOIS = 0.05; // m : chaussée du modèle sous le tablier, pour que le ruban de route reste visible

/** Vrai si le tracé du pont reste à moins de `DROIT` m de la droite entre ses deux berges. */
export function estDroit(br) {
  const dx = br.b.x - br.a.x, dz = br.b.z - br.a.z, l = Math.hypot(dx, dz);
  return l >= 1 && br.pts.every(([x, z]) => Math.abs((x - br.a.x) * dz - (z - br.a.z) * dx) / l <= DROIT);
}

/** `{ meshes, courbes, types }` : maillages instanciés, ponts à dessiner autrement, nombre de ponts posés par type. */
export function buildModeles(bridges) {
  const parMat = new Map(), courbes = [], types = {};
  const M = new THREE.Matrix4(), R = new THREE.Matrix4(), S = new THREE.Matrix4(), boite = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  for (const br of bridges) {
    if (!estDroit(br)) { courbes.push(br); continue; }
    const dx = br.b.x - br.a.x, dz = br.b.z - br.a.z, longueur = Math.hypot(dx, dz), pente = br.deckB - br.deckA;
    const type = typePour({ longueur, carrossable: br.carrossable });
    const hauteur = Math.max(1.2, br.deckY - br.groundLow + Math.abs(pente) / 2 + 0.2);
    const pont = creerPont(type, { longueur, largeur: br.width, hauteur });
    M.makeTranslation((br.a.x + br.b.x) / 2, br.deckY - (type === "passerelle" ? RETRAIT_BOIS : RETRAIT), (br.a.z + br.b.z) / 2)
      .multiply(R.makeRotationY(-Math.atan2(dz, dx))).multiply(S.makeShear(pente / longueur, 0, 0, 0, 0, 0));
    for (const bo of pont.boites) {
      boite.compose(new THREE.Vector3(...bo.c), q.setFromAxisAngle(Z, bo.rz), new THREE.Vector3(...bo.t)).premultiply(M);
      (parMat.get(bo.mat) ?? parMat.set(bo.mat, []).get(bo.mat)).push(boite.clone());
    }
    types[type] = (types[type] ?? 0) + 1;
  }
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const meshes = [...parMat].map(([mat, liste]) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: COULEURS[mat], roughness: mat === "metal" ? 0.5 : 0.95, metalness: mat === "metal" ? 0.15 : 0 }), liste.length) // métal peu réfléchissant : sans carte d'environnement, 0,6 (valeur de Wi) rend presque noir;
    liste.forEach((matrice, i) => m.setMatrixAt(i, matrice));
    m.name = `terrain-vercors-ponts-${mat}`; m.computeBoundingSphere();
    return m;
  });
  return { meshes, courbes, types };
}

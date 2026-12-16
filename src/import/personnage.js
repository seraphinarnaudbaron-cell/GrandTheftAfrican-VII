// Adaptateur de PERSONNAGE à peau (glTF avec squelette). Contrat : adapters.js. Rend un clone INDÉPENDANT (squelette cloné par SkeletonUtils.clone,
// géométries et matériaux partagés) : deux exemplaires ne se déforment pas l'un l'autre. AUCUNE animation ici : c'est le pilote d'animation
// (Paco, #268) qui tourne les os, par `userData.bones` (nom d'os DU FICHIER, avec points : « upperarm01.L », comme dans le mapping de Colin -> THREE.Bone)
// ou `userData.bonesThree` (nom d'os tel que Three le voit, sans points : « upperarm01L », celui des pistes d'`AnimationMixer`) ; l'adaptateur sert que ce soit par pivots (correspondance
// os <-> pivots de Colin) ou par `AnimationMixer`.
// Entrée de catalogue : taille_m.h (hauteur voulue, en m), avant (+z), os, profil, loin (id d'une version « loin » ; à défaut `<id>_loin` si elle
// existe), lod (m, 30 par défaut), ombre (false), echelle. Exemplaire (`spec`) : { echelle?, foule? } ; `foule: true` => aucune ombre.
import * as THREE from "../render/three.js";
import * as SkeletonUtils from "./vendor/SkeletonUtils.js";
import { exactBox, YAW } from "./box.js";
import { dielectrique } from "./env.js";

function build(src, spec, entry) {
  const model = SkeletonUtils.clone(src);
  const pivot = new THREE.Group(); pivot.add(model);
  pivot.rotation.y = (YAW[entry.avant && String(entry.avant).slice(0, 2)] || 0) + (entry.yaw || 0);   // « +z (déduit… » : on ne lit que « +z »
  pivot.updateMatrixWorld(true);
  const b = exactBox(src, pivot.rotation.y, pivot), s0 = b.getSize(new THREE.Vector3());
  if (!(s0.y > 0)) return null;
  const h = entry.taille_m && entry.taille_m.h;
  const k = (h ? h / s0.y : 1) * (entry.echelle || 1) * (spec.echelle || 1);
  pivot.scale.setScalar(k);
  const c = b.getCenter(new THREE.Vector3()).multiplyScalar(k);
  pivot.position.set(-c.x, -b.min.y * k, -c.z);                 // pieds à y = 0, centré en x et z
  if (entry.metal !== true) dielectrique(pivot);                // métal = 1 sans carte : noir (défaut d'export MakeHuman)
  const bones = {}, bonesThree = {}; let skinned = 0;
  pivot.traverse((o) => {
    if (o.isBone) { bones[o.userData.name || o.name] = o; bonesThree[o.name] = o; }   // GLTFLoader retire les points des noms (« upperarm01.L » -> « upperarm01L ») : le nom du fichier reste dans userData.name
    if (o.isMesh) { o.castShadow = !spec.foule && entry.ombre !== false; o.receiveShadow = true; if (o.isSkinnedMesh) { skinned++; o.frustumCulled = false; } }   // boîte au repos fausse en mouvement
  });
  return { pivot, bones, bonesThree, skinned, size: s0.clone().multiplyScalar(k) };
}

export function adaptPersonnage(src, spec = {}, entry = {}, ctx = null) {
  const main = build(src, spec, entry);
  if (!main || main.skinned === 0) return null;                  // sans peau : ce n'est pas un personnage à animer => repli
  const root = new THREE.Group(); root.add(main.pivot);
  let bonesLoin = null;
  const loinId = entry.loin || (ctx && ctx.entry(`${entry.id}_loin`) ? `${entry.id}_loin` : null), loinSrc = loinId && ctx && ctx.source(loinId);
  if (loinSrc && entry.lod !== 0) {                              // version « loin » : même squelette (noms d'os identiques), beaucoup moins de triangles
    const far = build(loinSrc, spec, { ...(ctx.entry(loinId) || {}), echelle: entry.echelle, taille_m: entry.taille_m || (ctx.entry(loinId) || {}).taille_m, avant: entry.avant, id: loinId });
    if (far && far.skinned) {
      far.pivot.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      const lod = new THREE.LOD(); root.remove(main.pivot); lod.addLevel(main.pivot, 0); lod.addLevel(far.pivot, typeof entry.lod === "number" && entry.lod > 0 ? entry.lod : 30); root.add(lod);
      root.userData.lod = lod; bonesLoin = far.bones;
    }
  }
  const s = main.size, r = Math.max(s.x, s.z) / 2;
  Object.assign(root.userData, {
    kind: "personnage", id: entry.id, external: true, size: { w: s.x, h: s.y, l: s.z },
    collider: entry.collision || { type: "cylindre", rayon: Math.min(r, 0.3), h: s.y },       // les bras en A-pose élargissent la boîte : rayon plafonné
    bones: main.bones, bonesThree: main.bonesThree, bonesLoin, nbOs: Object.keys(main.bones).length, profil: entry.profil, ombres: !spec.foule && entry.ombre !== false, instancier: false,
  });
  return root;
}

/** Repli obligatoire : un « bonhomme » capsule (corps + tête) à la hauteur du catalogue, couleur selon le profil. */
export function personnageFallback(spec = {}, entry = {}) {
  const h = (entry.taille_m && entry.taille_m.h) || 1.75, col = { policier: 0x2b3a67, soldat: 0x5a6b3c }[entry.profil] || 0x8a6f5a;
  const corps = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, h * 0.78, 10), new THREE.MeshLambertMaterial({ color: col })); corps.position.y = h * 0.39;
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshLambertMaterial({ color: 0xc9a68a })); tete.position.y = h * 0.89;
  for (const m of [corps, tete]) { m.castShadow = !spec.foule; m.receiveShadow = true; }
  const root = new THREE.Group(); root.add(corps, tete);
  root.userData = { kind: "personnage", id: entry.id, external: false, size: { w: 0.5, h, l: 0.4 }, collider: { type: "cylindre", rayon: 0.25, h }, bones: {}, nbOs: 0, profil: entry.profil, ombres: !spec.foule, instancier: false };
  return root;
}

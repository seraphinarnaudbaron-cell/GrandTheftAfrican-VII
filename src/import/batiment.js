// Adaptateur de BÂTIMENT (un modèle posé à une position ; un lot de bâtiments dans un seul fichier se découpe avec tools/split-pack.mjs).
// Contrat : adapters.js. Entrée de catalogue : taille_m.h (hauteur ; l'échelle en découle), avant, etages, entrees, collision ; facultatifs :
// yaw, lod (m, 150 par défaut ; 0 = pas de LOD), couleur_lointaine (0xRRGGBB du cube lointain), ombre (false), envIntensity (0,25).
// Spécification d'un exemplaire (`layout.json`) : { echelle?, lot?: { w, l } } ; avec `lot`, le bâtiment est RÉDUIT (jamais agrandi) pour tenir
// dans l'emprise du lot (w selon x, l selon z, avant rotation `ry`).
// De près : le modèle (ombres projetées, budget Boris : 8 000 triangles / 24 appels / 4 textures / 12 Mo). Au-delà de `lod` mètres : un simple
// cube de la même emprise, sans texture ni ombre (un `THREE.LOD`, budget sur le niveau 0).
import * as THREE from "../render/three.js";
import { applyEnv, dielectrique } from "./env.js";
import { exactBox, YAW } from "./box.js";

export function adaptBatiment(src, spec = {}, entry = {}, ctx = null) {
  const model = src.clone(true);                    // géométries et matériaux partagés avec le fichier chargé
  const pivot = new THREE.Group(); pivot.add(model);
  pivot.rotation.y = (YAW[entry.avant] || 0) + (entry.yaw || 0);
  const root = new THREE.Group(); root.add(pivot);
  pivot.updateMatrixWorld(true);
  const b = exactBox(src, pivot.rotation.y, pivot), s0 = b.getSize(new THREE.Vector3());
  if (!(s0.y > 0 && s0.x > 0 && s0.z > 0)) return null;
  const h = entry.taille_m && entry.taille_m.h;
  let k = (h ? h / s0.y : 1) * (entry.echelle || 1) * (spec.echelle || 1);
  if (spec.lot && spec.lot.w > 0 && spec.lot.l > 0) k = Math.min(k, spec.lot.w / s0.x, spec.lot.l / s0.z);   // tenir dans le lot, jamais agrandir
  pivot.scale.setScalar(k);
  const c = b.getCenter(new THREE.Vector3()).multiplyScalar(k), s = s0.clone().multiplyScalar(k);
  pivot.position.set(-c.x, -b.min.y * k, -c.z);     // posé au sol, centré sur l'emprise
  pivot.traverse((o) => { if (o.isMesh) { o.castShadow = entry.ombre !== false; o.receiveShadow = true; } });   // l'appelant coupe castShadow au loin
  if (entry.metal !== true) dielectrique(root);   // métal = 1 sans carte : noir (défaut d'export)
  applyEnv(pivot, entry.envIntensity === undefined ? 0.25 : entry.envIntensity);
  root.remove(pivot);
  const lod = new THREE.LOD();
  lod.addLevel(pivot, 0);
  // Niveau INTERMÉDIAIRE : `lod.moyen.fichier` du catalogue (ex. scene_moyen.glb, ~800 triangles), chargé par `assets.ensure` sous `<id>#moyen`.
  // MÊME transformation que le niveau proche (même repère de modèle) : il s'aligne donc exactement. Visible de `lod.moyen.distance_m` (60 m) au cube lointain.
  const moyenSrc = ctx && entry.lod && entry.lod.moyen && ctx.source(`${entry.id}#moyen`);
  if (moyenSrc && entry.lod !== 0) {
    const mp = new THREE.Group(); mp.add(moyenSrc.clone(true));
    mp.rotation.copy(pivot.rotation); mp.scale.copy(pivot.scale); mp.position.copy(pivot.position);
    mp.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    if (entry.metal !== true) dielectrique(mp);
    lod.addLevel(mp, typeof entry.lod.moyen.distance_m === "number" && entry.lod.moyen.distance_m > 0 ? entry.lod.moyen.distance_m : 60);
  }
  if (entry.lod !== 0) {
    const far = new THREE.Mesh(new THREE.BoxGeometry(s.x, s.y, s.z), new THREE.MeshLambertMaterial({ color: entry.couleur_lointaine || 0x9b9a95 }));
    far.position.y = s.y / 2; far.castShadow = false; far.receiveShadow = false;
    // `lod` : distance en mètres (contrat de Zinedine) OU objet de niveaux { proche, moyen, loin } (format du catalogue d'Alain, 24 entrées sur 38).
    // Avec l'objet, l'ancien `entry.lod || 150` donnait NaN et le niveau lointain ne basculait JAMAIS (bug d'Aristide, 2026-12-14) : on retombe sur 150 m.
    // Le niveau « moyen » du catalogue (scene_moyen.glb) n'est pas encore utilisé : travail de Zinedine.
    lod.addLevel(far, typeof entry.lod === "number" && entry.lod > 0 ? entry.lod : 150);
  }
  root.add(lod);
  root.userData = {
    kind: "batiment", id: entry.id, external: true, lod,
    size: { w: s.x, h: s.y, l: s.z }, collider: entry.collision || { type: "boite", w: s.x, h: s.y, l: s.z },
    etages: entry.etages, entrees: entry.entrees, echelleAppliquee: k, ombresProches: true, ombres: entry.ombre !== false, instancier: false,
  };
  return root;
}

/** Repli obligatoire : un cube beige à l'emprise du lot (ou du catalogue), de la hauteur du catalogue. D5 / Fidel peuvent le remplacer par leur générateur. */
export function batimentFallback(spec = {}, entry = {}) {
  const t = entry.taille_m || {}, lot = spec.lot || {};
  const w = lot.w || t.l || 10, l = lot.l || t.p || 10, h = t.h || 9;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshLambertMaterial({ color: entry.couleur_lointaine || 0xb7b3a6 }));
  m.position.y = h / 2; m.castShadow = true; m.receiveShadow = true;
  const root = new THREE.Group(); root.add(m);
  root.userData = { kind: "batiment", id: entry.id, external: false, size: { w, h, l }, collider: { type: "boite", w, h, l }, etages: entry.etages, entrees: entry.entrees, ombresProches: true, ombres: true, instancier: false };
  return root;
}

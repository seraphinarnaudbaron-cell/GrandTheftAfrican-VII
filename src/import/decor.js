// Adaptateur de DÉCOR (mobilier urbain, props, végétation) : voir le contrat dans adapters.js.
// Entrée de catalogue utilisée : taille_m.h (échelle), avant (+z|-z|+x|-x), origine, collision, instancier, famille, fragilite,
// poids_kg_estime ; facultatifs : yaw, ombre (false = ne projette pas d'ombre), envIntensity (reflets du ciel, 0,5 par défaut).
import * as THREE from "../render/three.js";
import { applyEnv } from "./env.js";

// Boîte exacte (sommets transformés) en cache par (source, yaw) : voir adapt.js (remarque de Ben, #245).
const BOXES = new WeakMap();
function exactBox(src, yaw, pivot) {
  let per = BOXES.get(src); if (!per) BOXES.set(src, per = new Map());
  if (!per.has(yaw)) per.set(yaw, new THREE.Box3().setFromObject(pivot, true));
  return per.get(yaw).clone();
}

const YAW = { "+z": 0, "-z": Math.PI, "+x": -Math.PI / 2, "-x": Math.PI / 2 };

export function adaptDecor(src, spec = {}, entry = {}) {
  const model = src.clone(true);                    // géométries et matériaux PARTAGÉS avec le fichier chargé (instanciation, mémoire)
  const pivot = new THREE.Group(); pivot.add(model);
  pivot.rotation.y = (YAW[entry.avant] || 0) + (entry.yaw || 0);
  const root = new THREE.Group(); root.add(pivot);
  pivot.updateMatrixWorld(true);
  const yaw = pivot.rotation.y, b = exactBox(src, yaw, pivot), s0 = b.getSize(new THREE.Vector3());
  if (!(s0.y > 0)) return null;
  const hMesure = entry.taille_m && entry.taille_m.h;           // la hauteur mesurée du catalogue fait foi pour l'échelle
  // `instancier` : jamais l'échelle du placement dans l'objet (elle va dans les matrices d'instance, côté rendu) : on la garde à part.
  const echelleSpec = spec.echelle || 1, k = ((hMesure ? hMesure / s0.y : 1) * (entry.echelle || 1)) * (entry.instancier ? 1 : echelleSpec);
  pivot.scale.setScalar(k);
  const c = b.getCenter(new THREE.Vector3()).multiplyScalar(k), s = s0.clone().multiplyScalar(k);
  pivot.position.set(-c.x, -b.min.y * k, -c.z);                // posé au sol, centré sur l'emprise
  // Ombres : jamais pour le décor instancié (Boris, #245) ; l'exemplaire unique en projette.
  root.traverse((o) => { if (o.isMesh) { o.castShadow = !entry.instancier && entry.ombre !== false; o.receiveShadow = true; } });
  applyEnv(root, entry.envIntensity === undefined ? 0.5 : entry.envIntensity);
  root.userData = {
    kind: "decor", id: entry.id, external: true,
    size: { w: s.x, h: s.y, l: s.z },
    collider: entry.collision || { type: "boite", w: s.x, h: s.y, l: s.z },
    fragilite: entry.fragilite || "fixe", poids_kg: entry.poids_kg_estime, instancier: !!entry.instancier, echelleDemandee: echelleSpec,
    instanceKey: `decor:${entry.id}`,
  };
  return root;
}

/** Repli obligatoire : une boîte grise à la taille du catalogue (ou 1 m), toujours affichable. D5 peut le remplacer par une vraie maquette. */
export function decorFallback(spec = {}, entry = {}) {
  const t = entry.taille_m || {}, w = t.l || 1, h = t.h || 1, l = t.p || 1;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshLambertMaterial({ color: 0x8a8a84 }));
  m.position.y = h / 2; m.castShadow = true; m.receiveShadow = true;
  const root = new THREE.Group(); root.add(m);
  root.userData = { kind: "decor", id: entry.id, external: false, size: { w, h, l }, collider: { type: "boite", w, h, l }, fragilite: entry.fragilite || "fixe", instanceKey: `decor-repli:${entry.id}` };
  return root;
}

// Adapte un modèle glTF quelconque au contrat « modèle de véhicule » de claude/boris.md :
// Group orienté +Z, origine au sol et centrée, roues wheel-fl|fr|rl|rr, userData.lamps {head, tail, rev},
// userData.paint (matériau de carrosserie), un matériau PAR groupe de lampes.
// Fonction pure : aucune dépendance au jeu, testable sous Node.
import * as THREE from "../render/three.js";
import { applyEnv } from "./env.js";

// Boîte EXACTE (sommets transformés : `setFromObject(obj, true)`). Sans `precise`, Three transforme la boîte LOCALE de chaque maillage : trop large
// dès qu'un nœud est tourné (mesuré par Ben : +71 % en profondeur sur un paysage). Mise en cache par (source, yaw) : un exemplaire de plus ne
// repaye pas le parcours des sommets.
const BOXES = new WeakMap();
function exactBoxCached(source, yaw, pivot) {
  let per = BOXES.get(source); if (!per) BOXES.set(source, per = new Map());
  if (!per.has(yaw)) per.set(yaw, new THREE.Box3().setFromObject(pivot, true));
  return per.get(yaw).clone();
}

const re = (list, def) => new RegExp((list && list.length ? list : def).join("|"), "i");   // `paint` : liste d'expressions sur le NOM DU MATÉRIAU

/** Cherche les 4 roues par leur nom, sinon par leur position (les 4 maillages ronds les plus bas). */
function findWheels(root) {
  const out = {};
  root.traverse((o) => {
    const n = (o.name || "").toLowerCase();
    if (!/wheel|roue|tire|tyre/.test(n)) return;
    const f = /front|avant|(^|[^a-z])f[lr]?([^a-z]|$)|_f_/.test(n) || /fl|fr/.test(n);
    const l = /left|gauche|(^|[^a-z])l([^a-z]|$)|fl|rl/.test(n);
    const key = `wheel-${/(^|[^a-z])f|front|avant/.test(n) ? "f" : "r"}${l ? "l" : "r"}`;
    if (!out[key]) out[key] = o;
  });
  return out;
}

export function adaptVehicle(source, spec = {}, entry = {}) {
  const { size = { w: 1.8, h: 1.5, l: 4.4 }, color = null } = spec;
  const model = source.clone(true);
  // Matériaux propres à cette instance (sinon repeindre une voiture repeint toutes les autres).
  const clones = new Map(), own = (m) => { if (!clones.has(m)) clones.set(m, m.clone()); return clones.get(m); };
  model.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material); });

  const root = new THREE.Group();
  const pivot = new THREE.Group();            // porte le yaw et l'échelle
  pivot.add(model); root.add(pivot);
  pivot.rotation.y = entry.yaw || 0;
  pivot.updateMatrixWorld(true);

  const box = exactBoxCached(source, entry.yaw || 0, pivot);     // échelle 1, après yaw, boîte exacte
  const dim = box.getSize(new THREE.Vector3());
  const targetL = entry.length || size.l;
  const k = dim.z > 0 ? targetL / dim.z : 1;
  pivot.scale.setScalar(k);
  pivot.updateMatrixWorld(true);
  const bc = box.getCenter(new THREE.Vector3()).multiplyScalar(k);
  pivot.position.set(-bc.x, -box.min.y * k, -bc.z);  // centré, posé au sol

  // Roues : on les range dans des pivots nommés pour que le rendu puisse les faire tourner (axe X local).
  const found = findWheels(model);
  const R = { fl: "wheel-fl", fr: "wheel-fr", rl: "wheel-rl", rr: "wheel-rr" };
  const wheels = [];
  for (const [short, name] of Object.entries(R)) {
    const src = found[`wheel-${short[0]}${short[1]}`];
    if (!src) continue;
    const wb = new THREE.Box3().setFromObject(src, true), wc = wb.getCenter(new THREE.Vector3());
    const holder = new THREE.Group(); holder.name = name; holder.rotation.order = "YXZ";
    root.add(holder); root.updateMatrixWorld(true);
    holder.position.copy(root.worldToLocal(wc));
    holder.userData.radius = Math.max(0.05, (wb.max.y - wb.min.y) / 2);
    holder.attach(src);
    wheels.push(holder);
  }

  // Dimensions finales (mètres) : servent aux pièces de remplacement ci-dessous.
  root.updateMatrixWorld(true);
  const fs = dim.clone().multiplyScalar(k);                     // = emprise finale (même géométrie, échelle k)
  // Roues de remplacement : beaucoup de modèles (Sketchfab) ont les roues fondues dans la carrosserie. On crée alors
  // 4 pivots vides nommés (contrat respecté, direction et rotation sans effet visible) à des positions estimées.
  if (wheels.length < 4) {
    for (const h of wheels) root.remove(h);
    wheels.length = 0;
    const r = entry.wheelRadius || Math.min(0.45, Math.max(0.26, fs.y * 0.24)), x = fs.x / 2 - 0.1, z = fs.z * (entry.wheelbase || 0.32);
    for (const [name, sx, sz] of [["wheel-fl", -1, 1], ["wheel-fr", 1, 1], ["wheel-rl", -1, -1], ["wheel-rr", 1, -1]]) {
      const holder = new THREE.Group(); holder.name = name; holder.rotation.order = "YXZ";
      holder.position.set(sx * x, r, sz * z); holder.userData.radius = r; root.add(holder); wheels.push(holder);
    }
  }

  // Carrosserie et lampes, repérées par le nom du matériau ou du maillage.
  const isPaint = re(entry.paint, ["body", "paint", "carrosserie", "car_?paint", "carpaint"]);
  const isHead = /head|phare|front_?light/i, isTail = /tail|rear_?light|feu|brake/i, isRev = /rev|reverse|recul/i;
  const lamps = { head: [], tail: [], rev: [] };
  let paint = null;
  const OFF = { head: 0x3a3a34, tail: 0x3a0d0d, rev: 0x30302c };
  model.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const n = `${o.name} ${o.material.name}`;
    if (isRev.test(n)) lamps.rev.push(o);
    else if (isHead.test(n)) lamps.head.push(o);
    else if (isTail.test(n)) lamps.tail.push(o);
    else if (isPaint.test(o.material.name)) { paint = paint || o.material; if (color != null) o.material.color.set(color); }
  });
  // Un matériau PROPRE par groupe de lampes : le rendu change sa couleur, il ne doit jamais être partagé avec la carrosserie.
  for (const key of ["head", "tail", "rev"]) if (lamps[key].length) { const mat = new THREE.MeshBasicMaterial({ color: OFF[key] }); for (const m of lamps[key]) m.material = mat; }

  // Lampes de remplacement : deux petits rectangles lumineux par groupe (un matériau par groupe, comme D5).
  const addLamps = (key, zSign, y, color) => {
    if (lamps[key].length) return;
    const mat = new THREE.MeshBasicMaterial({ color });
    for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(fs.x * 0.14, 0.07, 0.05), mat);
      m.name = `lamp-${key}`; m.position.set(sx * fs.x * 0.3, y, zSign * (fs.z / 2 - 0.02)); root.add(m); lamps[key].push(m);
    }
  };
  addLamps("head", 1, fs.y * 0.42, 0x3a3a34);
  addLamps("tail", -1, fs.y * 0.56, 0x3a0d0d);
  // Pas de feux de recul de remplacement : facultatifs pour le rendu, et des rectangles ajoutés se voient trop.
  root.userData.lamps = lamps;
  root.userData.paint = paint;
  root.userData.wheels = wheels;
  applyEnv(root, entry.envIntensity === undefined ? 0.8 : entry.envIntensity);   // reflets du ciel (HDRI) si présent
  root.userData.external = true;
  root.userData.radius = wheels[0] ? wheels[0].userData.radius : 0.33;
  return root;
}

/** Mesure d'un modèle (budget du briefing d1 : voiture D5 = 9 draw calls, 1 724 triangles). `textureMo` = mémoire GPU estimée des textures
 *  distinctes (largeur x hauteur x 4 x 1,33 de mipmaps, en Mo). Pour un `THREE.LOD`, seul le niveau 0 compte (le plus lourd). */
export function measure(m, { lod0 = true } = {}) {
  let triangles = 0, meshes = 0; const mats = new Set(), texs = new Set();
  const visit = (o) => {
    if (lod0 && o.isLOD && o.levels.length) return visit(o.levels[0].object);
    if (o.isMesh) {
      meshes++;
      const g = o.geometry; triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
      for (const mt of [].concat(o.material)) { mats.add(mt); for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap"]) if (mt[k]) texs.add(mt[k]); }
    }
    for (const c of o.children) visit(c);
  };
  visit(m);
  let mo = 0; for (const t of texs) { const im = t.image; if (im && im.width) mo += im.width * im.height * 4 * 1.33 / 1048576; }
  return { triangles: Math.round(triangles), meshes, materials: mats.size, textures: texs.size, textureMo: +mo.toFixed(1) };
}

/** Vrai si l'adaptation est exploitable par le rendu (4 roues, lampes avant et arrière). */
export function isAdapted(m) {
  const L = m && m.userData && m.userData.lamps;
  return !!(L && L.head.length && L.tail.length && m.userData.wheels && m.userData.wheels.length === 4);
}

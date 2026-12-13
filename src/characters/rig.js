// Rig humanoïde procédural : hiérarchie de pivots (Group) + volumes simples. Aucun fichier d'asset :
// tout est généré en code (pas de CDN, pas de glTF à charger, aucun asset du vrai GTA V).
// THREE est passé en paramètre (un seul exemplaire de Three.js dans le jeu, voir décision 0001).
//
//   body (bassin, pivot de la pose globale)
//    ├─ torso ─ head ; shoulderL/R ─ elbowL/R
//    └─ hipL/R ─ kneeL/R ─ ankleL/R (pied à plat)
//
// Repère : devant = +Z, gauche du personnage = +X, pieds à y = 0 dans `root`.

import { CONFIG } from "./config.js";

const geoCache = new WeakMap(); // THREE -> { name: geometry }
const matCache = new WeakMap(); // THREE -> Map(color -> material)

function geometries(THREE) {
  let g = geoCache.get(THREE);
  if (g) return g;
  const b = CONFIG.body;
  // Les membres pendent vers le bas depuis leur pivot (translation de la géométrie).
  const limb = (w, len, d) => new THREE.BoxGeometry(w, len, d).translate(0, -len / 2, 0);
  g = {
    pelvis: new THREE.BoxGeometry(0.34, 0.18, 0.2).translate(0, 0.02, 0),
    torso: new THREE.BoxGeometry(0.40, b.torso, 0.22).translate(0, b.torso / 2, 0),
    head: new THREE.SphereGeometry(b.head / 2, 12, 10).translate(0, b.head / 2, 0),
    hair: new THREE.SphereGeometry(b.head / 2 + 0.012, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, b.head / 2 + 0.004, -0.004),
    upperArm: limb(0.09, b.upperArm, 0.09),
    foreArm: limb(0.08, b.foreArm, 0.08),
    hand: new THREE.BoxGeometry(0.08, 0.09, 0.05).translate(0, -0.045, 0),
    thigh: limb(0.15, b.thigh, 0.15),
    shin: limb(0.12, b.shin, 0.12),
    foot: new THREE.BoxGeometry(0.11, 0.07, 0.26).translate(0, -0.035, 0.05),
  };
  geoCache.set(THREE, g);
  return g;
}

// Fusionne des géométries en une seule, avec une couleur par sommet (le « low » : buste + tête + cheveux).
function mergeColored(THREE, parts) {
  const pos = [], nor = [], col = [], idx = [];
  let off = 0;
  for (const { geo, color } of parts) {
    const p = geo.attributes.position, n = geo.attributes.normal, c = new THREE.Color(color);
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
    if (geo.index) for (let j = 0; j < geo.index.count; j++) idx.push(geo.index.getX(j) + off);
    else for (let i = 0; i < p.count; i++) idx.push(i + off);
    off += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(idx);
  return out;
}

const vcMat = new WeakMap(); // THREE -> matériau à couleurs par sommet (partagé)
function vertexColorMaterial(THREE) {
  let m = vcMat.get(THREE);
  if (!m) { m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }); vcMat.set(THREE, m); }
  return m;
}

function material(THREE, color) {
  let m = matCache.get(THREE);
  if (!m) { m = new Map(); matCache.set(THREE, m); }
  let mat = m.get(color);
  if (!mat) { mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0 }); m.set(color, mat); }
  return mat;
}

/**
 * @param {object} THREE
 * @param {{colors?:object, scale?:number, height?:number, build?:number, detail?:"high"|"low"}} [opts]
 *   colors : { skin, shirt, pants, shoes, hair } (hex) ; height : taille en m (défaut ≈ 1,84) ;
 *   build : corpulence (largeur/profondeur, 1 = normal) ; scale : échelle uniforme ;
 *   detail "low" : 6 maillages au lieu de ~17 (foules), sans coudes ni genoux.
 * @returns {{root, joints, setPose(pose:object, hipY:number):void, meshes:object[]}}
 */
export function createRig(THREE, opts = {}) {
  if (opts.detail === "low") return createLowRig(THREE, opts);
  const b = CONFIG.body;
  const c = { ...CONFIG.colors, ...(opts.colors || {}) };
  const g = geometries(THREE);
  const meshes = [], roles = [];
  const mesh = (geo, role, parent, castShadow = opts.castShadow !== false) => {
    const m = new THREE.Mesh(geo, material(THREE, c[role]));
    m.castShadow = castShadow;
    parent.add(m);
    meshes.push(m); roles.push(role);
    return m;
  };
  const pivot = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };

  const root = new THREE.Group();
  root.name = "character";
  const body = pivot(root, 0, b.thigh + b.shin + b.foot);
  mesh(g.pelvis, "pants", body);

  const torso = pivot(body, 0, 0.1);
  mesh(g.torso, "shirt", torso);
  const head = pivot(torso, 0, b.torso + b.neck);
  mesh(g.head, "skin", head);
  mesh(g.hair, "hair", head);

  const arm = (side) => {
    const shoulder = pivot(torso, side * b.shoulderHalf, b.torso - 0.05);
    mesh(g.upperArm, "shirt", shoulder);
    const elbow = pivot(shoulder, 0, -b.upperArm);
    mesh(g.foreArm, "skin", elbow);
    const hand = pivot(elbow, 0, -b.foreArm);
    mesh(g.hand, "skin", hand);
    return { shoulder, elbow, hand };
  };
  const leg = (side) => {
    const hip = pivot(body, side * b.hipHalf, 0);
    mesh(g.thigh, "pants", hip);
    const knee = pivot(hip, 0, -b.thigh);
    mesh(g.shin, "pants", knee);
    const ankle = pivot(knee, 0, -b.shin);
    mesh(g.foot, "shoes", ankle);
    return { hip, knee, ankle };
  };
  const aL = arm(+1), aR = arm(-1), lL = leg(+1), lR = leg(-1);

  applyProportions(root, opts);

  const joints = { body, torso, head, shoulderL: aL.shoulder, elbowL: aL.elbow, shoulderR: aR.shoulder, elbowR: aR.elbow, hipL: lL.hip, kneeL: lL.knee, ankleL: lL.ankle, hipR: lR.hip, kneeR: lR.knee, ankleR: lR.ankle };

  // Applique une pose (voir anim.js : « positif = vers l'avant »). hipY = hauteur du bassin.
  function setPose(p, hipY) {
    body.position.y = hipY;
    body.rotation.x = p.rootPitch;
    body.rotation.z = p.rootRoll;
    torso.rotation.x = p.torsoPitch;
    torso.rotation.y = p.torsoTwist;
    head.rotation.x = p.headPitch;
    joints.hipL.rotation.x = -p.hipL;
    joints.hipR.rotation.x = -p.hipR;
    joints.kneeL.rotation.x = p.kneeL;
    joints.kneeR.rotation.x = p.kneeR;
    // Cheville : annule la rotation de la jambe pour que la semelle reste horizontale (pied à plat)
    joints.ankleL.rotation.x = p.hipL - p.kneeL;
    joints.ankleR.rotation.x = p.hipR - p.kneeR;
    joints.shoulderL.rotation.x = -p.shoulderL;
    joints.shoulderR.rotation.x = -p.shoulderR;
    joints.elbowL.rotation.x = -p.elbowL;
    joints.elbowR.rotation.x = -p.elbowR;
  }

  // `hands` : pivots d'accroche des armes (optionnel dans le contrat de rig, hors de `joints` pour ne pas changer
  // la liste d'articulations partagée avec src/art/characters)
  // Change les couleurs (tenue d'un autre personnage) sans reconstruire : les matériaux sont partagés par couleur.
  function recolor(colors) {
    Object.assign(c, colors);
    for (let i = 0; i < meshes.length; i++) meshes[i].material = material(THREE, c[roles[i]]);
  }
  return { root, joints, setPose, meshes, hands: { L: aL.hand, R: aR.hand }, recolor };
}

// Taille et corpulence en paramètres (prévu pour les trois protagonistes et la variété des piétons).
function applyProportions(root, opts) {
  const s = (opts.scale || 1) * (opts.height ? opts.height / CONFIG.refHeight : 1);
  const w = s * (opts.build || 1);
  if (s !== 1 || w !== 1) root.scale.set(w, s, w);
}

// Version légère : buste (torse + bassin + tête + cheveux fusionnés, couleurs par sommet), 2 bras, 2 jambes
// = 5 maillages. La tête n'est plus articulée (pivot sans volume). Mêmes noms d'articulations
// que le rig complet pour que setPose fonctionne ; coudes, genoux et chevilles sont des pivots sans volume
// (leur flexion est reportée en partie sur l'épaule et la hanche).
function createLowRig(THREE, opts) {
  const b = CONFIG.body;
  const c = { ...CONFIG.colors, ...(opts.colors || {}) };
  const meshes = [];
  let g = geoCache.get(THREE);
  if (!g) g = geometries(THREE);
  if (!g.low) {
    const legLen = b.thigh + b.shin + b.foot, armLen = b.upperArm + b.foreArm;
    g.low = {
      torso: new THREE.BoxGeometry(0.40, b.torso + 0.18, 0.22).translate(0, (b.torso + 0.18) / 2 - 0.08, 0),
      head: new THREE.SphereGeometry(b.head / 2, 8, 6).translate(0, b.head / 2 + b.torso + b.neck, 0),
      hair: new THREE.SphereGeometry(b.head / 2 + 0.012, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, b.head / 2 + b.torso + b.neck + 0.004, -0.004),
      bust: new Map(), // clé « chemise|peau|cheveux » -> géométrie fusionnée (au plus une par combinaison de couleurs)
      arm: new THREE.BoxGeometry(0.09, armLen, 0.09).translate(0, -armLen / 2, 0),
      leg: new THREE.BoxGeometry(0.14, legLen, 0.14).translate(0, -legLen / 2, 0),
    };
  }
  const mesh = (geo, color, parent) => {
    const m = new THREE.Mesh(geo, material(THREE, color));
    m.castShadow = opts.castShadow !== false;
    parent.add(m); meshes.push(m);
    return m;
  };
  const pivot = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); if (parent) parent.add(o); return o; };

  const root = new THREE.Group();
  root.name = "character-low";
  const body = pivot(root, 0, b.thigh + b.shin + b.foot);
  const torso = pivot(body, 0, 0.1);
  const bustFor = () => {
    const bustKey = `${c.shirt}|${c.skin}|${c.hair}`;
    let bust = g.low.bust.get(bustKey);
    if (!bust) {
      bust = mergeColored(THREE, [{ geo: g.low.torso, color: c.shirt }, { geo: g.low.head, color: c.skin }, { geo: g.low.hair, color: c.hair }]);
      g.low.bust.set(bustKey, bust);
    }
    return bust;
  };
  const bm = new THREE.Mesh(bustFor(), vertexColorMaterial(THREE));
  bm.castShadow = opts.castShadow !== false;
  torso.add(bm); meshes.push(bm);
  const head = pivot(torso, 0, b.torso + b.neck); // pivot sans volume (la tête est dans le buste)
  const shoulderL = pivot(torso, +b.shoulderHalf, b.torso - 0.05), shoulderR = pivot(torso, -b.shoulderHalf, b.torso - 0.05);
  mesh(g.low.arm, c.shirt, shoulderL); mesh(g.low.arm, c.shirt, shoulderR);
  const hipL = pivot(body, +b.hipHalf, 0), hipR = pivot(body, -b.hipHalf, 0);
  mesh(g.low.leg, c.pants, hipL); mesh(g.low.leg, c.pants, hipR);
  applyProportions(root, opts);

  const handL = pivot(shoulderL, 0, -(b.upperArm + b.foreArm)), handR = pivot(shoulderR, 0, -(b.upperArm + b.foreArm));
  const joints = { body, torso, head, shoulderL, shoulderR, hipL, hipR,
    elbowL: pivot(null), elbowR: pivot(null), kneeL: pivot(null), kneeR: pivot(null), ankleL: pivot(null), ankleR: pivot(null) };

  function setPose(p, hipY) {
    body.position.y = hipY;
    body.rotation.x = p.rootPitch;
    body.rotation.z = p.rootRoll;
    torso.rotation.x = p.torsoPitch;
    torso.rotation.y = p.torsoTwist;
    head.rotation.x = p.headPitch;
    // Jambe d'un seul tenant : on garde l'avancée de la hanche, en retirant une part de la flexion du genou
    hipL.rotation.x = -(p.hipL - p.kneeL * 0.35);
    hipR.rotation.x = -(p.hipR - p.kneeR * 0.35);
    shoulderL.rotation.x = -(p.shoulderL + p.elbowL * 0.3);
    shoulderR.rotation.x = -(p.shoulderR + p.elbowR * 0.3);
  }
  // Hauteur du bassin qui pose le pied le plus bas au sol pour CETTE jambe rigide (sans genou) : sans cela,
  // le « low » s'enfonce de ~0,4 m dans le sol en position accroupie. Optionnel dans le contrat de rig.
  const legLen = b.thigh + b.shin + b.foot;
  const hipHeight = (p) => Math.max(legLen * Math.cos(p.hipL - p.kneeL * 0.35), legLen * Math.cos(p.hipR - p.kneeR * 0.35));
  // Direction du bras droit en bout de main (rad, vers l'avant) : le bras d'un seul tenant ne reporte qu'une part du coude
  const forearmAngle = (p) => p.shoulderR + p.elbowR * 0.3;
  // Ordre des maillages : 0 buste, 1-2 bras (chemise), 3-4 jambes (pantalon)
  function recolor(colors) {
    Object.assign(c, colors);
    meshes[0].geometry = bustFor();
    meshes[1].material = meshes[2].material = material(THREE, c.shirt);
    meshes[3].material = meshes[4].material = material(THREE, c.pants);
  }
  return { root, joints, setPose, meshes, detail: "low", hipHeight, forearmAngle, hands: { L: handL, R: handR }, recolor };
}

// Libère les ressources propres à une instance (les géométries et matériaux sont partagés : on n'y touche pas).
export function disposeRig(rig) {
  if (rig.root.parent) rig.root.parent.remove(rig.root);
  rig.meshes.length = 0;
}

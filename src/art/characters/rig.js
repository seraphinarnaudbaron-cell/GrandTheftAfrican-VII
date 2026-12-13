// Rig humanoïde LISSE construit à partir d'une spécification (spec.js). Même contrat que `createRig` de Paco
// (src/characters/rig.js) : { root, joints, setPose(pose, hipY), meshes }, mêmes noms d'articulations, même repère
// (devant = +Z, pieds à y = 0, gauche du personnage = +X), mêmes angles de pose (src/characters/anim.js).
// Les animations de Paco fonctionnent donc sans changement. Aucun état de jeu, aucun import de ses dossiers.

import { BODY, torsoGeometry, pelvisGeometry, skirtGeometry, neckGeometry, headGeometry, faceGeometry, hairGeometry, hatGeometry,
  handGeometry, shoeGeometry, armSegments, legSegments, lowArmGeometry, lowLegGeometry, lowTorsoGeometry, mergeColored } from "./geometry.js";

export const REF_HEIGHT = 1.84; // taille du modèle de référence de Paco (CONFIG.refHeight)

const matCache = new WeakMap(); // THREE -> Map(clé -> matériau)
function material(THREE, color, vertexColors = false) {
  let m = matCache.get(THREE);
  if (!m) { m = new Map(); matCache.set(THREE, m); }
  const key = `${color}|${vertexColors}`;
  let mat = m.get(key);
  if (!mat) { mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, vertexColors }); m.set(key, mat); }
  return mat;
}

function applyProportions(root, spec, opts) {
  const height = opts.height ?? spec.height, build = opts.build ?? spec.build;
  const s = (opts.scale || 1) * (height ? height / REF_HEIGHT : 1);
  const w = s * (build || 1);
  if (s !== 1 || w !== 1) root.scale.set(w, s, w);
}

/**
 * @param {object} THREE
 * @param {object} spec  résultat de makeSpec(seed)
 * @param {{ detail?:"high"|"low", scale?:number, height?:number, build?:number }} [opts]
 * @returns {{root, joints, setPose(pose:object, hipY:number):void, meshes:object[], detail:string, spec:object}}
 */
export function buildSmoothRig(THREE, spec, opts = {}) {
  return opts.detail === "low" ? buildLow(THREE, spec, opts) : buildHigh(THREE, spec, opts);
}

function tools(THREE) {
  const meshes = [];
  const mesh = (geo, color, parent, name, vertexColors = false) => {
    const m = new THREE.Mesh(geo, material(THREE, color, vertexColors));
    m.castShadow = true; m.name = name;
    parent.add(m); meshes.push(m);
    return m;
  };
  const pivot = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); if (parent) parent.add(o); return o; };
  return { meshes, mesh, pivot };
}

// Couleurs par morceau selon la tenue.
function outfitColors(spec) {
  const c = spec.colors, { top, bottom } = spec.outfit;
  const sleeve = top === "tank" ? c.skin : c.shirt;
  const forearm = top === "longsleeve" || top === "jacket" ? c.shirt : c.skin;
  const thigh = bottom === "skirt" ? c.skin : c.pants;
  const shin = bottom === "trousers" ? c.pants : c.skin;
  return { sleeve, forearm, thigh, shin };
}

const FACE_COLOR = 0x1f1a17; // yeux et sourcils : sombre neutre, indépendant de la palette

function buildHigh(THREE, spec, opts) {
  const { meshes, mesh, pivot } = tools(THREE);
  const c = spec.colors, shape = spec.shape, oc = outfitColors(spec);
  const root = new THREE.Group(); root.name = "character-smooth";
  const body = pivot(root, 0, BODY.thigh + BODY.shin + BODY.foot);
  mesh(pelvisGeometry(THREE, { shape }), c.pants, body, "pelvis");
  if (spec.outfit.bottom === "skirt") mesh(skirtGeometry(THREE, { shape }), c.pants, body, "skirt");

  const torso = pivot(body, 0, 0.1);
  mesh(torsoGeometry(THREE, { shape, top: spec.outfit.top }), c.shirt, torso, "torso");
  mesh(neckGeometry(THREE, { shape }), c.skin, torso, "neck");
  const head = pivot(torso, 0, BODY.torso + BODY.neck);
  mesh(headGeometry(THREE, {}), c.skin, head, "head");
  mesh(faceGeometry(THREE, {}), FACE_COLOR, head, "face");
  const hairG = hairGeometry(THREE, { style: spec.hair.style });
  if (hairG) mesh(hairG, c.hair, head, "hair");
  const hatG = hatGeometry(THREE, { style: spec.hat.style });
  if (hatG) mesh(hatG, c.hat, head, "hat");

  const arm = (side) => {
    const seg = armSegments(THREE, { shape });
    const shoulder = pivot(torso, side * BODY.shoulderHalf * shape.shoulder, BODY.torso - 0.05);
    mesh(seg.upper, oc.sleeve, shoulder, "upperArm");
    const elbow = pivot(shoulder, 0, -BODY.upperArm);
    mesh(seg.fore, oc.forearm, elbow, "foreArm");
    const hand = pivot(elbow, 0, -BODY.foreArm);
    mesh(handGeometry(THREE, { shape }), c.skin, hand, "hand");
    return { shoulder, elbow, hand };
  };
  const leg = (side) => {
    const seg = legSegments(THREE, { shape });
    const hip = pivot(body, side * BODY.hipHalf * shape.torsoW, 0);
    mesh(seg.thigh, oc.thigh, hip, "thigh");
    const knee = pivot(hip, 0, -BODY.thigh);
    mesh(seg.shin, oc.shin, knee, "shin");
    const ankle = pivot(knee, 0, -BODY.shin);
    mesh(shoeGeometry(THREE, { shape }), c.shoes, ankle, "shoe");
    return { hip, knee, ankle };
  };
  const aL = arm(+1), aR = arm(-1), lL = leg(+1), lR = leg(-1);
  applyProportions(root, spec, opts);

  const joints = { body, torso, head, shoulderL: aL.shoulder, elbowL: aL.elbow, shoulderR: aR.shoulder, elbowR: aR.elbow,
    hipL: lL.hip, kneeL: lL.knee, ankleL: lL.ankle, hipR: lR.hip, kneeR: lR.knee, ankleR: lR.ankle };

  // Identique à Paco : voir src/characters/rig.js (setPose). Positif = vers l'avant (anim.js).
  function setPose(p, hipY) {
    body.position.y = hipY;
    body.rotation.x = p.rootPitch; body.rotation.z = p.rootRoll;
    torso.rotation.x = p.torsoPitch; torso.rotation.y = p.torsoTwist;
    head.rotation.x = p.headPitch;
    joints.hipL.rotation.x = -p.hipL; joints.hipR.rotation.x = -p.hipR;
    joints.kneeL.rotation.x = p.kneeL; joints.kneeR.rotation.x = p.kneeR;
    joints.ankleL.rotation.x = p.hipL - p.kneeL; joints.ankleR.rotation.x = p.hipR - p.kneeR; // semelle horizontale
    joints.shoulderL.rotation.x = -p.shoulderL; joints.shoulderR.rotation.x = -p.shoulderR;
    joints.elbowL.rotation.x = -p.elbowL; joints.elbowR.rotation.x = -p.elbowR;
  }
  // `hands` : pivots d'accroche des armes, au poignet (bout de l'avant-bras), contrat de Paco (#124) : le canon d'une arme
  // pointe selon −Y local (direction des doigts), le point de prise est l'origine. Hors de `joints`. Pas de `forearmAngle`
  // en « high » : le coude est un vrai pivot, la valeur par défaut du jeu (épaule + coude) est exacte.
  return { root, joints, setPose, meshes, detail: "high", spec, hands: { L: aL.hand, R: aR.hand } };
}

// Version « low » pour les foules : torse, tête, [cheveux], [chapeau], 2 bras, 2 jambes = 6 à 8 maillages
// (Paco : 6). Les chaussures sont dans la géométrie de la jambe (sommets assombris) ; les couleurs de bras et de
// jambe suivent la tenue (manches courtes ou débardeur : bras de la couleur de la peau).
function buildLow(THREE, spec, opts) {
  const { meshes, mesh, pivot } = tools(THREE);
  const c = spec.colors, shape = spec.shape, top = spec.outfit.top;
  const root = new THREE.Group(); root.name = "character-smooth-low";
  const body = pivot(root, 0, BODY.thigh + BODY.shin + BODY.foot);
  const torso = pivot(body, 0, 0.1);
  // Buste, tête, cheveux et chapeau fusionnés en UN maillage (couleurs de sommet) : moins d'appels de rendu, qui sont
  // le coût mesuré des foules (claude/paco.md). Conséquence : en « low » la tête ne pivote pas (headPitch ignoré).
  const headUp = BODY.torso + BODY.neck, temps = [];
  const placed = (g) => { const t = g.clone().translate(0, headUp, 0); temps.push(t); return t; };
  const parts = [{ geo: lowTorsoGeometry(THREE, { shape, top }), color: c.shirt }, { geo: placed(headGeometry(THREE, { seg: 7 })), color: c.skin }];
  const hairG = hairGeometry(THREE, { style: spec.hair.style, seg: 7 });
  if (hairG) parts.push({ geo: placed(hairG), color: c.hair });
  const hatG = hatGeometry(THREE, { style: spec.hat.style, seg: 7 });
  if (hatG) parts.push({ geo: placed(hatG), color: c.hat });
  const bodyGeo = mergeColored(THREE, parts);
  for (const t of temps) t.dispose();
  mesh(bodyGeo, 0xffffff, torso, "body", true);
  const head = pivot(torso, 0, headUp); // pivot sans volume (contrat de joints)
  const armColor = top === "longsleeve" || top === "jacket" ? c.shirt : c.skin;
  // Jambe d'un seul volume : shorts et jupe restent de la couleur du pantalon en « low » (en peau, les personnages
  // paraissent en maillot de bain ; vu sur la capture de foule). La variété shorts/jupe n'existe qu'en « high ».
  const legColor = c.pants;
  const shoulderL = pivot(torso, +BODY.shoulderHalf * shape.shoulder, BODY.torso - 0.05);
  const shoulderR = pivot(torso, -BODY.shoulderHalf * shape.shoulder, BODY.torso - 0.05);
  mesh(lowArmGeometry(THREE, { shape }), armColor, shoulderL, "arm"); mesh(lowArmGeometry(THREE, { shape }), armColor, shoulderR, "arm");
  const hipL = pivot(body, +BODY.hipHalf * shape.torsoW, 0), hipR = pivot(body, -BODY.hipHalf * shape.torsoW, 0);
  mesh(lowLegGeometry(THREE, { shape }), legColor, hipL, "leg", true); mesh(lowLegGeometry(THREE, { shape }), legColor, hipR, "leg", true);
  applyProportions(root, spec, opts);

  // Pivots d'accroche des armes au bout du bras d'un seul tenant (même position que le poignet du rig « high »).
  const armLen = BODY.upperArm + BODY.foreArm;
  const handL = pivot(shoulderL, 0, -armLen), handR = pivot(shoulderR, 0, -armLen);
  const joints = { body, torso, head, shoulderL, shoulderR, hipL, hipR,
    elbowL: pivot(null), elbowR: pivot(null), kneeL: pivot(null), kneeR: pivot(null), ankleL: pivot(null), ankleR: pivot(null) };

  // Identique au rig « low » de Paco : la flexion du genou et du coude est reportée en partie sur hanche et épaule.
  function setPose(p, hipY) {
    body.position.y = hipY;
    body.rotation.x = p.rootPitch; body.rotation.z = p.rootRoll;
    torso.rotation.x = p.torsoPitch; torso.rotation.y = p.torsoTwist;
    head.rotation.x = p.headPitch;
    hipL.rotation.x = -(p.hipL - p.kneeL * 0.35); hipR.rotation.x = -(p.hipR - p.kneeR * 0.35);
    shoulderL.rotation.x = -(p.shoulderL + p.elbowL * 0.3); shoulderR.rotation.x = -(p.shoulderR + p.elbowR * 0.3);
  }
  // hipHeight(pose) : hauteur du bassin (valeur à passer à setPose) qui pose le point le plus bas des deux jambes sur le sol.
  // Demandé par Paco (#124) : avec jambes rigides, `groundedHipY` (calculé pour des jambes articulées) enfonce le personnage.
  // Exact pour cette géométrie : on applique la rotation du bassin (rootPitch, rootRoll) et celle de chaque hanche aux sommets
  // des jambes (dédoublonnés au chargement). Unités du root (l'échelle uniforme du root s'annule).
  const legPts = []; { const pa = lowLegGeometry(THREE, { shape }).attributes.position, seen = new Set();
    for (let i = 0; i < pa.count; i++) { const k = `${pa.getX(i).toFixed(4)},${pa.getY(i).toFixed(4)},${pa.getZ(i).toFixed(4)}`;
      if (!seen.has(k)) { seen.add(k); legPts.push(new THREE.Vector3(pa.getX(i), pa.getY(i), pa.getZ(i))); } } }
  const eBody = new THREE.Euler(), qBody = new THREE.Quaternion(), qHip = new THREE.Quaternion(), vTmp = new THREE.Vector3(), AX = new THREE.Vector3(1, 0, 0);
  function hipHeight(p) {
    qBody.setFromEuler(eBody.set(p.rootPitch ?? 0, 0, p.rootRoll ?? 0, "XYZ"));
    let lowest = Infinity;
    for (const [hip, h, k] of [[hipL, p.hipL, p.kneeL], [hipR, p.hipR, p.kneeR]]) {
      qHip.setFromAxisAngle(AX, -(h - k * 0.35));
      for (const q of legPts) { vTmp.copy(q).applyQuaternion(qHip).add(hip.position).applyQuaternion(qBody); if (vTmp.y < lowest) lowest = vTmp.y; }
    }
    return -lowest;
  }
  // Direction (rad, vers l'avant) du bras droit en bout de main : le bras d'un seul tenant ne reporte que 0,3 du coude
  // (voir setPose). Le jeu s'en sert pour garder l'inclinaison voulue de l'arme (character.js de Paco).
  const forearmAngle = (p) => p.shoulderR + p.elbowR * 0.3;
  return { root, joints, setPose, meshes, detail: "low", spec, owned: [bodyGeo], hipHeight, forearmAngle, hands: { L: handL, R: handR } };
}

/** Retire le personnage de la scène. Géométries et matériaux sont partagés : on n'y touche pas (comme `disposeRig` de Paco). */
export function disposeSmoothRig(rig) {
  if (rig.root.parent) rig.root.parent.remove(rig.root);
  if (rig.owned) for (const g of rig.owned) g.dispose(); // géométries propres au personnage (« low ») ; les autres sont partagées
  rig.meshes.length = 0;
}

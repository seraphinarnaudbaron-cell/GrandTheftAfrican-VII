// Intégration du rendu avec les autres modules (tout est optionnel et résolu paresseusement,
// l'ordre d'enregistrement n'a pas d'importance) :
//  - véhicules (Dante)  : maillages créés sur vehicle:spawn / retirés sur vehicle:remove, synchronisés sur v.state
//  - feux (Gaia)        : game.traffic.getSignalHeads, 5 draw calls (InstancedMesh)
//  - visibilité (Gaia)  : game.traffic.setVisibilityTest = « ce point est-il dans le champ de la caméra ? »
//  - sol (Elsa)         : sonde de collision caméra via game.terrain.getHeightAt
import * as THREE from './three.js';
import { applyPoliceLivery, addSirenBar, isPoliceDriver } from './police.js';
import { buildVehicleModel } from '../art/vehicles/index.js';   // D5 (Xavier) : carrosseries lisses ; null pour un type non géré -> repli sur notre maillage
import { vehiclePaint, timeOfDayTokens } from '../style/index.js';   // D5 (Urus) : peintures par graine, moments de la journée

// ---------- Véhicules ----------
const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14).rotateZ(Math.PI / 2);
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x4a6078, roughness: 0.2, metalness: 0.05 });
const headMat = new THREE.MeshBasicMaterial({ color: 0x3a3a34 });          // phares (allumés la nuit)
const tailMat = new THREE.MeshBasicMaterial({ color: 0x4a0d0d });          // feux arrière (vifs au freinage)
const HEAD_ON = new THREE.Color(0xfff2c4), HEAD_OFF = new THREE.Color(0x3a3a34);
const REV_ON = new THREE.Color(0xffffff), REV_OFF = new THREE.Color(0x30302c);
const TAIL_ON = new THREE.Color(0xff2a1a), TAIL_DIM = new THREE.Color(0x6e1410), TAIL_OFF = new THREE.Color(0x3a0d0d);

// Silhouette par modèle (clé de src/vehicles/data/vehicles.js). cab = part de la longueur, cabH = hauteur de l'habitacle
// (part de h), cabZ = décalage de l'habitacle vers l'avant (part de l), color = teinte par défaut si le véhicule n'en a pas.
const SHAPES = {
  city_hatch: { cab: 0.55, cabH: 0.38, cabZ: -0.04 }, sport_coupe: { cab: 0.42, cabH: 0.34, cabZ: -0.1 },
  suv: { cab: 0.62, cabH: 0.42, cabZ: -0.05 }, taxi: { cab: 0.55, cabH: 0.38, cabZ: -0.04, color: 0xf2c200, roofSign: true },
  police_cruiser: { cab: 0.5, cabH: 0.36, cabZ: -0.04, color: 0x15181c, lightBar: true, doors: 0xf0f0f0 },
  van: { cab: 0.28, cabH: 0.3, cabZ: 0.3, tall: true, color: 0xdadada }, truck: { cab: 0.32, cabH: 0.38, cabZ: 0.3, box: true, color: 0xb04030 },
  bus: { bus: true, color: 0x2f7fb0 },
};

/** Fusionne plusieurs boîtes [w, h, d, x, y, z] en une seule géométrie : une paire de feux = 1 draw call au lieu de 2. */
function boxesGeometry(boxes) {
  const pos = [], nor = [], uv = [], idx = []; let base = 0;
  for (const [bw, bh, bd, x, y, z] of boxes) {
    const g = new THREE.BoxGeometry(bw, bh, bd).translate(x, y, z);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
    for (const k of g.index.array) idx.push(k + base); base += g.attributes.position.count; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx); return out;
}

/** Roue : axe le long de X, `rotation.order = 'YXZ'` ; le rendu applique rotation.x (rotation) et rotation.y (braquage). */
function makeWheel(name, x, y, z, r, w) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2), wheelMat);
  m.name = name; m.position.set(x, y, z); m.rotation.order = 'YXZ'; m.userData.radius = r; return m;
}

/**
 * Maillage provisoire d'un véhicule (boîtes + roues + vitres + feux). Contrat (réutilisable par `game.assets.buildVehicleModel`) :
 *  - Group orienté vers +Z, origine au sol, centré en x/z ;
 *  - `userData.lamps = { head: Mesh[], tail: Mesh[], rev: Mesh[] }` : le rendu change `material.color` ;
 *  - `userData.paint` : matériau de carrosserie (noirci si le véhicule est détruit) ;
 *  - roues nommées `wheel-fl|fr|rl|rr` (ou `wheel-f|r` pour une moto) : axe local X, `rotation.order = 'YXZ'`, `userData.radius` ;
 *  - optionnel : `userData.siren = Mesh[]` (barre lumineuse, clignote sur `state.siren`).
 * `type` = clé du modèle (city_hatch, truck, bus, taxi…), pas `params.type` (car / moto).
 */
export function createVehicleMesh({ size, color = null, type = '' }) {
  const { w, h, l } = size;
  const S = SHAPES[type] || {};
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const isBike = /bike|moto|bicycle/.test(type);
  const big = h > 2.4;
  const paint = new THREE.MeshStandardMaterial({ color: color ?? S.color ?? 0x3070d0, roughness: 0.45, metalness: 0.35 });
  const wr = big ? 0.5 : 0.34;
  const lamps = { head: [], tail: [], rev: [] };
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  if (isBike) {
    const bicycle = type === 'bicycle';
    add(new THREE.BoxGeometry(w * 0.7, h * (bicycle ? 0.12 : 0.35), l * 0.6), paint, 0, h * 0.5, 0);
    for (const [n, z] of [['f', l / 2 - wr], ['r', -(l / 2 - wr)]]) { const wh = makeWheel('wheel-' + n, 0, wr, z, wr, 0.12); g.add(wh); }
  } else {
    const lowH = h * 0.45, baseY = wr + lowH / 2 - 0.1;
    if (S.bus) {
      add(new THREE.BoxGeometry(w, h * 0.82, l), paint, 0, wr + h * 0.41 - 0.1, 0);
      add(new THREE.BoxGeometry(w * 1.01, h * 0.28, l * 0.94), glassMat, 0, wr + h * 0.58, 0);          // bande vitrée
    } else if (S.tall) {
      add(new THREE.BoxGeometry(w, h * 0.7, l), paint, 0, wr + h * 0.35, 0);
      add(new THREE.BoxGeometry(w * 0.9, h * 0.22, l * 0.12), glassMat, 0, wr + h * 0.5, l * 0.44);      // pare-brise
    } else {
      add(new THREE.BoxGeometry(w, lowH, l), paint, 0, baseY + 0.1, 0);
      const cabL = l * S.cab || l * 0.52;
      add(new THREE.BoxGeometry(w * 0.86, h * (S.cabH || 0.38), cabL), glassMat, 0, wr + lowH * 0.9 + h * (S.cabH || 0.38) / 2 - 0.05, l * (S.cabZ ?? -0.04));
      if (S.box) add(new THREE.BoxGeometry(w, h * 0.7, l * 0.55), paint, 0, wr + h * 0.38, -l * 0.22);
      if (S.roofSign) add(new THREE.BoxGeometry(w * 0.3, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: 0xfff2a0 }), 0, wr + lowH + h * 0.38 + 0.05, 0);
      if (S.doors) { for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.03, lowH * 0.8, l * 0.34), new THREE.MeshStandardMaterial({ color: S.doors }), sx * (w / 2 + 0.005), baseY + 0.1, 0); }
    }
    if (S.lightBar) {
      g.userData.siren = [];
      for (const [sx, c] of [[-1, 0xff2020], [1, 0x2050ff]]) { const m = add(new THREE.BoxGeometry(w * 0.22, 0.1, 0.22), new THREE.MeshBasicMaterial({ color: 0x222222 }), sx * w * 0.15, wr + lowH + h * 0.38 + 0.02, 0); m.userData.on = c; g.userData.siren.push(m); }
    }
    const wz = l * (big ? 0.34 : 0.32), wx = w / 2 - 0.08, ww = big ? 0.32 : 0.24;
    for (const [n, sx, z] of [['fl', -1, wz], ['fr', 1, wz], ['rl', -1, -wz], ['rr', 1, -wz]]) g.add(makeWheel('wheel-' + n, sx * wx, wr, z, wr, ww));
  }
  const y = wr + h * 0.22, xs = isBike ? [0] : [-1, 1];
  lamps.head.push(add(boxesGeometry(xs.map((sx) => [w * 0.2, 0.12, 0.05, sx * w * 0.32, 0, 0])), headMat.clone(), 0, y, l / 2 + 0.01));
  lamps.tail.push(add(boxesGeometry(xs.map((sx) => [w * 0.2, 0.12, 0.05, sx * w * 0.32, 0, 0])), tailMat.clone(), 0, y, -l / 2 - 0.01));
  if (!isBike) lamps.rev.push(add(boxesGeometry(xs.map((sx) => [w * 0.12, 0.08, 0.05, sx * w * 0.14, 0, 0])), headMat.clone(), 0, y, -l / 2 - 0.01));
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.lamps = lamps; g.userData.paint = paint;
  return g;
}

// Bibliothèques de D5, branchées à la demande (aucun import à l'aveugle : un fichier absent casserait le chargement) :
//  buildVehicleModel(spec) -> Group conforme au contrat (src/art/vehicles, Xavier) ; vehiclePaint(seed) -> 0xRRGGBB (src/style, Urus).
const art = { buildVehicleModel, vehiclePaint, detail: 'art', externalTypes: null };   // detail : 'art' (modèles D5) | 'simple' (notre maillage, moins de draw calls)
export function setVehicleDetail(level) { art.detail = level === 'simple' ? 'simple' : 'art'; return art.detail; }
export function useArt(libs = {}) {
  // Une fonction remplace la bibliothèque ; `null` revient à celle de D5 (src/art/vehicles, src/style) par défaut.
  if ('buildVehicleModel' in libs) art.buildVehicleModel = typeof libs.buildVehicleModel === 'function' ? libs.buildVehicleModel : buildVehicleModel;
  if ('vehiclePaint' in libs) art.vehiclePaint = typeof libs.vehiclePaint === 'function' ? libs.vehiclePaint : vehiclePaint;
  // Ensemble VIVANT (lu à chaque passe, jamais copié) des types dont au moins un modèle importé est chargé (src/import, #318) ; `null` l'oublie.
  if ('externalTypes' in libs) art.externalTypes = libs.externalTypes && typeof libs.externalTypes.has === 'function' ? libs.externalTypes : null;
  return { ...art };
}
/** Teinte d'un véhicule : couleur imposée > peinture D5 par graine (si le modèle n'a pas de teinte propre : taxi, police…) > défaut. */
export function paintFor(id, color, type) {
  if (typeof color === 'number') return color;
  if (SHAPES[type] && SHAPES[type].color !== undefined) return null;
  return art.vehiclePaint ? art.vehiclePaint(Math.imul(id | 0, 2654435761) >>> 0) : null;
}

/**
 * Matériaux transmissifs (KHR_materials_transmission) des modèles importés : dans Three r160, dès qu'un objet à `transmission > 0` est visible,
 * TOUS les objets opaques de la scène sont rendus une seconde fois dans une cible (mesuré par qa2, #231 : 1 véhicule = +403 000 triangles, soit
 * ~x1,8 sur toute la frame). On remplace la transmission par un verre transparent classique : opacité 1 - 0,7 x transmission, sans écriture de profondeur.
 * Les matériaux sont partagés entre clones : on les modifie une seule fois (idempotent). Renvoie le nombre de matériaux modifiés.
 */
export function neutralizeTransmission(root) {
  let n = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || !(m.transmission > 0) || (m.userData && m.userData.noTransmission)) continue;
      const t = Math.min(1, m.transmission);
      m.transmission = 0; if ('thickness' in m) m.thickness = 0;
      m.transparent = true; m.opacity = Math.min(m.opacity ?? 1, 1 - 0.7 * t); m.depthWrite = false;
      m.userData = m.userData || {}; m.userData.noTransmission = true; m.needsUpdate = true; n++;
    }
  });
  return n;
}

/** Libère géométries et matériaux d'un véhicule retiré (sauf matériaux partagés du module). Sans danger si une ressource est partagée : Three la recrée au prochain rendu. */
const SHARED_MATERIALS = new Set([wheelMat, glassMat]);
export function disposeVehicleMesh(root) {
  if (root.userData && root.userData.external) {
    // Modèle importé (glTF, Zinedine) : les clones partagent géométries et matériaux avec le fichier chargé ; les libérer renverrait
    // plusieurs Mo au GPU à chaque retrait (mesuré par d1 : 1,3 à 2,2 Mo). On ne libère que ce que l'adaptateur a créé pour CE véhicule :
    // un matériau propre par groupe de lampes et les lampes de remplacement (`lamp-*`).
    const L = root.userData.lamps || {};
    for (const k of ['head', 'tail', 'rev']) for (const m of L[k] || []) {
      if (m.material && m.material.dispose) m.material.dispose();
      if (m.name && m.name.startsWith('lamp-') && m.geometry) m.geometry.dispose();
    }
    for (const m of root.userData.ownSiren || []) { if (m.geometry) m.geometry.dispose(); if (m.material && m.material.dispose) m.material.dispose(); }   // barre de sirène créée pour CE véhicule
    return;
  }
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry && o.geometry.dispose) o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.dispose && !SHARED_MATERIALS.has(m)) m.dispose();
  });
}

/**
 * Garde-fou sur les lampes d'un modèle importé : une lampe est petite (< 30 % de la longueur) et au bout du véhicule
 * (phares et feux à plus de 20 % de la longueur du centre, du bon côté). Retire des listes les faux positifs
 * (disque de frein, rétroviseur, ciel de toit…) pour qu'ils ne clignotent pas. Renvoie le nombre de lampes retirées.
 */
const _box = new THREE.Box3(), _size = new THREE.Vector3(), _ctr = new THREE.Vector3();
export function sanitizeLamps(root, size) {
  const L = root.userData.lamps; if (!L) return 0;
  root.updateMatrixWorld(true);
  const len = size.l, hgt = size.h; let removed = 0;
  for (const key of ['head', 'tail', 'rev']) {
    const sign = key === 'head' ? 1 : -1;
    L[key] = (L[key] || []).filter((m) => {
      _box.setFromObject(m); _box.getSize(_size); _box.getCenter(_ctr);
      const ok = _size.x < 0.3 * len && _size.y < 0.3 * hgt + 0.2 && _size.z < 0.3 * len && _ctr.z * sign > 0.2 * len && _ctr.y > 0.15 * hgt && _ctr.y < 0.95 * hgt;
      if (!ok) removed++;
      return ok;
    });
  }
  return removed;
}

// Budget des modèles importés (glTF, Zinedine) : mesuré par d1, 10 voitures importées = +680 à +916 appels de dessin et ~860 000 triangles
// contre +180 appels pour D5. On n'en garde que `max` à la fois et seulement près de la caméra ; au-delà, le modèle de D5 (ou le nôtre).
const external = { max: 200, near: 600, far: 700 };   // propriétaire (2026-12-17) : toujours les nouveaux modèles, jamais l'ancienne maquette de loin (avant : 6 modèles, 35 à 45 m). Coût NON mesuré : `setExternalPolicy({ max: 6, near: 35, far: 45 })` rétablit l'ancien budget.   // distances alignées sur le LOD interne de Zinedine (maquette D5 au-delà de 25 m) : une seule logique de distance, mon plafond de `max` reste
export function setExternalPolicy(p = {}) { for (const k of ['max', 'near', 'far']) if (typeof p[k] === 'number' && p[k] >= 0) external[k] = p[k]; return { ...external }; }
const D5_BUILD = buildVehicleModel;

/** Un modèle fourni par `game.assets.buildVehicleModel` est accepté s'il respecte le contrat ; sinon on retombe sur le nôtre. */
export function isValidVehicleModel(m) {
  const L = m && m.isObject3D && m.userData && m.userData.lamps;
  return !!(L && Array.isArray(L.head) && Array.isArray(L.tail) && L.head.length && L.tail.length);
}

/** Reflets du ciel (HDRI de src/import/env.js, un ciel de JOUR figé) sur un modèle importé : intensité = valeur d'origine x `k` (1 de jour, 0,2 la nuit),
 *  sinon la carrosserie reflète un ciel de plein jour sous la lune. Idempotent (la valeur d'origine est gardée une fois dans `material.userData.envBase`). */
export function setEnvDaylight(root, k) {
  root.userData.envK = k;
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || !m.envMap) continue;
      if (m.userData.envBase === undefined) m.userData.envBase = m.envMapIntensity;
      m.envMapIntensity = m.userData.envBase * k;
    }
  });
}

export function syncVehicleMesh(mesh, v, night, dt = 0, time = 0, pose = null) {
  const s = v.state;
  // pose : position et cap interpolés (game.physics.interpolateVehicle) pour un affichage fluide à toute fréquence ; sinon l'état brut.
  mesh.position.set(pose ? pose.x : s.x, pose ? pose.y : s.y, pose ? pose.z : s.z);
  mesh.rotation.set(s.pitch || 0, pose ? pose.heading : (s.heading || 0), s.roll || 0);
  const { head, tail } = mesh.userData.lamps, rev = mesh.userData.lamps.rev || [];
  const on = s.engineOn !== false && !s.destroyed;
  const lit = on && (s.lights === true || night);                  // phares : commande du joueur (state.lights) ou nuit
  for (const m of head) m.material.color.copy(lit ? HEAD_ON : HEAD_OFF);
  for (const m of rev) m.material.color.copy(on && s.gear === -1 ? REV_ON : REV_OFF);
  for (const m of tail) m.material.color.copy(!on ? TAIL_OFF : s.braking ? TAIL_ON : lit ? TAIL_DIM : TAIL_OFF);
  // Roues : rotation selon la vitesse longitudinale, braquage sur les roues avant.
  const vf = typeof s.vf === 'number' ? s.vf : (s.speed || 0);
  const ud = mesh.userData;
  if (!ud.wheels) ud.wheels = mesh.children.filter((c) => c.name && c.name.startsWith('wheel-'));
  for (const wh of ud.wheels) {
    wh.rotation.x += (vf * dt) / (wh.userData.radius || 0.34);
    if (/^wheel-f/.test(wh.name)) wh.rotation.y = -(s.steer || 0) * 0.5;
  }
  if (ud.siren) { const blink = s.siren && Math.floor(time * 6) % 2 === 0; ud.siren.forEach((m, i) => m.material.color.setHex(s.siren && (i === 0) === blink ? m.userData.on : 0x222222)); }
  if (s.destroyed && !mesh.userData.burnt) { mesh.userData.burnt = true; mesh.userData.paint?.color.setHex(0x161616); }
}

// ---------- Feux tricolores ----------
const MAX_HEADS = 400;
const LAMP = { red: new THREE.Color(0xff3020), yellow: new THREE.Color(0xffc020), green: new THREE.Color(0x30ff60) };
const DIM = new THREE.Color(0x1c1c1c);

function createSignalLayer(scene) {
  // Teintes : le noir pur écrasait le premier plan vu de près ou de dos (#215, D5) : gris moyen pour le mât et la tête,
  // plaque arrière jaune à bordure (comme les vrais feux) : de dos, on voit une plaque colorée, jamais une masse noire.
  const pole_m = new THREE.MeshStandardMaterial({ color: 0x6a7078, roughness: 0.6, metalness: 0.3 });
  const head_m = new THREE.MeshStandardMaterial({ color: 0x4d535b, roughness: 0.6 });
  const back_m = new THREE.MeshStandardMaterial({ color: 0xc9a72c, roughness: 0.55 });
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 1, 8).translate(0, 0.5, 0), pole_m, MAX_HEADS);
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 1.0, 0.3), head_m, MAX_HEADS);
  const back = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 1.24, 0.03), back_m, MAX_HEADS);
  const lampGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const lamps = ['red', 'yellow', 'green'].map(() => {
    const m = new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_HEADS);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_HEADS * 3), 3); return m;
  });
  pole.name = 'signals-pole'; head.name = 'signals-head'; back.name = 'signals-back'; ['red', 'yellow', 'green'].forEach((c, k) => { lamps[k].name = 'signals-lamp-' + c; });
  const all = [pole, head, back, ...lamps];
  for (const m of all) { m.count = 0; m.frustumCulled = false; scene.add(m); }
  head.castShadow = pole.castShadow = back.castShadow = true;

  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), sc = new THREE.Vector3(), off = new THREE.Vector3();
  const NAMES = ['red', 'yellow', 'green'];
  const key = (h, a) => `${h.nodeId}:${a.edgeId}`;

  return {
    /** heads = résultat de traffic.getSignalHeads ; reconstruit tout (≤ 400 faces, quelques µs). */
    set(heads) {
      let n = 0;
      for (const h of heads) {
        const half = h.half || 6;
        for (const a of h.approaches || []) {
          if (n >= MAX_HEADS) break;
          // Mât à l'angle de droite pour une voiture qui arrive (elle roule dans le sens -u).
          const ux = a.ux, uz = a.uz;
          pos.set(h.x + ux * half + uz * half * 0.9, h.y, h.z + uz * half - ux * half * 0.9);
          const ang = Math.atan2(ux, uz);                              // la tête regarde la voiture qui arrive
          q.setFromAxisAngle(up, ang);
          M.compose(pos, q, sc.set(1, 4.2, 1)); pole.setMatrixAt(n, M);
          const hy = 4.0;
          M.compose(pos.clone().setY(h.y + hy), q, sc.set(1, 1, 1)); head.setMatrixAt(n, M);
          off.set(0, 0, -0.17).applyQuaternion(q); M.compose(pos.clone().setY(h.y + hy).add(off), q, sc.set(1, 1, 1)); back.setMatrixAt(n, M);
          const state = (h.states && h.states[a.axis]) || 'red';
          for (let k = 0; k < 3; k++) {
            off.set(0, 0.3 - k * 0.3, 0.17).applyQuaternion(q);
            M.compose(pos.clone().setY(h.y + hy).add(off), q, sc.set(1, 1, 1)); lamps[k].setMatrixAt(n, M);
            const c = NAMES[k] === state ? LAMP[NAMES[k]] : DIM;
            lamps[k].instanceColor.setXYZ(n, c.r, c.g, c.b);
          }
          n++;
        }
      }
      for (const m of all) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      return n;
    },
    get count() { return pole.count; },
    dispose() { for (const m of all) { scene.remove(m); m.dispose(); } },
  };
}

// ---------- Intégration ----------
export function createWorldView(game, render) {
  const scene = render.scene, camera = render.camera;
  const meshes = new Map();                 // vehicleId -> { mesh, v }
  const signals = createSignalLayer(scene);
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), sphere = new THREE.Sphere();
  const unsub = [];
  let sigTimer = 0, sigDirty = true, visHooked = null, night = false, clock = 0;
  const pose = { x: 0, y: 0, z: 0, heading: 0 }, camPose = { x: 0, y: 0, z: 0, heading: 0 }, camTarget = { position: new THREE.Vector3(), heading: 0, speed: 0 };

  const externalTypes = new Set();   // types dont le constructeur a déjà renvoyé un modèle importé
  const isExternalType = (t) => externalTypes.has(t) || !!(art.externalTypes && art.externalTypes.has(t));   // + types annoncés par src/import dès le chargement (#318)
  const extRetry = new Map();        // id -> instant (s de jeu) avant lequel on ne retente pas la promotion (le constructeur a renvoyé un modèle non importé)
  let reassessT = 0;
  const distToCamera = (v) => Math.hypot(v.state.x - camera.position.x, v.state.z - camera.position.z);
  const countExternal = () => { let n = 0; for (const e of meshes.values()) if (e.mesh.userData.external) n++; return n; };
  const addVehicle = (id, allowExternal = null) => {
    const v = game.vehicles && game.vehicles.get && game.vehicles.get(id);
    if (!v || meshes.has(id)) return;
    if (allowExternal === null) allowExternal = distToCamera(v) <= external.near && countExternal() < external.max;
    const spec = { size: v.params.size, color: paintFor(v.id, v.color, v.type), type: v.type || '', model: v.model, kind: v.params.type, seed: Math.imul(id | 0, 2654435761) >>> 0 };
    // Constructeurs essayés dans l'ordre : D5 (useArt / src/art/vehicles), puis game.assets.buildVehicleModel (Sacha), puis notre maillage.
    // Un constructeur qui renvoie null (type non géré), un modèle invalide ou une exception passe au suivant. Niveau 'simple' : notre maillage seul.
    let mesh = null;
    const builders = art.detail === 'simple' ? [] : [allowExternal ? art.buildVehicleModel : D5_BUILD, game.assets && typeof game.assets.buildVehicleModel === 'function' ? (s) => game.assets.buildVehicleModel(s) : null];
    for (const build of builders) {
      if (!build) continue;
      let m = null; try { m = build(spec); } catch (e) { m = null; }
      if (isValidVehicleModel(m)) { mesh = m; break; }
    }
    if (!mesh) mesh = createVehicleMesh(spec);
    if (mesh.userData.external) {
      externalTypes.add(v.type); sanitizeLamps(mesh, spec.size); neutralizeTransmission(mesh);
      // L'adaptateur d'import ne crée pas de gyrophare : un véhicule de police promu en modèle importé garde sa barre lumineuse (clignote sur `state.siren`, de jour comme de nuit).
      if (isPoliceDriver(v) && !(mesh.userData.siren && mesh.userData.siren.length)) mesh.userData.ownSiren = addSirenBar(mesh, spec.size).slice();
    }
    mesh.rotation.order = 'YXZ'; mesh.name = 'vehicle-' + id;   // convention de nommage : vehicle-<id>, signals-*, sky-*, rain (classement des mesures de Yann)
    render.scene.add(mesh); meshes.set(id, { mesh, v }); syncVehicleMesh(mesh, v, night);
  };
  const removeVehicle = (id) => {
    const e = meshes.get(id); if (!e) return;
    scene.remove(e.mesh); disposeVehicleMesh(e.mesh);
    meshes.delete(id);
  };
  const on = (n, f) => { if (typeof game.on === 'function') { const off = game.on(n, f); if (typeof off === 'function') unsub.push(off); } };
  on('vehicle:spawn', (d) => d && addVehicle(d.vehicleId));
  on('vehicle:remove', (d) => { if (d) { removeVehicle(d.vehicleId); extRetry.delete(d.vehicleId); } });
  on('traffic:signal-change', () => { sigDirty = true; });
  // Atelier de Dante : vehicle:mod { mod: 'paint', color } repeint la carrosserie.
  on('vehicle:mod', (d) => {
    if (!d || d.mod !== 'paint') return;
    const e = meshes.get(d.vehicleId), c = d.color ?? (e && e.v && e.v.color);
    if (e && typeof c === 'number' && e.mesh.userData.paint && !e.mesh.userData.burnt) e.mesh.userData.paint.color.setHex(c);
  });
  // Sonde de collision caméra : sol (Elsa) + bâtiments et véhicules (Nils), lus à chaque appel : pas d'ordre d'init.
  render.rig.setCollisionProbe(createCameraProbe(() => game.terrain, () => game.physics, () => render.rig.vehicleId));

  return {
    update(dt) {
      night = timeOfDayTokens(render.sky.state.hour).accentsOn;   // phares allumés quand les lampadaires le sont (aube, crépuscule, nuit : jetons D5)
      // Rattrapage : véhicules apparus avant que le rendu n'écoute.
      if (game.vehicles && game.vehicles.list && meshes.size < game.vehicles.list().length) for (const v of game.vehicles.list()) addVehicle(v.id);
      clock += dt;
      // Budget des modèles importés : toutes les 0,5 s, les plus proches (dans la limite de `max`) gardent leur modèle importé,
      // les autres passent au modèle de D5 ; au plus 2 échanges par passe (pas de saccade).
      reassessT += dt;
      if (reassessT > 0.5 && (externalTypes.size || (art.externalTypes && art.externalTypes.size))) {
        reassessT = 0; const list = [];
        for (const [id, e] of meshes) list.push({ id, e, d: distToCamera(e.v) });
        list.sort((a, b) => a.d - b.d);
        let kept = 0, swaps = 0;
        for (const it of list) {
          const isExt = !!it.e.mesh.userData.external;
          // Un type sans modèle importé (suv, taxi, deux-roues) ne prend pas de place dans le budget : il ne pourrait jamais être promu.
          const wants = (isExt || isExternalType(it.e.v.type)) && it.d <= (isExt ? external.far : external.near) && kept < external.max;
          if (wants) kept++;
          if (swaps >= 2 || wants === isExt) continue;
          if (wants && (extRetry.get(it.id) || 0) > clock) continue;   // promotion déjà tentée sans succès : pas de remplacement à chaque passe
          removeVehicle(it.id); addVehicle(it.id, wants); swaps++;
          if (wants) { const ne = meshes.get(it.id); if (ne && !ne.mesh.userData.external) extRetry.set(it.id, clock + 10); }
        }
      }
      const phys = game.physics, interp = phys && typeof phys.interpolateVehicle === 'function', alpha = typeof game.alpha === 'number' ? game.alpha : 1;
      for (const { mesh, v } of meshes.values()) if (v.type === 'suv' && !mesh.userData.livery && typeof v.driver === 'string' && v.driver.startsWith('police-')) applyPoliceLivery(mesh, v.params.size);   // unités lourdes (Jules, #191)
      // Un véhicule dont le modèle importé se charge encore reste invisible (jamais l'ancienne maquette) ; si le chargement échoue, `pending` retombe et la maquette réapparaît.
      const zin = game.zinedine && typeof game.zinedine.pending === 'function' ? game.zinedine : null;
      for (const { mesh, v } of meshes.values()) { if (zin && !mesh.userData.external) mesh.visible = !zin.pending(v.type); else if (mesh.visible === false && mesh.userData.external) mesh.visible = true; }
      for (const { mesh, v } of meshes.values()) syncVehicleMesh(mesh, v, night, dt, clock, interp ? phys.interpolateVehicle(v, alpha, pose) : null);
      // Reflets du ciel des modèles importés : plein de jour, 20 % la nuit (par pas de 0,05 : on ne parcourt les matériaux que lorsque la valeur change ou pour un modèle neuf).
      const nightK = render.sky && render.sky.state && Number.isFinite(render.sky.state.night) ? render.sky.state.night : 0;
      const envK = Math.round((0.2 + 0.8 * (1 - Math.min(1, Math.max(0, nightK)))) * 20) / 20;
      for (const { mesh } of meshes.values()) if (mesh.userData.external && mesh.userData.envK !== envK) setEnvDaylight(mesh, envK);
      // Caméra en voiture : cible interpolée elle aussi (sinon la voiture est fluide mais la caméra saccade).
      if (interp && render.rig.vehicleId !== undefined) {
        const cv = game.vehicles && game.vehicles.get && game.vehicles.get(render.rig.vehicleId);
        if (cv) {
          const p = phys.interpolateVehicle(cv, alpha, camPose);
          camTarget.position.set(p.x, p.y, p.z); camTarget.heading = p.heading; camTarget.speed = typeof cv.state.vf === 'number' ? Math.abs(cv.state.vf) : 0;
          if (render.rig.target !== camTarget) { const yaw = render.rig.yaw, pitch = render.rig.pitch; render.rig.setTarget(camTarget); render.rig.yaw = yaw; render.rig.pitch = pitch; }
        }
      }

      // Feux : requête toutes les 0,5 s, ou tout de suite sur changement d'état.
      sigTimer += dt;
      const traffic = game.traffic;
      if (traffic && traffic.getSignalHeads && (sigDirty || sigTimer > 0.5)) {
        sigTimer = 0; sigDirty = false;
        signals.set(traffic.getSignalHeads(camera.position.x, camera.position.z, 150) || []);
      }

      // Test de visibilité pour le trafic (Gaia) : un point est « visible » s'il est dans le champ de la caméra.
      if (traffic && traffic.setVisibilityTest && visHooked !== traffic) {
        visHooked = traffic;
        const terrain = () => game.terrain;
        traffic.setVisibilityTest((x, z) => {
          const t = terrain();
          sphere.center.set(x, (t && t.getHeightAt ? t.getHeightAt(x, z) : 0) + 1, z); sphere.radius = 6;
          return frustum.intersectsSphere(sphere);
        });
      }
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pv);

    },
    meshes, signals,
    /** Un point est-il dans le champ de la caméra ? (apparitions de la police, #191 ; même test que `traffic.setVisibilityTest`). radius en mètres. */
    externalCount: countExternal,   // véhicules affichés avec un modèle importé : ce que le plafond `max` de setExternalPolicy régule (lu par render.stats.externalVehicles)
    isVisible(x, y, z, radius = 6) { sphere.center.set(x, y, z); sphere.radius = radius; return frustum.intersectsSphere(sphere); },
    /** Change le niveau de détail des véhicules ('art' | 'simple') et reconstruit ceux qui existent. */
    get detail() { return art.detail; },
    setDetail(level) {
      const before = art.detail;
      if (setVehicleDetail(level) === before) return;
      for (const id of [...meshes.keys()]) { removeVehicle(id); addVehicle(id); }
    },
    dispose() { unsub.splice(0).forEach((f) => f()); for (const id of [...meshes.keys()]) removeVehicle(id); signals.dispose(); },
  };
}

/**
 * Sonde caméra complète : le plus proche obstacle entre le sol (getHeightAt) et la physique (game.physics.raycast).
 * Chaque source est optionnelle et lue à l'appel ; renvoie la distance libre, ou null si rien ne gêne.
 */
export function createCameraProbe(getTerrain, getPhysics, getIgnoreId = () => undefined) {
  let ground = null, groundFor = null;
  return (origin, dir, maxDist) => {
    let best = Infinity;
    const terr = getTerrain();
    if (terr && terr.getHeightAt) {
      if (groundFor !== terr) { ground = groundProbe((x, z) => terr.getHeightAt(x, z)); groundFor = terr; }
      const g = ground(origin, dir, maxDist); if (typeof g === 'number') best = Math.min(best, g);
    }
    const phys = getPhysics();
    if (phys && typeof phys.raycast === 'function') {
      const id = getIgnoreId();
      const hit = phys.raycast({ x: origin.x, y: origin.y, z: origin.z }, { x: dir.x, y: dir.y, z: dir.z }, maxDist, id !== undefined ? { ignoreVehicleId: id } : undefined);
      if (typeof hit === 'number') best = Math.min(best, hit);
    }
    return best === Infinity ? null : best;
  };
}

/** Sonde de sol seule : (origin, dirNormalisée, maxDist) => distance libre avant que le rayon passe sous le sol, ou null. */
export function groundProbe(getHeightAt, { clearance = 0.35, step = 0.5 } = {}) {
  return (origin, dir, maxDist) => {
    for (let t = step; t <= maxDist; t += step) {
      const x = origin.x + dir.x * t, y = origin.y + dir.y * t, z = origin.z + dir.z * t;
      if (y < getHeightAt(x, z) + clearance) return t - step;
    }
    return null;
  };
}

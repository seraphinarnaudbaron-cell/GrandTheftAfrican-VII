// Objets tenus en main pour les activités au repos (#172, reprise par D5 : téléphone, cigarette, tablette, gobelet, repas, appareil
// photo). Bibliothèque PURE : fonctions qui renvoient des objets Three.js (THREE passé en paramètre), rien n'est ajouté à la scène par
// elle-même. Déterministe (aucun tirage). Convention des armes de Paco (rig.hands) : l'origine est le point de prise, l'objet se
// prolonge le long de −Y local (direction des doigts), +Z local = face de la paume vers l'avant au repos.
//
// Un MAILLAGE (couleurs par sommet) par objet : un appel de dessin de plus par piéton qui en tient un. Réservé au niveau « high »
// par défaut (les foules « low » gardent leurs 5 maillages) ; `sync(rig, state, { low: true })` les met aussi en « low ».
//
// Les montages (position/rotation dans le repère de la main, par activité) ont été réglés À L'ŒIL sur des captures en rendu logiciel
// (tools/capture.py, mode « props ») avec les poses de src/characters/anim.js : si ces poses changent, il faut les revoir.
import { mergeColored, mergeGeometries } from "./geometry.js";

export const HELD_KINDS = ["phone", "cigarette", "tablet", "cup", "food"];

// Activité (état d'animation de Paco) → objets tenus. `hand` : "L" ou "R". Clé = nom d'état de anim.js.
export const HELD_BY_STATE = {
  phone: [{ kind: "phone", hand: "R" }],
  smoke: [{ kind: "cigarette", hand: "R" }],
  tablet: [{ kind: "tablet", hand: "R" }],
  eat: [{ kind: "food", hand: "R" }],
  drink: [{ kind: "cup", hand: "R" }],
  photo: [{ kind: "phone", hand: "R" }],
};

// Montage par activité : { p: [x, y, z] décalage, r: [x, y, z] rotation (rad, ordre XYZ) } dans le repère de la main.
// Valeurs de départ : affinées sur les captures (voir la fiche).
export const MOUNTS = {
  // Repère de la prise (poignet) : le centre de la main est à y = −0,045 ; +Z = face de la paume, +X = vers l'axe du corps pour la main droite.
  phone: { phone: { p: [0, -0.012, 0.0], r: [0, Math.PI / 2, 0] } }, // écran tourné vers la tête, dalle dans la paume
  smoke: { cigarette: { p: [0.0, -0.055, 0.0], r: [0.5, 0, 0] } }, // entre deux doigts, braise au-delà du bout de la main
  tablet: { tablet: { p: [0.1, -0.05, 0.03], r: [0, 0, 0] } }, // posée sur l'avant-bras gauche, tenue par le bord droit
  eat: { food: { p: [0, -0.045, 0.0], r: [Math.PI / 2, 0, 0] } }, // axe du sandwich perpendiculaire à l'avant-bras
  drink: { cup: { p: [0, -0.045, 0.0], r: [Math.PI / 2, 0, 0] } }, // gobelet tenu au poing, ouverture vers +Z (en haut avant-bras plié)
  photo: { phone: { p: [0, -0.012, 0.0], r: [0, Math.PI, 0] } }, // écran tourné vers le visage du photographe
};

const cache = new WeakMap();
function store(THREE) {
  let s = cache.get(THREE);
  if (!s) { s = { geo: new Map(), mat: null }; cache.set(THREE, s); }
  return s;
}

const box = (THREE, w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (THREE, rt, rb, h, x, y, z, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);

function lathe(THREE, pts, seg = 14) {
  return new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(r, y)), seg);
}

/** Géométrie (couleurs par sommet) d'un objet tenu, mise en cache par THREE. Origine = prise, longueur le long de −Y. */
export function heldPropGeometry(THREE, kind) {
  const s = store(THREE);
  if (s.geo.has(kind)) return s.geo.get(kind);
  let g;
  switch (kind) {
    case "phone": // téléphone : dalle sombre + écran clair devant (+Z)
      g = mergeColored(THREE, [
        { geo: box(THREE, 0.07, 0.145, 0.009, 0, -0.045, 0), color: 0x1b1d22 },
        { geo: box(THREE, 0.062, 0.128, 0.0016, 0, -0.045, 0.0052), color: 0x6f9bd1 },
      ]);
      break;
    case "cigarette": // filtre, papier, braise (le bout incandescent est le plus loin, vers −Y)
      g = mergeColored(THREE, [
        { geo: cyl(THREE, 0.0036, 0.0036, 0.02, 0, 0.0, 0, 8), color: 0xc99a5b },
        { geo: cyl(THREE, 0.0034, 0.0034, 0.06, 0, -0.04, 0, 8), color: 0xf1eee6 },
        { geo: cyl(THREE, 0.0036, 0.0030, 0.008, 0, -0.074, 0, 8), color: 0xd2552b },
      ]);
      break;
    case "tablet": // tablette en paysage : grand côté selon X
      g = mergeColored(THREE, [
        { geo: box(THREE, 0.25, 0.17, 0.009, 0, -0.07, 0), color: 0x22252b },
        { geo: box(THREE, 0.232, 0.15, 0.0016, 0, -0.07, 0.0052), color: 0x86b4e3 },
      ]);
      break;
    case "cup": // gobelet en carton : axe selon Y, bande de couleur, couvercle sombre
      g = mergeColored(THREE, [
        { geo: lathe(THREE, [[-0.055, 0.0], [-0.055, 0.0235], [0.035, 0.034], [0.035, 0.0]], 14), color: 0xf3efe6 },
        { geo: lathe(THREE, [[-0.012, 0.0], [-0.012, 0.0335], [0.012, 0.0338], [0.012, 0.0]], 14), color: 0xc8372d },
        { geo: lathe(THREE, [[0.035, 0.0], [0.035, 0.0372], [0.043, 0.0348], [0.043, 0.0]], 14), color: 0x2a2a2e },
      ]);
      break;
    case "food": // sandwich/burger : pains, steak, salade ; axe selon Y
      g = mergeColored(THREE, [
        { geo: lathe(THREE, [[-0.034, 0.0], [-0.034, 0.040], [-0.02, 0.046], [-0.016, 0.0]], 14), color: 0xd9a65b },
        { geo: lathe(THREE, [[-0.016, 0.0], [-0.016, 0.047], [-0.004, 0.047], [-0.004, 0.0]], 14), color: 0x66b14a },
        { geo: lathe(THREE, [[-0.004, 0.0], [-0.004, 0.043], [0.010, 0.043], [0.010, 0.0]], 14), color: 0x5a3520 },
        { geo: lathe(THREE, [[0.010, 0.0], [0.012, 0.043], [0.030, 0.046], [0.040, 0.030], [0.044, 0.0]], 14), color: 0xdca75c },
      ]);
      break;
    default:
      throw new Error(`objet tenu inconnu : ${kind}`);
  }
  s.geo.set(kind, g);
  return g;
}

function material(THREE) {
  const s = store(THREE);
  if (!s.mat) s.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
  return s.mat;
}

/** Libère les géométries et le matériau partagés (à l'arrêt du jeu, pas par piéton). */
export function disposeHeldProps(THREE) {
  const s = cache.get(THREE);
  if (!s) return;
  for (const g of s.geo.values()) g.dispose();
  s.mat?.dispose();
  cache.delete(THREE);
}

const attached = new WeakMap(); // rig → { state, meshes: [] }

/**
 * Accroche aux mains de `rig` les objets de l'activité `state` (nom d'état de anim.js : "smoke", "tablet", "eat", "drink", "photo",
 * "phone") et retire ceux de l'activité précédente. À appeler quand l'état change (idempotent si l'état est le même). Sans `rig.hands`
 * ou en niveau « low » (sauf `{ low: true }`) : ne fait rien et renvoie []. Renvoie les maillages actuellement accrochés.
 */
export function syncHeldProps(THREE, rig, state, { low = false } = {}) {
  const cur = attached.get(rig);
  if (cur && cur.state === state) return cur.meshes;
  if (cur) for (const m of cur.meshes) m.parent?.remove(m); // géométrie et matériau sont partagés : rien à libérer
  const list = (rig.hands && (rig.detail !== "low" || low) && HELD_BY_STATE[state]) || [];
  const meshes = [];
  for (const { kind, hand } of list) {
    const pivot = rig.hands[hand];
    if (!pivot) continue;
    const m = new THREE.Mesh(heldPropGeometry(THREE, kind), material(THREE));
    m.name = `held-${kind}`; m.castShadow = false; m.receiveShadow = false;
    const mount = MOUNTS[state]?.[kind];
    if (mount) { m.position.set(...mount.p); m.rotation.set(...mount.r); }
    pivot.add(m); meshes.push(m);
  }
  attached.set(rig, { state, meshes });
  return meshes;
}

/** Retire tout ce que `syncHeldProps` a accroché à `rig`. */
export function clearHeldProps(rig) {
  const c = attached.get(rig);
  if (!c) return;
  for (const m of c.meshes) m.parent?.remove(m);
  attached.delete(rig);
}

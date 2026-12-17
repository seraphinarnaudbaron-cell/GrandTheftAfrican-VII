// Animateur de personnages à PEAU (Paco, #268 / #292 / #295) : fait marcher les modèles MakeHuman de Zinedine avec les poses de ce module.
//
// Principe (évalué dans claude/reports/paco/personnage-peau.md) : un rig « fantôme » à pivots (createRig, sans volumes) est piloté par tout
// le code de ce dossier (états de anim.js, objets tenus, armes) ; après chaque pose, `finalize()` recopie la rotation MONDE de chaque pivot
// sur l'os MakeHuman correspondant :
//
//     monde(os) = rotation_du_pivot (repère du bassin) × Qfix × monde_de_repos(os)         (Qfix : A-pose → bras et jambes pendants)
//
// Le modèle est celui de src/import/personnage.js (clone indépendant, pieds à y = 0, devant +Z) : on ne le clone pas, on tourne ses os
// (`userData.bonesThree`). Le fantôme est un enfant du modèle (sans volume, donc sans coût de dessin) : les objets tenus de D5 s'y accrochent et
// leurs pivots de main sont recalés sur les poignets de la peau.
//
// Limites connues : pas de rotation du bassin (nage, mort, inclinaison de moto : les os restent verticaux) ; la version « loin » (LOD) n'est pas
// animée (elle n'est affichée qu'au-delà de 30 m, hors du rayon de 25 m des modèles de piétons) ; doigts, visage et orteils absents du modèle.
import { createRig } from "./rig.js";
import { createCharacter } from "./character.js";
import { stateFromPed } from "./anim.js";
import { CONFIG } from "./config.js";

// Correspondance pivots → os (noms vus par Three : GLTFLoader retire le point de « upperarm01.L »). Parts CUMULÉES et absolues sur une chaîne.
const SPINE = [["spine04", 0.25], ["spine03", 0.5], ["spine02", 0.75], ["spine01", 1.0]];
const NECK = [["neck01", 0.2], ["neck02", 0.5], ["neck03", 0.8], ["head", 1.0]];
const NEED = ["root", "spine04", "spine03", "spine02", "spine01", "neck01", "neck02", "neck03", "head", "pelvisL", "pelvisR",
  "upperarm01L", "upperarm01R", "lowerarm01L", "lowerarm01R", "wristL", "wristR", "upperleg01L", "upperleg01R", "lowerleg01L", "lowerleg01R", "footL", "footR"];
const FIX_CHAINS = [["upperarm01", "lowerarm01"], ["lowerarm01", "wrist"], ["upperleg01", "lowerleg01"], ["lowerleg01", "foot"]];
const HAND_OFFSET = 0.05; // m, du poignet au centre de la paume (le long de l'avant-bras)

/** Le modèle a-t-il les os nécessaires (squelette MakeHuman à 38 os de Colin) ? */
export function skinSupported(root) {
  const b = root && root.userData && root.userData.bonesThree;
  return !!b && NEED.every((n) => b[n] && b[n].isObject3D);
}

/** Repos du modèle dans le repère du modèle (racine). Appelé sur un exemplaire NEUF (os au repos). */
export function prepareSkin(THREE, root) {
  const bones = root.userData.bonesThree;
  root.updateMatrixWorld(true);
  const qRootInv = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const wq = (b) => b.getWorldQuaternion(new THREE.Quaternion()).premultiply(qRootInv);
  const wp = (b) => root.worldToLocal(b.getWorldPosition(new THREE.Vector3()));
  const rest = new Map();
  for (const name of Object.keys(bones)) { const b = bones[name]; rest.set(name, { q: wq(b), local: b.quaternion.clone(), pos: b.position.clone() }); }
  const swapLR = wp(bones.upperarm01L).x < wp(bones.upperarm01R).x;           // gauche du personnage = +X du modèle
  const side = (s) => (swapLR ? (s === "L" ? "R" : "L") : s);
  const down = new THREE.Vector3(0, -1, 0), fix = new Map();
  for (const s of ["L", "R"]) for (const [a, c] of FIX_CHAINS) {
    const na = a + s, nc = c + s;
    fix.set(na, new THREE.Quaternion().setFromUnitVectors(wp(bones[nc]).sub(wp(bones[na])).normalize(), down));
  }
  // ordre parent d'abord des os du squelette, et parent de l'os de tête de hiérarchie
  const order = [];
  (function walk(o) { if (o.isBone) order.push(o); o.children.forEach(walk); })(bones.root.parent || bones.root);
  const parentName = new Map(order.map((b) => [b.name, b.parent && b.parent.isBone ? b.parent.name : null]));
  const Wsrc = bones.root.parent ? bones.root.parent.getWorldQuaternion(new THREE.Quaternion()).premultiply(qRootInv) : new THREE.Quaternion();
  // « vers le haut d'un mètre » exprimé dans le repère local du parent de l'os `root` (pour monter / descendre le bassin)
  const parentM = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(bones.root.parent ? bones.root.parent.matrixWorld : root.matrixWorld);
  const inv = parentM.clone().invert();
  const hipsUp = new THREE.Vector3(0, 1, 0).applyMatrix4(inv).sub(new THREE.Vector3(0, 0, 0).applyMatrix4(inv));
  return { bones, rest, fix, swapLR, side, order, parentName, Wsrc, hipsUp, restHip: CONFIG.body.thigh + CONFIG.body.shin + CONFIG.body.foot };
}

/** Fabrique de rig (contrat `rigFactory` de createCharacter) : fantôme à pivots qui pilote les os du modèle. */
export function skinRigFactory(THREE, root, skin) {
  return (T, opts = {}) => {
    const ghost = createRig(THREE, { castShadow: false });
    for (const m of ghost.meshes) m.removeFromParent();      // fantôme : pivots seulement, aucun volume
    ghost.meshes.length = 0;
    root.add(ghost.root);                                    // enfant du modèle : les objets tenus suivent le piéton
    const j = ghost.joints, S = skin, B = S.bones, sd = (n, s) => n + S.side(s);
    const I = new THREE.Quaternion(), qT = new THREE.Quaternion(), qTmp = new THREE.Quaternion();
    const W = { sh: { L: new THREE.Quaternion(), R: new THREE.Quaternion() }, el: { L: new THREE.Quaternion(), R: new THREE.Quaternion() },
      hip: { L: new THREE.Quaternion(), R: new THREE.Quaternion() }, kn: { L: new THREE.Quaternion(), R: new THREE.Quaternion() }, an: { L: new THREE.Quaternion(), R: new THREE.Quaternion() } };
    const Wg = new Map(), target = new Map();
    const rq = (n) => S.rest.get(n).q;
    const tmpV = new THREE.Vector3();

    function finalize() {
      qT.copy(j.torso.quaternion);
      for (const s of ["L", "R"]) {
        W.sh[s].copy(qT).multiply(j[`shoulder${s}`].quaternion);
        W.el[s].copy(W.sh[s]).multiply(j[`elbow${s}`].quaternion);
        W.hip[s].copy(j[`hip${s}`].quaternion);
        W.kn[s].copy(W.hip[s]).multiply(j[`knee${s}`].quaternion);
        W.an[s].copy(W.kn[s]).multiply(j[`ankle${s}`].quaternion);
      }
      target.clear();
      for (const [bone, f] of SPINE) target.set(bone, new THREE.Quaternion().slerpQuaternions(I, qT, f).multiply(rq(bone)));
      for (const [bone, f] of NECK) target.set(bone, new THREE.Quaternion().copy(qT).multiply(new THREE.Quaternion().slerpQuaternions(I, j.head.quaternion, f)).multiply(rq(bone)));
      for (const s of ["L", "R"]) {
        const put = (bone, q) => { const n = sd(bone, s); target.set(n, new THREE.Quaternion().copy(q).multiply(S.fix.get(n) || I).multiply(rq(n))); };
        put("upperarm01", W.sh[s]); put("lowerarm01", W.el[s]); put("upperleg01", W.hip[s]); put("lowerleg01", W.kn[s]);
        const nf = sd("foot", s); target.set(nf, new THREE.Quaternion().copy(W.an[s]).multiply(rq(nf)));
      }
      for (const b of S.order) {
        const pn = S.parentName.get(b.name), Wp = pn ? Wg.get(pn) : S.Wsrc;
        let w = target.get(b.name);
        if (!w) w = new THREE.Quaternion().copy(Wp).multiply(S.rest.get(b.name).local);
        Wg.set(b.name, w);
        b.quaternion.copy(qTmp.copy(Wp).invert().multiply(w));
      }
      // hauteur du bassin (accroupi, rebond de la marche) : on monte / descend l'os `root` de l'écart avec la station debout
      const dy = j.body.position.y - S.restHip;
      B.root.position.copy(S.rest.get("root").pos).addScaledVector(S.hipsUp, dy);
      // objets tenus / armes : pivots de main recalés sur les poignets (seulement s'ils portent quelque chose)
      for (const s of ["L", "R"]) {
        const hand = ghost.hands[s];
        if (!hand.children.length) continue;
        root.updateMatrixWorld(true);
        B[sd("wrist", s)].getWorldPosition(tmpV);
        hand.position.copy(hand.parent.worldToLocal(tmpV));
        hand.position.y -= HAND_OFFSET;
      }
    }
    return { root: ghost.root, joints: ghost.joints, setPose: ghost.setPose, meshes: [], hands: ghost.hands, finalize, detail: "skin", ghost };
  };
}

/**
 * Anime un modèle à peau comme un piéton. Un exemplaire par objet (un objet réutilisé garde son animateur).
 * update(ped, dt) : ped = { state, speed, idleKind } du module des piétons ; renvoie false si le modèle n'est pas animable.
 */
export function createSkinAnimator(THREE, root, opts = {}) {
  if (!skinSupported(root)) return null;
  const skin = prepareSkin(THREE, root);
  const char = createCharacter(THREE, { rigFactory: skinRigFactory(THREE, root, skin), heldProps: opts.heldProps, id: root.userData.id || "peau" });
  return {
    root, char, skin,
    // dead : le module des piétons couche déjà tout le modèle (rotation de l'objet) : on garde une pose neutre pour ne pas tourner deux fois
    update(ped, dt) {
      const speed = ped && Number.isFinite(ped.speed) ? ped.speed : 0;
      const dead = !!ped && ped.state === "dead";
      char.setState(dead ? "idle" : stateFromPed(ped ? ped.state : "idle", speed, ped ? ped.idleKind : null));
      char.setSpeed(dead ? 0 : speed);
      char.update(dt);
    },
    dispose() { char.dispose(); },
  };
}

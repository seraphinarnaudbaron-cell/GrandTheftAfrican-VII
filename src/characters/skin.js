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


// Squelette décalé ? (#344, #310) Un squelette tourné par rapport au maillage ne se voit pas au repos mais plie tout le corps dès qu'un os tourne.
// Même mesure que src/art/characters/tools/verifie-squelette.mjs : distance, dans l'espace de liaison, entre l'articulation (inverse de la matrice
// de liaison) et le barycentre pondéré des sommets qu'elle pilote, rapportée à la hauteur du maillage ; seuil 20 % (sains : 8 à 16 %, décalés : 60 à 70 %).
// Résultat mis en cache par géométrie (les clones d'un même modèle la partagent). Un modèle décalé reste en pose statique au lieu d'être déformé.
const ALIGN_BONES = ["head", "lowerarm01L", "wristL", "lowerleg01L", "footL"], ALIGN_MAX = 0.2;
const alignCache = new WeakMap();
export function skeletonMisalignment(THREE, root) {
  let bestDist = 0, bestCount = -1, height = 0, measured = false;
  root.traverse((m) => {
    if (!m.isSkinnedMesh || !m.skeleton || !m.geometry) return;
    let r = alignCache.get(m.geometry);
    if (r === undefined) {
      r = null;
      const g = m.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, sk = m.skeleton;
      if (pos && si && sw) {
        // sommets dans l'espace de liaison : Three applique boneInverse APRÈS bindMatrix (matrice du maillage à la liaison)
        const bm = (m.bindMatrix || m.matrixWorld || new THREE.Matrix4()).elements, P = new Float32Array(pos.count * 3);
        let y0 = Infinity, y1 = -Infinity;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          P[3 * i] = bm[0] * x + bm[4] * y + bm[8] * z + bm[12]; P[3 * i + 1] = bm[1] * x + bm[5] * y + bm[9] * z + bm[13]; P[3 * i + 2] = bm[2] * x + bm[6] * y + bm[10] * z + bm[14];
          if (P[3 * i + 1] < y0) y0 = P[3 * i + 1]; if (P[3 * i + 1] > y1) y1 = P[3 * i + 1];
        }
        const tmp = new THREE.Matrix4(), jp = new THREE.Vector3();
        r = { height: y1 - y0, dist: 0, count: pos.count };
        for (const name of ALIGN_BONES) {
          const bi = sk.bones.findIndex((b) => b.name === name);
          if (bi < 0 || !sk.boneInverses[bi]) continue;
          jp.setFromMatrixPosition(tmp.copy(sk.boneInverses[bi]).invert());
          let sx = 0, sy = 0, sz = 0, sum = 0;
          for (let i = 0; i < pos.count; i++) for (let k = 0; k < 4; k++) {
            if (si.getComponent(i, k) !== bi) continue;
            const w = sw.getComponent(i, k); if (w < 0.3) continue;
            sx += w * P[3 * i]; sy += w * P[3 * i + 1]; sz += w * P[3 * i + 2]; sum += w;
          }
          if (sum > 0) r.dist = Math.max(r.dist, Math.hypot(sx / sum - jp.x, sy / sum - jp.y, sz / sum - jp.z));
        }
      }
      alignCache.set(m.geometry, r);
    }
    // écart : celui du maillage le plus gros (le corps) ; les accessoires (sac, appareil photo, bâtons) skinnés à un poignet faussent le barycentre
    // hauteur : celle du personnage entier (le plus grand maillage en hauteur), pas celle des cheveux
    if (r) { measured = true; if (r.count > bestCount) { bestCount = r.count; bestDist = r.dist; } height = Math.max(height, r.height); }
  });
  return measured && height > 0 ? bestDist / height : 0;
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
  return { bones, rest, fix, swapLR, side, order, parentName, Wsrc, hipsUp, restHip: CONFIG.body.thigh + CONFIG.body.shin + CONFIG.body.foot, scale0: root.getWorldScale(new THREE.Vector3()).y };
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
    // Main gauche sur le garde-main (#521) : la cinématique inverse de character.js travaille sur le rig fantôme (proportions en boîtes) ;
    // les bras MakeHuman ont d'autres longueurs, la main finissait à ~19 cm. On résout ici épaule → coude → paume sur les VRAIS os.
    const ikA = new THREE.Vector3(), ikB = new THREE.Vector3(), ikC = new THREE.Vector3(), ikT = new THREE.Vector3(), ikU = new THREE.Vector3(), ikP = new THREE.Vector3(), ikE = new THREE.Vector3();
    const qd = new THREE.Quaternion(), qw = new THREE.Quaternion(), qp = new THREE.Quaternion();
    const turn = (bone, from, to) => {   // tourne `bone` (en monde) pour amener la direction `from` sur `to`
      qd.setFromUnitVectors(from.normalize(), to.normalize());
      bone.getWorldQuaternion(qw).premultiply(qd);
      bone.quaternion.copy(bone.parent.getWorldQuaternion(qp).invert().multiply(qw));
      bone.updateMatrixWorld(true);
    };
    function armToGrip(grip) {
      root.updateMatrixWorld(true);
      const up = B[sd("upperarm01", "L")], low = B[sd("lowerarm01", "L")], wr = B[sd("wrist", "L")];
      up.getWorldPosition(ikA); low.getWorldPosition(ikB); wr.getWorldPosition(ikC);
      const scale = root.getWorldScale(ikP).y / S.scale0, hand = HAND_OFFSET * scale;
      const l1 = ikA.distanceTo(ikB), l2 = ikB.distanceTo(ikC) + hand;                  // la paume prolonge l'avant-bras
      const palm = ikC.clone().addScaledVector(ikU.subVectors(ikC, ikB).normalize(), hand);
      grip.node.localToWorld(ikT.set(grip.point[0], grip.point[1], grip.point[2]));
      ikT.lerpVectors(palm, ikT, Math.min(1, grip.w));
      ikU.subVectors(ikT, ikA);
      const d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, ikU.length()));
      ikU.normalize();
      ikP.subVectors(ikB, ikA).addScaledVector(ikU, -ikP.dot(ikU)).normalize();            // le coude reste dans son plan actuel
      const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
      ikE.copy(ikA).addScaledVector(ikU, x).addScaledVector(ikP, h);
      turn(up, ikB.clone().sub(ikA), ikE.clone().sub(ikA));
      low.getWorldPosition(ikB); wr.getWorldPosition(ikC);
      turn(low, ikC.clone().sub(ikB), ikT.clone().sub(ikB));
    }


    function finalize(grip = null) {
      const qB = j.body.quaternion;   // corps entier : inclinaison de la moto (rootRoll), nage et allongé (rootPitch) ; ignoré avant (#488)
      qT.copy(qB).multiply(j.torso.quaternion);
      for (const s of ["L", "R"]) {
        W.sh[s].copy(qT).multiply(j[`shoulder${s}`].quaternion);
        W.el[s].copy(W.sh[s]).multiply(j[`elbow${s}`].quaternion);
        W.hip[s].copy(qB).multiply(j[`hip${s}`].quaternion);
        W.kn[s].copy(W.hip[s]).multiply(j[`knee${s}`].quaternion);
        W.an[s].copy(W.kn[s]).multiply(j[`ankle${s}`].quaternion);
      }
      target.clear();
      target.set("root", new THREE.Quaternion().copy(qB).multiply(rq("root")));
      for (const [bone, f] of SPINE) target.set(bone, new THREE.Quaternion().slerpQuaternions(qB, qT, f).multiply(rq(bone)));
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
      if (grip && grip.w > 0.01) armToGrip(grip);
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
  if (skeletonMisalignment(THREE, root) > ALIGN_MAX) return null;     // squelette tourné par rapport au maillage : pose statique, pas de déformation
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

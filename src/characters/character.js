// Un personnage animé : rig + machine d'état + lissage. Utilisé pour le joueur, les piétons et les PNJ.

import { CONFIG } from "./config.js";
import { createRig as createBoxRig, disposeRig } from "./rig.js";
import { createWeaponModel, GRIP_FRONT } from "./weapons.js";
import { solveArm } from "./ik.js";
const LOCO = new Set(["walk", "run", "sprint"]);
const LEG_KEYS = ["hipL", "hipR", "kneeL", "kneeR"];
import { STATES, ARMED_STATES, RIDE_STATES, ONE_HANDED_SLOTS, ACTIONS, RELEASE, actionPose, weaponPitchTarget, neutralPose, poseFor, rootHeight, groundedHipY, advancePhase, blendPose, stateFromPed } from "./anim.js";

let nextId = 1;
const rad9 = (9 * Math.PI) / 180, rad3 = (3 * Math.PI) / 180;
const ARMED = ARMED_STATES; // arme visible et bras en position de combat seulement dans ces états
// Activités au repos qui tiennent un objet (src/art/characters/props.js, D5) ; ailleurs : mains vides
const HELD_STATES = new Set(["smoke", "tablet", "eat", "drink", "photo", "phone"]);
const FLOATING = new Set(["swim", "swimidle", "dive", "diveidle", "dead", "ride", "pillion", "cycle"]); // hauteur de bassin propre (rootHeight)

export function createCharacter(THREE, opts = {}) {
  // rigFactory : (THREE, opts) => { root, joints, setPose, meshes } (contrat de createRig). Permet de brancher
  // une autre bibliothèque de personnages (ex. src/art/characters, D5) sans toucher à ce module.
  const rig = (opts.rigFactory || createBoxRig)(THREE, opts);
  const cur = neutralPose();       // pose courante (lissée, recul compris)
  const base = neutralPose();      // même pose lissée SANS le recul : sert à tenir l'arme à l'inclinaison voulue
  let state = "idle";
  let phase = Math.random() * Math.PI * 2; // décale les cycles des foules
  let locoW = 0; // poids (0..1) de la jambe « brute » à pied planté : monte en 0,25 s à l'entrée de marche / course (#310)
  let aiming = false;
  let lean = 0;
  let weaponSlot = null, weaponNode = null, weaponKeyName = null;
  let reloading = false;
  let weaponHidden = false;        // arme consommée (grenade en main épuisée) : masquée jusqu'à la suivante
  let kickAmt = 0;                 // recul de tir (décroît seul)
  let actName = null, actT = 0, actDur = 0; // action ponctuelle en cours (coup, lancer)
  // Objets tenus par les activités au repos (bibliothèque de D5 : { sync(THREE, rig, state, {low}), clear(rig) }), optionnelle
  let held = opts.heldProps || null, heldState = null;
  let gripW = 0;                   // poids de la main gauche sur le garde-main (0 = pose d'animation, 1 = cinématique inverse)
  const tmpV = new THREE.Vector3();
  let speed = 0;                   // m/s, pour la cadence des pas
  let explicitSpeed = false;
  // Un rig peut fournir hipHeight(pose) (jambe rigide du « low ») ; sinon, jambes articulées complètes.
  const groundHip = () => (rig.hipHeight ? rig.hipHeight(cur) : groundedHipY(cur));
  let hipY = groundHip();
  let prev = null;                 // dernière position, pour déduire la vitesse si non fournie
  let moved = 0;

  // L'arme est visible au sol dans les états de combat, et sur une moto seulement en visée avec une arme d'une main.
  const weaponShown = () => !weaponHidden && (ARMED.has(state) || (RIDE_STATES.has(state) && aiming && ONE_HANDED_SLOTS.has(weaponSlot)));
  // Incline l'arme dans la main pour que le canon ait l'inclinaison voulue (le recul ne la relève pas).
  const aimWeapon = () => {
    const want = weaponPitchTarget(weaponSlot, aiming, reloading);
    // Direction de l'avant-bras hors recul : l'arme garde l'inclinaison voulue, et le recul la relève naturellement
    // (la bouche du canon monte un instant avec l'avant-bras, puis retombe).
    // Le buste penché (accroupi, moto, course) fait pivoter tout le bras vers le bas : on le retranche aussi
    weaponNode.rotation.x = want == null ? 0 : (rig.forearmAngle ? rig.forearmAngle(base) : base.shoulderR + base.elbowR) - base.torsoPitch - base.rootPitch - want;
  };
  // Main gauche sur le garde-main des armes à deux mains (rig articulé complet : coude et pivot de main présents).
  const gripWanted = () => !!(weaponNode && weaponNode.visible && GRIP_FRONT[weaponSlot] && ARMED.has(state) && !reloading && !actName
    && rig.hands && rig.joints.elbowL && rig.detail !== "low");
  // Le canon garde le cap et l'inclinaison voulus (buste tourné, bras rapproché, buste penché le feraient dévier) :
  // on mesure sa direction dans le repère du personnage et on corrige la rotation de l'arme (x = inclinaison, z = cap).
  const dirV = new THREE.Vector3();
  const j0 = () => rig.joints;
  function levelBarrel() {
    const want = weaponNode && weaponNode.visible ? weaponPitchTarget(weaponSlot, aiming, reloading) : null;
    if (want == null) { if (weaponNode) weaponNode.rotation.z = 0; return; }
    // le recul relève la bouche du canon un instant (kickAmt) puis elle retombe
    const wantUp = Math.sin(want - Math.PI / 2 + kickAmt * rad9 * 1.5), fw = rig.root.getWorldDirection(new THREE.Vector3()), hd = Math.atan2(fw.x, fw.z), ch = Math.cos(hd), sh = Math.sin(hd);   // cap MONDE (correctif de Ja, #521) : rig.root.rotation.y vaut 0 avec la peau
    weaponNode.rotation.z = 0;
    for (let it = 0; it < 8; it++) {   // 8 : le bras rapproché (AIM_2H) converge plus lentement (lance-roquettes)
      rig.root.updateMatrixWorld(true);
      dirV.set(0, -1, 0).transformDirection(weaponNode.matrixWorld);
      const lateral = dirV.x * ch - dirV.z * sh, forward = dirV.x * sh + dirV.z * ch;
      weaponNode.rotation.z -= Math.atan2(lateral, forward);
      weaponNode.rotation.x += Math.asin(Math.max(-1, Math.min(1, dirV.y))) - Math.asin(wantUp);
    }
  }
  // Point du garde-main à rejoindre par la main gauche, pour un rig qui recopie la pose sur d'autres proportions (peau)
  const gripTarget = () => (weaponNode && gripW > 0.01 && GRIP_FRONT[weaponSlot] ? { node: weaponNode, point: GRIP_FRONT[weaponSlot], w: gripW } : null);
  function leftHandOnGrip(dt) {
    // Bras droit rapproché du centre (adductR) et tourné autour de son axe (twistR) : armes longues, objets portés au visage
    j0().shoulderR.rotation.z = cur.adductR; j0().shoulderR.rotation.y = cur.twistR;
    levelBarrel();
    const want = gripWanted() ? 1 : 0;
    gripW = dt === null ? want : gripW + (want - gripW) * (1 - Math.exp(-12 * dt));
    const j = rig.joints, gp = GRIP_FRONT[weaponSlot];
    if (!gp) gripW = 0; // arme changée : plus de garde-main
    if (gripW < 0.01) { if (j.shoulderL.rotation.z !== 0) j.shoulderL.rotation.z = 0; return; }
    rig.root.updateMatrixWorld(true);
    const [gx, gy, gz] = gp;
    const t = j.torso.worldToLocal(weaponNode.localToWorld(tmpV.set(gx, gy, gz)));
    const sh = j.shoulderL.position;
    const sol = solveArm({ x: t.x - sh.x, y: t.y - sh.y, z: t.z - sh.z }, { shoulder: cur.shoulderL, adduction: 0, elbow: cur.elbowL });
    j.shoulderL.rotation.x = -(cur.shoulderL + (sol.shoulder - cur.shoulderL) * gripW);
    j.shoulderL.rotation.z = sol.adduction * gripW;
    j.elbowL.rotation.x = -(cur.elbowL + (sol.elbow - cur.elbowL) * gripW);
  }
  // Accroche / retire l'objet de l'activité quand l'état change (la bibliothèque ignore les rappels répétés)
  function syncHeld() {
    const want = held && HELD_STATES.has(state) ? state : null;
    if (want === heldState) return;
    if (held) { if (want) held.sync(THREE, rig, want, { low: false }); else held.clear(rig); }
    heldState = want;
  }
  const h = {
    id: opts.id ?? `char${nextId++}`,
    root: rig.root,
    get state() { return state; },
    get aiming() { return aiming; },
    setState(s) {
      if (!STATES.includes(s)) return false;
      state = s;
      return true;
    },
    setAim(on) { aiming = !!on; },
    // Change la tenue (couleurs { skin, shirt, pants, shoes, hair }, partielles acceptées). Renvoie false si le rig
    // ne sait pas se recolorer (bibliothèque tierce sans `recolor`) : la tenue reste inchangée.
    setColors(colors) {
      if (!rig.recolor) return false;
      rig.recolor(colors);
      return true;
    },
    // Arme en main : slot du catalogue de combat (« pistol », « rifle »…) ou null ; key = modèle (voir weapons.js).
    // Sans pivot de main dans le rig (bibliothèque tierce), l'arme n'est pas affichée mais la pose est appliquée.
    setWeapon(slot, key = slot) {
      if (slot === weaponSlot && key === weaponKeyName) return;
      if (weaponNode && weaponNode.parent) weaponNode.parent.remove(weaponNode);
      weaponNode = null; weaponSlot = slot || null; weaponKeyName = key || null;
      const hand = rig.hands && rig.hands.R;
      if (weaponSlot && hand) {
        weaponNode = createWeaponModel(THREE, key, { castShadow: opts.castShadow !== false });
        if (weaponNode) { weaponNode.visible = weaponShown(); hand.add(weaponNode); aimWeapon(); }
      }
    },
    get weapon() { return weaponSlot; },
    // Masque l'arme tenue (grenade lancée : la suivante n'est pas encore en main, ou le stock est vide).
    setWeaponHidden(on) { weaponHidden = !!on; if (weaponNode) weaponNode.visible = weaponShown() && !(actName === "throw" && actT / actDur > RELEASE.throw); },
    get weaponHidden() { return weaponHidden; },
    setReload(on) { reloading = !!on; },
    get reloading() { return reloading; },
    // Recul d'un tir (0..1) : épaules et buste réagissent un instant.
    kick(strength = 1) { kickAmt = Math.min(1.5, kickAmt + strength); },
    get weaponNode() { return weaponNode; },
    // Bibliothèque d'objets tenus ({ sync, clear }) ou null ; applicable à tout moment
    setHeldProps(lib) {
      if (held && heldState) held.clear(rig);
      held = lib || null; heldState = null;
      syncHeld();
    },
    get heldState() { return heldState; },
    // Action ponctuelle du bras droit : "swing" (batte), "stab" (couteau), "throw" (grenade). Sans effet hors des états
    // de combat au sol. Renvoie false si le nom est inconnu.
    act(name, duration = 0.4) {
      if (!ACTIONS.includes(name)) return false;
      actName = name; actT = 0; actDur = Math.max(0.1, duration);
      return true;
    },
    get acting() { return actName; },
    // Inclinaison latérale additionnelle (rad) : moto et vélo dans les virages.
    setLean(r) { lean = Number.isFinite(r) ? r : 0; },
    setVisible(on) { rig.root.visible = !!on; },
    setSpeed(v) { speed = Math.max(0, +v || 0); explicitSpeed = true; },
    // Position (pieds), cap autour de Y. La vitesse est déduite du déplacement si setSpeed n'est pas utilisé.
    place(x, y, z, heading = rig.root.rotation.y) {
      if (prev) moved += Math.hypot(x - prev.x, z - prev.z);
      prev = prev || {};
      prev.x = x; prev.z = z;
      rig.root.position.set(x, y, z);
      rig.root.rotation.y = heading;
    },
    // Tout-en-un pour un piéton de Hugo : { x, y, z, heading, state(ped), speed?, idleKind? }
    syncPed(p) {
      this.place(p.x, p.y ?? 0, p.z, p.heading);
      if (p.speed != null) this.setSpeed(p.speed);
      this.setState(stateFromPed(p.state, p.speed ?? 1, p.idleKind));
    },
    update(dt) {
      if (dt <= 0) return;
      if (!explicitSpeed) { speed = moved / dt; }
      moved = 0;
      phase = advancePhase(phase, state, speed, dt);
      const target = poseFor(state, phase, { aiming, weapon: weaponSlot, reload: reloading });
      target.rootRoll += lean;
      let rate = CONFIG.blendRate;
      if (actName) {
        actT += dt;
        if (actT >= actDur) actName = null;
        else if (ARMED.has(state)) {
          const ap = actionPose(actName, actT / actDur);
          target.shoulderR = ap.shoulderR; target.elbowR = ap.elbowR;
          target.torsoTwist += ap.torsoTwist; target.torsoPitch += ap.torsoPitch;
          rate = CONFIG.blendRate * 2.5; // les gestes rapides ne doivent pas être lissés
        }
      }
      blendPose(base, target, dt, rate); // pose sans recul (copie des valeurs avant ajout du recul)
      if (kickAmt > 0.001) {
        target.shoulderL += kickAmt * rad9; target.shoulderR += kickAmt * rad9;
        target.elbowL += kickAmt * rad9 * 0.5; target.elbowR += kickAmt * rad9 * 0.5;
        target.torsoPitch -= kickAmt * rad3;
        kickAmt *= Math.exp(-14 * dt);
      } else kickAmt = 0;
      if (weaponNode) {
        // la grenade quitte la main au lâcher
        weaponNode.visible = weaponShown() && !(actName === "throw" && actT / actDur > RELEASE.throw);
        weaponNode.position.y = kickAmt * 0.03; // l'arme recule légèrement dans la main (canon = −Y)
        aimWeapon();
      }
      blendPose(cur, target, dt, rate);
      // Marche / course : un pied planté ne supporte aucun retard. Le lissage exponentiel des jambes et du bassin décalait le pied
      // d'autant plus que le cycle est rapide (glissement mesuré en cm/s, #310) : une fois l'état établi, jambes et bassin suivent la cible.
      locoW = LOCO.has(state) ? Math.min(1, locoW + dt / 0.25) : 0;
      if (locoW > 0) for (const k of LEG_KEYS) cur[k] += (target[k] - cur[k]) * locoW;
      const hipTarget = FLOATING.has(state) ? rootHeight(state, cur) : groundHip() + cur.bob;
      hipY += (hipTarget - hipY) * (1 - Math.exp(-CONFIG.blendRate * dt));
      if (locoW > 0) hipY += (hipTarget - hipY) * locoW;
      syncHeld();
      rig.setPose(cur, hipY);
      leftHandOnGrip(dt);
      if (rig.finalize) rig.finalize(gripTarget()); // crochet optionnel du contrat de rig : un rig à peau y recopie les pivots sur ses os
    },
    // Donne la pose cible immédiatement (sans lissage) : apparition, tests, captures.
    snap() {
      const t = poseFor(state, phase, { aiming, weapon: weaponSlot, reload: reloading });
      t.rootRoll += lean;
      if (weaponNode) { weaponNode.visible = weaponShown(); aimWeapon(); }
      Object.assign(cur, t);
      Object.assign(base, t);
      hipY = FLOATING.has(state) ? rootHeight(state, cur) : groundHip() + cur.bob;
      syncHeld();
      rig.setPose(cur, hipY);
      leftHandOnGrip(null);
      if (rig.finalize) rig.finalize(gripTarget());
    },
    get pose() { return cur; },
    rig,
    dispose() { if (held && heldState) held.clear(rig); if (weaponNode && weaponNode.parent) weaponNode.parent.remove(weaponNode); disposeRig(rig); },
  };
  h.snap();
  return h;
}

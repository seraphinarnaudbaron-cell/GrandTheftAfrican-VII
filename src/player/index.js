// Module joueur (Cleo) : entrées, déplacement à pied, entrée/sortie de véhicule, santé, mort/arrestation.
// Branchement : voir claude/cleo.md. Expose game.player (API) et émet des événements player:*.
//
// Boucle : update() lit les entrées et prépare l'intention ; fixedUpdate() fait avancer le personnage
// au pas fixe ; la cible de caméra donnée à Boris est interpolée avec game.alpha.

import { CONFIG } from "./config.js";
import { createInput } from "./input.js";
import { readGamepad, pickGamepad, rumble as rumbleGamepad } from "./gamepad.js";
import { createPlayer, stepPlayer } from "./controller.js";
import { coverFromEvent, coverHeading } from "./cover.js";
import { supportTop } from "./climb.js";
import { createVitals, applyDamage, heal as healVitals, addArmor, tickVitals, resetVitals } from "./vitals.js";
import {
  createRoster, readRecord, writeRecord, exportRoster, importRoster, isCharacter, nextCharacter,
  canonicalSkill, gainExtraSkill, pickHome, EXTRA_SKILLS,
} from "./characters.js";
import { choisirLieux } from "./switch/lieux.js";
import * as spc from "./special.js";

export { CONFIG };

const PLAYER_ID = "player"; // identifiant du joueur actif pour les événements vehicle:*

function makeVec() { return { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }; }

let game = null;
let THREE = null;
let input = createInput();
let p = createPlayer();
let vitals = createVitals();
let detach = null;
let unsubs = [];
let groundAt = () => 0;
let groundExplicit = false;   // true si un module a appelé setGroundProvider(fn) : il prime sur le terrain d'Elsa
let userPlaced = false;       // true après teleport / deserialize : on ne replace plus le joueur sur le terrain
let spawnedFromTerrain = false;
let waterAt = () => null;     // (x, z) => niveau de l'eau ou null (game.terrain.getWaterLevelAt)
let lastPad = null;           // dernière manette lue (pour la vibration)
let wasWheel = false;
let padSource = null;         // () => liste de manettes (navigator.getGamepads par défaut ; injectable pour les tests)
let resolveFn = null;
let inVehicle = null;
let steer = 0;
let pending = null; // { kind, timer } : réapparition programmée après mort / arrestation
let lastState = "idle";
let wasAiming = false;
let wasFiring = false;
let target = null;
let frameHook = null;
const prev = { x: 0, y: 0, z: 0 };
// Personnages jouables (Michael / Franklin / Trevor) : fiches de chacun, capacité spéciale du personnage actif.
let roster = createRoster("michael");
let special = spc.createSpecial();
let pendingSwitch = null;      // { to, timer, opts } : changement demandé, échangé quand le délai de transition est écoulé
let externalActive = null;     // personnage imposé de l'extérieur (game.state.set("activeCharacter", …)), échangé à la frame suivante
let internalStateSet = false;  // vrai pendant NOTRE écriture de activeCharacter (on ne la prend pas pour une demande extérieure)
let inputLockedByCaller = false;
let transitionLocked = false;
const switchLocks = new Set(); // sources qui interdisent le changement de personnage (missions : lockCharacterSwitch)
let timeScaleSource = null;    // source de ralenti actuellement demandée au noyau ("michael-special"…)
const lastSpecialEmit = { gauge: -1, active: false, ready: false };
let emittingSkill = false;     // garde : nos propres skill:gain ne doivent pas être recomptés par notre écouteur
let wasCharWheel = false;
const intent = { dx: 0, dz: 0, sprint: false, crouch: false, aim: false, faceHeading: 0, cover: null };
// Abri en cours (Iris : combat:cover) : `cover` est l'objet lu par le contrôleur (normale, ancre, abri bas), null sinon
const coverBuf = { nx: 0, nz: 0, ax: 0, az: 0, low: false };
let cover = null, wasInCover = false;
const IDLE = { dx: 0, dz: 0, sprint: false, crouch: false, aim: false };
const stepEnv = { groundAt: null, resolve: null, waterAt: null, boxesNear: null, supportAt: null, events: [] }; // réutilisé à chaque pas fixe
const boxBuf = []; // tampon de game.city.getCollidersNear (escalade, appuis) : pas d'allocation à chaque pas
const basisF = makeVec();
const basisR = makeVec();
const respawnPoints = {
  hospital: [{ x: 0, z: 0, heading: 0 }],
  police: [{ x: 0, z: 0, heading: 0 }],
};

// ---------------------------------------------------------------- utilitaires

function emit(name, data) { if (game) game.emit(name, data); }

/** Vecteurs « avant » et « droite » de la caméra, projetés au sol (repli : cap fixe). */
function cameraBasis() {
  const r = game && game.render;
  if (r && typeof r.getCameraForward === "function" && typeof r.getCameraRight === "function") {
    r.getCameraForward(basisF);
    r.getCameraRight(basisR);
  } else {
    basisF.set(0, 0, 1);
    basisR.set(-1, 0, 0);
  }
}

function place(x, z, heading, y) {
  p.x = x; p.z = z;
  // Jamais sous le terrain : les points de réapparition de la ville sont à y = 4 (sol plat de Baie-Nova), or sur le Vercors
  // le sol est à 60 m ou plus (joueur enterré une image, événement `player:respawn` faux, caméra sous terre).
  const ground = groundAt(x, z);
  p.y = typeof y === "number" ? Math.max(y, ground) : ground;
  p.vx = p.vy = p.vz = 0;
  p.climb = null;
  cover = null; // déplacement brusque (téléport, réapparition, chargement, changement de personnage) : plus d'abri
  if (typeof heading === "number") p.heading = heading;
  p.onGround = true;
  p.swimming = false;
  p.underwater = false; p.breath = null; p.drownTimer = 0;
  prev.x = p.x; prev.y = p.y; prev.z = p.z;
}

/** Blocs de la ville (game.city.getCollidersNear, Fidel) autour de (x, z) : tampon réutilisé, valable jusqu'au prochain appel. */
function boxesNear(x, z, r) {
  const city = game && game.city;
  if (!city || typeof city.getCollidersNear !== "function") { boxBuf.length = 0; return boxBuf; }
  const list = city.getCollidersNear(x, z, r, boxBuf);
  if (list !== boxBuf) { boxBuf.length = 0; for (let i = 0; i < list.length; i++) boxBuf.push(list[i]); } // ancienne version sans tampon
  return boxBuf;
}

/**
 * Appui sous (x, z) quand le joueur est loin du terrain (toit, muret où il vient de se hisser) : dessus du bloc le plus haut
 * qu'il peut atteindre d'un pas ; -Infinity sinon. Au ras du sol on ne cherche rien : marcher en ville ne change pas.
 */
function supportAt(x, z, y) {
  const K = CONFIG.climb;
  if (!K.enabled) return -Infinity;
  const g = groundAt(x, z);
  if (y - g < K.supportMinHeight) return -Infinity;
  const top = supportTop(boxesNear(x, z, 0.4), x, z, y, CONFIG.stepHeight);
  return top > g + K.supportMinAbove ? top : -Infinity;
}

/**
 * Branche le terrain d'Elsa (game.terrain) : hauteur du sol et point d'apparition. Appelé à l'init et quand
 * le module « terrain » devient prêt, quel que soit l'ordre d'enregistrement.
 */
function wireTerrain() {
  const t = game && game.terrain;
  if (!t || typeof t.getHeightAt !== "function") return;
  if (typeof t.getWaterLevelAt === "function") waterAt = t.getWaterLevelAt;
  if (!groundExplicit) {
    groundAt = t.getHeightAt;
    if (!inVehicle && p.onGround) { p.y = groundAt(p.x, p.z); prev.y = p.y; }
  }
  if (!userPlaced && !spawnedFromTerrain && typeof t.getSpawnPoints === "function") {
    const sp = t.getSpawnPoints().player;
    if (sp) {
      spawnedFromTerrain = true;
      place(sp.x, sp.z, sp.heading, typeof sp.y === "number" ? sp.y : undefined);
      pushTarget(true);
      emit("player:spawn", { player: target }); // le terrain se reconstruit autour de ce point
    }
  }
}

/** Lit la manette (si présente) et met à jour les entrées. */
function pollGamepad() {
  const source = padSource || (typeof navigator !== "undefined" && typeof navigator.getGamepads === "function"
    ? () => navigator.getGamepads() : null);
  if (!source) return;
  let state = null;
  lastPad = null;
  try {
    lastPad = pickGamepad(source());
    state = readGamepad(lastPad, CONFIG.gamepad.deadzone);
  } catch { state = null; }
  input.setGamepad(state);
}

/** Vibration de la manette (désactivable avec CONFIG.gamepad.rumble). strong / weak : 0..1. */
function rumble(strong, weak, ms) {
  const G = CONFIG.gamepad;
  if (!G.rumble || !lastPad || input.locked) return;
  rumbleGamepad(lastPad, strong * G.rumbleScale, weak * G.rumbleScale, ms);
}

/** Stick droit → rotation de caméra (événement camera:look écouté par Boris). */
function emitStickLook(dt) {
  const s = input.lookStick();
  if (!s.x && !s.y) return;
  const G = CONFIG.gamepad;
  const shape = (v) => Math.sign(v) * Math.abs(v) ** G.lookCurve;
  const k = G.lookSpeed * dt * (input.down("aim") ? G.aimLookFactor : 1);
  emit("camera:look", { dx: shape(s.x) * k, dy: shape(s.y) * k });
}

function makeTarget() {
  const position = THREE && THREE.Vector3 ? new THREE.Vector3() : makeVec();
  target = { position, heading: 0, speed: 0 };
}

function pushTarget(snap) {
  const a = snap ? 1 : (typeof game.alpha === "number" ? game.alpha : 1);
  target.position.set(
    prev.x + (p.x - prev.x) * a,
    prev.y + (p.y - prev.y) * a,
    prev.z + (p.z - prev.z) * a,
  );
  target.heading = p.heading;
  target.speed = Math.hypot(p.vx, p.vz);
}

/**
 * Roues d'armes et de personnages : le temps ralentit tant qu'on les tient (MECANIQUES §4). Une source par roue
 * ("weapon-wheel" est le nom prévu par Ada ; le facteur effectif est le plus petit demandé, donc le ralenti de la
 * capacité spéciale se combine sans conflit). Redemandé à chaque image : un game.setTimeScale() d'un autre module
 * vide toutes les demandes.
 */
let weaponWheelSlow = false, charWheelSlow = false;
function syncWheelTimeScale() {
  if (!game || typeof game.requestTimeScale !== "function") return;
  const scale = CONFIG.wheelTimeScale;
  const slow = scale < 1;
  // Si l'interface (Kira) expose l'état de ses roues, on ne ralentit que si la roue s'est VRAIMENT ouverte : elle
  // refuse de s'ouvrir sans arme, hors vie, ou en cinématique, et le temps ne doit pas ralentir devant un écran vide.
  // Sans interface (tests, mode sans écran) : la touche tenue suffit.
  const ui = game.ui;
  const wUi = ui && ui.wheel, cUi = ui && ui.characterWheel;
  const weaponOpen = wasWheel && (!wUi || wUi.open);
  const charOpen = wasCharWheel && (!cUi || cUi.open);
  if (weaponOpen && slow) { game.requestTimeScale("weapon-wheel", scale); weaponWheelSlow = true; }
  else if (weaponWheelSlow) { game.releaseTimeScale("weapon-wheel"); weaponWheelSlow = false; }
  if (charOpen && slow) { game.requestTimeScale("character-wheel", scale); charWheelSlow = true; }
  else if (charWheelSlow) { game.releaseTimeScale("character-wheel"); charWheelSlow = false; }
}

function releaseActions() {
  if (wasWheel) { wasWheel = false; emit("player:wheel", { down: false }); }
  if (wasCharWheel) { wasCharWheel = false; emit("character:wheel", { down: false }); }
  if (wasAiming) { wasAiming = false; emit("player:aim", { aiming: false }); }
  if (wasFiring) { wasFiring = false; emit("player:fire", { down: false }); }
  syncWheelTimeScale();
}

// ---------------------------------------------------------------- santé, mort, arrestation

function damagePlayer(amount, cause = "unknown", raw = false) {
  if (!raw) amount *= spc.damageTakenFactor(special, roster.active); // rage de Trevor : dégâts reçus réduits
  const r = applyDamage(vitals, amount);
  if (!r.taken) return 0;
  emit("player:damaged", { amount: r.taken, health: vitals.health, armor: vitals.armor, cause });
  rumble(Math.min(1, r.taken / 40), Math.min(1, r.taken / 25), 120 + Math.min(300, r.taken * 6));
  if (r.died) onDeath(cause);
  return r.taken;
}

function leaveVehicleIfAny() {
  if (inVehicle) emit("vehicle:exit-request", { characterId: PLAYER_ID });
}

function onDeath(cause) {
  endSpecial("death");
  cancelSwitch();
  releaseActions();
  leaveVehicleIfAny();
  pending = { kind: "hospital", timer: CONFIG.respawnDelay };
  rumble(1, 0.6, 700);
  emit("player:death", { position: { x: p.x, y: p.y, z: p.z }, cause }); // Kira : écran WASTED ; Mona : échec de mission
}

function arrest() {
  if (vitals.status !== "alive") return false;
  vitals.status = "arrested"; // invulnérable pendant l'écran
  endSpecial("arrest");
  cancelSwitch();
  releaseActions();
  leaveVehicleIfAny();
  pending = { kind: "police", timer: CONFIG.respawnDelay };
  emit("player:busted", { position: { x: p.x, y: p.y, z: p.z } }); // Kira : écran BUSTED
  return true;
}

function nearestPoint(points, x, z) {
  let best = points[0];
  let bestD = Infinity;
  for (const pt of points) {
    const d = (pt.x - x) ** 2 + (pt.z - z) ** 2;
    if (d < bestD) { bestD = d; best = pt; }
  }
  return best;
}

function respawn(kind = "hospital") {
  const points = respawnPoints[kind] && respawnPoints[kind].length ? respawnPoints[kind] : respawnPoints.hospital;
  const pt = nearestPoint(points, p.x, p.z);
  const penalty = CONFIG.penalties[kind] || {};
  resetVitals(vitals);
  place(pt.x, pt.z, pt.heading, pt.y);
  p.stamina = CONFIG.stamina.max;
  p.exhausted = false;
  p.jumpBuffer = 0;
  p.climb = null;
  pending = null;
  emit("player:respawn", {
    kind,
    fee: penalty.fee || 0,
    confiscate: penalty.confiscate || null, // Quentin / Iris : retirer armure et munitions
    position: { x: p.x, y: p.y, z: p.z },
  });
  pushTarget(true);
  emit("player:spawn", { player: target });
}

// ---------------------------------------------------------------- véhicules

function onVehicleEnter(d) {
  if (!d || d.characterId !== PLAYER_ID) return;
  inVehicle = d.vehicleId;
  steer = 0;
  p.vx = p.vz = 0;
  p.state = "vehicle";
  releaseActions();
  emit("player:visible", { visible: false });
}

function onVehicleExit(d) {
  if (!d || d.characterId !== PLAYER_ID) return;
  inVehicle = null;
  steer = 0;
  const pos = d.position || { x: p.x, z: p.z };
  place(pos.x, pos.z, typeof d.heading === "number" ? d.heading : p.heading, typeof pos.y === "number" ? pos.y : undefined);
  pushTarget(true);
  emit("player:visible", { visible: true });
  if (d.thrown) {
    // Motard ou cycliste projeté par un choc (Dante ne touche pas à la santé) : dégâts selon la vitesse
    const T = CONFIG.thrown;
    const speed = Math.abs(d.speed || 0);
    const amount = Math.min(T.maxDamage, Math.max(0, (speed - T.safeSpeed) * T.damagePerMs));
    emit("player:thrown", { speed, damage: amount });
    if (amount > 0) damagePlayer(amount, "thrown");
  }
  // La caméra reprend NOTRE cible (Boris a mis la cible de repli de Dante avant nous).
  if (game.render && typeof game.render.setCameraTarget === "function") game.render.setCameraTarget(target, { snap: false });
  else emit("player:spawn", { player: target });
}

function interact() {
  if (p.climb) return; // les mains sont prises
  if (inVehicle) {
    emit("vehicle:exit-request", { characterId: PLAYER_ID });
  } else {
    emit("player:interact", { position: { x: p.x, y: p.y, z: p.z }, heading: p.heading }); // boutiques, portes, missions
    emit("vehicle:enter-request", { characterId: PLAYER_ID, position: { x: p.x, z: p.z }, radius: CONFIG.interactRadius });
  }
}

/** L3 et R3 enfoncés ensemble (capacité spéciale à la manette) : ni sprint, ni klaxon, ni sirène pendant l'accord. */
function l3r3Held() { return input.down("special") && input.down("sirenPad"); }
let sirenChord = false; // L3 est tenu et a servi à l'accord L3 + R3 : pas de sirène au relâchement

function sendVehicleInput(dt) {
  const goal = Math.max(-1, Math.min(1, input.axis("left", "right") + input.stick().x));
  const maxStep = CONFIG.steerRate * dt;
  steer += Math.max(-maxStep, Math.min(maxStep, goal - steer));
  emit("vehicle:input", {
    throttle: Math.max(input.down("forward") ? 1 : 0, input.trigger("right")), // touche W ou gâchette RT
    brake: Math.max(input.down("back") ? 1 : 0, input.trigger("left")),        // touche S ou gâchette LT
    steer,
    handbrake: input.down("handbrake"),
    horn: input.down("horn") && !l3r3Held(), // klaxon (Dante) : H, ou clic du stick droit à la manette (L3 + R3 = capacité spéciale)
    characterId: PLAYER_ID,
  });
}

/** En voiture, la position du joueur suit celle du véhicule (pour les autres modules). */
function syncFromVehicle() {
  const v = inVehicle && game.vehicles && game.vehicles.get(inVehicle);
  if (!v || !v.state) return;
  const s = v.state;
  p.x = s.x; p.y = s.y || 0; p.z = s.z;
  p.heading = s.heading || 0;
  p.vx = s.vx || 0; p.vz = s.vz || 0;
  prev.x = p.x; prev.y = p.y; prev.z = p.z;
}

// ---------------------------------------------------------------- compétences

/** Compétences d'un personnage (les huit de MECANIQUES §3), le personnage actif en direct. */
function readSkills(id) {
  if (id === roster.active) return { endurance: p.endurance, lungs: p.lungs, ...p.skills };
  const r = roster.records[id];
  return r ? { endurance: r.endurance, lungs: r.lungs, ...r.skills } : null;
}

/** Ajoute une compétence au personnage actif, en direct. Renvoie le gain réel (0 si inconnue). */
function addSkillLive(skill, amount) {
  if (skill === "lungs" || skill === "endurance") {
    const before = p[skill];
    p[skill] = Math.min(100, before + amount);
    return p[skill] - before;
  }
  return gainExtraSkill(p.skills, skill, amount);
}

/** Gain de compétence du joueur lui-même (nage, course, discrétion, capacité spéciale) : on l'annonce (Rosa, Kira). */
function gainOwnSkill(skill, amount) {
  if (!addSkillLive(skill, amount)) return;
  emittingSkill = true;
  try { emit("skill:gain", { characterId: PLAYER_ID, skill, amount }); } finally { emittingSkill = false; }
}

/** `skill:gain` venu d'un autre module (Iris : tir, Dante : conduite, Mona : récompense…). */
function onExternalSkillGain(d) {
  if (emittingSkill || !d) return;
  const skill = canonicalSkill(d.skill);
  const amount = Number(d.amount);
  if (!skill || !(amount > 0) || !Number.isFinite(amount)) return;
  // Sans `characterId` ou « player » : le personnage actif ; un des trois protagonistes : sa fiche ; tout autre id (un PNJ, un
  // conducteur du trafic) n'est pas pour le joueur : ignoré
  const cid = d.characterId;
  let id;
  if (cid === undefined || cid === null || cid === PLAYER_ID) id = roster.active;
  else if (isCharacter(roster, cid)) id = cid;
  else return;
  if (id === roster.active) { addSkillLive(skill, amount); return; }
  const r = roster.records[id];
  if (skill === "lungs" || skill === "endurance") r[skill] = Math.min(100, r[skill] + amount);
  else gainExtraSkill(r.skills, skill, amount);
}

// ---------------------------------------------------------------- capacité spéciale

const specialCtx = { alive: true, inVehicle: false, aiming: false }; // réutilisé : pas d'allocation à chaque frame
function specialContext() {
  specialCtx.alive = vitals.status === "alive";
  specialCtx.inVehicle = !!inVehicle;
  specialCtx.aiming = wasAiming && !inVehicle;
  return specialCtx;
}

function specialInfo() {
  const id = roster.active;
  const cfg = spc.specialConfig(id);
  return {
    characterId: id,
    kind: cfg ? cfg.kind : null,
    gauge: special.gauge,
    active: special.active,
    ready: spc.isReady(special),
    damageDealt: spc.damageDealtFactor(special, id), // Iris : à appliquer aux dégâts infligés par le joueur
    damageTaken: spc.damageTakenFactor(special, id),
  };
}

/** special:changed (Kira : jauge, Iris : dégâts) quand quelque chose de visible change, jamais à chaque frame. */
function emitSpecialChanged(force, reason) {
  const ready = spc.isReady(special);
  const g = special.gauge, last = lastSpecialEmit.gauge;
  const edge = (g >= 1) !== (last >= 1) || (g <= 0) !== (last <= 0); // pleine ou vide : toujours annoncé, même sous le pas
  if (!force && !edge && Math.abs(g - last) < CONFIG.special.changeStep && special.active === lastSpecialEmit.active && ready === lastSpecialEmit.ready) return;
  lastSpecialEmit.gauge = special.gauge; lastSpecialEmit.active = special.active; lastSpecialEmit.ready = ready;
  const info = specialInfo();
  emit("special:changed", reason ? { ...info, reason } : info);
}

/** Demande ou relâche le ralenti du noyau selon l'état de la capacité (une seule source à la fois). */
const specialSources = {}; // "michael" -> "michael-special" (construit une fois : pas de concaténation par image)
function syncTimeScale() {
  const id = roster.active;
  const want = spc.timeScaleWanted(special, id, specialContext());
  const source = want === null ? null : (specialSources[id] || (specialSources[id] = id + "-special"));
  if (timeScaleSource && timeScaleSource !== source && typeof game.releaseTimeScale === "function") game.releaseTimeScale(timeScaleSource);
  // Redemandé à chaque image (idempotent) : si un autre module appelle game.setTimeScale(), qui vide toutes les demandes,
  // le ralenti revient tout de suite
  if (source && typeof game.requestTimeScale === "function") game.requestTimeScale(source, want);
  timeScaleSource = source;
}

function activateSpecial() {
  const r = spc.activate(special, roster.active, specialContext());
  if (!r.ok) { emit("special:denied", { characterId: roster.active, reason: r.reason }); return false; }
  syncTimeScale();
  emitSpecialChanged(true);
  return true;
}

/** Arrête la capacité (la jauge restante est conservée). */
function endSpecial(reason = "stopped") {
  const was = spc.deactivate(special);
  syncTimeScale();
  if (was) emitSpecialChanged(true, reason);
  return was;
}

function toggleSpecial() { return special.active ? !endSpecial("stopped") : activateSpecial(); }

function addSpecial(amount) {
  const gained = spc.fillSpecial(special, amount, p.skills.special);
  if (gained) emitSpecialChanged(false);
  return gained;
}

function onKill(d) {
  if (!d || vitals.status !== "alive") return;
  if (d.characterId && d.characterId !== PLAYER_ID && d.characterId !== roster.active) return; // le tueur n'est pas le joueur
  if (d.victimKind === "player") return;
  addSpecial(spc.killFill(roster.active, { headshot: !!d.headshot }));
}

function updateSpecial(dt) {
  const real = game.clock && game.clock.realDt > 0 ? game.clock.realDt : dt; // le ralenti ne rallonge pas la capacité
  const id = roster.active;
  const ctx = specialContext();
  if (ctx.alive && inVehicle && !special.active) { // Franklin : rouler vite remplit la jauge
    const v = game.vehicles && typeof game.vehicles.get === "function" ? game.vehicles.get(inVehicle) : null;
    const f = spc.driveFill(id, v && v.state ? v.state.speed || 0 : 0, real);
    if (f) addSpecial(f);
  }
  if (special.active) {
    const per = CONFIG.special.skillSecondsPerPoint;
    const before = special.used;
    const r = spc.stepSpecial(special, id, real, ctx, p.skills.special);
    const gained = Math.floor(special.used / per) - Math.floor(before / per);
    if (gained > 0) gainOwnSkill("special", gained);
    if (r.ended) emitSpecialChanged(true, r.reason);
  }
  syncTimeScale();
  emitSpecialChanged(false);
}

// ---------------------------------------------------------------- changement de personnage

function applyInputLock() {
  input.setLocked(inputLockedByCaller || transitionLocked);
  if (input.locked) releaseActions();
}

/** Écrit le personnage actif (en direct) dans sa fiche. */
function captureActive() {
  const r = roster.records[roster.active];
  r.placed = true;
  r.x = p.x; r.y = p.y; r.z = p.z; r.heading = p.heading;
  r.health = vitals.health; r.armor = vitals.armor;
  r.endurance = p.endurance; r.lungs = p.lungs; r.runDistance = p.runDistance; r.sneakDistance = p.sneakDistance;
  r.skills = { ...p.skills };
  r.gauge = special.gauge;
}

/** Fait vivre une fiche : santé, armure, compétences et jauge (la position se règle à part). */
function applyRecord(r) {
  resetVitals(vitals);
  vitals.health = Math.max(1, r.health);
  vitals.armor = r.armor;
  p.endurance = r.endurance; p.lungs = r.lungs; p.runDistance = r.runDistance; p.sneakDistance = r.sneakDistance;
  p.skills = { ...r.skills };
  p.stamina = CONFIG.stamina.max; p.exhausted = false; p.staminaDelay = 0; p.jumpBuffer = 0; p.crouching = false; p.diveTime = 0; p.climb = null;
  special = spc.createSpecial();
  special.gauge = r.gauge;
}

/** Sort le joueur de son véhicule tout de suite : Dante répond par vehicle:exit ; sans réponse, on le fait nous-mêmes. */
function leaveVehicleNow() {
  if (!inVehicle) return;
  emit("vehicle:exit-request", { characterId: PLAYER_ID });
  if (!inVehicle) return;
  inVehicle = null;
  steer = 0;
  p.state = "idle";
  if (game && game.state && game.state.set) game.state.set("inVehicle", null);
  emit("player:visible", { visible: true });
}

function setActiveCharacterState(id) {
  if (!game || !game.state || !game.state.set) return;
  internalStateSet = true;
  try { game.state.set("activeCharacter", id); } finally { internalStateSet = false; }
}

function spawnPoint() {
  const t = game && game.terrain;
  const sp = t && typeof t.getSpawnPoints === "function" ? t.getSpawnPoints().player : null;
  return sp ? { x: sp.x, z: sp.z } : { x: p.x, z: p.z };
}

/** Le « chez lui » d'un personnage qui n'a pas encore joué : devant une maison de son quartier, sinon près du départ. */
function characterHome(id) {
  if (roster.homes[id]) return roster.homes[id];
  const C = CONFIG.characters;
  const index = roster.ids.indexOf(id);
  const sameQuarterBefore = roster.ids.slice(0, index).filter((o) => C.homeQuarters[o] === C.homeQuarters[id]).length;
  const city = game && game.city;
  const free = (x, z) => !waterAt(x, z);
  let h = pickHome(city, C.homeQuarters[id], { clearance: C.homeClearance, skip: sameQuarterBefore, isFree: free });
  if (!h) { // carte réelle : pas de ville ni de quartiers, on prend les emprises (module d'Anna, #448)
    const bati = game && game.terrain && game.terrain.real && game.terrain.real.batiments;
    if (Array.isArray(bati)) h = choisirLieux(bati, roster.ids, spawnPoint(), { marge: C.homeClearance, libre: free, rayonMax: C.homeRadius })[id];
  }
  if (!h) {
    const base = spawnPoint();
    h = { x: base.x, z: base.z, heading: 0 };
    for (let k = 0; k < 16; k++) { // anneau autour du départ, en évitant murs et eau
      const a = (index * 2 * Math.PI) / roster.ids.length + k * 0.7;
      const r = 8 + 3 * k;
      const x = base.x + Math.sin(a) * r, z = base.z + Math.cos(a) * r;
      const inside = city && typeof city.isInsideBuilding === "function" && city.isInsideBuilding(x, z, 0.6);
      if (!inside && free(x, z)) { h = { x, z, heading: a + Math.PI }; break; }
    }
  }
  roster.homes[id] = h;
  return h;
}

/** Échange tout de suite le personnage actif contre `to` (voir requestSwitch pour les refus et la transition). */
function performSwitch(to, opts = {}) {
  const from = roster.active;
  if (!isCharacter(roster, to) || to === from) return false;
  pendingSwitch = null;
  if (transitionLocked) { transitionLocked = false; applyInputLock(); }
  endSpecial("switch");
  const vehicleId = inVehicle;
  leaveVehicleNow();
  captureActive();
  const before = roster.records[from];
  const previous = { characterId: from, position: { x: before.x, y: before.y, z: before.z }, heading: before.heading, inVehicle: vehicleId || null };
  roster.active = to;
  setActiveCharacterState(to);
  const rec = roster.records[to];
  applyRecord(rec);
  if (rec.placed) place(rec.x, rec.z, rec.heading, rec.y);
  else { const h = characterHome(to); place(h.x, h.z, h.heading); }
  rec.placed = true;
  userPlaced = true;
  p.state = "idle"; lastState = "idle";
  lastSpecialEmit.gauge = -1;
  pushTarget(true);
  if (game.render && typeof game.render.setCameraTarget === "function") game.render.setCameraTarget(target, { snap: true });
  emit("player:visible", { visible: true });
  emit("player:spawn", { player: target }); // le terrain, le trafic et les piétons se reconstruisent autour du nouveau point
  emit("character:switched", {
    from, to, characterId: to,
    position: { x: p.x, y: p.y, z: p.z }, heading: p.heading,
    previous, // où le personnage quitté reste (Paco, Hugo : un corps à cet endroit si voulu)
    external: !!opts.external,
  });
  emitSpecialChanged(true);
  return true;
}

/**
 * Demande de changement de personnage. Refus : "unknown" (identifiant), "same", "busy" (échange en cours),
 * "dead" (mort ou arrêté), "locked" (lockCharacterSwitch), "wanted" (la police est sur le coup, comme dans GTA V).
 * `force` ignore "locked" et "wanted" (cas scriptés de mission). `instant` supprime le délai de transition.
 * Renvoie { ok, reason } ; en cas de refus, émet character:switch-denied.
 */
function requestSwitch(to, opts = {}) {
  let reason = null;
  if (!isCharacter(roster, to)) reason = "unknown";
  else if (to === roster.active) reason = "same";
  else if (pendingSwitch) reason = "busy";
  else if (vitals.status !== "alive" || pending) reason = "dead";
  else if (!opts.force && switchLocks.size) reason = "locked";
  else if (!opts.force && game.police && game.police.blocksActivities) reason = "wanted";
  if (reason) {
    emit("character:switch-denied", { to, reason });
    return { ok: false, reason };
  }
  const duration = opts.instant ? 0 : Math.max(0, CONFIG.characters.transition);
  emit("character:switching", { from: roster.active, to, duration }); // Kira, Boris : fondu de l'écran, zoom
  if (duration <= 0) { performSwitch(to, opts); return { ok: true, reason: null }; }
  pendingSwitch = { to, timer: duration, opts };
  transitionLocked = true;
  applyInputLock();
  return { ok: true, reason: null };
}

/** Abandonne la transition en cours (mort, arrestation, chargement) ; le fondu de Kira doit pouvoir se terminer : character:switch-denied "cancelled". */
function cancelSwitch(reason = "cancelled") {
  const had = pendingSwitch;
  pendingSwitch = null;
  if (transitionLocked) { transitionLocked = false; applyInputLock(); }
  if (had) emit("character:switch-denied", { to: had.to, reason });
}

function updateSwitch(dt) {
  if (externalActive && vitals.status === "alive" && !pending) { // game.state.set("activeCharacter", …) venu d'un autre module : on aligne tout (pas pendant WASTED / BUSTED : il attend)
    const to = externalActive;
    externalActive = null;
    if (to !== roster.active) performSwitch(to, { external: true });
  }
  if (!pendingSwitch) return;
  const real = game.clock && game.clock.realDt > 0 ? game.clock.realDt : dt;
  pendingSwitch.timer -= real;
  if (pendingSwitch.timer <= 0) { const { to, opts } = pendingSwitch; performSwitch(to, opts); }
}

// ---------------------------------------------------------------- boucle

function handleStepEvent(e) {
  switch (e.type) {
    case "jump": emit("player:jump", {}); break;
    case "land": emit("player:land", { speed: e.speed }); break;
    case "splash": emit("player:splash", { speed: e.speed, position: { x: p.x, y: p.y, z: p.z } }); break; // Leo, Boris
    case "swim": emit("player:swim", { swimming: e.swimming }); break;
    case "damage": damagePlayer(e.amount, e.cause); break;
    case "underwater": emit("player:underwater", { underwater: e.underwater }); break; // Leo (son étouffé), Boris (filtre)
    case "skill": gainOwnSkill(e.skill, e.amount); break; // endurance, capacité pulmonaire, discrétion, force (escalade)
    case "climb": // Paco (pose d'escalade), Léo (effort), Boris (caméra) : le joueur s'agrippe à un rebord
      emit("player:climb", { phase: "start", height: e.height, position: { x: e.x, y: e.y, z: e.z }, to: { x: e.toX, y: e.toY, z: e.toZ }, heading: e.heading, buildingId: e.buildingId });
      break;
    case "climbEnd":
      emit("player:climb", { phase: e.completed ? "end" : "cancel", height: e.height, position: { x: e.x, y: e.y, z: e.z }, heading: e.heading });
      break;
    default: break;
  }
}

export function fixedUpdate(dt) {
  if (!game || game.paused) return;
  const alive = vitals.status === "alive";
  if (inVehicle) {
    if (alive) sendVehicleInput(dt);
    return;
  }
  prev.x = p.x; prev.y = p.y; prev.z = p.z;
  stepEnv.groundAt = groundAt; stepEnv.resolve = resolveFn; stepEnv.waterAt = waterAt;
  stepEnv.boxesNear = boxesNear; stepEnv.supportAt = supportAt;
  const events = stepPlayer(p, alive ? intent : IDLE, dt, stepEnv);
  for (const e of events) handleStepEvent(e);
  if (p.state !== lastState) {
    emit("player:state", { state: p.state, previous: lastState });
    lastState = p.state;
  }
}

export function update(dt) {
  if (!game) return;
  if (game.paused) { input.endFrame(); return; }

  pollGamepad();
  const look = input.consumeLook();
  if (look.dx || look.dy) emit("camera:look", look);
  emitStickLook(dt);

  tickVitals(vitals, dt);
  if (pending) {
    pending.timer -= dt;
    if (pending.timer <= 0) respawn(pending.kind);
  }
  updateSwitch(dt);

  if (vitals.status === "alive") {
    const aim = !inVehicle && input.down("aim");
    if (aim !== wasAiming) { wasAiming = aim; emit("player:aim", { aiming: aim }); }
    const fire = input.down("fire", { pad: !inVehicle }); // en voiture RT = accélérateur, pas un tir
    if (fire !== wasFiring) { wasFiring = fire; emit("player:fire", { down: fire }); }
    if (input.pressed("interact")) interact();
    const wheel = input.down("wheel");
    if (wheel !== wasWheel) { wasWheel = wheel; emit("player:wheel", { down: wheel }); }
    const charWheel = input.down("characterWheel"); // roue des personnages (Kira) : tenue, puis character:switch-request
    if (charWheel !== wasCharWheel) { wasCharWheel = charWheel; emit("character:wheel", { down: charWheel }); }
    syncWheelTimeScale();
    if (input.pressed("characterNext")) requestSwitch(nextCharacter(roster));
    if (input.pressed("special")) toggleSpecial();
    // Clic du stick gauche : sirène au RELÂCHEMENT (on ne sait pas si R3 va suivre pour l'accord L3 + R3)
    if (input.down("sirenPad") && input.down("special")) sirenChord = true;
    if (input.released("sirenPad")) { if (inVehicle && !sirenChord) emit("vehicle:siren-request", { vehicleId: inVehicle, characterId: PLAYER_ID }); sirenChord = false; }
    else if (!input.down("sirenPad")) sirenChord = false;
    if (inVehicle) {
      // En voiture, la croix (et R / Q / T) pilote la radio ; elle n'émet plus player:dpad (pas de changement d'arme)
      if (input.pressed("radioNext")) emit("radio:next", {});
      if (input.pressed("radioPrev")) emit("radio:prev", {});
      if (input.pressed("radioOff")) emit("radio:off", {});
      // Phares et sirène du véhicule conduit (Dante : sans `on`, l'événement bascule l'état)
      if (input.pressed("lights")) emit("vehicle:lights-request", { vehicleId: inVehicle, characterId: PLAYER_ID });
      if (input.pressed("siren")) emit("vehicle:siren-request", { vehicleId: inVehicle, characterId: PLAYER_ID });
    } else {
      if (input.pressed("reload")) emit("weapon:reload-request", { characterId: PLAYER_ID }); // R ou X
      // Abri (Iris détecte et tient l'état, je déplace) : Q bascule ; sauter ou sprinter en sort
      wasInCover = cover !== null; // Iris sort de l'abri de façon synchrone : on retient l'état d'AVANT la demande (saut avalé plus bas)
      if (input.pressed("cover") && (cover || (p.onGround && !p.swimming && !p.climb))) {
        emit("combat:cover-request", { characterId: PLAYER_ID, action: "toggle" });
      } else if (cover && (input.pressed("jump") || input.pressed("sprint"))) {
        emit("combat:cover-request", { characterId: PLAYER_ID, action: "leave" });
      }
      for (const dir of ["Up", "Down", "Left", "Right"]) {
        if (input.pressed("dpad" + dir)) emit("player:dpad", { direction: dir.toLowerCase() });
      }
    }

    if (!inVehicle) {
      cameraBasis();
      const m = input.move();
      intent.dx = basisF.x * m.z + basisR.x * m.x;
      intent.dz = basisF.z * m.z + basisR.z * m.x;
      intent.sprint = input.down("sprint") && !l3r3Held(); // L3 + R3 (capacité spéciale) ne fait pas sprinter
      intent.crouch = input.down("crouch");
      intent.aim = aim;
      intent.faceHeading = Math.atan2(basisF.x, basisF.z);
      intent.cover = cover;
      if (input.pressed("jump") && !wasInCover) p.jumpBuffer = CONFIG.jumpBuffer; // à l'abri, sauter n'en fait que sortir
    }
  }
  if (cover && (inVehicle || vitals.status !== "alive")) cover = null; // filet : Iris en sort aussi (combat:cover, reason)
  updateSpecial(dt);
  input.endFrame();

  syncFromVehicle();
  pushTarget(false);
  if (frameHook) frameHook();
}

// ---------------------------------------------------------------- init / API

export async function init(g) {
  dispose();
  game = g;
  try { THREE = await import("../render/three.js"); } catch { THREE = null; }

  input = createInput();
  p = createPlayer();
  vitals = createVitals();
  roster = createRoster(game.state && game.state.get ? game.state.get("activeCharacter") : null);
  p.skills = { ...roster.records[roster.active].skills };
  special = spc.createSpecial();
  pendingSwitch = null; externalActive = null; internalStateSet = false; inputLockedByCaller = false; transitionLocked = false;
  switchLocks.clear(); timeScaleSource = null; emittingSkill = false; wasCharWheel = false; sirenChord = false;
  lastSpecialEmit.gauge = -1; lastSpecialEmit.active = false; lastSpecialEmit.ready = false;
  inVehicle = game.state && game.state.get ? (game.state.get("inVehicle") || null) : null;
  pending = null; steer = 0; lastState = "idle"; wasAiming = false; wasFiring = false; cover = null; intent.cover = null;
  groundAt = () => 0; waterAt = () => null; lastPad = null; wasWheel = false; groundExplicit = false; userPlaced = false; spawnedFromTerrain = false; padSource = null; resolveFn = null;
  makeTarget();
  pushTarget(true);

  if (typeof window !== "undefined" && window.addEventListener) {
    detach = input.attach(window, { mouseLook: CONFIG.mouseLook, lockTarget: game.render && game.render.canvas });
  }

  // Gilet pare-balles acheté (Quentin : economy:purchase { kind: "armor", data: { armor: 20|40|60|80|100 } }, en %).
  // Un gilet plus faible que l'armure actuelle ne la réduit pas.
  unsubs.push(game.on("economy:purchase", (d) => {
    if (!d || d.kind !== "armor" || vitals.status !== "alive") return;
    const level = Number(d.data && d.data.armor);
    if (!(level > 0)) return;
    vitals.armor = Math.max(vitals.armor, Math.min(CONFIG.vitals.maxArmor, level));
  }));
  // Compétences gagnées ailleurs (tir : Iris, conduite : Dante…), tueries (jauge spéciale), changement de personnage
  unsubs.push(game.on("skill:gain", onExternalSkillGain));
  unsubs.push(game.on("combat:kill", onKill));
  unsubs.push(game.on("character:switch-request", (d) => {
    if (!d) return;
    const to = d.to || (d.prev ? nextCharacter(roster, roster.active, -1) : d.next ? nextCharacter(roster) : null);
    requestSwitch(to, { force: !!d.force, instant: !!d.instant });
  }));
  unsubs.push(game.on("state:activeCharacter", (d) => {
    if (internalStateSet || !d || !isCharacter(roster, d.value)) return;
    externalActive = d.value !== roster.active ? d.value : null; // revenir au personnage actif annule un changement encore en attente
  }));
  unsubs.push(game.on("core:module-ready", (d) => { if (d && d.name === "terrain") wireTerrain(); }));
  unsubs.push(game.on("vehicle:enter", onVehicleEnter));
  // Abri d'Iris : entrée = on se colle au mur, sortie (touche, éloignement, voiture, mort) = on le lâche
  unsubs.push(game.on("combat:cover", (d) => {
    if (!d || d.byPlayer === false) return;
    cover = d.state === "enter" ? coverFromEvent(d, coverBuf) : null;
  }));
  unsubs.push(game.on("vehicle:exit", onVehicleExit));
  unsubs.push(game.on("player:hit", (d) => { if (d) damagePlayer(d.amount, d.cause || "hit"); }));
  unsubs.push(game.on("player:arrest-request", arrest));
  unsubs.push(game.once("core:init", () => emit("player:spawn", { player: target })));

  game.player = api;
  wireTerrain();
  emit("player:spawn", { player: target });
}

export function dispose() {
  wasWheel = false; wasCharWheel = false;
  syncWheelTimeScale(); // relâche les ralentis des roues
  if (timeScaleSource && game && typeof game.releaseTimeScale === "function") game.releaseTimeScale(timeScaleSource);
  timeScaleSource = null;
  if (detach) { detach(); detach = null; }
  for (const off of unsubs) { try { off(); } catch { /* déjà détaché */ } }
  unsubs = [];
  frameHook = null;
}

export function serialize() {
  captureActive();
  return {
    // Personnage actif, à plat (format des anciennes sauvegardes, toujours lu tel quel)
    x: p.x, y: p.y, z: p.z, heading: p.heading,
    health: vitals.health, armor: vitals.armor,
    endurance: p.endurance, runDistance: p.runDistance, lungs: p.lungs,
    // Tous les personnages : chacun garde sa position, sa santé, son armure, ses compétences et sa jauge spéciale
    active: roster.active,
    characters: exportRoster(roster),
  };
}

export function deserialize(d) {
  if (!d) return;
  userPlaced = true;
  cancelSwitch();
  pending = null; // une réapparition programmée (mort, arrestation) ne s'applique plus au joueur chargé
  endSpecial("load");
  // La sauvegarde ne contient ni voiture ni occupant : après un chargement dans la même session, on redevient
  // piéton (le véhicule libère son occupant, le noyau n'a plus l'état « dans un véhicule »).
  leaveVehicleNow();
  externalActive = null;
  // Personnage actif : celui de la sauvegarde (le noyau a déjà restauré `activeCharacter`), sinon celui du jeu en cours
  const wanted = isCharacter(roster, d.active) ? d.active : (isCharacter(roster, game && game.state.get("activeCharacter")) ? game.state.get("activeCharacter") : roster.active);
  const homes = roster.homes; // les « chez lui » imposés par setCharacterHome survivent au chargement
  roster = createRoster(wanted);
  roster.homes = homes;
  importRoster(roster, d.characters);
  roster.active = wanted;
  const rec = roster.records[wanted];
  // Le format à plat décrit le personnage actif : anciennes sauvegardes, ou valeurs modifiées à la main (il prime)
  readRecord(rec, { x: d.x, y: d.y, z: d.z, heading: d.heading, health: d.health, armor: d.armor, endurance: d.endurance, lungs: d.lungs, runDistance: d.runDistance });
  rec.placed = true;
  setActiveCharacterState(wanted);
  applyRecord(rec);
  place(rec.x, rec.z, rec.heading, Number.isFinite(d.y) ? rec.y : (d.characters && d.characters[wanted] ? rec.y : undefined));
  p.breath = null; p.underwater = false; p.drownTimer = 0;
  lastSpecialEmit.gauge = -1;
  pushTarget(true);
  if (game && game.render && typeof game.render.setCameraTarget === "function") game.render.setCameraTarget(target, { snap: true });
  emitSpecialChanged(true);
}

const api = {
  /** Position des pieds, cap et état (lecture seule). */
  get position() { return { x: p.x, y: p.y, z: p.z }; },
  get heading() { return p.heading; },
  get state() { return p.state; },
  get onGround() { return p.onGround; },
  get swimming() { return p.swimming; },
  get velocity() { return { x: p.vx, y: p.vy, z: p.vz }; },
  get stamina() { return p.stamina; },
  get endurance() { return p.endurance; },
  get lungs() { return p.lungs; },
  /** Air restant (s) et réserve maximale (s) : pour la jauge d'apnée du HUD (Kira). */
  get breath() { return p.breath === null ? this.maxBreath : p.breath; },
  get maxBreath() { return CONFIG.water.breath.base + CONFIG.water.breath.perLung * Math.min(100, p.lungs); },
  get underwater() { return p.underwater; },
  get inVehicle() { return inVehicle; },
  /** Escalade en cours : `null`, ou { progress (0..1), height (m), heading } (Paco : pose d'escalade ; voir aussi player:climb). */
  /** Abri en cours (voir cover.js, Iris) : null, ou { normal: {x, z}, anchor: {x, z}, height: "low" | "high", heading } */
  get cover() {
    return cover ? { normal: { x: cover.nx, z: cover.nz }, anchor: { x: cover.ax, z: cover.az }, height: cover.low ? "low" : "high", heading: coverHeading(cover) } : null;
  },
  get climb() { return p.climb ? { progress: p.climb.u, height: p.climb.height, heading: p.climb.heading } : null; },
  get health() { return vitals.health; },
  /** Valeurs maximales, pour que le HUD (Kira) ne recopie pas les chiffres. */
  get maxHealth() { return CONFIG.vitals.maxHealth; },
  get maxArmor() { return CONFIG.vitals.maxArmor; },
  get maxStamina() { return CONFIG.stamina.max; },
  get armor() { return vitals.armor; },
  get status() { return vitals.status; }, // alive | dead | arrested
  get target() { return target; },        // cible de caméra pour Boris
  get input() { return input; },
  get config() { return CONFIG; },

  /** Téléporte le joueur (mission, debug). */
  teleport(x, z, y, heading) { if (!inVehicle) { userPlaced = true; place(x, z, heading, y); pushTarget(true); } },
  /**
   * fn(x, z) => hauteur du sol. Inutile avec le terrain d'Elsa (branché tout seul) ; sert à imposer un autre sol.
   * `setGroundProvider(null)` revient au terrain.
   */
  setGroundProvider(fn) {
    groundExplicit = typeof fn === "function";
    if (groundExplicit) {
      groundAt = fn;
      if (!inVehicle && p.onGround) { p.y = groundAt(p.x, p.z); prev.y = p.y; pushTarget(true); }
    } else { groundAt = () => 0; wireTerrain(); }
  },
  /** Source des manettes : fn() => liste de manettes (comme navigator.getGamepads). null = navigateur. */
  setGamepadSource(fn) { padSource = typeof fn === "function" ? fn : null; },
  /** Capsule du personnage { radius, height, crouchHeight } (m), pour la physique. */
  get capsule() { return CONFIG.capsule; },
  /** fn(from, to, capsule) => {x,y,z} : collision (Nils). Reçoit {x,y,z} de départ et d'arrivée voulue, et la capsule. */
  setCollisionResolver(fn) { resolveFn = typeof fn === "function" ? fn : null; },
  /** Points de réapparition : kind = "hospital" | "police", points = [{x, z, y?, heading?}]. */
  setRespawnPoints(kind, points) { if (Array.isArray(points) && points.length) respawnPoints[kind] = points; },

  damage(amount, cause) { return damagePlayer(amount, cause); },
  heal(amount) { healVitals(vitals, amount); },
  /** Fixe l'armure (0..maxArmor), par exemple à l'arrestation. Sans effet sur la santé. */
  setArmor(amount) { vitals.armor = Math.max(0, Math.min(CONFIG.vitals.maxArmor, Number(amount) || 0)); },
  addArmor(amount) { addArmor(vitals, amount); },
  kill(cause = "kill") { if (vitals.status !== "alive") return; vitals.armor = 0; damagePlayer(vitals.health, cause, true); },
  arrest,
  respawn,

  /** Verrouille / libère les entrées (cinématiques, menus). */
  setInputLocked(value) { inputLockedByCaller = !!value; applyInputLock(); },
  rebind(action, codes) { input.rebind(action, codes); },

  // ---- Personnages (Michael / Franklin / Trevor) : voir claude/cleo.md, « Changement de personnage »
  /** Personnage actif ("michael" | "franklin" | "trevor"), identique à `game.state.get("activeCharacter")`. */
  get character() { return roster.active; },
  get characters() { return [...roster.ids]; },
  /**
   * Passe à un autre personnage : `{ force?, instant? }`. Renvoie `{ ok, reason }` ; refus (reason) : "unknown", "same",
   * "busy", "dead", "locked", "wanted". `force` ignore "locked" et "wanted" (cas scriptés de mission).
   * Équivalent à l'événement `character:switch-request { to, force?, instant? }`.
   */
  switchCharacter(to, opts) { return requestSwitch(to, opts || {}); },
  /** Une source (ex. "mission-12") interdit / autorise le changement de personnage ; tant qu'il en reste une, c'est interdit. */
  lockCharacterSwitch(source, locked = true) { if (locked) switchLocks.add(String(source)); else switchLocks.delete(String(source)); },
  get characterSwitchLocked() { return switchLocks.size > 0; },
  /** Imposer le « chez lui » d'un personnage qui n'a pas encore joué : { x, z, heading?, y? }. */
  setCharacterHome(id, point) {
    if (isCharacter(roster, id) && point && Number.isFinite(point.x) && Number.isFinite(point.z)) roster.homes[id] = { x: point.x, z: point.z, heading: point.heading || 0 };
  },
  /** Fiche d'un personnage (copie) : { id, active, placed, x, y, z, heading, health, armor, endurance, lungs, skills, gauge }. */
  characterState(id) {
    if (!isCharacter(roster, id)) return null;
    if (id === roster.active) captureActive();
    return { id, active: id === roster.active, ...writeRecord(roster.records[id]) };
  },
  /** Les huit compétences (0..100) du personnage actif, ou de `skillsOf(id)`. */
  get skills() { return readSkills(roster.active); },
  skillsOf(id) { return isCharacter(roster, id) ? readSkills(id) : null; },

  // ---- Capacité spéciale : jauge 0..1, special:changed pour le HUD (Kira)
  get special() { return specialInfo(); },
  /** Facteur sur les dégâts infligés par le joueur (2 pendant la rage de Trevor, 1 sinon) : Iris le lit. */
  get damageDealtMultiplier() { return spc.damageDealtFactor(special, roster.active); },
  addSpecial(amount) { return addSpecial(Number(amount)); },
  activateSpecial() { return activateSpecial(); },
  deactivateSpecial() { return endSpecial("stopped"); },
  toggleSpecial() { return toggleSpecial(); },

  /** Crochet appelé en fin de update() (vue de debug). */
  _onFrame(fn) { frameHook = fn; },
};

// Module personnages (Paco) : modèles humanoïdes procéduraux et animations.
// Pose `game.characters`. Voir claude/paco.md (« Infos pour les autres »).
//
// Branchement : ligne `characters` dans src/modules.js (deps: render, player).
// Le modèle du joueur apparaît tout seul et suit `game.player` ; les piétons et PNJ utilisent
// `game.characters.create(...)` (voir syncPed).

import * as THREE from "../render/three.js";
import { createCharacter } from "./character.js";
import { STATES, stateFromSpeed, stateFromPed } from "./anim.js";
import { CONFIG } from "./config.js";
import { weaponKey } from "./weapons.js";
import { createSkinAnimator } from "./skin.js";
import { syncHeldProps, clearHeldProps } from "../art/characters/props.js"; // objets tenus (D5, #172) : lecture seule

let game = null;
const handles = new Set();   // personnages mis à jour automatiquement (hors joueur)
let playerChar = null;
let playerVisible = true;
let playerState = "idle";
const skinById = new Map();      // identifiant de piéton -> animateur de modèle à peau (Zinedine, #292)
const skinByObject = new WeakMap(); // objet -> animateur (un objet réutilisé par le module des piétons garde le sien)
let heldDefault = null;          // objets tenus (D5) pour les modèles à peau
let playerOutfitId = null;    // personnage dont la tenue est affichée    // dernier état annoncé par player:state

// Tenue du joueur : celle du personnage actif (CONFIG.outfits), ou l'option game.options.characters.playerColors
function activeCharacterId() { return (game && game.state && game.state.get && game.state.get("activeCharacter")) || "michael"; }
function outfitFor(id) {
  const o = (game && game.options && game.options.characters) || {};
  return o.playerColors || CONFIG.outfits[id] || CONFIG.outfits.michael;
}

// Un modèle à peau par objet, créé à la première apparition (os au repos) ; `options.characters.skin === false` coupe l'animation.
function animateSkin(root, o = {}) {
  let an = skinByObject.get(root);
  if (an !== undefined) return an;
  an = createSkinAnimator(THREE, root, { heldProps: heldDefault || undefined, ...o });
  skinByObject.set(root, an || null);
  return an || null;
}

function track(h) { handles.add(h); return h; }

// ---------------------------------------------------------------- armes (module combat d'Iris)
const bound = new Map();       // characterId -> poignée (PNJ armés : police, etc.) ; le joueur est géré à part
const reloadLeft = new Map();  // poignée -> secondes de rechargement restantes (sécurité si « end » n'arrive pas)
const KICK = { pistol: 0.7, smg: 0.45, rifle: 0.6, sniper: 1.2, shotgun: 1.3, heavy: 1.4 }; // recul par slot

function isPlayerId(id) { return id === undefined || id === "player" || (game && game.state && game.state.get && id === game.state.get("activeCharacter")); }
function charFor(cid) { return isPlayerId(cid) ? playerChar : bound.get(cid) || null; }

// Lit l'arme en main chez le module de combat et l'applique au personnage (modèle + pose).
function syncWeapon(cid) {
  const h = charFor(cid);
  if (!h) return;
  const combat = game.combat;
  const cur = combat && combat.getCurrent ? combat.getCurrent(isPlayerId(cid) ? undefined : cid) : null;
  const slot = cur && (cur.slot || (combat.WEAPONS && combat.WEAPONS[cur.weaponId] && combat.WEAPONS[cur.weaponId].slot));
  if (!cur || !slot) { h.setWeapon(null); h.setReload(false); reloadLeft.delete(h); return; }
  h.setWeapon(slot, weaponKey(cur.weaponId, slot));
  // Grenade : la main est vide tant que le chargeur est à 0 (lancée, suivante à venir ou stock épuisé)
  h.setWeaponHidden(slot === "thrown" && cur.mag === 0);
  if (!cur.reloading) { h.setReload(false); reloadLeft.delete(h); }
}

function onWeaponEvent(d, fn) { if (d) fn(charFor(d.characterId), d); }

// ---------------------------------------------------------------- personnages sur véhicule
// attached : Map<handle, { id, seat }>. Le personnage suit le véhicule (position de la place, cap, inclinaison).
const attached = new Map();

// Animation d'un occupant selon le véhicule : moto (pilote / passager), vélo, ou « assis » (voiture).
function seatedState(v, seat) {
  const p = v.params || {};
  if (p.type === "moto") return p.seats === 1 ? "cycle" : seat === 0 ? "ride" : "pillion";
  return "vehicle";
}

function syncAttached(h, att) {
  const vs = game.vehicles;
  const v = vs && vs.get && vs.get(att.id);
  if (!v) return false;
  const st = v.state, p = vs.seatPosition ? vs.seatPosition(att.id, att.seat) : null;
  h.place(p ? p.x : st.x, st.y, p ? p.z : st.z, st.heading);
  h.setSpeed(Math.abs(st.speed || 0));
  h.setLean(v.params && v.params.type === "moto" ? (st.roll || 0) : 0);
  h.setState(seatedState(v, att.seat));
  return true;
}

export function init(g) {
  game = g;
  handles.clear();
  attached.clear();
  skinById.clear();
  bound.clear();
  reloadLeft.clear();
  playerChar = null;
  playerVisible = true;
  playerState = "idle";
  playerOutfitId = null;
  const opts = (g.options && g.options.characters) || {};
  // Option `rigFactory` (voir character.js) : bibliothèque de personnages alternative ; absente = boîtes (défaut).
  const defaults = { ...(opts.rigFactory ? { rigFactory: opts.rigFactory } : {}), ...(opts.heldProps === false ? {} : { heldProps: opts.heldProps || { sync: syncHeldProps, clear: clearHeldProps } }) };
  heldDefault = defaults.heldProps || null;

  const api = {
    states: STATES,
    CONFIG,
    // Crée un personnage et l'ajoute à la scène. opts : { colors, scale, id, addToScene = true, auto = true }
    // auto : mis à jour à chaque frame par ce module (sinon, appelle handle.update(dt) toi-même).
    create(o = {}) {
      const h = createCharacter(THREE, { ...defaults, ...o });
      if (o.addToScene !== false && g.render && g.render.addToScene) g.render.addToScene(h.root, { castShadow: o.castShadow !== false });
      if (o.auto !== false) track(h);
      return h;
    },
    // Piéton avec une chemise de couleur variée (index pour répartir la palette).
    createPed(o = {}) {
      const shirts = CONFIG.pedShirts;
      const colors = { shirt: shirts[(o.colorIndex ?? Math.floor(Math.random() * shirts.length)) % shirts.length], ...(o.colors || {}) };
      // Piétons : « low », sans ombre portée (Boris : l'ombre ajoute ~3 appels de rendu par personnage)
      return api.create({ detail: "low", castShadow: false, ...o, colors });
    },
    // PNJ armé (Jules : police ; Hugo…) : lie une poignée à un characterId du module de combat. Elle prend alors
    // l'arme en main, le recul et le rechargement de ce characterId. Le joueur n'a pas besoin de bind().
    bind(h, characterId) { bound.set(characterId, h); syncWeapon(characterId); },
    unbind(h) { for (const [k, v] of bound) if (v === h) bound.delete(k); h.setWeapon(null); },
    // Place un personnage sur une place de véhicule (Dante : game.vehicles.seatPosition). Il suit position, cap
    // et inclinaison à chaque frame. Voiture : pose assise (le modèle des voitures n'a pas de vitres : à toi de
    // le masquer) ; moto : pilote / passager ; vélo : pédalage.
    attach(h, vehicleId, seat = 0) { attached.set(h, { id: vehicleId, seat }); return syncAttached(h, attached.get(h)); },
    detach(h) { attached.delete(h); h.setLean(0); },
    isAttached(h) { return attached.has(h); },
    // Modèles à PEAU (glTF MakeHuman de src/import/personnage.js) : `skin.animate(objet)` renvoie un animateur { char, update(ped, dt) }
    // ou null si le squelette n'est pas reconnu. Les piétons de Hugo sont animés automatiquement (événements ped:model, #292 / #295).
    skin: { animate: (root, o) => animateSkin(root, o), get count() { return skinById.size; } },
    // Objets tenus (cigarette, téléphone, tablette, gobelet, repas, appareil photo) : la bibliothèque de D5
    // `{ sync: syncHeldProps, clear: clearHeldProps }` de src/art/characters/ : branchée PAR DÉFAUT ; `setHeldProps(null)`
    // ou game.options.characters.heldProps = false pour des mains vides, ou une autre bibliothèque. S'applique aux personnages existants et futurs.
    setHeldProps(lib) {
      defaults.heldProps = lib || undefined; heldDefault = lib || null;
      for (const an of skinById.values()) an.char.setHeldProps(lib);
      if (playerChar) playerChar.setHeldProps(lib);
      for (const h of handles) h.setHeldProps(lib);
    },
    remove(h) {
      for (const [k, v] of bound) if (v === h) bound.delete(k);
      reloadLeft.delete(h);
      attached.delete(h);
      handles.delete(h);
      if (g.render && g.render.removeFromScene) g.render.removeFromScene(h.root);
      h.dispose();
    },
    stateFromSpeed,
    stateFromPed,
    get player() { return playerChar; },
    get count() { return handles.size + (playerChar ? 1 : 0); },
  };
  g.characters = api;

  if (opts.player !== false && g.render && g.render.addToScene) {
    playerOutfitId = activeCharacterId();
    playerChar = createCharacter(THREE, { ...defaults, id: "player", colors: outfitFor(playerOutfitId) });
    g.render.addToScene(playerChar.root, { castShadow: true });
    if (g.player && g.player.state) playerState = g.player.state;
    playerChar.setState(playerState);
    playerChar.snap();

    g.on("player:state", (d) => { if (d && d.state) playerState = d.state; });
    g.on("player:aim", (d) => { playerChar.setAim(d && d.aiming); });
    // Joueur sur une moto ou un vélo : on le voit (pilote visible), malgré player:visible { visible:false } de Cleo.
    // En voiture il reste caché (pas de vitres). Il redevient normal à vehicle:exit.
    g.on("vehicle:enter", (d) => {
      if (!d || d.characterId !== "player") return;
      const v = g.vehicles && g.vehicles.get && g.vehicles.get(d.vehicleId);
      if (v && v.params && v.params.type === "moto") attached.set(playerChar, { id: d.vehicleId, seat: d.seat || 0 });
    });
    g.on("vehicle:exit", (d) => {
      if (!d || d.characterId !== "player") return;
      attached.delete(playerChar);
      playerChar.setLean(0);
    });
    g.on("player:visible", (d) => { playerVisible = !!(d && d.visible); playerChar.setVisible(playerVisible); });
  }

  // Piétons à peau (Hugo, #292) : un `ped:model` donne l'objet de Zinedine (squelette MakeHuman) ; on l'anime avec l'état du piéton
  // (`game.pedestrians.get(id)` : state, speed, idleKind), sans rien demander à Hugo. Au repos / hors rayon (`ped:model:drop`) : plus animé.
  if (!(opts.skin === false)) {
    g.on("ped:model", (d) => {
      if (!d || !d.object) return;
      const an = animateSkin(d.object);
      if (an) skinById.set(d.id, an);
    });
    g.on("ped:model:drop", (d) => { if (d) skinById.delete(d.id); });
  }

  // Armes (Iris) : arme en main, recul au tir, rechargement. Le joueur et les PNJ liés par bind().
  for (const ev of ["weapon:switch", "weapon:give", "weapon:confiscated", "weapon:ammo"]) g.on(ev, (d) => { if (d) syncWeapon(d.characterId); });
  g.on("player:respawn", () => syncWeapon(undefined));
  g.on("weapon:fire", (d) => onWeaponEvent(d, (h, e) => {
    if (!h) return;
    // Iris annonce aussi les coups de mêlée (slot "melee") et les lancers (slot "thrown") par weapon:fire
    if (e.slot === "melee") h.act(e.weaponId === "knife" ? "stab" : "swing", e.weaponId === "knife" ? 0.34 : 0.42);
    else if (e.slot === "thrown") h.act("throw", 0.5);
    else h.kick(KICK[e.slot] ?? 0);
  }));
  g.on("weapon:reload", (d) => onWeaponEvent(d, (h, e) => {
    if (!h) return;
    if (e.state === "start") { h.setReload(true); reloadLeft.set(h, (e.duration || 2) + 0.3); }
    else { h.setReload(false); reloadLeft.delete(h); syncWeapon(e.characterId); }
  }));
  syncWeapon(undefined); // arme déjà en main au démarrage
}

// Après tous les update : le joueur est déjà à sa position interpolée (même source que la caméra).
export function lateUpdate(dt) {
  if (!game) return;
  for (const [h, att] of attached) {
    if (!syncAttached(h, att)) { attached.delete(h); h.setLean(0); } // véhicule retiré : on détache
  }
  if (playerChar) { // changement de personnage actif (Cleo / Mona) : autre tenue
    const id = activeCharacterId();
    if (id !== playerOutfitId) { playerOutfitId = id; playerChar.setColors(outfitFor(id)); }
  }
  const riding = playerChar && attached.has(playerChar);
  if (playerChar && game.player && game.player.target) {
    const t = game.player.target;
    if (!riding) {
      playerChar.place(t.position.x, t.position.y, t.position.z, t.heading);
      playerChar.setSpeed(t.speed || 0);
    }
    // Mort : allongé jusqu'à la réapparition (status repasse à "alive"). Arrêté : reste visible, debout.
    const dead = game.player.status === "dead";
    if (dead || !riding) playerChar.setState(dead ? "dead" : playerState);
    if (dead) playerChar.setSpeed(0);
    playerChar.setVisible(riding ? !dead : playerVisible);
    playerChar.update(dt);
  }
  if (skinById.size && game.pedestrians && game.pedestrians.get) {
    for (const [id, an] of skinById) {
      const ped = game.pedestrians.get(id);
      if (!ped || !an.root.visible) continue;
      an.update(ped, dt);
    }
  }
  for (const [h, left] of reloadLeft) { // filet de sécurité : fin de rechargement manquée
    if (left - dt <= 0) { h.setReload(false); reloadLeft.delete(h); } else reloadLeft.set(h, left - dt);
  }
  for (const h of handles) h.update(dt);
}

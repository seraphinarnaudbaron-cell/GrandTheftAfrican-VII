// Modèle du HUD (Kira) : logique pure, sans DOM, testable sous Node.
// Entrée : l'état de game.player (health, armor, stamina, status) et les événements player:*.
// Sortie : `view`, un objet de valeurs 0..1 prêt à afficher (voir hud.js).
// Sources de l'API : claude/cleo.md (« API game.player », « Événements émis »).

import { createMissionModel, MISSION_CONFIG } from "./mission-model.js";
import { createDialogueModel, DIALOGUE_CONFIG } from "./dialogue-model.js";

export const CONFIG = {
  // Maxima : repli si game.player n'expose pas maxHealth / maxArmor / maxStamina.
  // Valeurs de src/player/config.js (vitals.maxHealth/maxArmor, stamina.max).
  maxHealth: 100,
  maxArmor: 100,
  maxStamina: 100,
  lowHealth: 0.25,        // en dessous : la barre de santé pulse
  flashDuration: 0.35,    // s : éclair rouge après un coup
  staminaHold: 1.5,       // s : la barre d'endurance reste visible après un changement
  staminaFade: 0.4,       // s : durée de disparition
  overlayFadeIn: 0.9,     // s : apparition de l'écran WASTED / BUSTED
  overlayFadeOut: 0.6,    // s : disparition à la réapparition
  moneyDeltaHold: 2.0,    // s : le gain / la dépense reste affiché après un changement de solde
  moneyDeltaFade: 0.5,    // s : durée de disparition
  wantedMax: 5,           // nombre d'emplacements d'étoiles (Jules : 0 à 5)
  blinkSearching: [0.9, 0.3], // s : période de clignotement en recherche (étoiles qui se vident : plus vite quand la recherche se termine)
  blinkLost: 0.25,        // s : période pendant « recherche perdue »
  weekdays: ["LUN", "MAR", "MER", "JEU", "VEN", "SAM", "DIM"], // game.environment.weekday : 0 = lundi (Opale)
  labels: { wasted: "WASTED", busted: "BUSTED", reloading: "RELOADING" },
};

const clamp01 = (v) => (v > 1 ? 1 : v > 0 ? v : 0);
const num = (v, fallback) => (typeof v === "number" && isFinite(v) ? v : fallback);

/** "assault-rifle" → "ASSAULT RIFLE" (repli quand la fiche d'arme n'a pas de nom). */
export const weaponLabel = (id) => String(id || "").replace(/[-_]+/g, " ").trim().toUpperCase();
/** 12345 → "$12,345" (entiers de dollars, jamais négatifs : voir claude/quentin.md). */
/** 13.25 → "13:15" ; heures hors [0, 24[ ramenées dans la journée, valeur invalide → null. */
export function formatClock(hours) {
  if (typeof hours !== "number" || !isFinite(hours)) return null;
  const h = ((hours % 24) + 24) % 24;
  const whole = Math.floor(h);
  const min = Math.min(59, Math.floor((h - whole) * 60));
  return String(whole).padStart(2, "0") + ":" + String(min).padStart(2, "0");
}
export const formatMoney = (n) => "$" + Math.max(0, Math.round(num(n, 0))).toLocaleString("en-US");

/**
 * deps (facultatif) :
 *  - activeCharacter() → id du personnage actif (game.state.get("activeCharacter")) : filtre les événements `characterId`.
 *  - currentWeapon(characterId) → `getCurrent()` d'Iris (game.combat) : source de vérité de l'arme en main.
 */
export function createHudModel(config = CONFIG, deps = {}) {
  const view = {
    health: 1, armor: 0, stamina: 1,
    armorVisible: false,
    staminaAlpha: 0,
    lowHealth: false,
    flash: 0,
    overlay: null, // null | { kind: "wasted" | "busted", text, opacity }
    money: null,         // texte "$1,234" ou null tant qu'aucun solde n'est connu
    moneyDelta: null,    // null | { text: "+$500", sign: 1 | -1, alpha }
    weapon: null,        // null | { name, mag, reserve, melee, reloading }
    reloadLabel: config.labels.reloading,
    mission: null,
    clock: null,         // null | "LUN 08:05" : heure de jeu (Opale)
    wanted: null,        // null | { stars, max, phase, lit } : étoiles de recherche (Jules)
    dialogue: null,
    breath: null,        // null | { value 0..1, alpha } : jauge d'apnée (sous l'eau)
  };
  let player = null;
  let staminaTimer = 0;
  let lastStamina = null;
  let overlayKind = null;   // type d'écran voulu
  let overlayOpacity = 0;
  const mission = createMissionModel(config.mission || MISSION_CONFIG, { paused: deps.paused });
  const dialogue = createDialogueModel(config.dialogue || DIALOGUE_CONFIG, { paused: deps.paused });
  let breathTimer = 0;
  let hourEvent = null;  // dernière heure reçue par time:update (repli si game.state n'a pas "hour")
  let stars = 0, phase = "idle", searchProgress = 1, blinkClock = 0;
  let balance = null;
  let deltaTimer = 0;
  let deltaAmount = 0;
  let weapon = null;    // { weaponId, name, mag, reserve, reloading }

  // Un événement avec `characterId` ne concerne le HUD que s'il vise le personnage actif (inconnu : on accepte).
  function mine(d) {
    const active = deps.activeCharacter && deps.activeCharacter();
    return !d || d.characterId == null || active == null || d.characterId === active;
  }

  function onMoney(d) {
    if (!d || !mine(d) || typeof d.balance !== "number") return;
    balance = d.balance;
    if (typeof d.delta === "number" && d.delta !== 0) { deltaAmount = d.delta; deltaTimer = config.moneyDeltaHold + config.moneyDeltaFade; }
  }

  function syncWeapon(d, kind) {
    const cur = deps.currentWeapon && deps.currentWeapon(d && d.characterId);
    if (cur && cur.weaponId) {
      weapon = { weaponId: cur.weaponId, name: cur.name || weaponLabel(cur.weaponId), mag: cur.mag, reserve: cur.reserve, reloading: !!cur.reloading };
    } else if (d && d.weaponId && !(kind === "weapon:give" && weapon)) { // sans getCurrent : une arme donnée en plus n'est pas l'arme en main
      const same = weapon && weapon.weaponId === d.weaponId;
      weapon = { weaponId: d.weaponId, name: weaponLabel(d.weaponId), mag: same ? weapon.mag : null, reserve: same ? weapon.reserve : null, reloading: same ? weapon.reloading : false };
    }
  }

  /** weapon:switch / weapon:give / weapon:ammo (le dernier suffit à rafraîchir tout l'affichage). */
  function onWeapon(d, kind) {
    if (!d || !mine(d)) return;
    syncWeapon(d, kind);
    if (weapon && d.weaponId === weapon.weaponId && "mag" in d) { weapon.mag = d.mag; weapon.reserve = d.reserve; }
  }
  // Étoiles de recherche : événements de Jules, et lecture directe de game.police (deps.police) quand elle existe.
  function onWantedChange(d) { if (d && typeof d.stars === "number") { stars = Math.max(0, Math.min(config.wantedMax, Math.round(d.stars))); if (typeof d.phase === "string") phase = d.phase; if (stars === 0) phase = "idle"; } }
  function onWantedPhase(d) { if (d && typeof d.phase === "string") phase = d.phase; if (d && typeof d.stars === "number") stars = Math.max(0, Math.min(config.wantedMax, Math.round(d.stars))); }
  function onWantedLost(d) { phase = "lost"; if (d && typeof d.stars === "number") stars = Math.max(0, Math.min(config.wantedMax, Math.round(d.stars))); }
  function onWantedCleared() { stars = 0; phase = "idle"; searchProgress = 1; }

  function onTime(d) { if (d && typeof d.hours === "number") hourEvent = d.hours; }

  function onWeaponGone(d) { if (d && mine(d)) weapon = null; }
  function onReload(d) { if (d && mine(d) && weapon) weapon.reloading = d.state === "start"; }

  function setPlayer(p) { player = p || null; }

  function readMax(name, fallback) {
    const m = player && player[name];
    return typeof m === "number" && m > 0 ? m : fallback;
  }

  function onDamaged(d) {
    if (d && d.amount > 0) view.flash = 1;
  }
  function onDeath() { overlayKind = "wasted"; }
  function onBusted() { overlayKind = "busted"; }
  function onRespawn() { overlayKind = null; }

  /** À appeler à chaque frame avec le dt RÉEL (le HUD n'est pas pausable). */
  function tick(dt) {
    dt = num(dt, 0);
    if (player) {
      const maxH = readMax("maxHealth", config.maxHealth);
      const maxA = readMax("maxArmor", config.maxArmor);
      const maxS = readMax("maxStamina", config.maxStamina);
      view.health = clamp01(num(player.health, maxH) / maxH);
      view.armor = clamp01(num(player.armor, 0) / maxA);
      view.armorVisible = view.armor > 0;
      view.stamina = clamp01(num(player.stamina, maxS) / maxS);
      // Jauge d'apnée (Cleo : breath / maxBreath en secondes, underwater) : visible sous l'eau ou tant qu'elle se recharge.
      const maxB = readMax("maxBreath", 0);
      if (maxB > 0 && typeof player.breath === "number") {
        const frac = clamp01(player.breath / maxB);
        if (player.underwater || frac < 0.999) breathTimer = 1.5;
        else breathTimer = Math.max(0, breathTimer - dt);
        view.breath = breathTimer > 0 ? { value: frac, alpha: clamp01(breathTimer / 0.4), low: frac <= 0.25 } : null;
      } else view.breath = null;
      view.lowHealth = view.health > 0 && view.health <= config.lowHealth && player.status === "alive";

      // Rattrapage si un événement a été manqué (chargement d'une sauvegarde, module démarré tard).
      if (player.status === "dead" && !overlayKind) overlayKind = "wasted";
      else if (player.status === "arrested" && !overlayKind) overlayKind = "busted";
      else if (player.status === "alive" && overlayKind) overlayKind = null;
    }

    // Endurance : visible tant qu'elle bouge ou n'est pas pleine, puis s'efface.
    if (lastStamina === null || Math.abs(view.stamina - lastStamina) > 1e-4 || view.stamina < 0.999) {
      staminaTimer = config.staminaHold + config.staminaFade;
    } else {
      staminaTimer = Math.max(0, staminaTimer - dt);
    }
    lastStamina = view.stamina;
    view.staminaAlpha = clamp01(staminaTimer / config.staminaFade);

    view.flash = Math.max(0, view.flash - dt / config.flashDuration);

    view.mission = mission.tick(dt);
    {
      const h = deps.hour ? deps.hour() : null;
      const text = formatClock(typeof h === "number" && isFinite(h) ? h : hourEvent);
      const wd = deps.weekday ? deps.weekday() : null;
      const day = Number.isInteger(wd) && wd >= 0 && wd < 7 ? config.weekdays[wd] + " " : "";
      view.clock = text === null ? null : day + text;
    }
    const pol = deps.police && deps.police();
    if (pol && typeof pol.stars === "number") {
      stars = Math.max(0, Math.min(config.wantedMax, Math.round(pol.stars)));
      phase = typeof pol.phase === "string" ? pol.phase : phase;
      searchProgress = typeof pol.searchProgress === "number" ? clamp01(pol.searchProgress) : 1;
    }
    blinkClock += dt;
    if (stars > 0 || phase === "lost") {
      let period = 0;
      if (phase === "searching") period = config.blinkSearching[1] + (config.blinkSearching[0] - config.blinkSearching[1]) * searchProgress;
      else if (phase === "lost") period = config.blinkLost;
      view.wanted = { stars, max: config.wantedMax, phase, lit: period === 0 || (blinkClock % period) < period / 2 };
    } else view.wanted = null;
    view.dialogue = dialogue.tick(dt);
    view.money = balance === null ? null : formatMoney(balance);
    deltaTimer = Math.max(0, deltaTimer - dt);
    view.moneyDelta = deltaTimer > 0
      ? { text: (deltaAmount > 0 ? "+" : "-") + formatMoney(Math.abs(deltaAmount)), sign: deltaAmount > 0 ? 1 : -1, alpha: clamp01(deltaTimer / config.moneyDeltaFade) }
      : null;
    view.weapon = weapon ? { name: weapon.name, mag: weapon.mag, reserve: weapon.reserve, melee: !(typeof weapon.mag === "number" && isFinite(weapon.mag)), reloading: weapon.reloading } : null;

    // Écran de fin : fondu entrant vers l'opacité 1, sortant vers 0.
    if (overlayKind) {
      overlayOpacity = clamp01(overlayOpacity + dt / config.overlayFadeIn);
    } else {
      overlayOpacity = clamp01(overlayOpacity - dt / config.overlayFadeOut);
    }
    if (overlayOpacity > 0) {
      const kind = overlayKind || (view.overlay && view.overlay.kind) || "wasted";
      view.overlay = { kind, text: config.labels[kind], opacity: overlayOpacity };
    } else {
      view.overlay = null;
    }
    return view;
  }

  return { view, setPlayer, onDamaged, onDeath, onBusted, onRespawn, onMoney, onWeapon, onWeaponGone, onReload, onTime, onWantedChange, onWantedPhase, onWantedLost, onWantedCleared, mission, dialogue, tick };
}

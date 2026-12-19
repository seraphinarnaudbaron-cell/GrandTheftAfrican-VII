// Logique du menu (Rosa), sans DOM : pause, sauvegarde / chargement, réglages.
// N'utilise que les API documentées des autres modules (claude/ada.md, cleo.md, boris.md).

// Toutes les actions de Cleo qui ont une touche (clavier ou souris). Les croix directionnelles et « sirenPad »
// n'existent qu'à la manette : on ne les propose pas ici.
const KEY_ACTIONS = [
  "forward", "back", "left", "right", "sprint", "crouch", "jump", "interact", "aim", "fire", "reload", "wheel",
  "characterWheel", "characterNext", "special", "cover",
  "handbrake", "horn", "lights", "siren", "radioNext", "radioPrev", "radioOff",
];
// Contexte d'utilisation : une même touche peut servir à pied ET en voiture (ex. Espace = saut / frein à main,
// R = recharger / radio suivante). Deux actions du même contexte, ou une action valable partout, restent en conflit.
const ON_FOOT = new Set(["jump", "reload", "aim", "fire", "crouch", "sprint", "cover"]);
const IN_CAR = new Set(["handbrake", "horn", "lights", "siren", "radioNext", "radioPrev", "radioOff"]);
const compatible = (a, b) => (ON_FOOT.has(a) && IN_CAR.has(b)) || (IN_CAR.has(a) && ON_FOOT.has(b));
import { AUTO_SLOT, PIXEL_RATIOS, SENSITIVITIES } from "./storage.js";

const BUSES = ["master", "sfx", "ambience", "radio"]; // bus de Leo (claude/leo.md)
const isKeyboard = (code) => !/^(Mouse|Pad)/.test(code);
// Touches réservées au menu : on ne peut pas les attribuer à une action.
const RESERVED = new Set(["Escape", "KeyP"]);

export function createController(game, storage) {
  let open = false;
  let ownsPause = false;   // c'est nous qui avons mis le jeu en pause
  let ownsLock = false;    // c'est nous qui avons verrouillé les entrées
  let previousMode = null;
  let settings = storage.readSettings();
  let defaults = null;     // touches d'origine du joueur, lues avant d'appliquer les nôtres
  let postApplied = null;
  let ratioApplied = null;
  let baseSensitivity = null;   // sensibilité d'origine de la caméra
  let volumesApplied = false;
  let autosavePending = false;

  const player = () => game.player;

  function openMenu() {
    if (open) return false;
    open = true;
    previousMode = game.state.get("mode");
    ownsPause = !game.paused;
    if (ownsPause) game.pause();
    const p = player();
    ownsLock = !!p && !p.input?.locked;
    if (ownsLock) p.setInputLocked(true);
    game.state.set("mode", "menu");
    game.emit("menu:open", {});
    return true;
  }

  function closeMenu() {
    if (!open) return false;
    open = false;
    if (ownsLock) player()?.setInputLocked(false);
    if (ownsPause) game.resume();
    game.state.set("mode", previousMode && previousMode !== "boot" && previousMode !== "menu" ? previousMode : "playing");
    ownsPause = ownsLock = false;
    game.emit("menu:close", {});
    return true;
  }

  /** Raison qui interdit de sauvegarder ou charger maintenant, ou null. */
  function blockedReason() {
    if (game.state.get("inVehicle") || player()?.inVehicle) return "Descends du véhicule d'abord.";
    const status = player()?.status;
    if (status && status !== "alive") return "Impossible pendant la mort ou l'arrestation.";
    const mode = open ? previousMode : game.state.get("mode");
    if (mode === "cutscene") return "Impossible pendant une cinématique.";
    return null;
  }

  function save(slot) {
    const reason = blockedReason();
    if (reason) return { ok: false, error: reason };
    try {
      const data = game.save();
      // L'état transitoire ne se recharge pas : on est forcément à pied et en jeu après un chargement.
      delete data.state.mode;
      delete data.state.inVehicle;
      storage.writeSlot(slot, data);
      game.emit("menu:saved", { slot });
      return { ok: true };
    } catch (err) {
      console.error("[menu] sauvegarde impossible", err);
      return { ok: false, error: "La sauvegarde a échoué (stockage plein ou bloqué ?)." };
    }
  }

  /** Demande une sauvegarde automatique ; elle attend que sauvegarder soit permis. */
  function requestAutosave() { autosavePending = true; }

  /** À appeler à chaque image. Vrai quand la sauvegarde automatique vient d'être écrite. */
  function runAutosave() {
    if (!autosavePending || blockedReason()) return false;
    autosavePending = false;   // un seul essai : un stockage plein ne doit pas boucler
    return save(AUTO_SLOT).ok;
  }

  function load(slot) {
    const reason = blockedReason();
    if (reason) return { ok: false, error: reason };
    const entry = storage.readSlot(slot);
    if (entry.empty) return { ok: false, error: "Emplacement vide." };
    if (entry.corrupted) return { ok: false, error: "Sauvegarde illisible." };
    try {
      // Le volume est un réglage du joueur, pas un état de la partie : on le garde.
      const audio = game.audio;
      const volumes = audioVolumes();
      const muted = audio?.muted;
      game.load(entry.data);
      for (const { bus, value } of volumes) audio.setVolume(bus, value);
      if (typeof muted === "boolean") audio.setMuted?.(muted);
      autosavePending = false;   // la partie qui l'avait demandée vient d'être remplacée
      game.emit("menu:loaded", { slot });
      return { ok: true };
    } catch (err) {
      console.error("[menu] chargement impossible", err);
      return { ok: false, error: "Le chargement a échoué." };
    }
  }

  // ---- Réglages ----
  function bindings() { return player()?.input?.bindings ?? null; }

  function applyBindings() {
    const map = bindings();
    if (!map) return;
    if (!defaults) {
      defaults = Object.fromEntries(Object.entries(map).map(([a, c]) => [a, [...c]]));
      for (const [action, codes] of Object.entries(settings.bindings)) {
        if (action in map) player().rebind(action, codes);
      }
    }
  }

  /** Vrai si le HUD de Kira sait activer/couper les sous-titres. */
  const hasSubtitles = () => typeof game.ui?.setSubtitles === "function";

  /** On compare la valeur relue : le HUD peut ignorer l'appel tant que son modèle n'existe pas. */
  function applySubtitles() {
    if (hasSubtitles() && game.ui.subtitles !== settings.subtitles) game.ui.setSubtitles(settings.subtitles);
  }

  function applySensitivity() {
    const rig = game.render?.rig;
    if (!rig || !Number.isFinite(rig.sensitivity)) return;
    baseSensitivity ??= rig.sensitivity;
    rig.sensitivity = baseSensitivity * settings.sensitivity;
  }

  function cycleSensitivity() {
    settings.sensitivity = SENSITIVITIES[(SENSITIVITIES.indexOf(settings.sensitivity) + 1) % SENSITIVITIES.length];
    storage.writeSettings(settings);
    applySensitivity();
  }

  function applyGraphics() {
    const r = game.render;
    if (!r) return;
    // On ne touche au post-traitement que sur changement : Boris le coupe seul si le jeu rame.
    if (r.post && postApplied !== settings.postProcessing) {
      if (r.setPostProcessing) r.setPostProcessing(settings.postProcessing);
      else { r.post.enabled = settings.postProcessing; r.adaptive = settings.postProcessing; }
      postApplied = settings.postProcessing;
    }
    if (r.setShadows) r.setShadows(settings.shadows);
    else if (r.sky?.sun) r.sky.sun.castShadow = settings.shadows;
    // Résolution : seulement si le rendu l'expose, et seulement sur changement.
    if (r.setPixelRatioMax && ratioApplied !== settings.pixelRatioMax) {
      r.setPixelRatioMax(settings.pixelRatioMax);
      ratioApplied = settings.pixelRatioMax;
    }
  }

  /** [{ bus, value }] ; vide tant que le module audio n'est pas là. */
  function audioVolumes() {
    const a = game.audio;
    if (!a?.setVolume || !a.getVolume) return [];
    return BUSES.map((bus) => ({ bus, value: a.getVolume(bus) })).filter((v) => Number.isFinite(v.value));
  }

  function applyVolumes() {
    if (volumesApplied || !game.audio?.setVolume) return;
    for (const [bus, v] of Object.entries(settings.volumes)) game.audio.setVolume(bus, v);
    volumesApplied = true;
  }

  function setVolume(bus, value) {
    if (!BUSES.includes(bus) || !game.audio?.setVolume) return;
    applyVolumes();
    const v = Math.round(Math.min(1, Math.max(0, value)) * 10) / 10;
    game.audio.setVolume(bus, v);
    settings.volumes[bus] = v;
    storage.writeSettings(settings);
  }

  /** Vrai si le rendu sait changer la résolution. */
  const hasResolution = () => typeof game.render?.setPixelRatioMax === "function";

  /** Passe au plafond de résolution suivant (2 → 1,5 → 1 → 0,75 → 2). */
  function cyclePixelRatio() {
    if (!hasResolution()) return;
    settings.pixelRatioMax = PIXEL_RATIOS[(PIXEL_RATIOS.indexOf(settings.pixelRatioMax) + 1) % PIXEL_RATIOS.length];
    storage.writeSettings(settings);
    applyGraphics();
  }

  function setOption(name, value) {
    if (name !== "postProcessing" && name !== "shadows" && name !== "subtitles") return;
    settings[name] = !!value;
    storage.writeSettings(settings);
    applyGraphics();
    applySubtitles();
  }

  /** Remplace la touche clavier principale d'une action ; garde la manette et la souris. */
  function rebindKey(action, code) {
    const map = bindings();
    if (!map || !KEY_ACTIONS.includes(action) || !map[action]) return { ok: false, error: "Action inconnue." };
    if (RESERVED.has(code)) return { ok: false, error: "Cette touche est réservée au menu." };
    applyBindings();
    const clash = KEY_ACTIONS.find((a) => a !== action && map[a]?.includes(code) && !compatible(a, action));
    if (clash) return { ok: false, error: "Touche déjà utilisée.", clash };
    const codes = [code, ...map[action].filter((c) => !isKeyboard(c))];
    player().rebind(action, codes);
    settings.bindings[action] = codes;
    storage.writeSettings(settings);
    return { ok: true };
  }

  function resetBindings() {
    applyBindings();
    if (!defaults) return;
    for (const [action, codes] of Object.entries(defaults)) player().rebind(action, codes);
    settings.bindings = {};
    storage.writeSettings(settings);
  }

  return {
    openMenu, closeMenu, save, load, blockedReason, requestAutosave, runAutosave,
    autoSlot: () => storage.readSlot(AUTO_SLOT),
    get isOpen() { return open; },
    get persistent() { return storage.persistent; },
    slots: () => storage.list(),
    deleteSlot: (n) => storage.deleteSlot(n),
    get settings() { return settings; },
    setOption, hasSubtitles, cycleSensitivity, cyclePixelRatio, hasResolution, rebindKey, resetBindings, setVolume, audioVolumes,
    keyBindings() {
      const map = bindings();
      return map ? KEY_ACTIONS.filter((a) => map[a]).map((a) => ({ action: a, codes: map[a].filter((c) => !c.startsWith("Pad")) })) : [];
    },
    /** Applique les réglages dès que les modules concernés existent. À appeler à chaque image. */
    apply() { applyBindings(); applyGraphics(); applyVolumes(); applySensitivity(); applySubtitles(); },
  };
}

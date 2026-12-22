// Point d'entrée du module véhicules (Dante). Voir claude/dante.md pour l'API.
import { createVehicleManager } from "./manager.js";
import { registerVehicleCommands } from "./commands.js";
import { attachDebugView } from "./debug.js";

let manager = null;
let debugView = null;
let gameRef = null;
let fx = null;
let fxState = 0; // 0 pas encore, 1 chargement, 2 prêt, 3 indisponible ou coupé
let unregisterCommands = null, commandsBound = false;

// Commandes /spawn et /types : si le registre `game.commands` (Ada) n'existe pas encore, on réessaie à chaque image jusqu'à son apparition.
function bindCommands() {
  if (commandsBound || !gameRef?.commands?.register) return;
  commandsBound = true;
  unregisterCommands = registerVehicleCommands(gameRef);
}

/**
 * init(game, opts)
 * opts.rng : générateur aléatoire `() => nombre dans [0, 1[` (défaut Math.random) pour les tirages des dégâts (pneu éclaté,
 *            couleur de peinture) ; permet des tests de collision reproductibles (Issue #207).
 * Avec le vrai noyau, `game.register` ne transmet PAS ses options à init (vérifié) : on pose donc, avant `game.init()`,
 * `game.options = { vehicles: { rng } }` (même convention que `game.options.city` du module city). Sans rien : Math.random.
 */
export function init(game, opts = {}) {
  const wanted = opts.rng ?? game.options?.vehicles?.rng;
  if (wanted !== undefined && typeof wanted !== "function") console.warn("[vehicles] option rng ignorée : ce n'est pas une fonction");
  if (unregisterCommands) { unregisterCommands(); unregisterCommands = null; }
  commandsBound = false;
  gameRef = game; fx = null; fxState = game.options?.vehicles?.fx === false ? 3 : 0; // `game.options.vehicles.fx = false` coupe les effets visuels
  manager = createVehicleManager(game, typeof wanted === "function" ? { rng: wanted } : {});
  manager.bindEvents();
  game.vehicles = manager; // API : game.vehicles.spawn(...), .enter(...), etc.
  bindCommands();
  return manager;
}

export function fixedUpdate(dt) {
  if (manager) manager.fixedUpdate(dt);
}

/** Sauvegarde (Rosa) : véhicules persistants seulement ; voir manager.js. */
export function serialize() {
  return manager ? manager.serialize() : { version: 1, vehicles: [] };
}
export function deserialize(data) {
  if (manager) manager.deserialize(data);
}

export function update(dt) {
  if (debugView) debugView.sync();
  if (!commandsBound) bindCommands();
  if (fx) fx.update(dt);
  else if (fxState === 0 && gameRef) {
    // Effets visuels (fumée de pneus, traces, feu) : chargés à la première image où le rendu existe. Sans rendu, rien n'est importé.
    const mod = gameRef.get?.("render"), obj = gameRef.render; // module (addToScene) + objet d'état (scene, camera)
    if (obj?.scene && (mod?.addToScene || obj.addToScene)) {
      fxState = 1;
      const g = gameRef;
      import("./fx.js").then((m) => {
        if (gameRef !== g) return; // le jeu a été réinitialisé entre-temps
        fx = m.createVehicleFx(g, { rng: g.options?.vehicles?.rng });
        fxState = fx ? 2 : 3;
        if (fx && manager) manager.fx = fx;
      }).catch((e) => { fxState = 3; console.warn("[vehicles] effets visuels indisponibles :", e && e.message); });
    }
  }
}

/** Affiche les véhicules en boîtes (provisoire, tant que Paco n'a pas livré les modèles). */
export function enableDebugView(game, THREE) {
  if (!debugView) debugView = attachDebugView(game, THREE);
  return debugView;
}

export { VEHICLES } from "./data/vehicles.js";
export { createVehicleManager } from "./manager.js";

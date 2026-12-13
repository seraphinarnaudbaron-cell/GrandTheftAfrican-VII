// Point d'entrée du module véhicules (Dante). Voir claude/dante.md pour l'API.
import { createVehicleManager } from "./manager.js";
import { attachDebugView } from "./debug.js";

let manager = null;
let debugView = null;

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
  manager = createVehicleManager(game, typeof wanted === "function" ? { rng: wanted } : {});
  manager.bindEvents();
  game.vehicles = manager; // API : game.vehicles.spawn(...), .enter(...), etc.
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

export function update() {
  if (debugView) debugView.sync();
}

/** Affiche les véhicules en boîtes (provisoire, tant que Paco n'a pas livré les modèles). */
export function enableDebugView(game, THREE) {
  if (!debugView) debugView = attachDebugView(game, THREE);
  return debugView;
}

export { VEHICLES } from "./data/vehicles.js";
export { createVehicleManager } from "./manager.js";

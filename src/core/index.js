// Noyau du moteur (Ada). Point d'entrée de src/core/.
//
// Utilisation (côté chef, dans src/main.js) :
//   import { createGame } from "./core/index.js";
//   const game = createGame();
//   game.register("render", render, { deps: ["core"], pausable: false });
//   game.start();
//
// Les autres modules reçoivent `game` dans leur init(game) et s'en servent pour
// écouter/émettre des événements (game.on / game.emit), lire game.clock, game.state, game.budget.

export { Game, createGame } from "./game.js";
export { EventBus } from "./events.js";
export { Clock } from "./clock.js";
export { ModuleRegistry } from "./registry.js";
export { SimBudget } from "./budget.js";
export { Profiler } from "./profiler.js";
export { createState } from "./state.js";
export { watchVisibility } from "./visibility.js";
export { CommandRegistry, tokenize } from "./commands.js";

/** Convention des modules : init(game). Pour le noyau, expose `game` en console (window.__game) pour le debug. */
export function init(game) {
  if (typeof window !== "undefined") window.__game = game;
}

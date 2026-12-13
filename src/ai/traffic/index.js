// Point d'entrée du module trafic (Gaia). Voir claude/gaia.md pour l'API.
//   import * as traffic from "./ai/traffic/index.js";
//   game.register("traffic", traffic, { deps: ["vehicles", "terrain"] });   // init(game) pose game.traffic
import { createTraffic } from "./traffic.js";

// Limite : le noyau appelle update/fixedUpdate sans dire de quel jeu il s'agit ; ce module ne pilote donc que le dernier jeu
// initialisé (sans importance pour la vraie partie, qui n'en a qu'un ; dans les tests, faire tourner un jeu à la fois).
let traffic = null;

export function init(game) {
  traffic = createTraffic(game, game.options?.traffic);
  traffic.bind();
  game.traffic = traffic;
  return traffic;
}
export function fixedUpdate(dt) { if (traffic) traffic.fixedUpdate(dt); }
export function update(dt) { if (traffic) traffic.update(dt); }
export function dispose() { if (traffic) { traffic.dispose(); traffic = null; } }

export { createTraffic, hourFactor, weekendHourFactor } from "./traffic.js";
export { createNetwork } from "./network.js";
export { createSignals } from "./signals.js";

// Point d'entrée du module armes et combat (Iris). Voir claude/iris.md pour l'API.
import { createCombat } from "./manager.js";

let combat = null;

export function init(game) {
  combat = createCombat(game, game.options?.combat || {});
  combat.bindEvents();
  game.combat = combat;           // API : game.combat.give(...), .fire(), .explode(...), etc.
  return combat;
}

export function fixedUpdate(dt) { if (combat) combat.fixedUpdate(dt); }

export function serialize() { return combat ? combat.serialize() : {}; }
export function deserialize(data) { if (combat) combat.deserialize(data); }
export function dispose() { if (combat) combat.dispose(); combat = null; }

export { WEAPONS, SLOTS, HEADSHOT } from "./data/weapons.js";
export { createCombat } from "./manager.js";

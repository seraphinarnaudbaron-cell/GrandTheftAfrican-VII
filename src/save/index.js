// Module « savegame » (Alba). Branche la migration sur le noyau (Game.setSaveMigrator, Issue #489).
// Nom « savegame » : `game.save` est déjà la méthode de sauvegarde du noyau.
import { toV1, toV2, validate, CURRENT } from "./format.js";

export function init(game) {
  const migrations = {};
  game.setSaveMigrator?.((save) => toV1(save, migrations));
  game.savegame = {
    CURRENT, toV1: (s) => toV1(s, migrations), toV2, validate,
    /** Un module déclare comment passer ses données de la version `from` à `from + 1`. */
    addMigration(name, from, fn) { (migrations[name] ??= {})[from] = fn; },
  };
}

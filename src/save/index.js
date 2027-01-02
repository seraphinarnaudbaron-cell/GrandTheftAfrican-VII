// Module « savegame » (Alba). Branche la migration sur le noyau (Game.setSaveMigrator, Issue #489).
// Nom « savegame » : `game.save` est déjà la méthode de sauvegarde du noyau.
import { toV1, toV2, validate, CURRENT } from "./format.js";
import { check } from "./check.js";

const originals = new WeakMap();   // game -> `load` du noyau, avant la surcouche

/** Rend `game.load` au noyau. Le noyau n'appelle pas `dispose` aujourd'hui : `init` l'appelle aussi pour ne pas empiler. */
export function dispose(game) {
  if (!originals.has(game)) return;
  game.load = originals.get(game);
  originals.delete(game);
}

export function init(game) {
  dispose(game);
  const migrations = {};
  game.setSaveMigrator?.((save) => toV1(save, migrations));
  // Le noyau n'appelle le migrateur que hors v1 : on entoure `load` pour contrôler aussi les v1.
  // Une erreur est levée avant toute modification de la partie ; le menu affiche alors un échec de chargement.
  const original = game.load;
  originals.set(game, original);
  const load = original.bind(game);
  game.load = (data) => load(check(data && data.version !== 1 ? toV1(data, migrations) : data));
  game.savegame = {
    CURRENT, toV1: (s) => toV1(s, migrations), toV2, validate,
    /** Un module déclare comment passer ses données de la version `from` à `from + 1`. */
    addMigration(name, from, fn) { (migrations[name] ??= {})[from] = fn; },
  };
}

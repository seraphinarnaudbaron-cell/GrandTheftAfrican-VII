// Fabrique de rigs pour le crochet `rigFactory` de Paco (claude/paco.md, réponse à #124) :
//   game.options.characters.rigFactory = smoothRigFactory();            // ou createCharacter(THREE, { rigFactory })
// Contrat : (THREE, opts) => { root, joints, setPose, meshes [, hipHeight] }. Retirer la ligne = retour aux boîtes.
//
// L'apparence vient de, dans l'ordre : opts.spec, opts.seed, opts.id. Sans aucun des trois, un compteur propre à la fabrique
// donne la graine (`seed-0`, `seed-1`, …) : déterministe pour un même ordre de création. Les `opts.colors` de Paco sont
// IGNORÉS (la tenue vient de la graine et de la palette d'Urus) ; pour des protagonistes, passer `opts.spec`.
import { makeSpec } from "./spec.js";
import { buildSmoothRig } from "./rig.js";

/** @param {{ palette?:object, prefix?:string }} [defaults] */
export function smoothRigFactory(defaults = {}) {
  let n = 0;
  const prefix = defaults.prefix ?? "seed";
  return (THREE, opts = {}) => {
    const seed = opts.seed ?? opts.id ?? `${prefix}-${n++}`;
    const spec = opts.spec || makeSpec(seed, defaults.palette ? { palette: defaults.palette } : {});
    return buildSmoothRig(THREE, spec, opts);
  };
}

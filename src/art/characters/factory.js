// Fabrique de rigs pour le crochet `rigFactory` de Paco (claude/paco.md, réponse à #124) :
//   game.options.characters.rigFactory = smoothRigFactory();            // ou createCharacter(THREE, { rigFactory })
// Contrat : (THREE, opts) => { root, joints, setPose, meshes [, hipHeight] }. Retirer la ligne = retour aux boîtes.
//
// L'apparence vient de, dans l'ordre : opts.spec, opts.seed, opts.id. Sans aucun des trois, un compteur propre à la fabrique
// donne la graine (`seed-0`, `seed-1`, …) : déterministe pour un même ordre de création.
// `opts.colors` de Paco : un habillage COMPLET (skin, shirt, pants, shoes, hair : c'est l'identité d'un protagoniste, ex. `CONFIG.outfits`)
// est respecté ; des couleurs PARTIELLES (ex. la seule chemise tirée pour un passant) sont IGNORÉES, la tenue vient alors de
// la graine et de la palette d'Urus. Pour des protagonistes entiers (silhouette, coiffure), passer `opts.spec`.
import { makeSpec } from "./spec.js";
import { buildSmoothRig } from "./rig.js";

const OUTFIT_KEYS = ["skin", "shirt", "pants", "shoes", "hair"];
/** Un habillage complet = les cinq clés de `CONFIG.outfits` (nombres hex). */
export function isFullOutfit(colors) {
  return !!colors && OUTFIT_KEYS.every((k) => Number.isFinite(colors[k]));
}
/** Copie du spec avec l'habillage imposé (la graine garde silhouette, coiffure et chapeau ; la couleur du chapeau reste celle du spec). */
export function withOutfit(spec, colors) {
  const c = { ...spec.colors };
  for (const k of OUTFIT_KEYS) c[k] = colors[k];
  return { ...spec, colors: c, hair: { ...spec.hair, color: colors.hair } };
}

/** @param {{ palette?:object, prefix?:string }} [defaults] */
export function smoothRigFactory(defaults = {}) {
  let n = 0;
  const prefix = defaults.prefix ?? "seed";
  return (THREE, opts = {}) => {
    const seed = opts.seed ?? opts.id ?? `${prefix}-${n++}`;
    let spec = opts.spec || makeSpec(seed, defaults.palette ? { palette: defaults.palette } : {});
    if (!opts.spec && isFullOutfit(opts.colors)) spec = withOutfit(spec, opts.colors);
    return buildSmoothRig(THREE, spec, opts);
  };
}

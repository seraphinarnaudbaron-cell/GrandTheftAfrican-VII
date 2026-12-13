// Bibliothèque de personnages lisses et variés (D5, Victor). Pure : aucune dépendance au jeu, THREE passé en paramètre.
//
//   import { makeSpec, makeCrowd, buildSmoothRig } from "../art/characters/index.js";
//   const spec = makeSpec(seed);                          // données déterministes (aucun Three.js)
//   const rig  = buildSmoothRig(THREE, spec, { detail }); // { root, joints, setPose, meshes } : contrat de createRig (Paco)
//
// Voir claude/victor.md (« Infos pour les autres ») pour le contrat d'intégration.

export { createRng, hashSeed } from "./prng.js";
export { makeSpec, makeCrowd, silhouetteKey, contrastRatio, luminance, ARCHETYPES, HAIR_STYLES, HATS, TOPS, BOTTOMS,
  DEFAULT_PALETTE, MIN_TOP_BOTTOM_CONTRAST, MIN_TOP_GROUND_CONTRAST, GROUNDS_DEFAULT, fitContrast, fitBy, fitImageContrast, imageContrast, worstImageContrast, MIN_TOP_IMAGE_CONTRAST, LIGHTING_SAMPLES } from "./spec.js";
export { ZONE_IDS, ZONE_PROFILES, zoneProfile, weightedPick } from "./zones.js";
export { buildSmoothRig, disposeSmoothRig, REF_HEIGHT } from "./rig.js";
export { smoothRigFactory } from "./factory.js";
export { HELD_KINDS, HELD_BY_STATE, MOUNTS, heldPropGeometry, syncHeldProps, clearHeldProps, disposeHeldProps } from "./props.js";
export { BODY, mergeGeometries, clearGeometryCache, geometryCacheSize } from "./geometry.js";

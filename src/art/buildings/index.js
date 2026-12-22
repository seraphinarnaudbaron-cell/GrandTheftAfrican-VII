// Kit de façades de Walter (D5) : bibliothèque pure, intégrée par Fidel (`src/world/city/`) s'il le décide.
export { FLOOR_HEIGHT, STYLE_IDS, STYLES, KINDS, styleOfDistrict, styleOfKind } from "./styles.js";
export { generateBuilding, generateStreet, decorateBuilding, signature } from "./generate.js";
export { decorateFacade, SIDE_IDS, MAX_PROTRUSION } from "./facade.js";
export { buildBuildingsMesh, countTriangles } from "./build.js";
export { mulberry32, hashSeed } from "./rng.js";
export { PALETTE_SOURCE, WEAR_ACTIVE, DETAILS_ACTIVE } from "./palette.js";
export { buildFarMesh, averageFacadeColor, glassFraction, measureCost } from "./far.js";
export { litWindowsOf, farLitWindowsOf, buildNightWindowsInstanced, farNightWindows } from "./nightlayer.js";
export { farWindowTexture } from "./far.js";
export { makeDitherFade, lodFade, bayer4, showsDetailed } from "./lodfade.js";
export { recolorBuildings, tintStats, footprintGap } from "./tint.js";
export { WALL_PATTERNS, PATTERN_IDS, wallPatternPixels, wallPatternTextures, glassShare, assignWallPatterns, applyWallPatterns } from "./patterns.js";
export { FACADE_VARIANTS, FIDEL_PATTERNS, pickFacade, pickFacades } from "./facades.js";
export { groundDetailPixels, groundDetailTexture, applyGroundDetail, GROUND_KINDS, DETAIL_SIZE, GROUND_DRY, GROUND_SAND, RIPPLE, classifyGround } from "./ground-detail.js";
export { createNearDetails, dressBuilding, windowRects3D, LAYOUTS as NEAR_LAYOUTS, OCCUPIED as NEAR_OCCUPIED, MAX_FLOORS as NEAR_MAX_FLOORS } from "./near.js";
export { createFootprintGroup, buildFootprintArrays, describeFootprint, isGableCandidate, orientedRect, GABLE as FOOTPRINT_GABLE } from "./footprint.js";
export { createTowerDetails, dressTower, dressTowers, towerBoxes, towerHeight, isTower, TOWER_STYLES, CROWNS as TOWER_CROWNS, MIN_FLOORS as TOWER_MIN_FLOORS } from "./towers.js";
export { facadeSpec, facadeArrays, createFacadeMaterial, disposeFacadeArrays, FACADE_METERS, FACADE_ROWS, FACADE_NO_PATTERN } from "./vercors-facade.js";

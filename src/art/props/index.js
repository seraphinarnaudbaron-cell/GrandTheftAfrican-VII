// Props de D5 (Xavier) : bibliothèque pure, aucune dépendance au jeu. Géométries fusionnées à couleurs par sommet
// (position, normal, color ; non indexées ; origine au sol, mètres) pour les `InstancedMesh` de Fidel (`src/world/city/mesh.js`).
//   buildProp(kind, seed) -> { geometry, triangles, ... } | null
//   PROP_KINDS : 'palm' (palmier stylisé), 'bus_shelter' (abribus à panneau publicitaire de marque fictive),
//                'tree_broadleaf' / 'tree_conifer' (arbres de campagne ; ou directement `buildTree(seed, 'broadleaf' | 'conifer')`),
//                'rock' (teinte tirée de la graine) et 'rock_granite' / 'rock_sandstone' / 'rock_basalt' / 'rock_limestone' (teinte imposée ; le calcaire n'est jamais tiré par `rock`) : rocher low-poly de 1 à 3 pierres,
//                20 à 60 triangles ; ou `buildRock(seed, kind?)`. 'bush' (teinte tirée de la graine) et 'bush_green' / 'bush_olive' / 'bush_dry' (teinte imposée) : buisson bas de 1 à 3 lobes, 20 à 60 triangles ; ou `buildBush(seed, kind?)`. Noms d'assets de référence (décision de d2, #262) : palm, bus_shelter, tree_broadleaf, tree_conifer, rock_*
//                'stump' (souche), 'wall_stone' (segment de muret de pierre sèche de 2,4 m) et 'fence_wood' (segment de clôture de bois de 2,8 m) : props ruraux du Vercors, voir `rural.js`.
// Registre de marques fictives : `BRANDS`, `brandById`, `pickBrand` ; logos : `logoGeometry`.
import { buildPalm } from './palm.js';
import { buildBusShelter } from './shelter.js';
import { buildTree, TREE_TYPES } from './trees.js';
import { buildRock, ROCK_KINDS } from './rocks.js';
import { buildBush, BUSH_KINDS } from './bushes.js';
import { buildStump, buildWall, buildFence } from './rural.js';

export { buildPalm, buildBusShelter, buildTree, TREE_TYPES, buildRock, ROCK_KINDS, buildBush, BUSH_KINDS, buildStump, buildWall, buildFence };
export { BRANDS, brandById, pickBrand } from './brands.js';
export { logoGeometry } from './logo.js';
export { triangleCount } from './build.js';

export const PROPS = { palm: buildPalm, bus_shelter: buildBusShelter, tree_broadleaf: (s) => buildTree(s, 'broadleaf'), tree_conifer: (s) => buildTree(s, 'conifer'), rock: (s) => buildRock(s),
  rock_granite: (s) => buildRock(s, 'granite'), rock_sandstone: (s) => buildRock(s, 'sandstone'), rock_basalt: (s) => buildRock(s, 'basalt'), rock_limestone: (s) => buildRock(s, 'limestone'),
  stump: buildStump, wall_stone: buildWall, fence_wood: buildFence,
  bush: (s) => buildBush(s), bush_green: (s) => buildBush(s, 'green'), bush_olive: (s) => buildBush(s, 'olive'), bush_dry: (s) => buildBush(s, 'dry') };
export const PROP_KINDS = Object.keys(PROPS);

export function buildProp(kind, seed = 0) {
  const f = PROPS[kind];
  return f ? f(seed) : null;
}

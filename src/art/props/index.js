// Props de D5 (Xavier) : bibliothèque pure, aucune dépendance au jeu. Géométries fusionnées à couleurs par sommet
// (position, normal, color ; non indexées ; origine au sol, mètres) pour les `InstancedMesh` de Fidel (`src/world/city/mesh.js`).
//   buildProp(kind, seed) -> { geometry, triangles, ... } | null
//   PROP_KINDS : 'palm' (palmier stylisé), 'bus_shelter' (abribus à panneau publicitaire de marque fictive),
//                'tree_broadleaf' / 'tree_conifer' (arbres de campagne ; ou directement `buildTree(seed, 'broadleaf' | 'conifer')`),
//                'rock' (teinte tirée de la graine) et 'rock_granite' / 'rock_sandstone' / 'rock_basalt' (teinte imposée) : rocher low-poly de 1 à 3 pierres,
//                20 à 60 triangles ; ou `buildRock(seed, kind?)`. Noms d'assets de référence (décision de d2, #262) : palm, bus_shelter, tree_broadleaf, tree_conifer, rock_*
// Registre de marques fictives : `BRANDS`, `brandById`, `pickBrand` ; logos : `logoGeometry`.
import { buildPalm } from './palm.js';
import { buildBusShelter } from './shelter.js';
import { buildTree, TREE_TYPES } from './trees.js';
import { buildRock, ROCK_KINDS } from './rocks.js';

export { buildPalm, buildBusShelter, buildTree, TREE_TYPES, buildRock, ROCK_KINDS };
export { BRANDS, brandById, pickBrand } from './brands.js';
export { logoGeometry } from './logo.js';
export { triangleCount } from './build.js';

export const PROPS = { palm: buildPalm, bus_shelter: buildBusShelter, tree_broadleaf: (s) => buildTree(s, 'broadleaf'), tree_conifer: (s) => buildTree(s, 'conifer'), rock: (s) => buildRock(s),
  rock_granite: (s) => buildRock(s, 'granite'), rock_sandstone: (s) => buildRock(s, 'sandstone'), rock_basalt: (s) => buildRock(s, 'basalt') };
export const PROP_KINDS = Object.keys(PROPS);

export function buildProp(kind, seed = 0) {
  const f = PROPS[kind];
  return f ? f(seed) : null;
}

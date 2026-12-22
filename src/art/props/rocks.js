// Rochers procéduraux low-poly (demande de Ben, plan de zone, lot C : « 3 à 5 variantes, 20 à 60 triangles »). Convention de Fidel : géométrie non
// indexée `position`, `normal`, `color` (RVB brut 0..1), origine au sol, mètres, +y vers le haut ; à instancier avec un matériau à `vertexColors`.
//   buildRock(seed) -> { geometry, kind, height, radius, stones, triangles }
// Un rocher = 1 à 3 pierres (icosaèdres de 20 triangles, étirés et perturbés autour de leur centre), au sol à fond plat (les sommets sont ramenés à y >= 0) :
// donc 20, 40 ou 60 triangles. Trois teintes tirées de la graine : granit gris, grès, basalte sombre ; une quatrième, calcaire clair (Vercors), n'existe qu'imposée (`rock_limestone`) pour ne pas changer les teintes des rochers `rock` déjà posés. Hauteur et rayon MESURÉS sur la géométrie. Fonction pure et déterministe.
// Les teintes sont mon choix (pas de jeton de minéral chez Urus). Comptage Node, pas une mesure GPU.
import * as THREE from '../../render/three.js';
import { mulberry32, hashSeed, hashString } from '../vehicles/rng.js';
import { accumulator, triangleCount, addShaded, jitter } from './build.js';

export const ROCK_KINDS = ['granite', 'sandstone', 'basalt'];
export const ROCK_FORCED_KINDS = [...ROCK_KINDS, 'limestone'];   // teintes imposables ; ROCK_KINDS reste la liste du tirage par graine (inchangée)
const TINTS = { granite: [0.5, 0.5, 0.52], sandstone: [0.62, 0.51, 0.38], basalt: [0.31, 0.31, 0.35], limestone: [0.73, 0.7, 0.62] };   // calcaire : gris clair chaud ; teinte de moi, pas de jeton de géologie chez Urus

function stone(a, rng, base, S, cx, cz) {
  const sx = S * (1 + 0.45 * rng()), sy = S * (0.42 + 0.35 * rng()), sz = S * (0.8 + 0.4 * rng());
  const geo = new THREE.IcosahedronGeometry(1, 0).scale(sx, sy, sz).translate(cx, sy * 0.55, cz);   // le centre est relevé de 0,55 sy : le bas est enfoncé puis aplati
  const g = jitter(geo, rng, 0.18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, 0);   // fond plat posé au sol
  g.computeVertexNormals();
  addShaded(a, g, base, rng, 0, sy * 1.5);
}

/**
 * @param {number} seed  une graine = un rocher ; 6 à 10 graines suffisent pour peupler une zone en instances.
 * @param {string|null} forcedKind  `granite`, `sandstone`, `basalt` ou `limestone` pour imposer la teinte (assets `rock_granite`, `rock_sandstone`, `rock_basalt`, `rock_limestone`) ;
 *   null = teinte tirée de la graine (asset `rock`). Un nom inconnu lève une erreur. La forme ne dépend pas de la teinte imposée.
 */
export function buildRock(seed = 0, forcedKind = null) {
  if (forcedKind !== null && !ROCK_FORCED_KINDS.includes(forcedKind)) throw new Error(`buildRock : teinte inconnue « ${forcedKind} » (teintes : ${ROCK_FORCED_KINDS.join(', ')})`);
  const rng = mulberry32(hashSeed(seed, hashString('rock')));
  const rKind = rng(), rSize = rng(), rStones = rng();
  const kind = forcedKind || ROCK_KINDS[Math.min(ROCK_KINDS.length - 1, Math.floor(rKind * ROCK_KINDS.length))], base = TINTS[kind];
  const S = 0.5 + 1.6 * rSize, stones = 1 + Math.floor(rStones * 3);   // rayon de 0,5 à 2,1 m ; 1 à 3 pierres
  const a = accumulator();
  stone(a, rng, base, S, 0, 0);
  for (let i = 1; i < stones; i++) { const ang = rng() * Math.PI * 2, d = S * (0.85 + 0.4 * rng()); stone(a, rng, base, S * (0.35 + 0.25 * rng()), Math.cos(ang) * d, Math.sin(ang) * d); }
  const geometry = a.build(), P = geometry.attributes.position; let h = 0, r = 0;
  for (let i = 0; i < P.count; i++) { h = Math.max(h, P.getY(i)); r = Math.max(r, Math.hypot(P.getX(i), P.getZ(i))); }
  return { geometry, kind, height: h, radius: r, stones, triangles: triangleCount(geometry) };
}

// Buissons procéduraux low-poly (demande de Ben, #296 : « buisson bas, quelques dizaines de triangles »). Convention de Fidel : géométrie non
// indexée `position`, `normal`, `color` (RVB brut 0..1), origine au sol, mètres, +y vers le haut ; à instancier avec un matériau à `vertexColors`.
//   buildBush(seed, kind?) -> { geometry, kind, height, radius, lobes, triangles }
// Un buisson = 1 à 3 lobes (icosaèdres de 20 triangles, étirés et perturbés autour de leur centre), fond plat posé au sol (sommets ramenés à y >= 0) :
// donc 20, 40 ou 60 triangles. Trois teintes : `green` (vert franc), `olive` (vert-jaune de garrigue), `dry` (herbacé sec, pour désert et plaine).
// Hauteur et rayon MESURÉS sur la géométrie. Fonction pure et déterministe. Les teintes sont mon choix (pas de jeton de végétation chez Urus).
// Comptage Node, pas une mesure GPU ; non vu en jeu.
import * as THREE from '../../render/three.js';
import { mulberry32, hashSeed, hashString } from '../vehicles/rng.js';
import { accumulator, triangleCount, addShaded, jitter } from './build.js';

export const BUSH_KINDS = ['green', 'olive', 'dry'];
const TINTS = { green: [0.2, 0.43, 0.16], olive: [0.36, 0.4, 0.19], dry: [0.5, 0.44, 0.25] };

function lobe(a, rng, base, S, cx, cz) {
  const sx = S * (0.95 + 0.35 * rng()), sy = S * (0.62 + 0.3 * rng()), sz = S * (0.9 + 0.3 * rng());
  const geo = new THREE.IcosahedronGeometry(1, 0).scale(sx, sy, sz).translate(cx, sy * 0.5, cz);   // centre relevé de 0,5 sy : le bas est enfoncé puis aplati
  const g = jitter(geo, rng, 0.14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, 0);   // fond plat posé au sol
  g.computeVertexNormals();
  addShaded(a, g, base, rng, 0, sy * 1.5);
}

/**
 * @param {number} seed  une graine = un buisson ; 6 à 10 graines suffisent pour peupler une zone en instances.
 * @param {string|null} forcedKind  `green`, `olive` ou `dry` pour imposer la teinte (assets `bush_green`, `bush_olive`, `bush_dry`) ;
 *   null = teinte tirée de la graine (asset `bush`). Un nom inconnu lève une erreur. La forme ne dépend pas de la teinte imposée.
 */
export function buildBush(seed = 0, forcedKind = null) {
  if (forcedKind !== null && !BUSH_KINDS.includes(forcedKind)) throw new Error(`buildBush : teinte inconnue « ${forcedKind} » (teintes : ${BUSH_KINDS.join(', ')})`);
  const rng = mulberry32(hashSeed(seed, hashString('bush')));
  const rKind = rng(), rSize = rng(), rLobes = rng(), rHue = rng();
  const kind = forcedKind || BUSH_KINDS[Math.min(BUSH_KINDS.length - 1, Math.floor(rKind * BUSH_KINDS.length))];
  const t = 0.9 + 0.2 * rHue, base = TINTS[kind].map((v) => Math.min(1, v * t));
  const S = 0.4 + 0.45 * rSize, lobes = 1 + Math.floor(rLobes * 3);   // rayon de 0,4 à 0,85 m par lobe ; 1 à 3 lobes
  const a = accumulator();
  lobe(a, rng, base, S, 0, 0);
  for (let i = 1; i < lobes; i++) { const ang = rng() * Math.PI * 2, d = S * (0.6 + 0.3 * rng()); lobe(a, rng, base, S * (0.6 + 0.25 * rng()), Math.cos(ang) * d, Math.sin(ang) * d); }
  const geometry = a.build(), P = geometry.attributes.position; let h = 0, r = 0;
  for (let i = 0; i < P.count; i++) { h = Math.max(h, P.getY(i)); r = Math.max(r, Math.hypot(P.getX(i), P.getZ(i))); }
  return { geometry, kind, height: h, radius: r, lobes, triangles: triangleCount(geometry) };
}

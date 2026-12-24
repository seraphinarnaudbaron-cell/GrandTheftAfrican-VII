// Nu : modèles du secteur A2. Part des PROPS communs (non modifiés) : rochers calcaires assombris (le Vercors est un massif calcaire ; la teinte d'origine
// ressortait presque blanche sur le sol, jugé à l'œil sur les captures) et un tronc couché de 28 triangles (aucun dans les PROPS). Teintes : mon choix.
import * as THREE from '../../../../render/three.js';
import { PROPS } from '../../../../art/props/index.js';
import { accumulator, triangleCount } from '../../../../art/props/build.js';

const assombrir = (modele, k) => (seed) => {
  const r = PROPS[modele](seed), c = r.geometry.attributes.color;   // chaque appel construit une géométrie neuve : on peut la retoucher
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  return r;
};

/** Tronc mort couché le long de x, 3 m, posé au sol : 7 pans et 2 coupes de bois clair. */
export function troncCouche(seed = 0) {
  const L = 3, r = 0.17 + 0.03 * (seed % 3), a = accumulator();
  const couche = (g) => g.rotateZ(-Math.PI / 2).translate(0, r * 0.8, 0);
  a.geo(couche(new THREE.CylinderGeometry(r * 0.85, r, L, 7, 1, true)), [0.23, 0.17, 0.12]);
  for (const [y, rayon, sens] of [[L / 2, r * 0.85, -1], [-L / 2, r, 1]]) a.geo(couche(new THREE.CircleGeometry(rayon, 7).rotateX(sens * Math.PI / 2).translate(0, y, 0)), [0.45, 0.34, 0.21]);
  const geometry = a.build();
  return { geometry, height: r * 1.8, radius: L / 2, triangles: triangleCount(geometry) };
}

export const PIECES = { ...PROPS, rock_limestone: assombrir('rock_limestone', 0.42), tronc_couche: troncCouche };

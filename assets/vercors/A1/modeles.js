// Ao — modèles du secteur A1 (forêt de pente) : arbre mort sur pied et tronc couché, formes originales procédurales.
// Convention de Fidel : géométrie non indexée position/normal/color, origine au sol, mètres. Rochers, souches et buissons
// viennent de src/art/props (lecture seule). Les pièces sont un peu enfoncées : la forêt d'A1 est très pentue (pente médiane ~0,56).
import * as THREE from "../../../src/render/three.js";
import { PROPS } from "../../../src/art/props/index.js";
import { accumulator, triangleCount } from "../../../src/art/props/build.js";

const ECORCE = [0.36, 0.3, 0.24], SEC = [0.5, 0.45, 0.38], MOUSSE = [0.27, 0.33, 0.17];
const paquet = (a) => { const geometry = a.build(); return { geometry, triangles: triangleCount(geometry) }; };

/** Cylindre tronqué de `a` vers `b` (rayons ra, rb), `n` pans, bouts fermés. */
function branche(acc, a, b, ra, rb, n, couleur) {
  const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), l = d.length();
  const g = new THREE.CylinderGeometry(rb, ra, l, n, 1, false).translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  acc.geo(g.translate(...a), couleur);
}

export function arbreMort() {
  const a = accumulator();
  branche(a, [0, -0.4, 0], [0.15, 6.2, 0.05], 0.24, 0.05, 6, SEC);
  branche(a, [0.05, 2.6, 0], [1.3, 3.7, 0.3], 0.09, 0.02, 3, SEC);
  branche(a, [0.08, 3.6, 0], [-1.1, 4.8, -0.4], 0.08, 0.02, 3, ECORCE);
  branche(a, [0.1, 4.6, 0], [0.5, 5.6, -0.9], 0.06, 0.01, 3, SEC);
  return paquet(a);
}

/** Tronc couché le long de x (à tourner sur la courbe de niveau). */
export function troncCouche() {
  const a = accumulator();
  branche(a, [-2.1, 0.12, 0], [2.1, 0.16, 0], 0.27, 0.19, 7, ECORCE);
  branche(a, [-0.6, 0.2, 0], [-0.2, 0.75, 0.35], 0.07, 0.02, 3, ECORCE);
  branche(a, [-1.6, 0.33, 0], [0.3, 0.34, 0], 0.1, 0.09, 4, MOUSSE);
  return paquet(a);
}

const enfonce = (fabrique, dy) => (s) => {
  const r = fabrique(s); r.geometry.translate(0, -dy, 0); return r;
};
/** Calcaire de sous-bois : la roche claire de src/art/props paraît blanche sous les calques de forêt d'Er. */
const assombri = (fabrique, k) => (s) => {
  const r = fabrique(s), c = r.geometry.getAttribute("color");
  for (let i = 0; i < c.array.length; i++) c.array[i] *= k;
  return r;
};
export const MODELES = {
  rock_limestone: assombri(enfonce(PROPS.rock_limestone, 0.22), 0.32), stump: enfonce(PROPS.stump, 0.08),
  bush_green: enfonce(PROPS.bush_green, 0.08), bush_olive: enfonce(PROPS.bush_olive, 0.08),
  arbre_mort: arbreMort, tronc_couche: troncCouche,
};

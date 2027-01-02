// Lili : boîtes de collision du mobilier D5, au format des colliders de game.city (modèle : F1/collisions.js, Ne). Fonctions pures.
export const ID0 = 540000;
// demi-largeur (x), demi-profondeur (z), hauteur, à l'échelle 1 (mesures de pieces.js)
const EMPRISE = { potelet: [0.09, 0.09, 0.99], jardiniere: [0.51, 0.21, 0.55], bac_de_tri: [0.66, 0.32, 1.09],
  garde_corps: [0.98, 0.04, 1.08], poteau_bois: [0.15, 0.15, 8], panneau_direction: [0.05, 0.05, 2.9], conteneur_verre: [0.75, 0.75, 1.66], parasol: [0.45, 0.45, 2.3] };
export function boites(objets, sol) {
  const out = [];
  for (const o of objets) {
    const m = EMPRISE[o.modele]; if (!m) continue;
    const e = o.echelle || 1, c = Math.abs(Math.cos(o.rot || 0)), s = Math.abs(Math.sin(o.rot || 0));
    const hx = (c * m[0] + s * m[1]) * e, hz = (s * m[0] + c * m[1]) * e, y = sol(o.x, o.z);
    out.push({ id: ID0 + out.length, minX: o.x - hx, maxX: o.x + hx, minY: y - 0.3, maxY: y + m[2] * e, minZ: o.z - hz, maxZ: o.z + hz });
  }
  return out;
}

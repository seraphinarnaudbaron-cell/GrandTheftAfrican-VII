// Déformation de carrosserie, niveau 1 (Léonie, d1-technique) : bosses légères.
// Noyau PUR : aucune dépendance (ni Three.js ni le jeu), testable en Node. Il travaille sur des tableaux de positions
// (Float32Array x,y,z, repère LOCAL du véhicule : +z = avant, +x = gauche du modèle, y = haut).
// Le branchement sur les maillages du rendu est dans index.js.

export const MAX_DENT = 0.18;   // m : creux maximal cumulé par sommet (bosse « légère », niveau 1)
export const MIN_SPEED = 0.5;   // m/s de vitesse perdue en dessous de laquelle on ne bosselle rien

/** Direction vers l'extérieur du côté touché, dans le repère local (zone de `vehicle:crash` : front|rear|left|right). */
export function outwardOfZone(zone) {
  switch (zone) {
    case "rear": return { x: 0, y: 0, z: -1 };
    case "left": return { x: 1, y: 0, z: 0 };    // gauche = +x du modèle (repère de src/vehicles/model.js : droite = (-cos h, sin h))
    case "right": return { x: -1, y: 0, z: 0 };
    case "front": default: return { x: 0, y: 0, z: 1 };
  }
}

/** Profondeur d'une bosse (m) pour une vitesse perdue (m/s) : croît avec le choc, plafonnée à MAX_DENT. */
export function dentDepth(speed) {
  if (!(speed > MIN_SPEED)) return 0;
  return Math.min(MAX_DENT, 0.012 * speed);
}

/**
 * Enfonce les sommets proches de `center` vers l'intérieur (-outward), avec une atténuation douce (1 - d/r)².
 * @param positions Float32Array courant (modifié en place)
 * @param original  Float32Array d'origine (jamais modifié) : sert à plafonner le creux cumulé à MAX_DENT
 * @param center    {x,y,z} point d'impact, repère local
 * @param outward   {x,y,z} unitaire, vers l'extérieur
 * @returns nombre de sommets déplacés
 */
export function applyDent(positions, original, center, outward, radius, depth, cap = MAX_DENT) {
  if (!(depth > 0) || !(radius > 0)) return 0;
  let moved = 0;
  const r2 = radius * radius;
  for (let i = 0; i < positions.length; i += 3) {
    const dx = original[i] - center.x, dy = original[i + 1] - center.y, dz = original[i + 2] - center.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= r2) continue;
    const w = 1 - Math.sqrt(d2) / radius;
    const push = depth * w * w;
    // déplacement courant le long de -outward, puis plafond cumulé
    const cur = -((positions[i] - original[i]) * outward.x + (positions[i + 1] - original[i + 1]) * outward.y + (positions[i + 2] - original[i + 2]) * outward.z);
    const add = Math.min(push, cap - cur);
    if (!(add > 1e-6)) continue;
    positions[i] -= outward.x * add; positions[i + 1] -= outward.y * add; positions[i + 2] -= outward.z * add;
    moved++;
  }
  return moved;
}

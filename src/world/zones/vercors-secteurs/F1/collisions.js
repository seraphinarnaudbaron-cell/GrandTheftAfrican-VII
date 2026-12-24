// Ne : boîtes de collision de F1 (gros rochers et troncs de sapins), au format des colliders de game.city (comme B2/collisions.js). Fonctions pures.
// Buissons et cailloux (rocher d'échelle < ECHELLE_MIN, environ 0,66 m de haut) : traversables.
export const ECHELLE_MIN = 0.7;
export const ID0 = 500000; // loin des ids du hameau B2 (indices) et sous ceux de la physique (1 000 000+)
// Emprise et hauteur de rock_granite variante 0 à l'échelle 1 (mesurées sur la géométrie de src/art/props/rocks.js).
const ROC = { minX: -1.54, maxX: 1.12, minZ: -1.76, maxZ: 0.95, h: 0.94 };
const SERRE = 0.75; // l'emprise est réduite pour ne pas bloquer dans les coins vides
const TRONC = { demi: 0.3, h: 3 };

export function boites(objets, sol) {
  const out = [];
  const ajoute = (cx, cz, hx, hz, y, h) => out.push({ id: ID0 + out.length, minX: cx - hx, maxX: cx + hx, minY: y - 0.3, maxY: y + h, minZ: cz - hz, maxZ: cz + hz });
  for (const o of objets) {
    const e = o.echelle || 1, y = sol(o.x, o.z);
    if (o.modele === "tree_conifer") ajoute(o.x, o.z, TRONC.demi * e, TRONC.demi * e, y, TRONC.h * e);
    else if (o.modele === "rock_granite" && e >= ECHELLE_MIN) {
      const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
      const mx = ((ROC.minX + ROC.maxX) / 2) * e, mz = ((ROC.minZ + ROC.maxZ) / 2) * e;
      const dx = ((ROC.maxX - ROC.minX) / 2) * e * SERRE, dz = ((ROC.maxZ - ROC.minZ) / 2) * e * SERRE;
      ajoute(o.x + mx * c + mz * s, o.z - mx * s + mz * c, Math.abs(c) * dx + Math.abs(s) * dz, Math.abs(s) * dx + Math.abs(c) * dz, y, ROC.h * e);
    }
  }
  return out;
}

/** Ajoute `liste` aux colliders de game.city sans en retirer ; crée une façade s'il n'y a pas de ville. Renvoie la fonction de retrait. */
export function brancher(game, liste) {
  if (!game.city) {
    const tout = [];
    game.city = {
      getColliders: () => tout,
      getCollidersNear(x, z, r = 0, out = []) {
        out.length = 0;
        for (const c of tout) if (x + r >= c.minX && x - r <= c.maxX && z + r >= c.minZ && z - r <= c.maxZ) out.push(c);
        return out;
      },
    };
  }
  const cible = game.city.getColliders();
  cible.push(...liste);
  return () => { for (let i = cible.length - 1; i >= 0; i--) if (liste.includes(cible[i])) cible.splice(i, 1); };
}

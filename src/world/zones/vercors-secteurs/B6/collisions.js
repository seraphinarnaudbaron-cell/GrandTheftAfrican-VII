// Collisions de B6 (Ro) : boîtes alignées aux axes, au format des colliders de game.city (comme B2 et F1/collisions.js). Fonctions pures.
// Troncs, clôtures, gros rochers et abribus bloquent ; buissons et petits rochers (échelle < 0,7) sont traversables.
export const ID0 = 660000; // loin des ids de B2 (indices), de F1 (500000+) et de la physique (1 000 000+)

const TRONC = { demi: 0.3, h: 3 };

export function boites(objets, sol) {
  const out = [];
  const ajoute = (x, z, hx, hz, h) => {
    const y = sol(x, z);
    out.push({ id: ID0 + out.length, minX: x - hx, maxX: x + hx, minY: y - 0.3, maxY: y + h, minZ: z - hz, maxZ: z + hz });
  };
  // Rectangle tourné (longueur L sur l'axe x local, profondeur p) découpé en petites cases.
  const rectangle = (o, L, p, h) => {
    const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), nx = Math.ceil(L / 0.5), nz = Math.max(1, Math.ceil(p / 0.5));
    const dx = L / nx, dz = p / nz, hx = (Math.abs(c) * dx + Math.abs(s) * dz) / 2, hz = (Math.abs(s) * dx + Math.abs(c) * dz) / 2;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = -L / 2 + (i + 0.5) * dx, z = -p / 2 + (j + 0.5) * dz;
      ajoute(o.x + x * c + z * s, o.z - x * s + z * c, hx, hz, h);
    }
  };
  for (const o of objets) {
    const e = o.echelle || 1;
    if (o.modele === "tree_conifer" || o.modele === "tree_broadleaf") ajoute(o.x, o.z, TRONC.demi * e, TRONC.demi * e, TRONC.h * e);
    else if (o.modele === "fence_wood") rectangle(o, 2.8 * e, 0.2 * e, 1.1 * e);
    else if (o.modele === "bus_shelter") rectangle(o, 4.2 * e, 1.8 * e, 2.6 * e);
    else if (o.modele === "rock_limestone" && e >= 0.7) ajoute(o.x, o.z, 0.95 * e, 0.95 * e, 0.9 * e);
  }
  return out;
}

/** Ajoute `liste` aux colliders de game.city sans en retirer (façade créée s'il n'y a pas de ville). Renvoie la fonction de retrait. */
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

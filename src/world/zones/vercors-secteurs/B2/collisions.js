// Collisions du hameau B2 (Noé) : boîtes alignées aux axes, au format des colliders de game.city (Fidel), lues telles
// quelles par la physique (Nils), le joueur et les véhicules. Les bâtiments tournés sont découpés en petites cases
// sur leur pourtour (débord d'environ 0,2 m au plus). Fonctions pures.
import { EMPRISES, assise } from "./modeles.js";

const HAUTEUR = { ferme: 5, grange: 3.8, abri: 2.4, puits: 0.8, botte_foin: 1.4, tas_bois: 1, charrette: 1.15, abreuvoir: 0.55, muret: 0.85, cloture: 1.1, haie: 1.4 };

export function boites(objets, sol) {
  const out = [];
  const ajoute = (cx, cz, hx, hz, minY, maxY) => out.push({ id: out.length, minX: cx - hx, maxX: cx + hx, minY, maxY, minZ: cz - hz, maxZ: cz + hz });
  for (const o of objets) {
    if (o.modele === "arbre" || o.modele === "fruitier") {   // tronc seul
      const y = sol(o.x, o.z), r = o.modele === "arbre" ? 0.28 : 0.18;
      ajoute(o.x, o.z, r, r, y - 0.3, y + 3); continue;
    }
    const h = HAUTEUR[o.modele]; if (h === undefined) continue;   // champs : on marche dessus
    if (o.x2 !== undefined) {
      const L = Math.hypot(o.x2 - o.x, o.z2 - o.z), n = Math.ceil(L / 0.5), r = o.modele === "muret" ? 0.27 : o.modele === "haie" ? 0.9 : 0.15;
      for (let i = 0; i < n; i++) {
        const u0 = i / n, u1 = (i + 1) / n, ax = o.x + (o.x2 - o.x) * u0, az = o.z + (o.z2 - o.z) * u0, bx = o.x + (o.x2 - o.x) * u1, bz = o.z + (o.z2 - o.z) * u1;
        const y0 = Math.min(sol(ax, az), sol(bx, bz)), y1 = Math.max(sol(ax, az), sol(bx, bz));
        ajoute((ax + bx) / 2, (az + bz) / 2, Math.abs(bx - ax) / 2 + r / 2, Math.abs(bz - az) / 2 + r / 2, y0 - 0.3, y1 + h);
      }
      continue;
    }
    const e = o.echelle || 1, [L, p] = EMPRISES[o.modele].map((v) => v * e), co = Math.cos(o.rot || 0), si = Math.sin(o.rot || 0);
    const { bas, haut } = assise(o, sol), nx = Math.ceil(L), nz = Math.ceil(p), dx = L / nx, dz = p / nz, hx = (Math.abs(co) * dx + Math.abs(si) * dz) / 2, hz = (Math.abs(si) * dx + Math.abs(co) * dz) / 2;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue;   // intérieur inaccessible
      const x = -L / 2 + (i + 0.5) * dx, z = -p / 2 + (j + 0.5) * dz;
      ajoute(o.x + x * co + z * si, o.z - x * si + z * co, hx, hz, bas - 0.4, haut + h * e);
    }
  }
  return out;
}

/** Façade minimale de game.city : seulement quand aucune ville n'existe (carte du Vercors). */
export function facade(liste) {
  return {
    hameau: "b2",
    getColliders: () => liste,
    getCollidersNear(x, z, r = 0, out = []) {
      out.length = 0;
      for (const c of liste) if (x + r >= c.minX && x - r <= c.maxX && z + r >= c.minZ && z - r <= c.maxZ) out.push(c);
      return out;
    },
  };
}

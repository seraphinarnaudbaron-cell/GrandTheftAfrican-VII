// Boîtes de collision des bâtiments du Vercors (module de Gaspard, demande de Cléo). Fonction pure.
//
// La physique ne connaît que des boîtes alignées sur les axes. Une seule boîte par emprise bloquerait de grands triangles vides autour
// des bâtiments en biais : l'emprise est donc échantillonnée par bandes de `PAS` mètres en z ; chaque intervalle intérieur de la bande
// (au milieu de la bande, règle pair-impair) donne une boîte. Erreur de bord : de l'ordre de PAS / 2 à PAS selon l'angle du mur.
import { decalagesDe } from "./decalages.js";

export const PAS = 1.5;

/** @returns {{id:number,minX:number,maxX:number,minY:number,maxY:number,minZ:number,maxZ:number}[]} */
export function collidersVercors(t, bati, pas = PAS) {
  const out = [], dec = decalagesDe(t);
  for (const b of bati) {
    const [ox, oz] = dec.get(b) ?? [0, 0];
    const pts = b.pts; if (!pts || pts.length < 3) continue;
    let z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, z] of pts) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); const y = t.getHeightAt(x, z); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const k = Math.max(1, Math.ceil((z1 - z0) / pas)), dz = (z1 - z0) / k, haut = Math.max(y0 + (b.h > 0 ? Math.min(b.h, 40) : 5.5), y1 + 2.2);
    for (let i = 0; i < k; i++) {
      const zm = z0 + (i + 0.5) * dz, xs = [];
      for (let j = 0; j < pts.length; j++) {
        const [ax, az] = pts[j], [bx, bz] = pts[(j + 1) % pts.length];
        if ((az > zm) !== (bz > zm)) xs.push(ax + ((bx - ax) * (zm - az)) / (bz - az));
      }
      xs.sort((a, c) => a - c);
      for (let j = 0; j + 1 < xs.length; j += 2) {
        if (xs[j + 1] - xs[j] < 0.2) continue;
        out.push({ id: out.length, minX: xs[j] + ox, maxX: xs[j + 1] + ox, minY: y0 - 0.6, maxY: haut, minZ: z0 + i * dz + oz, maxZ: z0 + (i + 1) * dz + oz });
      }
    }
  }
  return out;
}

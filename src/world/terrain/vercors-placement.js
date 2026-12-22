// Contrôle de pose sur la carte du Vercors (Elsa, Issue #347 / règle 3 de claude/vercors-secteurs.md) : « ne rien poser sur une route, dans un
// bâtiment ni dans l'eau ». Pur (aucun Three.js, aucun DOM), testable sous Node. Branché sur `terrain.checkPlacement(x, z, marge)`.
//
// Données : celles de `terrain.real` (repère du jeu, x Est, z Sud, mètres) :
//   - routes  : [{ nature, largeur, pts }] : TOUTES les natures (sentiers, chemins, escaliers compris), ponts compris. Demi-largeur = celle du ruban
//               dessiné (`vercors-mesh.js` : largeur de chaussée de la BD TOPO si elle existe, plafonnée à 20 m, sinon largeur par nature).
//   - bati    : [{ pts }] : emprises au sol (polygones).
//   - hydro   : [{ pts }] : tracés de cours d'eau ; la BD TOPO ne donne pas leur largeur : demi-largeur 1,5 m (HYDRO_DEMI).
//   - eau     : (x, z) → vrai si le point est sous l'eau pour le terrain (fournisseurs d'eau de Soren, plans d'eau) ; occAt : occupation du sol (eau ≥ 0,5).
// `marge` (m, ≥ 0) élargit chaque obstacle : un objet de rayon r se contrôle avec marge = r.
// Résultat : "batiment" | "route" | "eau" | null (libre). Index spatial en grille de 25 m : pas de balayage de toutes les routes.

import { largeurChaussee, LARGEUR_DEFAUT } from "./vercors-profil.js";

export const HYDRO_DEMI = 1.5;
const CELLULE = 25, DEC = 1024, CLE = 4096;

/** Demi-largeur (m) du ruban d'un tronçon : la moitié de la largeur de chaussée du jeu (vercors-profil.js). */
export const routeDemiLargeur = (r) => (r.largeurJeu ?? largeurChaussee(r)) / 2;
export { LARGEUR_DEFAUT };

const cle = (ix, iz) => (ix + DEC) * CLE + (iz + DEC);
function distSeg2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  const cx = ax + t * dx - px, cz = az + t * dz - pz;
  return cx * cx + cz * cz;
}
function dansPolygone(px, pz, pts) { // règle pair-impair
  let dedans = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) dedans = !dedans;
  }
  return dedans;
}

/** @param {{ routes?: object[], bati?: object[], hydro?: object[], eau?: (x:number,z:number)=>boolean, occAt?: (x:number,z:number)=>({water:number}|0) }} d */
export function createPlacementCheck({ routes = [], bati = [], hydro = [], eau = null, occAt = null } = {}) {
  const segs = new Map(), bats = new Map(), polys = [];
  const cellules = (x0, z0, x1, z1, f) => {
    const a = Math.floor(x0 / CELLULE), b = Math.floor(x1 / CELLULE), c = Math.floor(z0 / CELLULE), d = Math.floor(z1 / CELLULE);
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) f(cle(i, j));
  };
  const range = (m, k, v) => { let l = m.get(k); if (!l) m.set(k, (l = [])); l.push(v); };
  const ajouterLigne = (pts, demi, ruisseau) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], s = { ax, az, bx, bz, demi, eau: ruisseau };
      cellules(Math.min(ax, bx) - demi, Math.min(az, bz) - demi, Math.max(ax, bx) + demi, Math.max(az, bz) + demi, (k) => range(segs, k, s));
    }
  };
  for (const r of routes) ajouterLigne(r.pts, routeDemiLargeur(r), false);
  for (const h of hydro) ajouterLigne(h.pts, HYDRO_DEMI, true); // cours d'eau : même index, drapeau `eau`
  bati.forEach((b, i) => {
    const xs = b.pts.map((p) => p[0]), zs = b.pts.map((p) => p[1]);
    polys.push(b.pts);
    cellules(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), (k) => range(bats, k, i));
  });

  return function verifier(x, z, marge = 0) {
    const m = marge > 0 ? marge : 0, i0 = Math.floor((x - m) / CELLULE), i1 = Math.floor((x + m) / CELLULE), j0 = Math.floor((z - m) / CELLULE), j1 = Math.floor((z + m) / CELLULE);
    // bâtiments : dedans, ou à moins de `marge` d'un bord
    const vus = new Set();
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const l = bats.get(cle(i, j)); if (!l) continue;
      for (const bi of l) {
        if (vus.has(bi)) continue; vus.add(bi);
        const pts = polys[bi];
        if (dansPolygone(x, z, pts)) return "batiment";
        if (m > 0) for (let a = 0, c = pts.length - 1; a < pts.length; c = a++) if (distSeg2(x, z, pts[c][0], pts[c][1], pts[a][0], pts[a][1]) <= m * m) return "batiment";
      }
    }
    // routes puis cours d'eau
    let ruisseau = false;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const l = segs.get(cle(i, j)); if (!l) continue;
      for (const s of l) {
        const r = s.demi + m;
        if (distSeg2(x, z, s.ax, s.az, s.bx, s.bz) <= r * r) { if (s.eau) ruisseau = true; else return "route"; }
      }
    }
    if (ruisseau) return "eau";
    if (eau && eau(x, z)) return "eau";
    if (occAt) { const o = occAt(x, z); if (o && o.water >= 0.5) return "eau"; }
    return null;
  };
}

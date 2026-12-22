// Contrôle de terrain des objets de secteur (Derrick, #347, règle 3 de claude/vercors-secteurs.md) :
// « Ne rien poser sur une route (`terrain.real.routes`), dans un bâtiment (`terrain.real.batiments`) ni dans l'eau. »
// Produit le crochet `refuse(objet, secteurId) -> motif|null` de `loadSecteurs`.
//
// Données lues (terrain de vercors.js, repère du jeu) :
//   - routes : `terrain.real.routes` = [{ nature, largeur, pts: [[x, z], ...], pont }] ; l'objet est « sur la route » si son centre est à moins de
//     max(largeur, 2) / 2 + margeRoute m de l'axe (une largeur de 0 : sentier ou escalier, compté pour 2 m)
//   - bâtiments : `terrain.real.batiments` = [{ pts: [[x, z], ...] }] ; « dans un bâtiment » si le centre est dans le polygone
//   - eau : `terrain.isWater(x, z)` (toujours faux sur le terrain Vercors) OU `terrain.real.occupation(x, z).water >= 0,5` (surface d'eau BD TOPO)
//     OU à moins de `margeCoursDEau` m de l'axe d'un cours d'eau (`terrain.real.hydro` : lignes sans largeur)
// Sans `terrain.real` (carte procédurale Baie-Nova) : seul `isWater` est contrôlé ; `controle.couverture` le dit (routes / batiments / eau = faux/vrai).
//
// Limite honnête : seul le CENTRE de l'objet est testé (pas son emprise au sol) ; la marge de route permet de compenser (`margeRoute`).
const CELLULE = 40; // m, taille des cases de l'index

function distPointSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function dansPolygone(x, z, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    if ((pts[i][1] > z) !== (pts[j][1] > z) && x < ((pts[j][0] - pts[i][0]) * (z - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c;
  }
  return c;
}

const cle = (i, j) => `${i}:${j}`;
function inserer(index, x0, z0, x1, z1, valeur) {
  const i0 = Math.floor(Math.min(x0, x1) / CELLULE), i1 = Math.floor(Math.max(x0, x1) / CELLULE);
  const j0 = Math.floor(Math.min(z0, z1) / CELLULE), j1 = Math.floor(Math.max(z0, z1) / CELLULE);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = cle(i, j); (index.get(k) ?? index.set(k, []).get(k)).push(valeur); }
}

/**
 * @param {object} terrain terrain du jeu (getHeightAt, isWater, real?)
 * @param {object} [o] { margeRoute = 0 (m, au-delà du bord de chaussée), margeCoursDEau = 2 (m, autour de l'axe d'un cours d'eau) }
 * @returns {Function & { couverture: { routes, batiments, eau, coursDEau }, stats }} refuse(objet, secteurId) -> motif|null
 */
export function creerControleTerrain(terrain, { margeRoute = 0, margeCoursDEau = 2 } = {}) {
  const real = terrain?.real ?? null;
  const routes = Array.isArray(real?.routes) ? real.routes : null, batiments = Array.isArray(real?.batiments) ? real.batiments : null, hydro = Array.isArray(real?.hydro) ? real.hydro : null;
  const couverture = { routes: !!routes, batiments: !!batiments, eau: typeof terrain?.isWater === "function" || typeof real?.occupation === "function", coursDEau: !!hydro };
  const idxRoutes = new Map(), idxBat = new Map(), idxHydro = new Map();
  let segments = 0;
  for (const r of routes ?? []) {
    const demi = Math.max(r.largeur || 0, 2) / 2 + margeRoute, pts = r.pts ?? [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      inserer(idxRoutes, Math.min(ax, bx) - demi, Math.min(az, bz) - demi, Math.max(ax, bx) + demi, Math.max(az, bz) + demi, { ax, az, bx, bz, demi, nature: r.nature });
      segments++;
    }
  }
  for (const b of batiments ?? []) {
    const pts = b.pts ?? []; if (pts.length < 3) continue;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    inserer(idxBat, x0, z0, x1, z1, { pts, x0, x1, z0, z1 });
  }
  for (const h of hydro ?? []) {
    const pts = h.pts ?? [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], m = margeCoursDEau;
      inserer(idxHydro, Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m, { ax, az, bx, bz });
    }
  }
  const stats = { segmentsRoute: segments, batiments: batiments?.length ?? 0, coursDEau: hydro?.length ?? 0, appels: 0, refus: { eau: 0, "cours-d-eau": 0, route: 0, batiment: 0 } };

  function refuse(o) {
    stats.appels++;
    const { x, z } = o, k = cle(Math.floor(x / CELLULE), Math.floor(z / CELLULE));
    try { if (terrain?.isWater?.(x, z)) { stats.refus.eau++; return "dans l'eau"; } } catch (e) { /* pas de test d'eau : on continue */ }
    if (real?.occupation) { const occ = real.occupation(x, z); if (occ && occ.water >= 0.5) { stats.refus.eau++; return "dans l'eau (surface d'eau BD TOPO)"; } }
    for (const s of idxHydro.get(k) ?? []) if (distPointSegment(x, z, s.ax, s.az, s.bx, s.bz) <= margeCoursDEau) { stats["refus"]["cours-d-eau"]++; return `sur un cours d'eau (à moins de ${margeCoursDEau} m de l'axe)`; }
    for (const s of idxRoutes.get(k) ?? []) if (distPointSegment(x, z, s.ax, s.az, s.bx, s.bz) < s.demi) { stats.refus.route++; return `sur une route (${s.nature ?? "route"})`; }
    for (const b of idxBat.get(k) ?? []) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && dansPolygone(x, z, b.pts)) { stats.refus.batiment++; return "dans un bâtiment"; }
    return null;
  }
  refuse.couverture = couverture; refuse.stats = stats;
  return refuse;
}

export { distPointSegment, dansPolygone };

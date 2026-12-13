// Test d'axe séparateur (SAT) dans le plan XZ. Fonctions pures.
// Repère de Dante (src/vehicles/model.js) : avant = (sin h, cos h), droite = (-cos h, sin h).

/**
 * Boîte orientée (centre px, pz ; cap `heading` ; demi-largeur hw le long de « droite », demi-longueur hl
 * le long de « avant ») contre un rectangle aligné sur les axes { minX, maxX, minZ, maxZ }.
 * Renvoie null si séparées, sinon { nx, nz, depth } : `n` = direction unitaire qui POUSSE la boîte
 * orientée hors du rectangle (du rectangle vers la boîte), `depth` = pénétration minimale (m).
 */
export function obbVsAabb(px, pz, heading, hw, hl, b, out, rvx, rvz) {
  const s = Math.sin(heading), c = Math.cos(heading);
  const rgx = -c, rgz = s;          // droite
  const fwx = s, fwz = c;           // avant
  const ex = (b.maxX - b.minX) / 2, ez = (b.maxZ - b.minZ) / 2;
  const dx = px - (b.minX + b.maxX) / 2, dz = pz - (b.minZ + b.maxZ) / 2;
  const useV = rvx !== undefined;
  let best = Infinity, bnx = 0, bnz = 0, bestT = Infinity, tnx = 0, tnz = 0, tov = 0;
  for (let i = 0; i < 4; i++) {
    const ax = i === 0 ? 1 : i === 1 ? 0 : i === 2 ? rgx : fwx;
    const az = i === 0 ? 0 : i === 1 ? 1 : i === 2 ? rgz : fwz;
    const rObb = hw * Math.abs(ax * rgx + az * rgz) + hl * Math.abs(ax * fwx + az * fwz);
    const rRect = ex * Math.abs(ax) + ez * Math.abs(az);
    const dist = dx * ax + dz * az;
    const overlap = rObb + rRect - Math.abs(dist);
    if (overlap <= 0) return null;
    const sg = dist >= 0 ? 1 : -1, nx = ax * sg, nz = az * sg;
    if (overlap < best) { best = overlap; bnx = nx; bnz = nz; }
    if (useV) {                                   // axe de contact d'un mouvement : le dernier refermé = plus petit recouvrement / approche
      const ap = -(rvx * nx + rvz * nz);
      if (ap > 1e-6) { const t = overlap / ap; if (t < bestT) { bestT = t; tnx = nx; tnz = nz; tov = overlap; } }
    }
  }
  if (bestT < Infinity) { bnx = tnx; bnz = tnz; best = tov; }
  if (out) { out.nx = bnx; out.nz = bnz; out.depth = best; return out; }
  return { nx: bnx, nz: bnz, depth: best };
}

/**
 * Deux boîtes orientées A et B (centre, cap, demi-largeur hw, demi-longueur hl).
 * Renvoie null si séparées, sinon { nx, nz, depth } : `n` pousse A hors de B (de B vers A).
 * `rvx, rvz` (optionnels) : vitesse de A relative à B. Fournies, la normale est l'axe de contact du MOUVEMENT (plus petit
 * recouvrement / vitesse d'approche parmi les axes sur lesquels A et B se rapprochent) et non l'axe de moindre pénétration,
 * qui peut être un axe sur lequel ils ne font que se frôler (#206) ; sans approche, repli sur la moindre pénétration.
 */
export function obbVsObb(ax, az, ah, ahw, ahl, bx, bz, bh, bhw, bhl, out, rvx, rvz) {
  const sa = Math.sin(ah), ca = Math.cos(ah), sb = Math.sin(bh), cb = Math.cos(bh);
  const dx = ax - bx, dz = az - bz;
  const useV = rvx !== undefined;
  let best = Infinity, bnx = 0, bnz = 0, bestT = Infinity, tnx = 0, tnz = 0, tov = 0;
  // 4 axes : droite A (-ca, sa), avant A (sa, ca), droite B (-cb, sb), avant B (sb, cb). Pas de tableau.
  for (let i = 0; i < 4; i++) {
    const x = i === 0 ? -ca : i === 1 ? sa : i === 2 ? -cb : sb;
    const z = i === 0 ? sa : i === 1 ? ca : i === 2 ? sb : cb;
    const rA = ahw * Math.abs(x * -ca + z * sa) + ahl * Math.abs(x * sa + z * ca);
    const rB = bhw * Math.abs(x * -cb + z * sb) + bhl * Math.abs(x * sb + z * cb);
    const dist = dx * x + dz * z;
    const overlap = rA + rB - Math.abs(dist);
    if (overlap <= 0) return null;
    const sg = dist >= 0 ? 1 : -1, nx = x * sg, nz = z * sg;
    if (overlap < best) { best = overlap; bnx = nx; bnz = nz; }
    if (useV) {                                   // axe de contact d'un mouvement : le dernier refermé = plus petit recouvrement / approche
      const ap = -(rvx * nx + rvz * nz);
      if (ap > 1e-6) { const t = overlap / ap; if (t < bestT) { bestT = t; tnx = nx; tnz = nz; tov = overlap; } }
    }
  }
  if (bestT < Infinity) { bnx = tnx; bnz = tnz; best = tov; }
  if (out) { out.nx = bnx; out.nz = bnz; out.depth = best; return out; }
  return { nx: bnx, nz: bnz, depth: best };
}

// Forêts du Vercors (Camille, mission « sentiers et forêts ») : lecture de la couche de types de forêt (`data/foret.bin`, produite par
// `tools/foret_types.py` à partir de la BD TOPO, IGN, Licence Ouverte 2.0) et placement déterministe des arbres. Pur : aucun Three.js, aucun DOM,
// testable sous Node. Les positions sortent en repère du jeu (x Est, z Sud, mètres) ; la hauteur est lue plus tard avec `terrain.getHeightAt`.
//
// Codes de `foret.bin` : 0 rien, 1 Bois (type non précisé), 2 feuillus, 3 conifères, 4 mixte, 5 forêt ouverte, 6 lande ligneuse.
// Règle de placement : grille jitterée de `spacing` m ; un arbre n'est posé que sur un nœud boisé, hors pente raide, hors routes, chemins et sentiers
// (largeur de la voie + `margeVoie`), hors emprise de bâtiment. Le choix feuillu / conifère suit le type BD TOPO ; pour « Bois » et « mixte » (types
// non tranchés) c'est un tirage fixe (`PART_CONIFERE_*`) : CHOIX LOCAL, pas une donnée de l'IGN.

/** Lit `foret.bin` (Node : fichier ; navigateur : fetch relatif à ce module). Renvoie un Uint8Array de n × n octets ou null si absent. */
export async function loadForet(nom = "foret") {
  const u = new URL(`./data/${nom}.bin`, import.meta.url);
  const node = typeof window === "undefined" && typeof process !== "undefined";
  try {
    if (node) { const fs = await import("node:fs/promises"), url = await import("node:url"); const b = await fs.readFile(url.fileURLToPath(u)); return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); }
    const r = await fetch(u);
    if (!r.ok) throw new Error(String(r.status));
    return new Uint8Array(await r.arrayBuffer());
  } catch (e) { return null; }
}

export const TYPE = { RIEN: 0, BOIS: 1, FEUILLUS: 2, CONIFERES: 3, MIXTE: 4, OUVERTE: 5, LANDE: 6 };
/** Probabilité de conifère quand le type BD TOPO ne tranche pas (choix local). */
export const PART_CONIFERE = { [TYPE.BOIS]: 0.5, [TYPE.MIXTE]: 0.5, [TYPE.OUVERTE]: 0.5 };
/** Densité relative par type (1 = pleine grille) et échelle des arbres : la lande est clairsemée et basse. */
export const DENSITE = { [TYPE.BOIS]: 1, [TYPE.FEUILLUS]: 1, [TYPE.CONIFERES]: 1, [TYPE.MIXTE]: 1, [TYPE.OUVERTE]: 0.45, [TYPE.LANDE]: 0.3 };
export const ECHELLE = { [TYPE.LANDE]: 0.55 };
/** Demi-largeur (m) par défaut d'une voie quand la BD TOPO n'en donne pas (même ordre de grandeur que ROUTE_STYLE de vercors-mesh.js). */
export const DEMI_LARGEUR = { "Route à 1 chaussée": 3, "Route à 2 chaussées": 6, "Type autoroutier": 7, "Rond-point": 3, "Route empierrée": 2, Chemin: 1.5, Sentier: 0.6, Escalier: 0.8 };

/** Hachage déterministe 0..1 de deux entiers et d'une graine. */
export function h01(a, b, s = 0) {
  let h = Math.imul(a | 0, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul((s | 0) + 0x165667b1, 0x27d4eb2f);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function pointDansPoly(x, z, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > z) !== (pts[j][1] > z) && x < ((pts[j][0] - pts[i][0]) * (z - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c;
  return c;
}

/** Index spatial des voies (segments) : `distanceMin(x, z, rayonMax)` renvoie vrai si un segment est à moins de (demi-largeur + marge). */
export function indexerVoies(routes, margeVoie = 2.2, cell = 24) {
  const cells = new Map(), key = (i, j) => i * 100003 + j;
  for (const r of routes ?? []) {
    const l = r.largeurJeu ?? r.largeur; // `largeurJeu` : largeur de chaussée dessinée (Elsa, #515), quand elle existe
    const hw = (l > 0 ? Math.min(l, 20) / 2 : DEMI_LARGEUR[r.nature] ?? 2.5) + margeVoie;
    for (let k = 0; k + 1 < r.pts.length; k++) {
      const [ax, az] = r.pts[k], [bx, bz] = r.pts[k + 1], seg = { ax, az, bx, bz, hw2: hw * hw, dx: bx - ax, dz: bz - az, l2: (bx - ax) ** 2 + (bz - az) ** 2 || 1e-9 };
      for (let i = Math.floor((Math.min(ax, bx) - hw) / cell); i <= Math.floor((Math.max(ax, bx) + hw) / cell); i++)
        for (let j = Math.floor((Math.min(az, bz) - hw) / cell); j <= Math.floor((Math.max(az, bz) + hw) / cell); j++) { const kk = key(i, j); (cells.get(kk) ?? cells.set(kk, []).get(kk)).push(seg); }
    }
  }
  return (x, z) => {
    for (const s of cells.get(key(Math.floor(x / cell), Math.floor(z / cell))) ?? []) {
      const t = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2)), px = s.ax + s.dx * t - x, pz = s.az + s.dz * t - z;
      if (px * px + pz * pz < s.hw2) return true;
    }
    return false;
  };
}

/** Index spatial des bâtiments : `estDedans(x, z)` (emprise exacte). */
export function indexerBatiments(bati, cell = 50) {
  const cells = new Map(), key = (i, j) => i * 100003 + j;
  for (const b of bati ?? []) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of b.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j++) { const kk = key(i, j); (cells.get(kk) ?? cells.set(kk, []).get(kk)).push({ pts: b.pts, x0, x1, z0, z1 }); }
  }
  return (x, z) => { for (const b of cells.get(key(Math.floor(x / cell), Math.floor(z / cell))) ?? []) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && pointDansPoly(x, z, b.pts)) return true; return false; };
}

/**
 * Place les arbres. @param {{ meta, foret: Uint8Array, terrain }} d  (terrain : getHeightAt, getNormalAt, real.routes, real.batiments)
 * @param {{ spacing?: number, minNormalY?: number, seed?: number }} [o]
 * @returns {{ feuillus: Array<{x,z,y,ry,s}>, coniferes: Array<{x,z,y,ry,s}>, stats: object }}
 */
export function placerArbres({ meta, foret, terrain }, { spacing = 8, minNormalY = 0.5, seed = 1, margeVoie = 2.2, margeEau = 2 } = {}) {
  const n = meta.colonnes, cell = meta.pas, half = meta.tailleM / 2;
  const surVoie = indexerVoies(terrain.real?.routes, margeVoie), surBati = indexerBatiments(terrain.real?.batiments);
  // Cours d'eau (BD TOPO, sans largeur) : aucun tronc à moins de `margeEau` m de l'axe (relevé de Me, 2026-12-25).
  const surEau = indexerVoies((terrain.real?.hydro ?? []).map((h) => ({ pts: h.pts, largeur: 0.001 })), margeEau);
  const out = { feuillus: [], coniferes: [] };
  const st = { candidats: 0, boises: 0, refuses: { pente: 0, voie: 0, eau: 0, batiment: 0, densite: 0 }, parType: {} };
  const code = (x, z) => { const i = Math.round((x + half) / cell), j = Math.round((z + half) / cell); return i < 0 || j < 0 || i >= n || j >= n ? 0 : foret[j * n + i]; };
  const k0 = Math.floor(-half / spacing), k1 = Math.ceil(half / spacing);
  for (let gi = k0; gi < k1; gi++) for (let gj = k0; gj < k1; gj++) {
    st.candidats++;
    const x = (gi + 0.15 + 0.7 * h01(gi, gj, seed)) * spacing, z = (gj + 0.15 + 0.7 * h01(gi, gj, seed + 1)) * spacing;
    if (x < -half + 4 || x > half - 4 || z < -half + 4 || z > half - 4) continue;
    const c = code(x, z);
    if (!c) continue;
    st.boises++;
    if (h01(gi, gj, seed + 2) > (DENSITE[c] ?? 1)) { st.refuses.densite++; continue; }
    if (terrain.getNormalAt(x, z).y < minNormalY) { st.refuses.pente++; continue; }
    if (surVoie(x, z)) { st.refuses.voie++; continue; }
    if (surEau(x, z)) { st.refuses.eau++; continue; }
    if (surBati(x, z) || surBati(x + 3, z) || surBati(x - 3, z) || surBati(x, z + 3) || surBati(x, z - 3)) { st.refuses.batiment++; continue; }
    const coni = c === TYPE.CONIFERES ? true : c === TYPE.FEUILLUS ? false : c === TYPE.LANDE ? false : h01(gi, gj, seed + 3) < (PART_CONIFERE[c] ?? 0.5);
    const s = (0.78 + 0.55 * h01(gi, gj, seed + 4)) * (ECHELLE[c] ?? 1);
    (coni ? out.coniferes : out.feuillus).push({ x, z, y: terrain.getHeightAt(x, z) - 0.15, ry: h01(gi, gj, seed + 5) * Math.PI * 2, s });
    st.parType[c] = (st.parType[c] ?? 0) + 1;
  }
  return { ...out, stats: { ...st, feuillus: out.feuillus.length, coniferes: out.coniferes.length } };
}

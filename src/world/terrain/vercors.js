// Terrain « Vercors » (Elsa, Issue #331) : le relief RÉEL de Villard-de-Lans (IGN RGE ALTI 5 m) derrière la MÊME interface que le terrain
// procédural de `core.js` (getHeightAt, getNormalAt, getZoneAt, getWaterLevelAt, getSpawnPoints, getRoadGraph, bounds...), pour que le maillage, la
// minimap et les autres modules n'aient rien à savoir. Pur (aucun Three.js, aucun DOM) : testable sous Node. Activé par `?carte=vercors`
// (voir index.js) ; la carte « Baie-Nova » reste celle par défaut. Données : `data/villard-5m.i16` + `.json`, produites hors ligne par
// `tools/vercors_fenetre.py` (le jeu ne lit ni GeoTIFF ni GPKG). Source : IGN, Licence Ouverte 2.0.
//
// Repère : origine = nœud central de la fenêtre (Villard-de-Lans), x = Est, z = SUD, y = altitude réelle - meta.offsetY (le point le plus bas
// de la fenêtre est à 2 m ; `realAltitude(y)` redonne l'altitude IGN). Fenêtre de 2 400 m = le monde du jeu (`map.size`).

import { ZONES, clamp } from "./commun.js";
import { groundColorLinear } from "../../style/index.js";
import { buildRealRoadGraph } from "./vercors-roads.js";
import { createPlacementCheck } from "./vercors-placement.js";
import { annoterLargeurs } from "./vercors-profil.js";

/** Lit les données de la fenêtre : { meta, grid:Int16Array, occ, routes, bati, hydro } (Node : fichiers ; navigateur : fetch relatif à ce module). Les couches facultatives absentes valent null. */
export async function loadVercorsData(nom = "villard-5m") {
  const u = (ext) => new URL(`./data/${nom}.${ext}`, import.meta.url);
  const node = typeof window === "undefined" && typeof process !== "undefined";
  const fs = node ? await import("node:fs/promises") : null, url = node ? await import("node:url") : null;
  const bytes = async (ext, required) => {
    try {
      if (node) return await fs.readFile(url.fileURLToPath(u(ext)));
      const r = await fetch(u(ext));
      if (!r.ok) throw new Error(String(r.status));
      return new Uint8Array(await r.arrayBuffer());
    } catch (e) { if (required) throw new Error(`relief Vercors introuvable (${nom}.${ext} : ${e.message})`); return null; }
  };
  const json = async (ext) => { const b = await bytes(ext, false); return b ? JSON.parse(new TextDecoder().decode(b)) : null; };
  const [raw, meta, occ, routes, bati, hydro] = await Promise.all([bytes("i16", true), json("json"), bytes("occ.bin", false), json("routes.json"), json("bati.json"), json("hydro.json")]);
  if (!meta) throw new Error(`relief Vercors introuvable (${nom}.json)`);
  const grid = new Int16Array(meta.colonnes * meta.lignes);
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  for (let i = 0; i < grid.length; i++) grid[i] = dv.getInt16(i * 2, true);
  return { meta, grid, occ: occ ? new Uint8Array(occ.buffer, occ.byteOffset, occ.byteLength) : null, routes, bati, hydro };
}

const NO_ROADS = () => ({ nodes: [], edges: [], blocks: [], crosswalks: [], roundabouts: [], getEdge: () => undefined, getNode: () => undefined });

/**
 * @param {{ meta: object, grid: Int16Array }} data  voir loadVercorsData
 * @param {{ roads?: object }} [opts]  `roads` : graphe routier (même forme que roads.js) ; par défaut aucune route
 */
export function createVercorsTerrain({ meta, grid, occ = null, routes = null, bati = null, hydro = null }, opts = {}) {
  const n = meta.colonnes, cell = meta.pas, half = meta.tailleM / 2, offset = meta.offsetY;
  const map = { name: `Vercors — ${meta.nom}`, size: meta.tailleM, half, seaLevel: -1000, cellSize: cell, seed: 1337, chunkSize: 200 }; // seed, chunkSize : lus par le maillage et le sol (sans eux, sol blanc) ; pas d'import de map.js (#486)
  // Hauteur (m) au nœud (i, j) : i = colonne (Est), j = ligne (Sud, donc z croissant).
  const node = (i, j) => grid[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)] / 10 - offset;
  /** Relief : interpolation bilinéaire sur la grille de 5 m (hors fenêtre : bord prolongé). */
  const bareHeight = (x, z) => {
    const u = clamp((x + half) / cell, 0, n - 1), v = clamp((z + half) / cell, 0, n - 1);
    const i = Math.min(n - 2, Math.floor(u)), j = Math.min(n - 2, Math.floor(v)), fu = u - i, fv = v - j;
    const a = node(i, j), b = node(i + 1, j), c = node(i, j + 1), d = node(i + 1, j + 1);
    return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv;
  };
  const normalFrom = (hf) => (x, z) => {
    const e = cell / 2, nx = hf(x - e, z) - hf(x + e, z), nz = hf(x, z - e) - hf(x, z + e), l = Math.hypot(nx, 2 * e, nz);
    return { x: nx / l, y: (2 * e) / l, z: nz / l };
  };
  // Extensions (Soren : ponts et eau). Un module ajoute un fournisseur ; sans fournisseur, rien ne change (sol nu, pas d'eau).
  const deckProviders = [], waterProviders = [];
  /** Surface où l'on se tient : le tablier d'un pont si un fournisseur en donne un (fn(x, z) → hauteur ou null), sinon le sol nu. */
  const getHeightAt = (x, z) => {
    for (let i = 0; i < deckProviders.length; i++) { const y = deckProviders[i](x, z); if (y !== null && y !== undefined) return y; }
    return bareHeight(x, z);
  };
  const getWaterLevelAt = (x, z) => {
    for (let i = 0; i < waterProviders.length; i++) { const y = waterProviders[i](x, z); if (y !== null && y !== undefined) return y; }
    return null;
  };
  let placement = null; // index de pose, construit à la première demande
  const addProvider = (list, fn) => { list.push(fn); return () => { const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); }; };
  if (routes) annoterLargeurs(routes); // `largeurJeu` sur chaque tronçon (#515) : lue par le graphe, le ruban et checkPlacement ; crochet pour trottoirs et marquages
  const roads = opts.roads ?? (routes ? buildRealRoadGraph(routes, getHeightAt) : NO_ROADS());
  const getNormalAt = normalFrom(getHeightAt);
  // Zones d'après l'altitude réelle et la pente (provisoire, avant l'occupation du sol de la BD TOPO) : plateau, versants rocheux, crêtes.
  const zoneAt = (x, z) => {
    const h = bareHeight(x, z) + offset, slope = 1 - getNormalAt(x, z).y;
    return slope > 0.16 || h > 1230 ? "mountain" : slope > 0.06 || h > 1100 ? "hills" : "countryside";
  };
  const bounds = { minX: -half, maxX: half, minZ: -half, maxZ: half };
  const y0 = bareHeight(0, 0);
  // Apparition : sur la route goudronnée la plus proche du centre qui ne traverse aucun bâtiment (sinon au centre de la fenêtre).
  const inPoly = (x, z, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > z) !== (pts[j][1] > z) && x < ((pts[j][0] - pts[i][0]) * (z - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c; return c; };
  const inBuilding = (x, z) => !!bati?.some((b) => inPoly(x, z, b.pts));
  const findSpawn = () => {
    const ASPHALT = new Set(["Route à 1 chaussée", "Route à 2 chaussées", "Type autoroutier"]);
    let best = null;
    for (const r of routes ?? []) {
      if (!ASPHALT.has(r.nature) || r.pont) continue;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], l = Math.hypot(bx - ax, bz - az);
        if (l < 12) continue; // il faut la place d'une voiture
        const mx = (ax + bx) / 2, mz = (az + bz) / 2, d = Math.hypot(mx, mz);
        if ((!best || d < best.d) && !inBuilding(mx, mz)) best = { d, x: mx, z: mz, dx: (bx - ax) / l, dz: (bz - az) / l };
      }
    }
    return best;
  };
  const getSpawnPoints = () => {
    const sp = findSpawn();
    if (!sp) return { player: { x: 9, y: bareHeight(9, 9), z: 9, forward: { x: 0, z: 1 }, heading: 0 }, vehicles: [] };
    const hd = (dx, dz) => Math.atan2(dx, dz), at = (x, z, dx, dz) => ({ x, y: bareHeight(x, z), z, forward: { x: dx, z: dz }, heading: hd(dx, dz) });
    return { player: at(sp.x - sp.dz * 4, sp.z + sp.dx * 4, sp.dx, sp.dz), vehicles: [at(sp.x + sp.dx * 4 - sp.dz * 1.6, sp.z + sp.dz * 4 + sp.dx * 1.6, sp.dx, sp.dz), at(sp.x - sp.dx * 6 + sp.dz * 1.6, sp.z - sp.dz * 6 - sp.dx * 1.6, -sp.dx, -sp.dz)] };
  };
  // Occupation du sol (BD TOPO) : 0 prairie, 1 forêt, 2 eau ; lissée (bilinéaire) pour que les lisières ne soient pas en escalier.
  const occAt = (x, z) => {
    if (!occ) return 0;
    const u = clamp((x + half) / cell, 0, n - 1), v = clamp((z + half) / cell, 0, n - 1), i = Math.min(n - 2, Math.floor(u)), j = Math.min(n - 2, Math.floor(v)), fu = u - i, fv = v - j;
    const f = (a, b) => occ[b * n + a] === 1 ? 1 : 0, w = (a, b) => occ[b * n + a] === 2 ? 1 : 0;
    const lerp2 = (q) => q(i, j) * (1 - fu) * (1 - fv) + q(i + 1, j) * fu * (1 - fv) + q(i, j + 1) * (1 - fu) * fv + q(i + 1, j + 1) * fu * fv;
    return { forest: lerp2(f), water: lerp2(w) };
  };
  // La bibliothèque de style règle ses teintes sur la hauteur de la carte de Baie-Nova (montagne de 230 m) : on lui donne une hauteur de style
  // (prairie basse) et on mélange nous-mêmes forêt, roche et eau. Pente = 1 - normale.y.
  const gIn = { x: 0, z: 0, h: 0, slope: 0, zone: "countryside", desertW: 0, lakeDepth: 0, urbanW: 0, residential: 1, coast: 1e4, beachWidth: 0 }, gGrass = [0, 0, 0], gRock = [0, 0, 0];
  const FOREST = [0.42, 0.56, 0.4], WATER = [0.07, 0.2, 0.27]; // facteur sur la prairie (garde les taches) ; eau : teinte du fond
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  return {
    map, zones: ZONES, bounds, roads, meta,
    town: { name: "Villard-de-Lans", x: 0, z: 0, y: y0, half: 0 },
    rivers: [], river: { radius: 0, points: [] }, desert: { x: 1e5, z: 1e5, radius: 0 }, lake: { x: 1e5, z: 1e5, radius: 0, level: -1e4 },
    getHeightAt, getNormalAt, getZoneAt: zoneAt, getWaterLevelAt, isInsideMap: (x, z) => x >= -half && x <= half && z >= -half && z <= half,
    isWater: (x, z) => getWaterLevelAt(x, z) !== null, getSpawnPoints,
    bare: { getHeightAt: bareHeight, getNormalAt: normalFrom(bareHeight), getZoneAt: zoneAt }, // sol nu : jamais le tablier (le maillage du sol s'en sert)
    bridges: [], isSidewalk: () => false, base: null, restrictedZones: [], isRestricted: () => null, roundabouts: [],
    getRoadGraph: () => roads, getBlocks: () => roads.blocks, getCrosswalks: () => roads.crosswalks, getZoneInfo: (x, z) => ZONES[zoneAt(x, z)],
    /** Altitude IGN réelle (m) d'une hauteur du jeu. */
    realAltitude: (y) => y + offset,
    /** Couleur du sol (linéaire, dans `out` THREE.Color) : le maillage l'utilise à la place de la ville et du désert de Baie-Nova. */
    groundColorAt(x, z, h, normal, out) {
      const alt = h + offset, slope = 1 - normal.y, o = occAt(x, z);
      gIn.x = x; gIn.z = z; gIn.slope = 0; gIn.h = clamp((alt - 1000) * 0.04, 0, 12); // prairie verte, un peu plus sèche en altitude
      groundColorLinear(gIn, gGrass);
      gIn.slope = 0.4; gIn.h = 300; groundColorLinear(gIn, gRock); // gris calcaire
      const fo = o ? o.forest : 0, rock = Math.max(sstep(0.14, 0.3, slope), sstep(1235, 1290, alt));
      let r = gGrass[0] * (1 - fo + fo * FOREST[0]), g = gGrass[1] * (1 - fo + fo * FOREST[1]), b = gGrass[2] * (1 - fo + fo * FOREST[2]);
      const wt = o ? Math.min(1, o.water * 1.5) : 0;
      r += (WATER[0] - r) * wt; g += (WATER[1] - g) * wt; b += (WATER[2] - b) * wt;
      return out.setRGB(r + (gRock[0] - r) * rock, g + (gRock[1] - g) * rock, b + (gRock[2] - b) * rock);
    },
    /** Données réelles de la fenêtre (repère du jeu) pour les modules qui posent routes et bâtiments : voir le JSON (`tools/vercors_couches.py`). */
    real: { routes, batiments: bati, hydro, occupation: occAt },
    attribution: "Source : IGN (RGE ALTI, BD TOPO), Licence Ouverte 2.0", // à afficher dans les crédits du jeu quand la carte est active
    /** Points d'extension publics (Soren, `src/world/terrain/vercors-eau/`). Chaque `add…` renvoie la fonction qui retire le fournisseur.
     *  - addDeckProvider(fn) : fn(x, z) → hauteur du tablier (m, repère du jeu) ou null hors pont ; devient `getHeightAt` (pas `bare.*`, qui reste le sol nu).
     *  - addWaterProvider(fn) : fn(x, z) → niveau de la surface de l'eau (m) si le point est sous l'eau, sinon null ; alimente `isWater` et `getWaterLevelAt`.
     *  Pour les ponts : pousser aussi leur description dans `terrain.bridges` (même forme que Baie-Nova, voir ma fiche) et les cours d'eau dans `terrain.rivers`. */
    /** Contrôle de pose (#347, règle 3) : `checkPlacement(x, z, marge = 0)` → "batiment" | "route" | "eau" | null (libre). `marge` : rayon de l'objet (m).
     *  Routes (toutes natures, ponts compris, largeur du ruban), emprises de bâtiments, cours d'eau (demi-largeur 1,5 m), eau de l'occupation du sol et des fournisseurs d'eau. */
    checkPlacement: (x, z, marge = 0) => (placement ??= createPlacementCheck({ routes: routes ?? [], bati: bati ?? [], hydro: hydro ?? [], eau: (px, pz) => getWaterLevelAt(px, pz) !== null, occAt }))(x, z, marge),
    /** Natures de routes à NE PAS dessiner (ensemble modifiable, ex. `terrain.hiddenRoadNatures.add("Sentier")` : Camille redessine les sentiers lissés).
     *  Lu par `mesh.js` à la construction de chaque lot de routes : n'agit que sur les lots pas encore construits, donc à régler dès l'initialisation.
     *  Ne touche ni au graphe routier, ni à `real.routes`, ni à `checkPlacement` : les sentiers restent des chemins réels. */
    hiddenRoadNatures: new Set(),
    /** Indices (dans `real.batiments`) des emprises à NE PAS dessiner en boîtes, parce qu'un autre module les remplace (#624). Lu à la construction de chaque lot :
     *  à remplir AVANT. Ne touche ni aux données, ni à `checkPlacement` (l'emprise reste un bâtiment). */
    hiddenBuildings: new Set(),
    addDeckProvider: (fn) => addProvider(deckProviders, fn),
    addWaterProvider: (fn) => addProvider(waterProviders, fn),
    noWater: true, // pas de mer, de lac ni de ruisseau tant que l'hydrographie de la BD TOPO n'est pas branchée
  };
}

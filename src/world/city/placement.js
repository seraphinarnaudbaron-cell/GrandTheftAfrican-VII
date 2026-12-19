// Modèle de placement : où peut-on poser un objet dans la ville sans casser le moteur ? (logique pure, testable sous Node)
//
// Les concepteurs de zone (Aristide) écrivent des fichiers `{ asset, x, z, ry, echelle, note }` ; ce module dit si chaque
// entrée est posable (`canPlace`) ou pourquoi non, propose des emplacements libres sur les trottoirs (`sidewalkSlots`) et
// valide un fichier entier (`validateLayout`). Aucune dépendance à Three.js ni au jeu.
//
// Zones (repère du jeu, mètres) :
//   lot      : intérieur d'un bloc (pelouse, cour) ;  park / plaza : parc ou place ;  sidewalk : bande de 3 m autour du bloc ;
//   corner   : coin de rue (≤ 5 m du coin du bloc) : panneaux de stop, feux de Boris, passages piétons d'Elsa → interdit par défaut ;
//   road     : chaussée ;  camp : intérieur du camp militaire ;  outside : hors de la grille.

import { quarterOf, buildingTouches, parkContains } from "./layout.js";

export const SIDEWALK_WIDTH = 3;        // m : bande entre le bord du bloc et la chaussée (même valeur que Elsa)
export const CORNER_CLEARANCE = 5;      // m : rayon réservé autour de chaque coin de bloc
export const ROAD_REACH = 20;           // m : au-delà du bord du bloc le plus proche, c'est « outside »
export const DEFAULT_ALLOW = ["sidewalk", "lot", "park", "plaza"];
// Budgets proposés (à confirmer avec Boris / mesures GPU #128) : avertissements, pas des erreurs.
// `maxTriangles` : coût cumulé des assets posés (catalogue `triangles` × exemplaires) ; 60 000 = la marge déjà annoncée pour le kit de façades.
export const BUDGET = { maxInstances: 3000, maxAssetTypes: 24, maxTriangles: 60000 };

const PROP_RADIUS = { lamp: 0.35, sign: 0.3, bench: 0.9 }; // m, emprise au sol utile des props existants
const TREE_RADIUS = 0.4;                                   // m : le tronc (la couronne est en l'air)

const CELL = 20;
const key = (i, j) => i * 100003 + j;

/** Index à cases de 20 m de boîtes { minX, maxX, minZ, maxZ, ... } ; `near(x, z, r)` rend celles qui touchent le disque. */
function gridOf(items) {
  const g = new Map();
  for (const it of items) {
    for (let i = Math.floor(it.minX / CELL); i <= Math.floor(it.maxX / CELL); i++) {
      for (let j = Math.floor(it.minZ / CELL); j <= Math.floor(it.maxZ / CELL); j++) (g.get(key(i, j)) ?? g.set(key(i, j), []).get(key(i, j))).push(it);
    }
  }
  return {
    near(x, z, r) {
      const seen = new Set(), out = [];
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
        for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
          for (const it of g.get(key(i, j)) ?? []) {
            if (seen.has(it)) continue;
            seen.add(it);
            if (x + r > it.minX && x - r < it.maxX && z + r > it.minZ && z - r < it.maxZ) out.push(it);
          }
        }
      }
      return out;
    },
  };
}

/**
 * Construit le modèle à partir des données de la ville.
 * @param {{ blocks: object[], buildings: object[], parks?: object[], props?: object[], trees?: object[] }} city
 */
export function createPlacementModel({ blocks, buildings, parks = [], props = [], trees = [], pois = [] }) {
  // Obstacles « durs » : emprise des étages, garages (pleins) et haies ; chacun garde sa nature et son identifiant.
  const solids = [];
  for (const b of buildings) {
    for (const t of b.tiers) solids.push({ kind: "building", id: `building:${b.id}`, minX: b.cx - t.w / 2, maxX: b.cx + t.w / 2, minZ: b.cz - t.d / 2, maxZ: b.cz + t.d / 2 });
    for (const d of b.details ?? []) if (d.solid || d.type === "hedge") solids.push({ kind: d.type === "hedge" ? "hedge" : "building", id: `building:${b.id}:${d.type}`, minX: d.minX, maxX: d.maxX, minZ: d.minZ, maxZ: d.maxZ });
  }
  const solidGrid = gridOf(solids);
  // Lieux désignés (hôpital, police, boutiques) et camp : jamais remplaçables par un bâtiment importé.
  const keepIds = new Set(pois.map((p) => p.buildingId));
  const replaceable = (b) => !keepIds.has(b.id) && b.quarter !== "military";
  const solidIdsOf = (b) => [`building:${b.id}`, ...(b.details ?? []).filter((d) => d.solid || d.type === "hedge").map((d) => `building:${b.id}:${d.type}`)];
  const small = [
    ...props.map((p) => { const r = PROP_RADIUS[p.type] ?? 0.4; return { kind: "prop", id: p.id ?? `${p.type}@${p.x.toFixed(1)},${p.z.toFixed(1)}`, minX: p.x - r, maxX: p.x + r, minZ: p.z - r, maxZ: p.z + r }; }),
    ...trees.map((t) => ({ kind: "tree", id: t.id ?? `tree@${t.x.toFixed(1)},${t.z.toFixed(1)}`, minX: t.x - TREE_RADIUS, maxX: t.x + TREE_RADIUS, minZ: t.z - TREE_RADIUS, maxZ: t.z + TREE_RADIUS })),
  ];
  const smallGrid = gridOf(small);

  /** Zone d'un point : { zone, blockId, quarter? } (sans tenir compte des obstacles). */
  function zoneOf(x, z) {
    let best = null, bd = Infinity;
    for (const b of blocks) {
      // Distance de Chebyshev (anneau carré), comme `terrain.isSidewalk` d'Elsa : les coins du trottoir ne sont pas arrondis.
      const dx = Math.max(b.minX - x, 0, x - b.maxX), dz = Math.max(b.minZ - z, 0, z - b.maxZ), d = Math.max(dx, dz);
      if (d === 0) {
        if (b.area === "military") return { zone: "camp", blockId: b.id };
        const park = parks.find((p) => p.blockId === b.id && Math.abs(x - p.cx) <= p.w / 2 && Math.abs(z - p.cz) <= p.d / 2);
        return { zone: park ? (park.kind === "plaza" ? "plaza" : "park") : "lot", blockId: b.id };
      }
      if (d < bd) { bd = d; best = { b, dx, dz }; }
    }
    if (!best || bd > ROAD_REACH) return { zone: "outside", blockId: null };
    const { b } = best;
    const nearCorner = [[b.minX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.minZ], [b.maxX, b.maxZ]].some(([px, pz]) => Math.hypot(x - px, z - pz) <= CORNER_CLEARANCE);
    if (b.area === "military") return { zone: "outside", blockId: b.id }; // autour du camp : l'enceinte et la route d'Elsa
    if (bd <= SIDEWALK_WIDTH) return { zone: nearCorner || (best.dx > 0 && best.dz > 0) ? "corner" : "sidewalk", blockId: b.id, edgeDistance: bd };
    return { zone: "road", blockId: b.id, edgeDistance: bd };
  }

  /**
   * Peut-on poser un objet d'emprise `r` (rayon, m) en (x, z) ?
   * @returns {{ ok: boolean, zone: string, reason?: string, with?: string }}
   */
  function canPlace(x, z, { r = 0.5, allow = DEFAULT_ALLOW, clearance = 0.3, ignore = [] } = {}) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(r)) return { ok: false, zone: "outside", reason: "invalid" };
    const z0 = zoneOf(x, z);
    if (!allow.includes(z0.zone)) return { ok: false, zone: z0.zone, reason: z0.zone };
    if (z0.zone === "sidewalk" && z0.edgeDistance + r > SIDEWALK_WIDTH) return { ok: false, zone: z0.zone, reason: "sidewalk-edge" }; // déborderait sur la chaussée
    const reach = r + clearance;
    for (const o of solidGrid.near(x, z, reach)) if (!ignore.includes(o.id)) return { ok: false, zone: z0.zone, reason: o.kind, with: o.id };
    for (const o of smallGrid.near(x, z, reach)) if (!ignore.includes(o.id)) return { ok: false, zone: z0.zone, reason: o.kind, with: o.id };
    return { ok: true, zone: z0.zone };
  }

  /**
   * Emplacements libres le long des trottoirs, tous les `step` m, au milieu de la bande, hors coins et hors props existants.
   * `heading` regarde la chaussée (avant = (sin h, cos h)). Identifiants stables : `slot:b<bloc>:e<côté>:<rang>`.
   */
  function sidewalkSlots({ step = 9, r = 0.5 } = {}) {
    const out = [], mid = SIDEWALK_WIDTH / 2;
    for (const b of blocks) {
      if (b.area === "military") continue;
      const edges = [
        { n: [-1, 0], a: [b.minX - mid, b.minZ], b: [b.minX - mid, b.maxZ] }, { n: [1, 0], a: [b.maxX + mid, b.minZ], b: [b.maxX + mid, b.maxZ] },
        { n: [0, -1], a: [b.minX, b.minZ - mid], b: [b.maxX, b.minZ - mid] }, { n: [0, 1], a: [b.minX, b.maxZ + mid], b: [b.maxX, b.maxZ + mid] },
      ];
      edges.forEach((e, ei) => {
        const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), from = CORNER_CLEARANCE + 1, to = len - CORNER_CLEARANCE - 1;
        let k = 0;
        for (let t = from; t <= to; t += step, k++) {
          const x = e.a[0] + ((e.b[0] - e.a[0]) / len) * t, zz = e.a[1] + ((e.b[1] - e.a[1]) / len) * t;
          if (!canPlace(x, zz, { r }).ok) continue;
          out.push({ id: `slot:b${b.id}:e${ei}:${k}`, x, y: b.y, z: zz, heading: Math.atan2(e.n[0], e.n[1]), blockId: b.id });
        }
      });
    }
    return out;
  }

  /**
   * Valide un fichier de placement `[{ asset, x, z, ry, echelle, note, r? }]`.
   * `footprints` : { [assetId]: rayon en m } (par exemple depuis `taille_m` du catalogue) ; à défaut `entry.r` puis 0,5 m.
   * `triangles` : { [assetId]: nombre de triangles } (catalogue) : `stats.triangles` cumule `triangles × exemplaires`, `stats.unknownTriangles`
   * compte les entrées dont l'asset est absent de la table (coût non connu, donc non compté).
   * @returns {{ ok: boolean, violations: object[], warnings: object[], stats: { total: number, byAsset: object, replacedBuildings: number }, replaces: Array<{ index: number, asset: string, buildings: number[] }> }}
   */
  function validateLayout(entries, { footprints = {}, triangles = {}, allow = DEFAULT_ALLOW } = {}) {
    const violations = [], warnings = [], byAsset = {}, placed = [], replaces = [], replacedIds = new Set(), replacedParks = new Set();
    entries.forEach((e, index) => {
      const bad = (reason, extra = {}) => violations.push({ index, asset: e?.asset, reason, ...extra });
      if (!e || typeof e.asset !== "string" || !e.asset) return bad("asset-manquant");
      if (![e.x, e.z].every(Number.isFinite)) return bad("coordonnees-invalides");
      if (e.ry !== undefined && !Number.isFinite(e.ry)) return bad("ry-invalide");
      if (e.echelle !== undefined && !(Number.isFinite(e.echelle) && e.echelle > 0)) return bad("echelle-invalide");
      const r = (footprints[e.asset] ?? e.r ?? 0.5) * (e.echelle ?? 1);
      byAsset[e.asset] = (byAsset[e.asset] ?? 0) + 1;
      // `remplace: true` : le bâtiment importé prend la place des bâtiments GÉNÉRÉS qu'il touche (hors lieux désignés et camp) ;
      // ceux-ci sont retirés au chargement (`api.replaceBuildings`). Les autres obstacles (route, coin, props, voisins non touchés) restent des refus.
      let ignore = [];
      if (e.remplace) {
        const touched = buildings.filter((b) => replaceable(b) && buildingTouches(b, e.x, e.z, r + 0.3));
        ignore = touched.flatMap(solidIdsOf);
        if (touched.length) replaces.push({ index, asset: e.asset, buildings: touched.map((b) => b.id) });
        for (const b of touched) replacedIds.add(b.id);
      }
      // Un parc dont l'emprise contient le centre de l'entrée est retiré en entier (pelouse, arbres, bancs) : ses arbres et bancs ne comptent plus comme obstacles.
      if (e.remplace) {
        const pk = parks.filter((q) => parkContains(q, e.x, e.z));
        for (const q of pk) { ignore = ignore.concat(q.trees.map((t) => t.id), q.benches.map((_, i) => `park${q.id}:bench:${i}`)); replacedParks.add(q.id); }
        if (pk.length) replaces.push({ index, asset: e.asset, parks: pk.map((q) => q.id) });
      }
      const res = canPlace(e.x, e.z, { r, allow, ignore });
      if (!res.ok) bad(res.reason, { zone: res.zone, ...(res.with ? { with: res.with } : {}), x: e.x, z: e.z });
      for (const o of placed) {
        if (Math.hypot(o.x - e.x, o.z - e.z) < (o.r + r) * 0.9) { bad("chevauchement", { with: `entrée ${o.index}`, x: e.x, z: e.z }); break; }
      }
      placed.push({ x: e.x, z: e.z, r, index });
    });
    let tris = 0, unknownTriangles = 0;
    for (const [a, n] of Object.entries(byAsset)) { if (Number.isFinite(triangles[a])) tris += triangles[a] * n; else unknownTriangles += n; }
    const types = Object.keys(byAsset).length;
    if (entries.length > BUDGET.maxInstances) warnings.push({ reason: "budget-instances", detail: `${entries.length} > ${BUDGET.maxInstances}` });
    if (types > BUDGET.maxAssetTypes) warnings.push({ reason: "budget-types", detail: `${types} > ${BUDGET.maxAssetTypes}` });
    if (tris > BUDGET.maxTriangles) warnings.push({ reason: "budget-triangles", detail: `${tris} > ${BUDGET.maxTriangles}` });
    return { ok: violations.length === 0, violations, warnings, stats: { total: entries.length, byAsset, triangles: tris, unknownTriangles, replacedBuildings: replacedIds.size, replacedParks: replacedParks.size }, replaces };
  }

  /** Zones de remplacement `{ x, z, r, index }` des entrées marquées `remplace: true` (rayon = emprise du catalogue × échelle, sinon `r`, sinon 0,5 m). */
  function replacementAreas(entries, { footprints = {} } = {}) {
    const out = [];
    entries.forEach((e, index) => {
      if (!e?.remplace || ![e.x, e.z].every(Number.isFinite)) return;
      out.push({ x: e.x, z: e.z, r: (footprints[e.asset] ?? e.r ?? 0.5) * (Number.isFinite(e.echelle) && e.echelle > 0 ? e.echelle : 1), index });
    });
    return out;
  }

  /**
   * Côté rue d'un objet posé en (x, z), d'emprise `r` : le bord de bloc le plus proche (comme `frontOf` pour les bâtiments de la ville).
   * `avant` = axe local de la façade de l'asset (`'+z'` par défaut ; le catalogue dit « non mesuré » pour la plupart).
   * @returns {{ nx: number, nz: number, side: string, ry: number, blockId: number }|null} `ry` en degrés (rotation autour de Y,
   *   comme `placements.json`) pour que la façade regarde la rue ; null hors d'un bloc.
   */
  function frontAt(x, z, { r = 0, avant = "+z" } = {}) {
    const b = blocks.find((k) => x >= k.minX && x <= k.maxX && z >= k.minZ && z <= k.maxZ);
    if (!b) return null;
    const gaps = [
      { g: x - r - b.minX, nx: -1, nz: 0, side: "-x" }, { g: b.maxX - (x + r), nx: 1, nz: 0, side: "+x" },
      { g: z - r - b.minZ, nx: 0, nz: -1, side: "-z" }, { g: b.maxZ - (z + r), nx: 0, nz: 1, side: "+z" },
    ].sort((p, q) => p.g - q.g)[0];
    const f = { "+z": [0, 1], "-z": [0, -1], "+x": [1, 0], "-x": [-1, 0] }[avant] ?? [0, 1];
    let ry = (Math.atan2(gaps.nx, gaps.nz) - Math.atan2(f[0], f[1])) * 180 / Math.PI; // cap voulu moins cap de la façade locale
    ry = ((ry % 360) + 540) % 360 - 180;
    return { nx: gaps.nx, nz: gaps.nz, side: gaps.side, ry: Math.round(ry * 1000) / 1000, blockId: b.id };
  }

  /**
   * Remplissage glouton : combien d'objets d'emprise `r` (rayon du cercle circonscrit) tiennent dans les blocs choisis sans
   * toucher aux obstacles ? Balaye chaque bloc tous les `step` m ; deux objets restent à ≥ 2r + gap. C'est une borne basse
   * (le glouton n'est pas optimal), déterministe. `quarter` : 'modest', 'heights', 'suburb', 'downtown', 'village'.
   */
  function packSlots({ quarter, r = 0.5, allow = ["lot"], clearance = 0.3, gap = 0.5, step = 2 } = {}) {
    const out = [];
    for (const b of blocks) {
      if (b.area === "military" || (quarter && quarterOf(b) !== quarter)) continue;
      for (let x = b.minX + r; x <= b.maxX - r; x += step) {
        for (let zz = b.minZ + r; zz <= b.maxZ - r; zz += step) {
          if (!canPlace(x, zz, { r, allow, clearance }).ok) continue;
          if (out.some((o) => Math.hypot(o.x - x, o.z - zz) < 2 * r + gap)) continue;
          out.push({ id: `pack:b${b.id}:${out.length}`, x, y: b.y, z: zz, blockId: b.id });
        }
      }
    }
    return out;
  }

  return { zoneOf, canPlace, sidewalkSlots, frontAt, packSlots, validateLayout, replacementAreas };
}

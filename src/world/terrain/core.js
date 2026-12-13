// Terrain « pur » : hauteur finale, normales, zones, graphe de routes.
// Aucune dépendance à Three.js ni au DOM : testable dans Node.

import { MAP, ZONES } from "./map.js";
import { createHeightField } from "./heightmap.js";
import { buildRoadGraph } from "./roads.js";
import { clamp, lerp, smoothstep } from "./noise.js";

const SHOULDER = 1.5; // marge plate de part et d'autre de la chaussée (m)
const BLEND = 26;     // distance de raccord avec le terrain naturel (m)
const CELL = 100;     // taille des cases du hachage spatial (m)

/** Aplanit le terrain sous les routes `flatten` : renvoie (x, z, base) -> hauteur. */
function createFlattener(graph) {
  const segs = graph.edges.filter((e) => e.flatten).map((e) => {
    const halfW = e.width / 2 + SHOULDER;
    return { ...e, halfW, outer: halfW + BLEND, l2: e.length * e.length };
  });
  const cells = new Map();
  const key = (ix, iz) => (ix + 100) * 400 + (iz + 100);
  for (const s of segs) {
    const x0 = Math.min(s.ax, s.bx) - s.outer, x1 = Math.max(s.ax, s.bx) + s.outer;
    const z0 = Math.min(s.az, s.bz) - s.outer, z1 = Math.max(s.az, s.bz) + s.outer;
    for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++)
      for (let iz = Math.floor(z0 / CELL); iz <= Math.floor(z1 / CELL); iz++) {
        const k = key(ix, iz);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(s);
      }
  }
  return function flatten(x, z, base) {
    const list = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return base;
    let bestW = 0, bestH = base;
    for (const s of list) {
      const dx = s.bx - s.ax, dz = s.bz - s.az;
      const t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / s.l2, 0, 1);
      const d = Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t));
      if (d >= s.outer) continue;
      const w = 1 - smoothstep(s.halfW, s.outer, d);
      if (w > bestW) { bestW = w; bestH = s.ay + (s.by - s.ay) * t; }
    }
    return lerp(base, bestH, bestW);
  };
}

export function createTerrain(map = MAP) {
  const field = createHeightField(map);
  const roads = buildRoadGraph(map, field);
  const flatten = createFlattener(roads);

  /** Hauteur du sol en (x, z), en mètres. Négative sous la mer. */
  /** Sol nu (sans tablier de pont) : sert au maillage du terrain, pour que le lit du ruisseau reste visible sous le pont. */
  const getTerrainHeightAt = (x, z) => {
    let h = flatten(x, z, field.baseHeight(x, z));
    h = field.carveRiver(x, z, h); // le ruisseau l'emporte sur l'aplanissement des routes d'approche
    // Cœur du village (±90 m) strictement plat, quelles que soient les routes qui en partent ; raccord jusqu'à ±130 m.
    const tb = field.townBox(x, z);
    return tb < map.town.half ? lerp(h, field.townLevel, 1 - smoothstep(map.town.half - 40, map.town.half, tb)) : h;
  };

  // Ponts : un rectangle plat (tablier) le long d'une arête `bridge`.
  const bridgeEdges = roads.edges.filter((e) => e.bridge);
  const bridgeDeckAt = (x, z) => {
    for (const e of bridgeEdges) {
      const along = (x - e.ax) * e.dirX + (z - e.az) * e.dirZ;
      if (along < 0 || along > e.length) continue;
      if (Math.abs(-(x - e.ax) * e.dirZ + (z - e.az) * e.dirX) <= e.width / 2 + 0.3) return e.deckA + (e.deckB - e.deckA) * (along / e.length);
    }
    return null;
  };

  /** Hauteur de la surface où l'on se tient / roule : sol, ou tablier d'un pont. Négative sous la mer. */
  const getHeightAt = (x, z) => bridgeDeckAt(x, z) ?? getTerrainHeightAt(x, z);

  const normalFrom = (hf) => (x, z) => {
    const e = 1;
    const dx = (hf(x + e, z) - hf(x - e, z)) / (2 * e);
    const dz = (hf(x, z + e) - hf(x, z - e)) / (2 * e);
    const l = Math.hypot(dx, 1, dz);
    return { x: -dx / l, y: 1 / l, z: -dz / l };
  };
  /** Normale unitaire de la surface : { x, y, z } (y > 0). */
  const getNormalAt = normalFrom(getHeightAt);

  /**
   * Hauteur de la surface de l'eau en (x, z) si le sol y est sous l'eau (mer ou lac), sinon null.
   * Mer : 0 m. Lac : `terrain.lake.level`.
   */
  function getWaterLevelAt(x, z) {
    const h = getHeightAt(x, z); // sur un pont : le tablier est au-dessus de l'eau -> null
    // Le lac d'abord : son fond peut descendre sous 0 m sans être de la mer.
    if (field.lakeDistance(x, z) < map.lake.radius) return h < field.lakeLevel ? field.lakeLevel : null;
    const rv = field.riverNearest(x, z);
    if (rv && rv.d < rv.radius && h < rv.level) return rv.level;
    return h < map.seaLevel ? map.seaLevel : null;
  }

  /** Fabrique getZoneAt à partir d'une fonction de hauteur (surface avec pont, ou sol nu pour le maillage). */
  const zoneFrom = (hf) => (x, z) => {
    const c = field.coastDistance(x, z);
    if (c < 0) return "sea";
    if (field.lakeDistance(x, z) < map.lake.radius && hf(x, z) < field.lakeLevel) return "lake";
    const rv = field.riverNearest(x, z);
    if (rv && rv.d < rv.radius && hf(x, z) < rv.level) return "river";
    if (c < map.coast.beachWidth) return "beach";
    const box = Math.max(Math.abs(x - map.city.x), Math.abs(z - map.city.z)); // distance « carrée » alignée sur la grille
    if (box < map.city.core) return "downtown";
    if (box < map.city.edge) return "residential";
    if (field.townBox(x, z) < map.town.half) return "residential"; // le village
    if (field.baseRectDist(x, z) === 0) return "military"; // l'intérieur de la base
    if (field.desertWeight(x, z) > 0.45) return "desert";
    if (field.mountainFactor(x, z) > 0.12) return "mountain";
    return field.baseHeight(x, z) > 22 ? "hills" : "countryside";
  };
  const getZoneAt = zoneFrom(getHeightAt);
  const bareZoneAt = zoneFrom(getTerrainHeightAt);

  /** Vrai si (x, z) est sur un trottoir : l'anneau de `margin` (3 m) autour d'un bloc, côté chaussée. */
  function isSidewalk(x, z) {
    for (const b of roads.blocks) {
      if (x < b.minX - b.margin || x > b.maxX + b.margin || z < b.minZ - b.margin || z > b.maxZ + b.margin) continue;
      return !(x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ);
    }
    return false;
  }

  // Zones interdites (la police monte à `stars` étoiles d'office : voir src/ai/police/crimes.js, `restricted_zone`).
  const B = map.base, gateZ = B.z + B.halfZ;
  const base = {
    name: B.name, x: B.x, z: B.z, y: field.baseLevel, halfX: B.halfX, halfZ: B.halfZ,
    // Portail au milieu du côté sud ; `forward` = sens d'entrée (vers le nord, -z), `heading` = atan2(x, z) comme chez Boris.
    gate: { x: B.x, z: gateZ, y: field.baseLevel, width: 14, forward: { x: 0, z: -1 }, heading: Math.PI },
  };
  const restrictedZones = [{
    id: "camp-aiguebelle", name: B.name, kind: "military", stars: 4,
    minX: B.x - B.halfX, maxX: B.x + B.halfX, minZ: B.z - B.halfZ, maxZ: B.z + B.halfZ, y: field.baseLevel, gate: base.gate,
  }];
  /** La zone interdite contenant (x, z), ou null. */
  const isRestricted = (x, z) => restrictedZones.find((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) ?? null;

  const bounds = { minX: -map.half, maxX: map.half, minZ: -map.half, maxZ: map.half };
  const isInsideMap = (x, z) => x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
  const isWater = (x, z) => getWaterLevelAt(x, z) !== null;

  /** Points d'apparition conseillés (avant = vecteur unitaire { x, z } ; heading = atan2(x, z) comme chez Boris). */
  function getSpawnPoints() {
    const cx = map.city.x, cz = map.city.z, y = map.city.height;
    const player = { x: cx + 9, y, z: cz + 9, forward: { x: 0, z: 1 }, heading: 0 };
    // Voiture sur l'avenue z = 0 (file de droite en circulant vers +x : z positif).
    const vehicles = [
      { x: cx + 28, y, z: cz + 3.5, forward: { x: 1, z: 0 }, heading: Math.PI / 2 },
      { x: cx - 40, y, z: cz - 3.5, forward: { x: -1, z: 0 }, heading: -Math.PI / 2 },
    ];
    return { player, vehicles };
  }

  return {
    map, zones: ZONES, bounds, roads,
    town: { name: map.town.name, x: map.town.x, z: map.town.z, y: field.townLevel, half: map.town.half },
    /** Rivières : le ruisseau (vers le lac) puis l'émissaire (du lac à la mer). `river` = le ruisseau (compatibilité). */
    rivers: field.rivers.map((r) => ({ name: r.mode === "to-lake" ? "ruisseau" : "émissaire", radius: r.cfg.radius, points: r.points.map((p) => ({ ...p })) })),
    river: { radius: map.river.radius, points: field.riverPoints.map((p) => ({ ...p })) },
    desert: { x: map.desert.x, z: map.desert.z, radius: map.desert.radius },
    lake: { x: map.lake.x, z: map.lake.z, radius: map.lake.radius, level: field.lakeLevel },
    getHeightAt, getNormalAt, getZoneAt, getWaterLevelAt, isInsideMap, isWater, getSpawnPoints,
    /** Sol nu, sans tablier de pont (pour le maillage). */
    bare: { getHeightAt: getTerrainHeightAt, getNormalAt: normalFrom(getTerrainHeightAt), getZoneAt: bareZoneAt },
    /** Ponts : { edgeId, river, a:{x,z}, b:{x,z}, width, length, deckA, deckB (hauteur du tablier aux extrémités a et b), deckY (moyenne), waterY }. Les arêtes correspondantes ont `bridge: true`. */
    bridges: bridgeEdges.map((e) => ({ edgeId: e.id, river: e.river, a: { x: e.ax, z: e.az }, b: { x: e.bx, z: e.bz }, width: e.width, length: e.length, deckA: e.deckA, deckB: e.deckB, deckY: e.deckY, waterY: e.waterY })),
    isSidewalk, base, restrictedZones, isRestricted,
    /** Ronds-points : { x, z, y, radius, island, nodeIds, arms }. Voie circulaire à sens unique (`edge.oneway = 1`), anti-horaire vu de dessus. */
    roundabouts: roads.roundabouts,
    getRoadGraph: () => roads,
    getBlocks: () => roads.blocks,
    getCrosswalks: () => roads.crosswalks,
    getZoneInfo: (x, z) => ZONES[getZoneAt(x, z)],
    /** Détail pour la coloration (usage interne du maillage). */
    _field: field,
  };
}

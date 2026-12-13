// Hauteur « brute » du terrain (sans l'aplanissement des routes).
// baseHeight(x, z) est pur, déterministe et rapide (quelques bruits).

import { createNoise2D, fbm, lerp, smoothstep, clamp } from "./noise.js";
import { MAP } from "./map.js";
import { catmullRom } from "./spline.js";

export function createHeightField(map = MAP) {
  const nCoast = createNoise2D(map.seed);
  const nHills = createNoise2D(map.seed + 101);
  const nDetail = createNoise2D(map.seed + 202);

  /** Abscisse de la côte pour un z donné (ondulée). */
  const coastX = (z) =>
    map.coast.x + map.coast.amp * (0.6 * Math.sin(z / 260) + 0.4 * nCoast(z / 320, 7.3));
  /** Distance signée à la côte selon x : > 0 = terre, < 0 = mer. */
  const coastDistance = (x, z) => x - coastX(z);
  const cityDistance = (x, z) => Math.hypot(x - map.city.x, z - map.city.z);
  /** 0..1 : influence de la montagne (bosse lisse). */
  const mountainFactor = (x, z) => {
    const d = Math.hypot(x - map.mountain.x, z - map.mountain.z) / map.mountain.radius;
    if (d >= 1) return 0;
    const k = 1 - d * d;
    return k * k;
  };
  /** Petit bruit de détail [-1,1], réutilisé pour varier les couleurs. */
  const detail = (x, z) => nDetail(x / 9, z / 9);

  /** 0..1 : poids du désert (disque à bord ondulé, plein jusqu'à 55 % du rayon). */
  const desertWeight = (x, z) => {
    const D = map.desert;
    const d = Math.hypot(x - D.x, z - D.z) + 70 * nDetail(x / 220 + 5.1, z / 220 - 2.3);
    return 1 - smoothstep(D.radius * 0.55, D.radius, d);
  };

  function naturalHeight(x, z) {
    const c = coastDistance(x, z);
    if (c <= 0) {
      // Fond marin : descend doucement jusqu'à ~ -30 m.
      return -30 * (1 - Math.exp(c / 400));
    }
    const dCity = cityDistance(x, z);
    const countryWeight = smoothstep(map.city.radius, map.city.radius + 260, dCity);
    let land = map.city.height;
    if (countryWeight > 0) {
      const dw = desertWeight(x, z);
      // Désert : collines adoucies + dunes à crêtes (bruit anisotrope, crêtes = 1 - |bruit|).
      const dunes = dw > 0 ? (1 - Math.abs(fbm(nHills, x / 95 + 13.7, z / 55 + 4.1, 3))) * 6.5 * dw : 0;
      const hills = fbm(nHills, x / 420, z / 420, 4) * 15 * (1 - 0.6 * dw) + fbm(nDetail, x / 120, z / 120, 3) * 1.6 + dunes;
      const mount = mountainFactor(x, z) * map.mountain.height * (0.92 + 0.08 * fbm(nDetail, x / 160, z / 160, 3));
      const countryH = map.city.height + 8 + hills + mount;
      land = lerp(map.city.height, countryH, countryWeight);
    }
    const beach = 1.2 * smoothstep(0, 60, c);
    return lerp(beach, land, smoothstep(40, 240, c));
  }

  // ---- Lac : cuvette à berge relevée, raccordée au terrain naturel ----------
  const L = map.lake;
  const lakeLevel = naturalHeight(L.x, L.z); // niveau de l'eau = hauteur naturelle au centre
  const lakeDistance = (x, z) => Math.hypot(x - L.x, z - L.z);

  // ---- Village : plateau plat à la hauteur naturelle de son centre ----------
  const T = map.town;
  const townLevel = naturalHeight(T.x, T.z);
  const townBox = (x, z) => Math.max(Math.abs(x - T.x), Math.abs(z - T.z)); // distance « carrée »

  // ---- Base militaire : plateau rectangulaire à la hauteur naturelle de son centre ----------
  const BS = map.base;
  const baseLevel = naturalHeight(BS.x, BS.z);
  /** Distance au rectangle de la base (0 dedans ou sur le bord). */
  const baseRectDist = (x, z) => Math.hypot(Math.max(Math.abs(x - BS.x) - BS.halfX, 0), Math.max(Math.abs(z - BS.z) - BS.halfZ, 0));

  // ---- Rivières : chemin lissé, niveau de l'eau, lit creusé ----------------------
  // mode "to-lake"   : ruisseau, l'eau finit au niveau du lac (monotone croissant vers la source) ;
  // mode "from-lake" : émissaire, l'eau part du niveau du lac et descend (jamais au-dessus du terrain lissé - 0,3 m,
  //                    jamais sous le niveau de la mer) jusqu'à l'embouchure.
  function createRiver(cfg, mode) {
    const dense = catmullRom(cfg.path, 20);
    let ys = dense.map((p) => naturalHeight(p.x, p.z));
    for (let pass = 0; pass < 12; pass++) { const nx = ys.slice(); for (let i = 1; i < ys.length - 1; i++) nx[i] = (ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4; ys = nx; }
    const level = new Array(dense.length);
    if (mode === "to-lake") {
      level[dense.length - 1] = lakeLevel;
      for (let i = dense.length - 2; i >= 0; i--) level[i] = Math.max(ys[i], level[i + 1] + 0.03);
    } else {
      // Le niveau suit le terrain - 0,3 m sans jamais remonter, mais ne chute pas plus vite que `maxDrop` (m par m) :
      // une chute plus rapide serait une cascade. Même règle dans test/plan-river.mjs (le tracé est calculé avec).
      level[0] = lakeLevel;
      for (let i = 1; i < dense.length; i++) {
        const ds = Math.hypot(dense[i].x - dense[i - 1].x, dense[i].z - dense[i - 1].z);
        level[i] = Math.max(Math.min(level[i - 1], Math.max(ys[i] - 0.3, map.seaLevel)), level[i - 1] - cfg.maxDrop * ds, map.seaLevel);
      }
    }
    const points = dense.map((p, i) => ({ x: p.x, z: p.z, level: level[i] }));
    const pad = cfg.radius + 3 + cfg.blend;
    const box = {
      minX: Math.min(...points.map((p) => p.x)) - pad, maxX: Math.max(...points.map((p) => p.x)) + pad,
      minZ: Math.min(...points.map((p) => p.z)) - pad, maxZ: Math.max(...points.map((p) => p.z)) + pad,
    };
    /** Point le plus proche de l'axe : { d, level, radius } ou null hors de la boîte d'influence. */
    function nearest(x, z) {
      if (x < box.minX || x > box.maxX || z < box.minZ || z > box.maxZ) return null;
      let bd = Infinity, bl = 0;
      for (let i = 0; i + 1 < points.length; i++) {
        const a = points[i], b = points[i + 1];
        const dx = b.x - a.x, dz = b.z - a.z;
        const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
        const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
        if (d < bd) { bd = d; bl = a.level + (b.level - a.level) * t; }
      }
      return { d: bd, level: bl, radius: cfg.radius };
    }
    /** Creuse le lit (profil de berge comme le lac) ; s'efface dans la cuvette du lac. */
    function carve(x, z, h) {
      const q = nearest(x, z);
      if (!q || q.d >= pad) return h;
      const fl = smoothstep(L.radius * 0.8, L.radius * 0.9, lakeDistance(x, z)); // le lac reste maître chez lui
      if (fl === 0) return h;
      const u = Math.min(q.d / cfg.radius, 1);
      const profile = q.level + cfg.bank - (cfg.bank + cfg.depth) * (1 - u * u);
      return lerp(h, profile, (1 - smoothstep(cfg.radius + 3, pad, q.d)) * fl);
    }
    return { cfg, mode, points, nearest, carve };
  }
  const mouth = { x: coastX(map.outflow.mouthZ) + 8, z: map.outflow.mouthZ }; // juste à l'intérieur des terres
  const rivers = [
    createRiver(map.river, "to-lake"),
    createRiver({ ...map.outflow, path: [...map.outflow.path, mouth] }, "from-lake"),
  ];
  /** Rivière la plus proche de (x, z) : { d, level, radius } ou null. */
  function riverNearest(x, z) {
    let best = null;
    for (const r of rivers) { const q = r.nearest(x, z); if (q && (!best || q.d < best.d)) best = q; }
    return best;
  }
  /** Creuse tous les lits dans la hauteur h. */
  function carveRiver(x, z, h) {
    for (const r of rivers) h = r.carve(x, z, h);
    return h;
  }

  function baseHeight(x, z) {
    let h = naturalHeight(x, z);
    const tb = townBox(x, z);
    if (tb < T.half + T.blend) h = lerp(h, townLevel, 1 - smoothstep(T.half, T.half + T.blend, tb));
    const bd = baseRectDist(x, z);
    if (bd < BS.blend) h = lerp(h, baseLevel, 1 - smoothstep(0, BS.blend, bd));
    const d = lakeDistance(x, z);
    const outer = L.radius + 95;
    if (d >= outer) return h;
    const u = Math.min(d / L.radius, 1);
    const profile = lakeLevel + L.bank - (L.bank + L.depth) * (1 - u * u);
    return lerp(h, profile, 1 - smoothstep(L.radius + 15, outer, d));
  }

  return { baseHeight, coastX, coastDistance, cityDistance, mountainFactor, detail, lakeLevel, lakeDistance, townLevel, townBox, baseLevel, baseRectDist, desertWeight, riverNearest, riverPoints: rivers[0].points, rivers, carveRiver };
}

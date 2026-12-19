// Détail de proximité (#338, part de Walter) : appuis, linteaux et volets posés SUR les fenêtres que la texture de façade dessine déjà,
// et seulement autour du joueur. Fonctions pures (`dressBuilding`, `windowRects3D`, aucune dépendance à Three.js) + une fabrique d'instances
// (`createNearDetails`) qui renvoie un groupe Three.js : le propriétaire de la ville l'ajoute à la scène et appelle `update(x, z)`.
//
// Alignement (lu dans `src/world/city/mesh.js` `boxWalls` / `createCityMeshes`, sans le modifier) : la texture de façade a 8 × 8 cases de 32 px ;
// U = coordonnée monde / 32 + (graine % 8) / 8, V = (y − sol du bâtiment) / 28 + (⌊graine / 8⌋ % 8) / 8. Le décalage est toujours un nombre
// ENTIER de cases : les colonnes tombent sur les multiples de 4 m du monde, les rangées sur les multiples de 3,5 m au-dessus du sol du bâtiment
// (`b.y`). Les textures de Fidel (`CanvasTexture`, retournée en V) et celles de D5 (`DataTexture`, non retournée) n'ont PAS le même sens vertical :
// c'est pourquoi `LAYOUTS` porte `flipY` (vérifié contre les vrais pixels dans `test/near.test.js`).
import * as THREE from "../../render/three.js";
import { mulberry32, hashSeed, chance, pick } from "./rng.js";
import { FLOOR_HEIGHT, styleOfKind } from "./styles.js";
import { windowRects } from "./patterns.js";
import { urusDistrictDetails } from "./palette.js";

export const CELL_W = 4;           // m par colonne de texture
export const CELL_PX = 32;         // pixels par case
// Fenêtres d'un motif : rectangles [x, y, w, h] en pixels dans la case ; `flipY` : true = y compté depuis le haut (canvas de Fidel), false = depuis le bas (DataTexture de D5).
// Les quatre motifs continus (ribbon, curtain, mosaic, louvre) n'ont pas de fenêtre isolée à encadrer : pas de détail posé.
export const LAYOUTS = {
  punched: { rects: [[6, 7, 20, 17]], flipY: true, source: "fidel" },   // `facadeTextures` : pane(i*32 + 6, j*32 + 7, 20, 17)
  narrow: { rects: [[10, 5, 12, 21]], flipY: true, source: "fidel" },   // pane(i*32 + 10, j*32 + 5, 12, 21)
  brick: { rects: windowRects("brick"), flipY: false, source: "d5" },
  fins: { rects: windowRects("fins"), flipY: false, source: "d5" },
  loft: { rects: windowRects("loft"), flipY: false, source: "d5" },
};
/** Types de détails de Fidel à ne pas recouvrir (portes, garages, vitrines, auvents, enseignes, balcons). */
export const OCCUPIED = new Set(["door", "garagedoor", "garage", "shopfront", "awning", "neon", "balcony", "porch", "sign"]);

/** Portée latérale maximale d'un volet (0,04 m de jeu + 0,55 m de largeur) arrondie : la zone d'exclusion autour des détails de Fidel en tient compte. */
const SHUTTER_REACH = 0.65;
/** Étages habillés à partir du sol : un joueur au sol ne distingue pas un appui au 15e étage ; une tour de 20 étages coûtait sinon ≈ 2 900 boîtes à elle seule (mesuré). */
export const MAX_FLOORS = 6;
const SIDES = { "+z": { n: [0, 1], axis: "x" }, "-z": { n: [0, -1], axis: "x" }, "+x": { n: [1, 0], axis: "z" }, "-x": { n: [-1, 0], axis: "z" } };
const mix = (c, k) => c.map((v) => v * (1 - k) + k);   // vers le blanc

/** Fenêtres 3D d'un motif dans une case, en mètres : { u0, u1, v0, v1 } (depuis le bord gauche et le bas de la case). */
export function windowRects3D(layoutId) {
  const L = LAYOUTS[layoutId]; if (!L) return [];
  return L.rects.map(([x, y, w, h]) => ({
    u0: (x / CELL_PX) * CELL_W, u1: ((x + w) / CELL_PX) * CELL_W,
    v0: (L.flipY ? CELL_PX - (y + h) : y) / CELL_PX * FLOOR_HEIGHT, v1: (L.flipY ? CELL_PX - y : y + h) / CELL_PX * FLOOR_HEIGHT,
  }));
}

const overlaps = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY && a.minZ < b.maxZ && a.maxZ > b.minZ;

/**
 * Détails d'un bâtiment (format de Fidel : `cx cz tiers[{w,d,y0,y1}] y color seed facade plain quarter details`).
 * Renvoie { sill, lintel, shutter } : tableaux de boîtes { cx, cy, cz, sx, sy, sz, color } en coordonnées monde (alignées sur les axes).
 * Déterministe : même bâtiment, même résultat. Les fenêtres coupées par un angle, ou qui touchent un détail de Fidel (`OCCUPIED`), sont sautées.
 */
export function dressBuilding(b, { shutterChance = 0.35, maxFloors = MAX_FLOORS } = {}) {
  const out = { sill: [], lintel: [], shutter: [] };
  const L = LAYOUTS[b.facade]; if (!L || b.plain || !b.tiers?.length) return out;
  const wins = windowRects3D(b.facade);
  const rng = mulberry32(hashSeed(b.seed ?? 0, "near"));
  const styleId = styleOfKind(b.kind) && b.quarter === "downtown" ? "downtown" : "residential";
  const trim = mix(b.color ?? [0.8, 0.8, 0.8], 0.45);
  const shutterPal = urusDistrictDetails(styleId)?.shutters ?? null;
  const shutterColor = shutterPal?.length ? pick(rng, shutterPal) : (b.color ?? [0.5, 0.5, 0.5]).map((v) => v * 0.55);
  const withShutters = b.quarter !== "downtown" && chance(rng, shutterChance);
  const occ = (b.details ?? []).filter((d) => OCCUPIED.has(d.type));
  const ground = b.y ?? b.tiers[0].y0;
  for (const tier of b.tiers) {
    const hx = tier.w / 2, hz = tier.d / 2;
    for (const [side, { n, axis }] of Object.entries(SIDES)) {
      const lo = axis === "x" ? b.cx - hx : b.cz - hz, hi = axis === "x" ? b.cx + hx : b.cz + hz;
      const plane = axis === "x" ? b.cz + n[1] * hz : b.cx + n[0] * hx;
      const f0 = Math.ceil((tier.y0 - ground) / FLOOR_HEIGHT - 1e-6), f1 = Math.floor((tier.y1 - ground) / FLOOR_HEIGHT + 1e-6);
      for (let k = Math.floor(lo / CELL_W) - 1; k <= Math.ceil(hi / CELL_W); k++) {
        for (const w of wins) {
          const a0 = k * CELL_W + w.u0, a1 = k * CELL_W + w.u1;
          if (a0 < lo + 0.25 || a1 > hi - 0.25) continue;             // fenêtre coupée par un angle du mur : pas de détail
          for (let f = f0; f < Math.min(f1, maxFloors); f++) {
            const y0 = ground + f * FLOOR_HEIGHT + w.v0, y1 = ground + f * FLOOR_HEIGHT + w.v1;
            if (y0 < tier.y0 + 0.05 || y1 > tier.y1 - 0.05) continue;
            const env = axis === "x"
              ? { minX: a0 - SHUTTER_REACH, maxX: a1 + SHUTTER_REACH, minY: y0 - 0.2, maxY: y1 + 0.25, minZ: Math.min(plane, plane + n[1] * 0.5) - 0.1, maxZ: Math.max(plane, plane + n[1] * 0.5) + 0.1 }
              : { minX: Math.min(plane, plane + n[0] * 0.5) - 0.1, maxX: Math.max(plane, plane + n[0] * 0.5) + 0.1, minY: y0 - 0.2, maxY: y1 + 0.25, minZ: a0 - SHUTTER_REACH, maxZ: a1 + SHUTTER_REACH };
            if (occ.some((d) => overlaps(env, d))) continue;
            const box = (u0, u1, yy0, yy1, depth, color) => {
              const o0 = 0, o1 = depth, m = (t) => (axis === "x" ? [t, plane + n[1] * (o0 + o1) / 2] : [plane + n[0] * (o0 + o1) / 2, t]);
              const [cx, cz] = m((u0 + u1) / 2);
              return axis === "x" ? { cx, cy: (yy0 + yy1) / 2, cz, sx: u1 - u0, sy: yy1 - yy0, sz: depth, color } : { cx, cy: (yy0 + yy1) / 2, cz, sx: depth, sy: yy1 - yy0, sz: u1 - u0, color };
            };
            out.sill.push(box(a0 - 0.1, a1 + 0.1, y0 - 0.07, y0, 0.14, trim));
            if (y1 - y0 > 1) out.lintel.push(box(a0 - 0.08, a1 + 0.08, y1, y1 + 0.09, 0.1, trim));
            const side0 = (a0 - k * CELL_W), side1 = (k + 1) * CELL_W - a1;
            if (withShutters && L.source === "fidel" && Math.min(side0, side1) >= 0.5) {
              const sw = Math.min(0.55, Math.min(side0, side1) - 0.08);
              out.shutter.push(box(a0 - 0.04 - sw, a0 - 0.04, y0 - 0.05, y1 + 0.05, 0.07, shutterColor));
              out.shutter.push(box(a1 + 0.04, a1 + 0.04 + sw, y0 - 0.05, y1 + 0.05, 0.07, shutterColor));
            }
          }
        }
      }
    }
  }
  return out;
}

/**
 * Couche de proximité. `buildings` : bâtiments de Fidel (`getBuildings()`). Renvoie { group, update(x, z), stats(), dispose() }.
 * `update` reconstruit les instances quand la position a bougé de plus de `rebuildDist` m (ou au premier appel). Pas d'ombre portée. Coût réel par image : voir `stats()` et `captures/LISEZ-MOI.md` (mesuré dans le jeu, pas déduit).
 */
export function createNearDetails({ buildings, radius = 60, rebuildDist = 12, maxInstances = 6000, shutterChance = 0.35, maxFloors = MAX_FLOORS } = {}) {
  const group = new THREE.Group(); group.name = "near-details";
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  const meshes = {};
  for (const kind of ["sill", "lintel", "shutter"]) {
    const m = new THREE.InstancedMesh(geo, mat, maxInstances); m.name = `near-details-${kind}`; m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); meshes[kind] = m; group.add(m);
  }
  const index = new Map(), CELL = 64, key = (i, j) => i * 100003 + j;
  const sized = buildings.filter((b) => b.tiers?.length && !b.plain && LAYOUTS[b.facade]).map((b) => ({ b, r: Math.max(...b.tiers.map((t) => Math.hypot(t.w, t.d) / 2)) }));
  for (const e of sized) { const k = key(Math.floor(e.b.cx / CELL), Math.floor(e.b.cz / CELL)); (index.get(k) ?? index.set(k, []).get(k)).push(e); }
  const cache = new Map();
  let last = null, rebuilds = 0, shown = { buildings: 0, sill: 0, lintel: 0, shutter: 0 }, lastMs = 0;
  const tmp = new THREE.Object3D(), col = new THREE.Color();
  function rebuild(x, z) {
    const t0 = typeof performance !== "undefined" ? performance.now() : 0;
    const n = { sill: 0, lintel: 0, shutter: 0 }; let nb = 0;
    for (let i = Math.floor((x - radius - 40) / CELL); i <= Math.floor((x + radius + 40) / CELL); i++) for (let j = Math.floor((z - radius - 40) / CELL); j <= Math.floor((z + radius + 40) / CELL); j++) {
      for (const { b, r } of index.get(key(i, j)) ?? []) {
        if (Math.hypot(b.cx - x, b.cz - z) - r > radius) continue;
        let d = cache.get(b); if (!d) cache.set(b, d = dressBuilding(b, { shutterChance, maxFloors }));
        nb++;
        for (const kind of ["sill", "lintel", "shutter"]) for (const e of d[kind]) {
          if (n[kind] >= maxInstances) break;
          tmp.position.set(e.cx, e.cy, e.cz); tmp.scale.set(e.sx, e.sy, e.sz); tmp.updateMatrix();
          meshes[kind].setMatrixAt(n[kind], tmp.matrix); col.setRGB(e.color[0], e.color[1], e.color[2]); meshes[kind].setColorAt(n[kind], col); n[kind]++;
        }
      }
    }
    for (const kind of Object.keys(meshes)) { meshes[kind].count = n[kind]; meshes[kind].instanceMatrix.needsUpdate = true; if (meshes[kind].instanceColor) meshes[kind].instanceColor.needsUpdate = true; }
    shown = { buildings: nb, ...n }; rebuilds++; last = [x, z]; lastMs = typeof performance !== "undefined" ? performance.now() - t0 : 0;
  }
  return {
    group,
    update(x, z) { if (!last || Math.hypot(x - last[0], z - last[1]) > rebuildDist) rebuild(x, z); },
    // `trianglesPerPass` : boîtes × 12, PAR PASSE de rendu : une estimation, pas le coût par image. Mesuré dans le vrai jeu (bascule de visibilité sur place,
    // rendu logiciel) : +7 à +9 appels et +11 900 à +20 700 triangles par image pour 90 à 514 boîtes. Ce delta n'est PAS proportionnel aux boîtes (90 boîtes :
    // +11 854 triangles) et je ne l'explique pas (passes multiples ? bruit d'autres modules entre deux images ?) : à mesurer sur GPU avant de s'y fier.
    stats: () => ({ ...shown, rebuilds, lastRebuildMs: +lastMs.toFixed(2), meshes: 3, boxes: shown.sill + shown.lintel + shown.shutter, trianglesPerPass: (shown.sill + shown.lintel + shown.shutter) * 12 }),
    dispose() { geo.dispose(); mat.dispose(); for (const m of Object.values(meshes)) m.dispose?.(); },
  };
}

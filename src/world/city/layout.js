// Génération pure de la ville (aucune dépendance à Three.js : testable dans Node).
//
// Entrée : les blocs constructibles d'Elsa { id, minX, maxX, minZ, maxZ, cx, cz, y, district }.
// Sortie : bâtiments (tiers empilés), colliders AABB, mobilier urbain.
// Tout est déterministe pour une graine donnée.

import { mulberry32, hashSeed } from "./rng.js";
import { nearestStreet } from "./streets.js";

export const DEFAULT_SEED = 1337;
export const FLOOR_HEIGHT = 3.5; // m : un étage = une rangée de fenêtres
const SETBACK = 2;               // m de retrait par rapport au bord du bloc

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

const DOWNTOWN_COLORS = [
  [0.62, 0.68, 0.75], [0.55, 0.6, 0.66], [0.72, 0.72, 0.7],
  [0.45, 0.52, 0.6], [0.78, 0.74, 0.68], [0.5, 0.58, 0.55],
];
const HOUSE_COLORS = [
  [0.92, 0.85, 0.72], [0.85, 0.72, 0.65], [0.75, 0.82, 0.78],
  [0.9, 0.9, 0.85], [0.8, 0.75, 0.85], [0.95, 0.8, 0.7],
];
const GABLE_COLORS = [[0.55, 0.28, 0.22], [0.35, 0.33, 0.36], [0.4, 0.3, 0.25]];
const FLAT_ROOF_COLOR = [0.35, 0.36, 0.38];

// ---- Quartiers (issue #173) ----
// La référence GTA V (claude/reports/d2/gta-v-monde.md §1) : population aisée au nord (Rockford Hills, Richman, Vinewood Hills),
// plus modeste au sud (Davis, Strawberry, Rancho), gratte-ciel surtout à Downtown. Le nord est -z (minimap : haut = -z).
// Sur la grille d'Elsa (8×8 blocs, centres à ±50, ±150, ±250, ±350) : Downtown = district `downtown` (16 blocs),
// bande nord z ≤ -250 = « Les Hauteurs » (16), bande sud z ≥ 250 = « Basse-Ville » (16), est/ouest = « Faubourgs » (16).
export const QUARTERS = {
  downtown: { name: "Centre", note: "gratte-ciel (Downtown, Pillbox Hill)" },
  heights: { name: "Les Hauteurs", note: "aisé, au nord : grandes villas isolées dans leur jardin (Rockford Hills, Richman)" },
  modest: { name: "Basse-Ville", note: "modeste, au sud : petites maisons serrées et immeubles bas (Davis, Strawberry, Rancho)" },
  suburb: { name: "Faubourgs", note: "classes moyennes, à l'est et à l'ouest : maisons de taille moyenne" },
  village: { name: "Rivebois", note: "village rural" },
  military: { name: "Camp Aiguebelle", note: "base militaire fermée (zone interdite à 4 étoiles) : casernes, hangars, héliport, QG" },
};
export const NORTH_BAND = -250, SOUTH_BAND = 250;

/** Quartier d'un bloc de `getBlocks()` : 'downtown' | 'heights' | 'modest' | 'suburb' | 'village'. */
export function quarterOf(b) {
  if (b.area === "military") return "military";
  if (b.area === "village") return "village";
  if (b.district === "downtown") return "downtown";
  if (b.cz <= NORTH_BAND) return "heights";
  if (b.cz >= SOUTH_BAND) return "modest";
  return "suburb";
}

/** Quartier au point (x, z) : celui du bloc qui le contient, sinon du bloc le plus proche à moins de 40 m, sinon null. */
export function quarterAt(blocks, x, z) {
  let best = null, bd = 40;
  for (const b of blocks) {
    const d = Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
    if (d < bd) { bd = d; best = b; }
  }
  return best ? { id: quarterOf(best), name: QUARTERS[quarterOf(best)].name, blockId: best.id } : null;
}

const HILLS_COLORS = [[0.95, 0.92, 0.85], [0.9, 0.88, 0.8], [0.85, 0.9, 0.92], [0.93, 0.86, 0.78], [0.97, 0.95, 0.9]];
const HILLS_ROOFS = [[0.62, 0.3, 0.2], [0.3, 0.3, 0.34], [0.55, 0.35, 0.25]];
// Basse-Ville : teintes franches et un peu plus sombres (ocre, vert sauge, terre cuite, bleu fané, sable, mauve) ; l'audit D5 (#215)
// la mesurait gris-bleu uniforme et la plus claire des quartiers.
const MODEST_COLORS = [[0.78, 0.6, 0.42], [0.52, 0.58, 0.46], [0.72, 0.46, 0.4], [0.5, 0.58, 0.68], [0.74, 0.64, 0.5], [0.66, 0.5, 0.56]];
const MODEST_ROOFS = [[0.35, 0.33, 0.32], [0.45, 0.4, 0.38], [0.4, 0.42, 0.44]];

/**
 * Crée un bâtiment à partir d'une liste de tiers { w, d, floors } empilés et centrés en (cx, cz).
 * Chaque tier : { w, d, y0, y1 } (y absolus). `roof` : null (toit plat) ou { type:'gable', h, axis }.
 */
function makeBuilding(out, block, kind, cx, cz, tierSpecs, rng, color, roof = null, roofPalette = GABLE_COLORS) {
  let y = block.y;
  const tiers = tierSpecs.map((t) => {
    const tier = { w: t.w, d: t.d, y0: y, y1: y + t.floors * FLOOR_HEIGHT };
    y = tier.y1;
    return tier;
  });
  const b = {
    id: out.length, blockId: block.id, kind, cx, cz, y: block.y,
    w: tiers[0].w, d: tiers[0].d,
    h: y - block.y, floors: tierSpecs.reduce((s, t) => s + t.floors, 0),
    tiers, color, roof,
    roofColor: roof ? pick(rng, roofPalette) : FLAT_ROOF_COLOR,
    quarter: quarterOf(block),
    seed: Math.floor(rng() * 65536),
  };
  out.push(b);
  return b;
}

function makeLot(b, kind, cx, cz, w, d, lots) {
  lots.push({ id: lots.length, blockId: b.id, kind, cx, cz, w, d, y: b.y, trees: [], benches: [], fountain: null });
}

function downtownBlock(b, rng, out, lots) {
  const bw = b.maxX - b.minX, bd = b.maxZ - b.minZ;
  const dist = Math.max(Math.abs(b.cx), Math.abs(b.cz));
  const f = 1 - clamp(dist / 250, 0, 1); // 1 au centre, 0 en bordure du centre-ville

  if (rng() < 0.4) {
    // Une grande tour, avec un étage de couronnement en retrait.
    const w = bw * (0.55 + rng() * 0.25), d = bd * (0.55 + rng() * 0.25);
    const floors = Math.round(14 + f * 26 + rng() * 10);
    const crown = 2 + Math.floor(rng() * 5);
    const ox = (rng() - 0.5) * (bw - w - 2 * SETBACK), oz = (rng() - 0.5) * (bd - d - 2 * SETBACK);
    makeBuilding(out, b, "tower", b.cx + ox, b.cz + oz,
      [{ w, d, floors }, { w: w * 0.7, d: d * 0.7, floors: crown }], rng, pick(rng, DOWNTOWN_COLORS));
    return;
  }

  // Quatre parcelles de taille moyenne.
  const gap = 6;
  const lw = (bw - 2 * SETBACK - gap) / 2, ld = (bd - 2 * SETBACK - gap) / 2;
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const cx = b.minX + SETBACK + lw / 2 + i * (lw + gap);
      const cz = b.minZ + SETBACK + ld / 2 + j * (ld + gap);
      if (rng() < 0.1) { makeLot(b, "plaza", cx, cz, lw - 2, ld - 2, lots); continue; } // parcelle vide : place
      const w = lw - rng() * 4, d = ld - rng() * 4;
      const floors = 4 + Math.floor(rng() * (6 + f * 14));
      makeBuilding(out, b, "office", cx, cz, [{ w, d, floors }], rng, pick(rng, DOWNTOWN_COLORS));
    }
  }
}

/** Les Hauteurs : 2 × 2 grandes parcelles, villas isolées à toit à quatre pans, garage double, jardin planté. */
function hillsBlock(b, rng, out, lots) {
  const bw = b.maxX - b.minX, bd = b.maxZ - b.minZ, lw = bw / 2, ld = bd / 2;
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const lx0 = b.minX + i * lw, lz0 = b.minZ + j * ld;
      if (rng() < 0.08) { makeLot(b, "park", lx0 + lw / 2, lz0 + ld / 2, lw - 2, ld - 2, lots); continue; }
      const cx = lx0 + lw / 2 + (rng() - 0.5) * 2, cz = lz0 + ld / 2 + (rng() - 0.5) * 2;
      const w = Math.min(lw - 12, 17 + rng() * 8), d = Math.min(ld - 12, 13 + rng() * 6);
      const floors = rng() < 0.65 ? 2 : 1;
      const roof = { type: rng() < 0.6 ? "hip" : "gable", h: 0.3 * Math.min(w, d), axis: w >= d ? "x" : "z" };
      const house = makeBuilding(out, b, "house", cx, cz, [{ w, d, floors }], rng, pick(rng, HILLS_COLORS), roof, HILLS_ROOFS);
      // Jardin : 3 à 5 arbres dans la parcelle, hors de l'emprise de la villa (garage et haie compris).
      house.garden = [];
      for (let k = 0; k < 14 && house.garden.length < 5; k++) {
        const x = lx0 + 2.5 + rng() * (lw - 5), z = lz0 + 2.5 + rng() * (ld - 5);
        if (Math.abs(x - cx) < w / 2 + 4.5 && Math.abs(z - cz) < d / 2 + 4.5) continue;
        if (house.garden.some((t) => Math.hypot(t.x - x, t.z - z) < 4)) continue;
        house.garden.push({ id: `garden${house.id}:tree:${house.garden.length}`, x, y: b.y, z, h: 5 + rng() * 4, r: 2 + rng() * 1.5 });
      }
    }
  }
}

/** Basse-Ville : 4 × 3 petites parcelles, petites maisons serrées (toit à un pan ou plat) et immeubles bas. */
function modestBlock(b, rng, out, lots) {
  const bw = b.maxX - b.minX, bd = b.maxZ - b.minZ;
  const cols = Math.max(3, Math.round(bw / 21)), rows = Math.max(2, Math.round(bd / 28)), lw = bw / cols, ld = bd / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if (rng() < 0.1) { makeLot(b, "park", b.minX + (i + 0.5) * lw, b.minZ + (j + 0.5) * ld, lw - 2, ld - 2, lots); continue; }
      const cx = b.minX + (i + 0.5) * lw + (rng() - 0.5) * 2, cz = b.minZ + (j + 0.5) * ld + (rng() - 0.5) * 2;
      if (rng() < 0.28) {
        const w = Math.min(lw - 3, 14 + rng() * 4), d = Math.min(ld - 4, 14 + rng() * 5);
        makeBuilding(out, b, "apartment", cx, cz, [{ w, d, floors: 3 + Math.floor(rng() * 2) }], rng, pick(rng, MODEST_COLORS), null, MODEST_ROOFS);
      } else {
        const w = Math.min(lw - 6, 8 + rng() * 3), d = Math.min(ld - 8, 7 + rng() * 3), floors = rng() < 0.85 ? 1 : 2, r = rng();
        const roof = r < 0.5 ? { type: "shed", h: 1.2, axis: w >= d ? "x" : "z" } : r < 0.8 ? null : { type: "gable", h: 0.3 * Math.min(w, d), axis: w >= d ? "x" : "z" };
        makeBuilding(out, b, "house", cx, cz, [{ w, d, floors }], rng, pick(rng, MODEST_COLORS), roof, MODEST_ROOFS);
      }
    }
  }
}

function residentialBlock(b, rng, out, lots) {
  const bw = b.maxX - b.minX, bd = b.maxZ - b.minZ;
  const cols = Math.max(2, Math.round(bw / 28)), rows = Math.max(2, Math.round(bd / 28));
  const lw = bw / cols, ld = bd / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if (rng() < 0.1) { makeLot(b, "park", b.minX + (i + 0.5) * lw, b.minZ + (j + 0.5) * ld, lw - 2, ld - 2, lots); continue; } // terrain vide : parc
      const cx = b.minX + (i + 0.5) * lw + (rng() - 0.5) * 2;
      const cz = b.minZ + (j + 0.5) * ld + (rng() - 0.5) * 2;
      if (rng() < 0.18) {
        const w = Math.min(lw - 4, 18 + rng() * 5), d = Math.min(ld - 4, 16 + rng() * 4);
        makeBuilding(out, b, "apartment", cx, cz,
          [{ w, d, floors: 3 + Math.floor(rng() * 3) }], rng, pick(rng, HOUSE_COLORS));
      } else {
        const w = Math.min(lw - 8, 11 + rng() * 6), d = Math.min(ld - 8, 9 + rng() * 5);
        const floors = rng() < 0.35 ? 2 : 1;
        makeBuilding(out, b, "house", cx, cz, [{ w, d, floors }], rng, pick(rng, HOUSE_COLORS),
          { type: "gable", h: 0.35 * Math.min(w, d), axis: w >= d ? "x" : "z" });
      }
    }
  }
}

// ---- Façades variées (#215) : matière + motif, jamais le même qu'un voisin ----

/** Motifs de fenêtres (textures de `mesh.js`) : percées, mur-rideau en verre, bandeaux continus, petites fenêtres hautes. */
export const FACADE_STYLES = ["punched", "curtain", "ribbon", "narrow"];
const MATERIALS = {
  glass: [[0.55, 0.66, 0.78], [0.38, 0.52, 0.62], [0.3, 0.4, 0.52], [0.45, 0.62, 0.6]],
  concrete: [[0.74, 0.74, 0.72], [0.62, 0.62, 0.62], [0.7, 0.68, 0.64]],
  stone: [[0.8, 0.74, 0.62], [0.72, 0.64, 0.52], [0.78, 0.7, 0.66]],
  brick: [[0.62, 0.4, 0.32], [0.55, 0.36, 0.3], [0.66, 0.45, 0.35]],
};
// Matières permises par motif pour les bureaux et tours du centre-ville : le verre va avec le mur-rideau, la brique avec les petites fenêtres.
const DOWNTOWN_STYLE_MATERIALS = { curtain: ["glass"], ribbon: ["concrete", "glass"], punched: ["concrete", "stone", "glass"], narrow: ["brick", "stone"] };
const STYLE_WEIGHTS = {
  downtown: { curtain: 0.38, ribbon: 0.24, punched: 0.28, narrow: 0.1 },
  apartment: { punched: 0.4, narrow: 0.3, ribbon: 0.3 },
  house: { narrow: 0.55, punched: 0.45 },
};
const HOUSE_PALETTES = { heights: HILLS_COLORS, modest: MODEST_COLORS, suburb: HOUSE_COLORS, village: HOUSE_COLORS };

function facadeCandidates(b) {
  const out = [];
  if (b.kind === "office" || b.kind === "tower") {
    for (const [style, mats] of Object.entries(DOWNTOWN_STYLE_MATERIALS)) for (const m of mats) for (const color of MATERIALS[m]) out.push({ style, color, w: STYLE_WEIGHTS.downtown[style] });
  } else if (b.kind === "apartment") {
    for (const [style, w] of Object.entries(STYLE_WEIGHTS.apartment)) for (const m of ["concrete", "stone", "brick"]) for (const color of MATERIALS[m]) out.push({ style, color, w });
  } else if (b.kind === "house") {
    for (const [style, w] of Object.entries(STYLE_WEIGHTS.house)) for (const color of HOUSE_PALETTES[b.quarter] ?? HOUSE_COLORS) out.push({ style, color, w });
  }
  return out;
}

/** Écart entre deux façades 0..1 : le motif pèse 0,55, la teinte (L1 sur 0,6) 0,45. Moins de ~0,1 = presque identiques. */
export function facadeDistance(a, b) {
  const dc = Math.abs(a.color[0] - b.color[0]) + Math.abs(a.color[1] - b.color[1]) + Math.abs(a.color[2] - b.color[2]);
  return (a.facade === b.facade ? 0 : 0.55) + clamp(dc / 0.6, 0, 1) * 0.45;
}

/**
 * Attribue à chaque bâtiment un motif (`facade`) et une teinte (`color`) qui s'écartent le plus possible de ceux des voisins
 * à moins de 90 m (les deux côtés d'une rue comprises). Deux passes, RNG propre : la disposition des bâtiments ne change pas.
 * Les lieux d'intérêt (hôpital, police) et les bâtiments du camp gardent leur couleur.
 */
export function diversifyFacades(buildings, seed) {
  const R = 90;
  const todo = buildings.filter((b) => !b.poi && b.quarter !== "military" && facadeCandidates(b).length);
  for (const b of buildings) b.facade = b.facade ?? "punched";
  for (let pass = 0; pass < 2; pass++) {
    for (const b of todo) {
      const rng = mulberry32(hashSeed(seed, 7777 + pass, b.id));
      const nbrs = buildings.filter((o) => o !== b && Math.hypot(o.cx - b.cx, o.cz - b.cz) < R);
      const scored = facadeCandidates(b).map((c) => {
        const me = { facade: c.style, color: c.color };
        const worst = nbrs.reduce((m, o) => Math.min(m, facadeDistance(me, o)), 1);
        return { c, worst };
      });
      const best = Math.max(...scored.map((x) => x.worst));
      const pool = scored.filter((x) => x.worst >= best - 0.08);
      let r = rng() * pool.reduce((t, x) => t + x.c.w, 0), chosen = pool[0];
      for (const x of pool) { r -= x.c.w; if (r <= 0) { chosen = x; break; } }
      b.facade = chosen.c.style; b.color = chosen.c.color;
    }
  }
}

/** Génère bâtiments (avec détails de toit) et parcs/places pour une liste de blocs. */
export function generateCity(blocks, seed = DEFAULT_SEED, opts = {}) {
  const buildings = [], parks = [], grounds = [], baseProps = [];
  const baseBlock = opts.base ? makeBaseBlock(opts.base) : null;
  if (baseBlock) blocks = [...blocks, baseBlock]; // le camp est un bloc supplémentaire (hors `getBlocks()` d'Elsa)
  for (const block of blocks) {
    const rng = mulberry32(hashSeed(seed, block.id));
    const q = quarterOf(block);
    if (q === "military") militaryBlock(block, rng, buildings, grounds, baseProps);
    else if (q === "downtown") downtownBlock(block, rng, buildings, parks);
    else if (q === "heights") hillsBlock(block, rng, buildings, parks);
    else if (q === "modest") modestBlock(block, rng, buildings, parks);
    else residentialBlock(block, rng, buildings, parks);
  }
  for (const b of buildings) {
    b.rooftop = rooftopDetails(b, seed);
    if (b.antennaAt) b.rooftop.push({ type: "antenna", x: b.cx, z: b.cz, y: b.antennaAt.y, w: 0.4, d: 0.4, h: b.antennaAt.h });
  }
  const pois = assignPOIs(buildings, blocks, seed);
  if (opts.facades !== false) diversifyFacades(buildings, seed); // motifs et matières variés, voisins différents (#215)
  const blockById = new Map(blocks.map((k) => [k.id, k]));
  for (const b of buildings) b.details = facadeDetails(b, blockById.get(b.blockId), seed);
  pois.push(...assignShops(buildings, blockById, seed, pois.length));
  if (typeof opts.decorate === "function") decorateAll(buildings, blockById, opts.decorate);
  for (const p of parks) populatePark(p, seed);
  opts.finalize?.(buildings); // choix de motifs de façade (D5) sur la ville COMPLÈTE, avant tout remplacement
  if (opts.replace?.length) {
    const r = removeBuildingsIn(buildings, pois, opts.replace);
    const rp = removeParksIn(parks, opts.replace);
    return { buildings: r.buildings, parks: rp.parks, pois, grounds, baseProps, replaced: r.removed, replacedParks: rp.removed };
  }
  return { buildings, parks, pois, grounds, baseProps, replaced: [], replacedParks: [] };
}

/** Vrai si le centre (x, z) est dans l'emprise du parc (marge `margin` m). Seuls les parcs (`kind: "park"`) sont remplaçables, pas les places du centre-ville. */
export function parkContains(p, x, z, margin = 0.3) {
  return p.kind === "park" && Math.abs(x - p.cx) <= p.w / 2 + margin && Math.abs(z - p.cz) <= p.d / 2 + margin;
}

/**
 * Retire les PARCS dont l'emprise contient le centre d'une zone `{ x, z, r }` : pelouse, arbres, bancs et arroseur partent avec
 * (un bâtiment importé prend la place du parc entier, ex. propositions d'Alain). Les autres parcs et leurs identifiants (`park<id>:tree:<n>`) ne changent pas.
 * @returns {{ parks: object[], removed: Array<{ id: number, blockId: number, cx: number, cz: number, w: number, d: number, trees: number, benches: number }> }}
 */
export function removeParksIn(parks, areas) {
  const removed = [], keep = [];
  for (const p of parks) {
    if (areas.some((a) => Number.isFinite(a?.x) && Number.isFinite(a?.z) && parkContains(p, a.x, a.z))) removed.push({ id: p.id, blockId: p.blockId, cx: p.cx, cz: p.cz, w: p.w, d: p.d, trees: p.trees.length, benches: p.benches.length });
    else keep.push(p);
  }
  return removed.length ? { parks: keep, removed } : { parks, removed };
}

/**
 * Vrai si une partie du bâtiment (étage, garage plein ou haie) touche le carré de demi-côté `reach` centré en (x, z).
 * Même test que l'index de placement (`placement.js`) : ce que la validation ignore est exactement ce que l'on retire.
 */
export function buildingTouches(b, x, z, reach) {
  const hit = (minX, maxX, minZ, maxZ) => x + reach > minX && x - reach < maxX && z + reach > minZ && z - reach < maxZ;
  if (b.tiers.some((t) => hit(b.cx - t.w / 2, b.cx + t.w / 2, b.cz - t.d / 2, b.cz + t.d / 2))) return true;
  return (b.details ?? []).some((d) => (d.solid || d.type === "hedge") && hit(d.minX, d.maxX, d.minZ, d.maxZ));
}

/**
 * Retire les bâtiments GÉNÉRÉS qui touchent une zone `{ x, z, r }` (rayon en m, plus 0,3 m de marge), pour qu'un bâtiment importé
 * prenne leur place (champ `remplace` d'un fichier de placement). Jamais retirés : les lieux désignés (hôpital, police,
 * boutiques) et le camp. Appliqué EN DERNIER : tout le reste (couleurs, façades, lieux, parcs, props, arbres de jardin) est
 * identique à la ville sans remplacement ; seuls les identifiants `id` de bâtiment sont renumérotés (0..n-1, comme
 * `getBuildings()[id]`) et le `buildingId` des lieux suit.
 * @returns {{ buildings: object[], removed: Array<{ id: number, blockId: number, kind: string, quarter: string, cx: number, cz: number, w: number, d: number }> }}
 */
export function removeBuildingsIn(buildings, pois, areas, margin = 0.3) {
  const keepIds = new Set(pois.map((p) => p.buildingId));
  const keep = [], removed = [];
  for (const b of buildings) {
    const gone = !keepIds.has(b.id) && b.quarter !== "military" && areas.some((a) => Number.isFinite(a?.x) && Number.isFinite(a?.z) && buildingTouches(b, a.x, a.z, (a.r ?? 0.5) + margin));
    if (gone) removed.push({ id: b.id, blockId: b.blockId, kind: b.kind, quarter: b.quarter, cx: b.cx, cz: b.cz, w: b.w, d: b.d });
    else keep.push(b);
  }
  if (!removed.length) return { buildings, removed };
  const newId = new Map(keep.map((b, i) => [b.id, i]));
  for (const p of pois) p.buildingId = newId.get(p.buildingId) ?? p.buildingId;
  keep.forEach((b, i) => { b.id = i; });
  return { buildings: keep, removed };
}

/** Génère tous les bâtiments pour une liste de blocs. */
export function generateBuildings(blocks, seed = DEFAULT_SEED) {
  return generateCity(blocks, seed).buildings;
}

// ---- Détails de toit : climatiseurs, citernes, antennes (RNG propre : ne décale pas la ville) ----

function rooftopDetails(b, seed) {
  if (b.roof) return []; // toit à pignon : rien dessus
  const rng = mulberry32(hashSeed(seed, b.blockId, 9000 + b.id));
  const top = b.tiers[b.tiers.length - 1];
  const items = [];
  const m = 1.2;
  const fits = (x, z, w, d) => items.every((o) => Math.abs(o.x - x) >= (o.w + w) / 2 + 0.3 || Math.abs(o.z - z) >= (o.d + d) / 2 + 0.3);
  const place = (type, w, d, h) => {
    for (let k = 0; k < 8; k++) {
      const x = b.cx + (rng() - 0.5) * (top.w - w - 2 * m), z = b.cz + (rng() - 0.5) * (top.d - d - 2 * m);
      if (top.w - w - 2 * m <= 0 || top.d - d - 2 * m <= 0) return;
      if (fits(x, z, w, d)) { items.push({ type, x, z, y: top.y1, w, d, h }); return; }
    }
  };
  if (b.kind === "tower" && rng() < 0.7) place("antenna", 0.4, 0.4, 8 + rng() * 10);
  else if (b.floors >= 12 && rng() < 0.3) place("antenna", 0.4, 0.4, 5 + rng() * 6);
  if (b.quarter === "modest" && rng() < 0.4) place("dish", 0.9, 0.9, 0.5); // paraboles sur les toits plats
  const acs = 1 + Math.floor(rng() * 3);
  for (let i = 0; i < acs; i++) place("ac", 2 + rng() * 1.5, 1.5 + rng(), 1 + rng() * 0.6);
  if ((b.kind === "office" || b.kind === "apartment") && rng() < 0.35) place("tank", 2.6, 2.6, 3.3);
  return items;
}

/**
 * Point d'accroche d'un kit de façades externe (ex. `decorateBuilding` de Walter) : `decorate(b, block)` renvoie
 * une COPIE du bâtiment avec d'autres `details` / `rooftop` / `roof`. Garde-fous : l'id et les `tiers` doivent rester
 * identiques (les AABB de `getColliders()` restent exactes) ; les lieux d'intérêt (hôpital, police) ne sont pas
 * décorés ; une décoration invalide ou qui lève une erreur est ignorée.
 */
function decorateAll(buildings, blockById, decorate) {
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.poi) continue;
    let out = null;
    try { out = decorate(b, blockById.get(b.blockId)); } catch { out = null; }
    if (out && out.id === b.id && JSON.stringify(out.tiers) === JSON.stringify(b.tiers)) buildings[i] = out;
  }
}

// ---- Façades : portes, auvents, enseignes, balcons, cheminées ----
// Boîtes en coordonnées monde { type, minX..maxZ, color, lit } ; RNG propre (ne décale pas la ville).

const AWNING_COLORS = [[0.75, 0.15, 0.15], [0.15, 0.4, 0.7], [0.2, 0.55, 0.3], [0.85, 0.6, 0.1]];
/** Noms de commerces fictifs pour les enseignes du rez-de-chaussée (centre-ville). */
export const SHOP_NAMES = ["Café du Port", "Boulangerie Marée", "Pharmacie Centrale", "Banque de la Baie", "Pizzeria Bella", "Librairie des Quais",
  "Hôtel du Phare", "Bar Le Corsaire", "Supermarché Mistral", "Fleuriste Iris", "Tabac Le Rivage", "Cinéma Lumière",
  "Boucherie Dupin", "Épicerie Fine", "Opticien Vision", "Crêperie Armor", "Presse et Loto"];
const NEON_COLORS = [[1, 0.3, 0.4], [0.3, 0.9, 1], [1, 0.9, 0.3], [0.5, 1, 0.5]];

/** Côté de façade tourné vers la rue, au format d'un kit externe : '+x' | '-x' | '+z' | '-z'. */
export function frontOf(b, block) {
  const f = frontSide(b, block);
  return f.nx !== 0 ? (f.nx > 0 ? "+x" : "-x") : (f.nz > 0 ? "+z" : "-z");
}

/** Côté du bâtiment tourné vers la rue la plus proche : { nx, nz } (normale sortante). */
function frontSide(b, block) {
  if (b.facing) return { g: 0, nx: b.facing.nx, nz: b.facing.nz }; // côté imposé (ex. bâtiments du camp tournés vers l'allée)
  return [
    { g: b.cx - b.w / 2 - block.minX, nx: -1, nz: 0 },
    { g: block.maxX - (b.cx + b.w / 2), nx: 1, nz: 0 },
    { g: b.cz - b.d / 2 - block.minZ, nx: 0, nz: -1 },
    { g: block.maxZ - (b.cz + b.d / 2), nx: 0, nz: 1 },
  ].sort((u, v) => u.g - v.g)[0];
}

function facadeDetails(b, block, seed) {
  const rng = mulberry32(hashSeed(seed, b.blockId, 9500 + b.id));
  const f = frontSide(b, block);
  const tw = f.nx !== 0 ? b.d : b.w; // largeur de la façade
  const boxes = [];
  // t : position le long de la façade (0 = milieu) ; o : distance devant le mur (m).
  const box = (type, t0, t1, y0, y1, o0, o1, color, lit = false, solid = false, extra = null) => {
    const xs = f.nx !== 0 ? [b.cx + f.nx * (b.w / 2 + o0), b.cx + f.nx * (b.w / 2 + o1)] : [b.cx + t0, b.cx + t1];
    const zs = f.nz !== 0 ? [b.cz + f.nz * (b.d / 2 + o0), b.cz + f.nz * (b.d / 2 + o1)] : [b.cz + t0, b.cz + t1];
    boxes.push({ type, minX: Math.min(...xs), maxX: Math.max(...xs), minY: y0, maxY: y1, minZ: Math.min(...zs), maxZ: Math.max(...zs), color, lit, solid, nx: f.nx, nz: f.nz, ...extra });
  };
  const c = b.kind === "hangar" ? tw * 0.36 : (rng() - 0.5) * tw * 0.3; // position de la porte (hangar : petite porte sur le côté)
  const downtown = b.kind === "office" || b.kind === "tower";
  box("door", c - 0.8, c + 0.8, b.y, b.y + 2.3, -0.02, 0.12, downtown ? [0.2, 0.22, 0.26] : [0.3, 0.18, 0.1]);

  // Lieux d'intérêt : grande enseigne sur la façade, éclairée la nuit (reconnaissable depuis la rue).
  if (b.poi?.kind === "hospital") {
    const y = b.y + 4.4;
    box("panel", c - 2, c + 2, y, y + 4, -0.02, 0.12, [0.95, 0.95, 0.95]);
    box("neon", c - 1.4, c + 1.4, y + 1.6, y + 2.4, 0.1, 0.2, [1, 0.1, 0.1], true); // croix : barre horizontale
    box("neon", c - 0.4, c + 0.4, y + 0.6, y + 3.4, 0.1, 0.2, [1, 0.1, 0.1], true); // croix : barre verticale
  } else if (b.poi?.kind === "police") {
    const y = b.y + 4.4;
    box("panel", c - 3, c + 3, y, y + 1.6, -0.02, 0.12, [0.9, 0.9, 0.95]);
    box("neon", c - 2.6, c + 2.6, y + 0.35, y + 1.25, 0.1, 0.2, [0.15, 0.3, 1], true, false, { label: "POLICE" });
  }

  if (b.kind === "hangar") box("hangardoor", -11, 11, b.y, b.y + 9, -0.02, 0.15, [0.28, 0.32, 0.38]); // grande porte coulissante

  if (downtown) {
    box("awning", c - 2.5, c + 2.5, b.y + 2.6, b.y + 2.8, 0, 1.8, pick(rng, AWNING_COLORS)); // auvent du hall
    for (const side of [-1, 1]) { // une boutique de chaque côté du hall, si la façade est assez large
      const t = c + side * 7;
      if (Math.abs(t) + 3 > tw / 2 - 1) continue;
      box("shopfront", t - 2.6, t + 2.6, b.y + 0.3, b.y + 2.5, -0.02, 0.08, [0.12, 0.2, 0.3], false, false, { open: rng() < 0.65 }); // vitrine (ouverte = éclairée la nuit)
      box("awning", t - 3, t + 3, b.y + 2.7, b.y + 2.9, 0, 1.4, pick(rng, AWNING_COLORS));
      box("neon", t - 2.25, t + 2.25, b.y + 3.05, b.y + 3.65, -0.02, 0.15, pick(rng, NEON_COLORS), true, false, { label: pick(rng, SHOP_NAMES) });
    }
  } else if (b.kind === "apartment" && tw >= 10) {
    for (let fl = 1; fl < b.floors; fl++) {
      for (const side of [-0.25, 0.25]) {
        const t = side * tw, y = b.y + fl * FLOOR_HEIGHT;
        box("balcony", t - 1.5, t + 1.5, y, y + 0.15, 0, 1.3, [0.55, 0.55, 0.57]);
        box("balcony", t - 1.5, t + 1.5, y + 0.15, y + 1.1, 1.15, 1.3, [0.65, 0.65, 0.68]);
      }
    }
  } else if (b.kind === "house") {
    if (b.roof && b.roof.type !== "shed") {
      const top = b.tiers[b.tiers.length - 1].y1, along = rng() < 0.5 ? -1 : 1;
      const cx = b.roof.axis === "x" ? b.cx + along * b.w * 0.3 : b.cx;
      const cz = b.roof.axis === "x" ? b.cz : b.cz + along * b.d * 0.3;
      boxes.push({ type: "chimney", minX: cx - 0.4, maxX: cx + 0.4, minY: top, maxY: top + b.roof.h + 1.2, minZ: cz - 0.4, maxZ: cz + 0.4, color: [0.5, 0.25, 0.2], lit: false, solid: false });
    }
    // Garage accolé (un côté au hasard), en retrait de la façade, avec sa porte de garage ; collision pleine.
    // Les Hauteurs : toujours un garage double ; Basse-Ville : rarement, jamais de haie ; ailleurs : comme avant.
    const gp = b.quarter === "heights" ? 1 : b.quarter === "modest" ? 0.15 : 0.6, gw = b.quarter === "heights" ? 6.4 : 3.4;
    const side = rng() < 0.5 ? -1 : 1;
    if (rng() < gp) {
      const t0 = side * (tw / 2), t1 = side * (tw / 2 + gw);
      box("garage", Math.min(t0, t1), Math.max(t0, t1), b.y, b.y + 2.8, -5.5, 0, [0.62, 0.6, 0.58], false, true);
      box("garagedoor", Math.min(t0, t1) + 0.2, Math.max(t0, t1) - 0.2, b.y, b.y + 2.3, 0, 0.1, [0.75, 0.75, 0.78]);
    }
    // Haies basses de part et d'autre du chemin d'entrée.
    if (b.quarter !== "modest") {
      const green = [0.2, 0.45, 0.2];
      box("hedge", -tw / 2 - 1.5, c - 1.4, b.y, b.y + 0.9, 2.6, 3.2, green);
      box("hedge", c + 1.4, tw / 2 + 1.5, b.y, b.y + 0.9, 2.6, 3.2, green);
    }
  }
  return boxes;
}

// ---- Lieux d'intérêt : hôpitaux et commissariats ----

const POI_MAX_RANGE = 420; // m autour de l'origine (la grille centrale d'Elsa fait ±400 m)
const POI_STYLE = {
  hospital: { color: [0.92, 0.94, 0.97], label: "Hôpital", count: 3, spacing: 300 },
  police: { color: [0.4, 0.5, 0.7], label: "Commissariat", count: 4, spacing: 220 },
};

/**
 * Désigne de vrais hôpitaux et commissariats parmi les bâtiments à toit plat (bureaux, immeubles),
 * bien répartis dans la ville. Chaque lieu reçoit une couleur, un signe sur le toit et un point
 * de réapparition sur le trottoir, face à la route (`heading` : avant = (sin h, cos h)).
 */
function assignPOIs(buildings, blocks, seed) {
  const byBlock = new Map(blocks.map((k) => [k.id, k]));
  const rng = mulberry32(hashSeed(seed, 424242));
  // Seulement dans la grille urbaine centrale (pas dans un village éloigné ni hors du plateau).
  const central = (b) => Math.max(Math.abs(b.cx), Math.abs(b.cz)) <= POI_MAX_RANGE;
  const candidates = buildings.filter((b) => !b.roof && (b.kind === "office" || b.kind === "apartment") && b.w >= 14 && b.d >= 14 && central(b));
  // Ordre pseudo-aléatoire stable, puis choix glouton avec distance minimale entre lieux du même type.
  const order = candidates.map((b) => ({ b, k: rng() })).sort((x, y) => x.k - y.k).map((x) => x.b);
  const pois = [];
  const used = new Set();
  for (const kind of ["hospital", "police"]) {
    const st = POI_STYLE[kind];
    let n = 0;
    for (const b of order) {
      if (n >= st.count) break;
      if (used.has(b.id)) continue;
      if (pois.some((q) => q.kind === kind && Math.hypot(q.bx - b.cx, q.bz - b.cz) < st.spacing)) continue;
      used.add(b.id);
      n++;
      const block = byBlock.get(b.blockId);
      // Côté du bloc le plus proche de la façade : le point de réapparition y est posé, sur le trottoir.
      const gaps = [
        { g: b.cx - b.w / 2 - block.minX, nx: -1, nz: 0 },
        { g: block.maxX - (b.cx + b.w / 2), nx: 1, nz: 0 },
        { g: b.cz - b.d / 2 - block.minZ, nx: 0, nz: -1 },
        { g: block.maxZ - (b.cz + b.d / 2), nx: 0, nz: 1 },
      ].sort((u, v) => u.g - v.g)[0];
      const along = (gaps.nx !== 0 ? b.cz : b.cx) + 3; // décalé de 3 m pour ne pas tomber sur un lampadaire
      const x = gaps.nx !== 0 ? (gaps.nx < 0 ? block.minX : block.maxX) + gaps.nx * 1.5 : clampTo(along, block.minX + 2, block.maxX - 2);
      const z = gaps.nz !== 0 ? (gaps.nz < 0 ? block.minZ : block.maxZ) + gaps.nz * 1.5 : clampTo(along, block.minZ + 2, block.maxZ - 2);
      b.poi = { kind, name: `${st.label} ${n}` };
      b.color = st.color;
      b.rooftop = b.rooftop.filter((it) => Math.abs(it.x - b.cx) > 4 || Math.abs(it.z - b.cz) > 4); // dégage le centre du toit
      const top = b.tiers[b.tiers.length - 1];
      b.rooftop.push({ type: kind === "hospital" ? "hospital-sign" : "police-sign", x: b.cx, z: b.cz, y: top.y1, w: 4, d: 4, h: 0.4 });
      pois.push({
        id: pois.length, kind, name: b.poi.name, buildingId: b.id, bx: b.cx, bz: b.cz,
        x, y: block.y, z, heading: Math.atan2(gaps.nx, gaps.nz),
      });
    }
  }
  return pois;
}

const clampTo = (v, a, b) => Math.min(b, Math.max(a, v));

// ---- Boutiques du catalogue de l'économie : vraies vitrines du centre-ville ----

/**
 * Types de boutiques = identifiants de `src/economy/data/shops.js`. Chacun prend une enseigne (nom fictif) et une couleur.
 * Les points sont servis par `getPOIs(kind)`, comme l'hôpital et la police (missions, minimap, achats).
 */
export const SHOP_KINDS = {
  "ammunation": { label: "Armurerie du Port", color: [1, 0.45, 0.1], count: 2, spacing: 140 },
  "clothes-store": { label: "Mode Marée", color: [1, 0.35, 0.7], count: 3, spacing: 110 },
  "barber": { label: "Coiffure Éclat", color: [0.2, 0.9, 0.85], count: 3, spacing: 110 },
  "garage-mods": { label: "Atelier Mécano", color: [1, 0.8, 0.1], count: 2, spacing: 140 },
  "real-estate": { label: "Agence Horizon", color: [0.45, 1, 0.45], count: 2, spacing: 140 },
};

/**
 * Parmi les enseignes de boutiques du centre-ville (`neon` avec un nom), en désigne quelques-unes comme boutiques du
 * catalogue : on remplace leur nom et leur couleur, et on ajoute un point d'entrée sur le trottoir devant la vitrine
 * (`heading` : comme les autres lieux, regarde la route ; avant = (sin h, cos h)).
 */
function assignShops(buildings, blockById, seed, firstId) {
  const rng = mulberry32(hashSeed(seed, 515151));
  const units = [];
  for (const b of buildings) {
    if (b.poi) continue;
    for (const d of b.details ?? []) if (d.type === "neon" && d.label && SHOP_NAMES.includes(d.label) && (d.nx || d.nz)) units.push({ b, d });
  }
  const order = units.map((u) => ({ u, k: rng() })).sort((p, q) => p.k - q.k).map((x) => x.u);
  const out = [], taken = [];
  for (const [kind, st] of Object.entries(SHOP_KINDS)) {
    let n = 0;
    for (const u of order) {
      if (n >= st.count) break;
      const cx = (u.d.minX + u.d.maxX) / 2, cz = (u.d.minZ + u.d.maxZ) / 2;
      if (taken.some((t) => Math.hypot(t.x - cx, t.z - cz) < 40)) continue;                              // pas deux boutiques côte à côte
      if (out.some((q) => q.kind === kind && Math.hypot(q.bx - cx, q.bz - cz) < st.spacing)) continue;   // même type bien réparti
      const block = blockById.get(u.b.blockId);
      u.d.label = st.label; u.d.color = st.color;
      // Une vraie boutique paraît ouverte : sa vitrine (même position que l'enseigne) est éclairée la nuit.
      for (const g of u.b.details) if (g.type === "shopfront" && Math.abs((g.minX + g.maxX) / 2 - cx) < 0.1 && Math.abs((g.minZ + g.maxZ) / 2 - cz) < 0.1) g.open = true;
      const nx = u.d.nx, nz = u.d.nz;
      const x = nx !== 0 ? (nx < 0 ? block.minX : block.maxX) + nx * 1.5 : clampTo(cx, block.minX + 2, block.maxX - 2);
      const z = nz !== 0 ? (nz < 0 ? block.minZ : block.maxZ) + nz * 1.5 : clampTo(cz, block.minZ + 2, block.maxZ - 2);
      taken.push({ x: cx, z: cz });
      n++;
      out.push({ id: firstId + out.length, kind, name: st.label, buildingId: u.b.id, bx: cx, bz: cz, x, y: block.y, z, heading: Math.atan2(nx, nz) });
    }
  }
  return out;
}

// ---- Camp militaire (base d'Elsa : `terrain.base`) ----

const ARMY_WALLS = [[0.46, 0.5, 0.36], [0.55, 0.52, 0.42], [0.5, 0.52, 0.4]];
const ARMY_METAL = [[0.62, 0.65, 0.66], [0.58, 0.61, 0.62]];
const ARMY_ROOFS = [[0.3, 0.33, 0.3], [0.36, 0.38, 0.34]];
const BASE_MARGIN = 20; // m gardés libres le long du mur, des miradors et de la guérite d'Elsa

/** Bloc supplémentaire pour le camp ; `gate` : { x, z, forward:{x,z} } avec `forward` pointant vers l'intérieur. */
export function makeBaseBlock(base, id = 9000) {
  return {
    id, minX: base.x - base.halfX, maxX: base.x + base.halfX, minZ: base.z - base.halfZ, maxZ: base.z + base.halfZ,
    cx: base.x, cz: base.z, y: base.y, district: "military", area: "military", gate: base.gate, name: base.name,
  };
}

/**
 * Agencement du camp, repéré par (u, v) : u = latéral (0 = axe du portail), v = profondeur depuis le portail vers l'intérieur.
 * Allée centrale, deux rangées de casernes à gauche, hangars et aire bétonnée à droite, héliport et tour de contrôle,
 * parc de véhicules, QG au fond, bunkers dans les coins. Tout reste à ≥ 20 m du mur et à ≥ 35 m du portail.
 */
function militaryBlock(block, rng, out, grounds, props) {
  const g = block.gate, fx = g.forward.x, fz = g.forward.z, lx = -fz, lz = fx; // avant et latéral (monde)
  const alongZ = Math.abs(fz) > 0.5;
  const W = (u, v) => ({ x: g.x + lx * u + fx * v, z: g.z + lz * u + fz * v });
  const face = (du, dv) => ({ nx: Math.sign(lx * du + fx * dv) || 0, nz: Math.sign(lz * du + fz * dv) || 0 });
  const ridge = alongZ ? "x" : "z"; // faîtage le long de l'axe latéral
  const pad = (kind, u0, u1, v0, v1, color, y = 0.06) => {
    const a = W(u0, v0), b = W(u1, v1);
    grounds.push({ kind, minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z), y: block.y + y, color });
  };
  // w = largeur latérale, d = profondeur (le long de l'allée) ; ramenés aux axes du monde.
  const place = (kind, u, v, w, d, tiers, color, roof, facing, plain = false) => {
    const c = W(u, v), sx = alongZ ? w : d, sz = alongZ ? d : w;
    const b = makeBuilding(out, block, kind, c.x, c.z, tiers.map((t) => ({ w: t.w ?? sx, d: t.d ?? sz, floors: t.floors })), rng, color, roof, ARMY_ROOFS);
    b.facing = facing; b.plain = plain;
    return b;
  };
  const ASPHALT = [0.22, 0.23, 0.25], CONCRETE = [0.56, 0.56, 0.54];

  pad("asphalt", -6, 6, 1, 189, ASPHALT);                    // allée centrale
  pad("asphalt", -130, 130, 125, 135, ASPHALT);              // allée transversale
  pad("concrete", 6, 47, 36, 124, CONCRETE);                 // aire des hangars
  pad("concrete", -134, -6, 135, 159, CONCRETE);             // parc de véhicules
  pad("concrete", 92, 128, 152, 188, CONCRETE);              // héliport
  pad("concrete", 98, 122, 158, 182, [0.5, 0.5, 0.48], 0.08);// disque de l'héliport

  for (const [row, v, dir] of [[0, 50, 1], [1, 85, -1]]) {   // casernes : deux rangées face à face
    for (const u of [-40, -76, -112]) place("barracks", u, v, 30, 14, [{ floors: 2 }], pick(rng, ARMY_WALLS), null, face(0, dir));
    void row;
  }
  for (const v of [58, 102]) place("hangar", 75, v, 56, 40, [{ floors: 3 }], pick(rng, ARMY_METAL), { type: "gable", h: 4.5, axis: ridge }, face(-1, 0), true);
  for (const v of [60, 85]) place("storage", 118, v, 14, 14, [{ floors: 2 }], pick(rng, ARMY_WALLS), null, face(-1, 0), true);
  for (const u of [-40, -76, -112]) place("shed", u, 165, 32, 12, [{ floors: 1 }], pick(rng, ARMY_METAL), { type: "shed", h: 1.2, axis: ridge }, face(0, -1), true);
  const hq = place("hq", 0, 200, 40, 22, [{ floors: 3 }], pick(rng, ARMY_WALLS), { type: "hip", h: 3.2, axis: ridge }, face(0, -1));
  const tower = place("control-tower", 60, 165, 9, 9, [{ floors: 5 }, { w: 13, d: 13, floors: 1 }], pick(rng, ARMY_WALLS), null, face(-1, 0));
  for (const [u, v] of [[-118, 192], [-118, 210], [118, 210], [88, 205]]) place("bunker", u, v, 9, 9, [{ floors: 1 }], pick(rng, ARMY_WALLS), null, face(-Math.sign(u), 0), true);

  // Antennes sur le QG (au faîtage) et la tour de contrôle, ajoutées après `rooftopDetails`.
  hq.antennaAt = { y: hq.tiers[hq.tiers.length - 1].y1 + hq.roof.h, h: 9 };
  tower.antennaAt = { y: tower.tiers[tower.tiers.length - 1].y1, h: 12 };

  // Lampadaires le long de l'allée centrale (côtés ±8 m), tête tournée vers l'allée.
  for (let v = 20; v <= 180; v += 32) {
    for (const side of [-1, 1]) {
      const p = W(side * 8, v), n = face(-side, 0);
      props.push({ id: `camp:lamp:${props.length}`, type: "lamp", x: p.x, y: block.y, z: p.z, heading: Math.atan2(n.nx, n.nz) });
    }
  }
}

// ---- Parcs et places ----

function populatePark(p, seed) {
  const rng = mulberry32(hashSeed(seed, p.blockId, 500 + p.id));
  const tree = (x, z) => p.trees.push({ id: `park${p.id}:tree:${p.trees.length}`, x, y: p.y, z, h: 5 + rng() * 4, r: 2 + rng() * 1.5 });
  const hw = p.w / 2, hd = p.d / 2;
  if (p.kind === "plaza") {
    // Fontaine au centre, arbres aux quatre coins, bancs autour.
    p.fountain = { x: p.cx, y: p.y, z: p.cz, r: 3 };
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tree(p.cx + sx * (hw - 3), p.cz + sz * (hd - 3));
    for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      p.benches.push({ x: p.cx + dx * 6, y: p.y, z: p.cz + dz * 6, heading: Math.atan2(-dx, -dz) }); // regarde vers la fontaine
    }
    return;
  }
  const n = Math.max(3, Math.floor((p.w * p.d) / 90));
  for (let i = 0; i < n * 4 && p.trees.length < n; i++) {
    const x = p.cx + (rng() - 0.5) * (p.w - 4), z = p.cz + (rng() - 0.5) * (p.d - 4);
    if (p.trees.every((t) => Math.hypot(t.x - x, t.z - z) > 4.5)) tree(x, z);
  }
  for (let i = 0; i < 2; i++) {
    const x = p.cx + (rng() - 0.5) * (p.w - 6), z = p.cz + (rng() - 0.5) * (p.d - 6);
    if (p.trees.every((t) => Math.hypot(t.x - x, t.z - z) > 2.5)) p.benches.push({ x, y: p.y, z, heading: Math.atan2(p.cx - x, p.cz - z) });
  }
}

/** Un collider AABB par tier de bâtiment (les toits à pignon comptent dans la hauteur). */
export function buildColliders(buildings) {
  const colliders = [];
  for (const b of buildings) {
    b.tiers.forEach((t, i) => {
      const top = i === b.tiers.length - 1 && b.roof ? t.y1 + b.roof.h : t.y1;
      colliders.push({
        id: colliders.length, buildingId: b.id,
        minX: b.cx - t.w / 2, maxX: b.cx + t.w / 2,
        minY: t.y0, maxY: top,
        minZ: b.cz - t.d / 2, maxZ: b.cz + t.d / 2,
      });
    });
    for (const d of b.details ?? []) {
      if (d.solid) colliders.push({ id: colliders.length, buildingId: b.id, minX: d.minX, maxX: d.maxX, minY: d.minY, maxY: d.maxY, minZ: d.minZ, maxZ: d.maxZ });
    }
  }
  return colliders;
}

/**
 * Colliders AABB des lampadaires (poteau de 0,2 m de côté, 7 m) et des bancs (1,6 × 0,45 m, 0,9 m de haut, boîte alignée sur les axes
 * qui contient le banc tourné), demandés par Nils (#199). Même forme que les colliders de bâtiment, mais SANS `buildingId` : `type: "prop"`,
 * `propId` = identifiant stable du prop. Les panneaux, haies, vitrines, auvents et balcons n'en ont pas.
 * `start` : premier `id` à attribuer (= nombre de colliders de bâtiment, l'`id` est l'indice dans le tableau).
 */
export function buildPropColliders(props, start = 0) {
  const out = [];
  for (const p of props) {
    let hx, hz, h;
    if (p.type === "lamp") { hx = hz = 0.1; h = 7; }
    else if (p.type === "bench") { const c = Math.abs(Math.cos(p.heading)), n = Math.abs(Math.sin(p.heading)); hx = 0.8 * c + 0.225 * n; hz = 0.8 * n + 0.225 * c; h = 0.9; }
    else continue;
    out.push({ id: start + out.length, type: "prop", propId: p.id, minX: p.x - hx, maxX: p.x + hx, minY: p.y, maxY: p.y + h, minZ: p.z - hz, maxZ: p.z + hz });
  }
  return out;
}

/**
 * Abris contre la pluie (#97) : auvents et porches des façades, `[{ x, y, z, heading, w, d, kind, buildingId, minX, maxX, minZ, maxZ, minY }]`.
 * (x, y, z) est le centre du dessous au niveau du sol ; `heading` regarde vers la rue (avant = (sin h, cos h)) ; `minY` est le dessous de l'auvent.
 */
export function shelterSpots(buildings) {
  const out = [];
  for (const b of buildings) for (const d of b.details ?? []) {
    if (d.type !== "awning" && d.type !== "porch") continue;
    const w = d.maxX - d.minX, dd = d.maxZ - d.minZ;
    out.push({ x: (d.minX + d.maxX) / 2, y: b.y, z: (d.minZ + d.maxZ) / 2, heading: Math.atan2(d.nx ?? 0, d.nz ?? 1), w, d: dd, kind: d.type, buildingId: b.id,
      minX: d.minX, maxX: d.maxX, minZ: d.minZ, maxZ: d.maxZ, minY: d.minY });
  }
  return out;
}

/**
 * Mobilier urbain sur les trottoirs (1,5 m hors du bloc) :
 * lampadaires, panneaux de stop aux coins, bancs en centre-ville.
 * `heading` : direction vers la route (avant = (sin h, cos h)).
 */
export function generateProps(blocks, seed = DEFAULT_SEED, parks = [], streets = []) {
  const props = [];
  // Identifiant stable `${bloc|parc}:${type}:${rang}` : ne dépend que de la graine et de la grille, pas de l'ordre du tableau
  // (prérequis des objets destructibles et de la sauvegarde, #209).
  const seq = new Map();
  const nid = (scope, type) => { const k = `${scope}:${type}`; const n = seq.get(k) ?? 0; seq.set(k, n + 1); return `${k}:${n}`; };
  for (const p of parks) for (const bn of p.benches) props.push({ id: nid(`park${p.id}`, "bench"), type: "bench", x: bn.x, y: bn.y, z: bn.z, heading: bn.heading });
  const OFF = 1.5;
  for (const b of blocks) {
    const rng = mulberry32(hashSeed(seed, b.id, 77));
    const edges = [
      { nx: -1, nz: 0, ax: b.minX - OFF, az: b.minZ, bx: b.minX - OFF, bz: b.maxZ }, // côté -x
      { nx: 1, nz: 0, ax: b.maxX + OFF, az: b.minZ, bx: b.maxX + OFF, bz: b.maxZ },  // côté +x
      { nx: 0, nz: -1, ax: b.minX, az: b.minZ - OFF, bx: b.maxX, bz: b.minZ - OFF }, // côté -z
      { nx: 0, nz: 1, ax: b.minX, az: b.maxZ + OFF, bx: b.maxX, bz: b.maxZ + OFF },  // côté +z
    ];
    for (const e of edges) {
      const heading = Math.atan2(e.nx, e.nz);
      const len = Math.hypot(e.bx - e.ax, e.bz - e.az);
      const n = Math.max(1, Math.round(len / 28));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        props.push({ id: nid(`b${b.id}`, "lamp"), type: "lamp", x: e.ax + (e.bx - e.ax) * t, y: b.y, z: e.az + (e.bz - e.az) * t, heading });
      }
      if (b.district === "downtown" && rng() < 0.4) {
        const t = 1 / 3 + rng() * 0.05;
        props.push({ id: nid(`b${b.id}`, "bench"), type: "bench", x: e.ax + (e.bx - e.ax) * t, y: b.y, z: e.az + (e.bz - e.az) * t, heading });
      }
    }
    // Panneaux de stop aux quatre coins du bloc (diagonale, 1,5 m en dehors).
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = (sx < 0 ? b.minX : b.maxX) + sx * OFF, z = (sz < 0 ? b.minZ : b.maxZ) + sz * OFF;
      const v = nearestStreet(streets, "z", x), h = nearestStreet(streets, "x", z); // rue verticale (x const), rue horizontale (z const)
      props.push({
        id: nid(`b${b.id}`, "sign"), type: "sign", x, y: b.y, z, heading: Math.atan2(sx, sz), corner: [sx, sz],
        ...(v || h ? { names: { v: v?.name ?? null, h: h?.name ?? null } } : {}),
      });
    }
  }
  return props;
}

/** Facteur de nuit lissé : 0 en plein jour, 1 en pleine nuit (heures 0..24). */
export function nightFactor(hours) {
  const s = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const h = ((hours % 24) + 24) % 24;
  return h < 12 ? 1 - s(5, 7, h) : s(18, 20, h);
}

/**
 * Facteur d'éclairage artificiel 0..1 : la nuit (`nightFactor`) OU un ciel très couvert (pluie, orage) qui allume les
 * lampadaires et les fenêtres même de jour (jusqu'à 85 %). `overcast` : 0 (clair) .. 1 (très couvert), comme `weather:update`.
 */
export function lightingFactor(hours, overcast = 0) {
  const gloom = clamp((overcast - 0.5) / 0.35, 0, 1) * 0.85;
  return Math.max(nightFactor(hours), gloom);
}

// ---- Arroseurs de pelouse du matin (#173, optionnel) ----

/**
 * Où poser un arroseur : au centre de chaque parc, et sur la pelouse devant la porte de chaque villa des Hauteurs
 * (6,5 m en avant de la façade, hors des haies).
 */
export function sprinklerSpots(buildings, parks) {
  const out = [];
  for (const p of parks) if (p.kind === "park") out.push({ x: p.cx, y: p.y, z: p.cz });
  for (const b of buildings) {
    if (b.quarter !== "heights") continue;
    const d = (b.details ?? []).find((q) => q.type === "door");
    if (d) out.push({ x: (d.minX + d.maxX) / 2 + d.nx * 6.5, y: b.y, z: (d.minZ + d.maxZ) / 2 + d.nz * 6.5 });
  }
  return out;
}

/** Intensité des arroseurs 0..1 : de 5 h 30 à 9 h (rampes de 30 min), coupés dès que le ciel se couvre (pas sous la pluie). */
export function sprinklerLevel(hours, overcast = 0) {
  const h = ((hours % 24) + 24) % 24, ramp = (a, b, x) => clamp((x - a) / (b - a), 0, 1);
  return clamp(Math.min(ramp(5.5, 6, h), 1 - ramp(8.5, 9, h)), 0, 1) * (1 - clamp((overcast - 0.4) / 0.2, 0, 1));
}

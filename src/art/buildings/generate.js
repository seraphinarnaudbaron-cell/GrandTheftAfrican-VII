// Générateur de bâtiments par graine : (seed, style, empreinte) -> bâtiment au format de Fidel + habillage.
// Pur et déterministe : même graine, mêmes paramètres, même résultat. Aucune dépendance à Three.js.

import { mulberry32, hashSeed, range, pick, pickWeighted } from "./rng.js";
import { STYLES, KINDS, STYLE_IDS, FLOOR_HEIGHT } from "./styles.js";
import { decorateFacade } from "./facade.js";
import { urusBuildingPalette } from "./palette.js";

const R1 = (v) => Math.round(v * 10) / 10;

function pickMaterial(rng, style, kind) {
  const allowed = KINDS[kind].materials;
  const list = style.materials.filter((m) => !allowed || allowed.includes(m.name));
  const m = pickWeighted(rng, list.map((x) => [x, x.weight]));
  return { name: m.name, color: pick(rng, m.colors) };
}

function tiersFor(kind, rng, W, D, floors) {
  if (kind === "tower") { // podium, fût, couronnement
    const p = Math.min(floors - 2, 3 + Math.floor(rng() * 2));
    const c = 1 + Math.floor(rng() * 3), s1 = range(rng, 0.78, 0.92), s2 = range(rng, 0.6, 0.75);
    return [{ w: W, d: D, floors: p }, { w: W * s1, d: D * s1, floors: Math.max(1, floors - p - c) }, { w: W * s1 * s2, d: D * s1 * s2, floors: c }];
  }
  if ((kind === "office" || kind === "factory") && floors >= 5 && rng() < 0.5) {
    const c = 1 + Math.floor(rng() * 2), s = range(rng, 0.55, 0.8);
    return [{ w: W, d: D, floors: floors - c }, { w: W * s, d: D * s, floors: c }];
  }
  return [{ w: W, d: D, floors }];
}

function roofFor(kind, rng, style, W, D) {
  const allowed = style.roofTypes.filter(([t]) => !KINDS[kind].roofs || KINDS[kind].roofs.includes(t));
  const type = allowed.length ? pickWeighted(rng, allowed) : (KINDS[kind].roofs?.[0] ?? "flat");
  const m = Math.min(W, D), axis = W >= D ? "x" : "z";
  if (type === "gable") return { type, h: R1(0.35 * m), axis };
  if (type === "hip") return { type, h: R1(0.3 * m), axis };
  if (type === "shed") return { type, h: R1(0.18 * m), axis: rng() < 0.5 ? "x" : "z" };
  return null; // toit plat
}

/**
 * Génère un bâtiment. `opts` : { windows (false = sans fenêtres), texGrid (pas en m de la texture de Fidel), door ({x,z} monde), skipTypes, only (filtres de types de détails), excludeWall (0xRRGGBB du voisin), lod ('high'|'low'), cx, cz, y (sol), w, d (emprise imposée), kind (sinon tirée du style), front ('+z'…), id }.
 * Retour : format de `getBuildings()` de Fidel (`id, kind, cx, cz, y, w, d, h, floors, tiers, roof, color,
 * roofColor, seed, rooftop, details`) + `style`, `material`, `front`, `wear`.
 */
export function generateBuilding(seed, styleId = "residential", opts = {}) {
  const style = STYLES[styleId] ?? STYLES.residential;
  const rng = mulberry32(hashSeed(seed, styleId, opts.id ?? 0, "building"));
  const kind = opts.kind ?? pickWeighted(rng, style.kinds);
  const k = KINDS[kind];
  const W = R1(opts.w ?? range(rng, k.foot[0], k.foot[1])), D = R1(opts.d ?? range(rng, k.foot[2], k.foot[3]));
  const floors = Math.round(range(rng, k.floors[0], k.floors[1]));
  const specs = tiersFor(kind, rng, W, D, floors);
  const cx = opts.cx ?? 0, cz = opts.cz ?? 0, y0 = opts.y ?? 0;
  let y = y0;
  const tiers = specs.map((t) => { const tier = { w: R1(t.w), d: R1(t.d), y0: y, y1: y + t.floors * FLOOR_HEIGHT }; y = tier.y1; return tier; });
  const paletteSeed = Math.floor(rng() * 2147483647);
  const palette = urusBuildingPalette(styleId, paletteSeed, opts.excludeWall ?? null);
  const material = palette ? { name: null, color: palette.wall } : pickMaterial(rng, style, kind);
  const roof = kind === "tower" ? null : roofFor(kind, rng, style, tiers[tiers.length - 1].w, tiers[tiers.length - 1].d);
  const b = {
    id: opts.id ?? 0, kind, style: styleId, cx, cz, y: y0, w: tiers[0].w, d: tiers[0].d, h: y - y0,
    floors: specs.reduce((s, t) => s + t.floors, 0), tiers, roof,
    color: material.color, material: material.name, palette, roofColor: palette ? palette.roof : pick(rng, style.roofColors),
    wear: range(rng, style.wear[0], style.wear[1]),
    seed: Math.floor(rng() * 65536),
  };
  const { details, rooftop, front } = decorateFacade(b, { style: styleId, front: opts.front, lod: opts.lod, skipTypes: opts.skipTypes, only: opts.only, nightLights: opts.nightLights ?? true, windows: opts.windows, texGrid: opts.texGrid, door: opts.door });
  return { ...b, front, rooftop, details };
}

/** Habille un bâtiment existant (format de Fidel) sans le modifier : renvoie une copie avec nouveaux `details`/`rooftop`. */
/** `nightLights` vaut `false` par défaut ici : le calque `lit` de Fidel est visible AUSSI de jour (constaté sur capture), donc `windowlight` n'est émis que sur demande. */
export function decorateBuilding(b, opts = {}) {
  const { details, rooftop, front } = decorateFacade(b, { ...opts, nightLights: opts.nightLights ?? false });
  const styleId = opts.style ?? b.style ?? (KINDS[b.kind]?.style ?? "residential");
  return { ...b, style: styleId, front, details: [...(b.details ?? []).filter((d) => !opts.replaceDetails), ...details], rooftop: opts.replaceDetails ? rooftop : [...(b.rooftop ?? []), ...rooftop] };
}

/** Signature de variété : deux bâtiments de même signature se ressemblent. */
export function signature(b) {
  return [b.style, b.kind, b.floors, b.roof?.type ?? "flat", b.material, b.color.map((c) => c.toFixed(2)).join(","), Math.round(b.w / 2), Math.round(b.d / 2)].join("|");
}

/**
 * Une rangée de `count` bâtiments le long de l'axe X (z = 0), séparés de `gap` m.
 * Garantie : jamais trois bâtiments consécutifs de même signature (re-tirage, puis changement de type en dernier recours).
 */
export function generateStreet(seed, styleId, count, opts = {}) {
  const gap = opts.gap ?? 4, out = [];
  let x = 0;
  for (let i = 0; i < count; i++) {
    let s = hashSeed(seed, i, 0), probe = null;
    for (let attempt = 0; attempt < 12; attempt++) {
      s = hashSeed(seed, i, attempt);
      const excludeWall = out.length ? out[out.length - 1].palette?.wallInt ?? null : null;
      probe = generateBuilding(s, styleId, { ...opts, id: i, cx: 0, excludeWall });
      const n = out.length;
      if (n >= 2 && signature(probe) === signature(out[n - 1]) && signature(probe) === signature(out[n - 2])) continue;
      break;
    }
    // Même graine et mêmes paramètres : seule la position change (le tirage ne dépend pas de cx).
    out.push(generateBuilding(s, styleId, { ...opts, id: i, cx: x + probe.w / 2, excludeWall: out.length ? out[out.length - 1].palette?.wallInt ?? null : null }));
    x += probe.w + gap;
  }
  return out;
}

export { STYLE_IDS };
export { PALETTE_SOURCE } from "./palette.js";

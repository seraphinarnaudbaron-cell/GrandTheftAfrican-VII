// Bibliothèque de style de GTA-wish (Urus, D5) : fonctions pures et déterministes (même graine, même résultat).
// Aucun état de jeu, aucun Three.js, aucun Math.random. Les propriétaires de modules (Boris, Fidel, Paco, Opale...)
// importent ce fichier et décident quand l'utiliser ; D5 ne modifie jamais leurs dossiers.
//
//   import { vehiclePaint, pedOutfit, buildingSequence, momentOf } from "../style/index.js";

import { makeRng, pick, pickWeighted } from "./rng.js";
import { contrastRatio, luminance } from "./color.js";
import {
  GROUND, VEHICLE_PARTS, DISTRICTS, DISTRICT_PALETTES, TIME_OF_DAY, MOMENT_HOURS,
  VEHICLE_PAINTS, PED, MIN_OUTFIT_CONTRAST, DISTRICT_DETAILS,
} from "./palettes.js";

export * from "./palettes.js";
export * from "./color.js";
export { makeRng } from "./rng.js";
export { HAZE_KEYS, hazeAt, WEAR, wearOf, weathered } from "./atmosphere.js";
export { groundColorLinear, groundColorHex, valueNoise } from "./ground-colors.js";
export { vercorsGroundColorLinear, vercorsGroundColorHex } from "./ground-vercors.js";
export { vercorsBuildingColors, MIN_ROOF_CONTRAST } from "./vercors-buildings.js";
export { wetRoad } from "./wet-road.js";
export { HUD_BACKDROPS, HUD_MIN, HUD_PAIRS, worstCaseContrast } from "./hud.js";
export { generateFacade, generateGrime, registerStyleTextures, STYLE_TEXTURE_KINDS } from "./textures.js";

/** Moment de la journée pour une heure de jeu (0..24, modulo 24) : "dawn" | "day" | "dusk" | "night". */
export function momentOf(hours) {
  const h = ((hours % 24) + 24) % 24;
  for (const m of ["dawn", "day", "dusk"]) {
    const [a, b] = MOMENT_HOURS[m];
    if (h >= a && h < b) return m;
  }
  return "night";
}

/** Jetons d'éclairage et de teinte d'un moment : { moment, light, shadow, accentsOn }. */
export function timeOfDayTokens(hours) {
  const moment = momentOf(hours);
  return { moment, ...TIME_OF_DAY[moment] };
}

/** Palette d'un quartier ("downtown" | "residential" | "industrial" | "seaside"), ou null si inconnu. */
export function districtPalette(district) {
  return DISTRICT_PALETTES[district] || null;
}

/** Peinture d'un véhicule civil, tirée par graine (pondérée : blanc et argent plus fréquents). Renvoie 0xRRGGBB. */
export function vehiclePaint(seed) {
  return pickWeighted(makeRng(seed), VEHICLE_PAINTS).color;
}

/**
 * Tenue d'un passant, tirée par graine. Clés identiques à `colors` de Paco : { skin, shirt, pants, shoes, hair }.
 * Le haut et le bas ont un contraste d'au moins MIN_OUTFIT_CONTRAST (silhouette lisible).
 */
export function pedOutfit(seed) {
  const rng = makeRng(seed);
  const skin = pick(rng, PED.skin);
  const hair = pick(rng, PED.hair);
  const pants = pick(rng, PED.bottoms);
  const fitting = PED.tops.filter((t) => contrastRatio(t, pants) >= MIN_OUTFIT_CONTRAST);
  // Repli : si aucun haut ne convient avec ce bas (palette modifiée), on prend le haut le plus clair.
  const shirt = fitting.length ? pick(rng, fitting) : PED.tops.reduce((a, b) => (luminance(b) > luminance(a) ? b : a));
  const shoes = pick(rng, PED.shoes);
  return { skin, shirt, pants, shoes, hair };
}

/**
 * Style d'UN bâtiment dans un quartier : { wall, secondary, accent, roof, glass }. `exclude` = couleur de mur à éviter
 * (celle du voisin) pour ne jamais avoir deux façades identiques de suite.
 */
export function buildingStyle(district, seed, exclude = null) {
  const p = DISTRICT_PALETTES[district];
  if (!p) throw new Error(`style: quartier inconnu « ${district} » (attendu : ${DISTRICTS.join(", ")})`);
  const rng = makeRng(seed);
  const walls = p.walls.filter((c) => c !== exclude);
  return {
    wall: pick(rng, walls),
    secondary: pick(rng, p.secondary),
    accent: pick(rng, p.accent),
    roof: pick(rng, p.roofs),
    glass: p.glass,
  };
}

/** Suite de `n` styles pour une rue : deux façades consécutives n'ont jamais la même couleur de mur. */
export function buildingSequence(district, seed, n) {
  const out = [];
  let prev = null;
  for (let i = 0; i < n; i++) {
    const s = buildingStyle(district, (seed * 1000003 + i * 7919) | 0, prev);
    out.push(s);
    prev = s.wall;
  }
  return out;
}

/** Contraste d'une peinture avec l'asphalte sec (pour les outils de revue). */
export function paintContrastOnRoad(color) {
  return contrastRatio(color, GROUND.asphalt);
}

/**
 * Palette de personnages au format de `buildSmoothRig` / `makeSpec` de Victor (`opts.palette`) :
 * { skin, shirt, pants, shoes, hair, hat }, tableaux de 0xRRGGBB (copies : modifier le résultat ne change pas le style).
 */
export function pedPalette() {
  return {
    skin: [...PED.skin], shirt: [...PED.tops], pants: [...PED.bottoms],
    shoes: [...PED.shoes], hair: [...PED.hair], hat: [...PED.hats],
  };
}

/** Pièces de véhicule hors peinture (copie) : { glass, tire, trim, rims:[{name,color,dish}], lampOff }. */
export function vehicleParts() {
  return JSON.parse(JSON.stringify(VEHICLE_PARTS));
}

/** Volets, auvents et portes d'un quartier (copie) : { shutters, awnings, doors }, tableaux de 0xRRGGBB. Quartier inconnu = erreur. */
export function districtDetails(district) {
  const d = DISTRICT_DETAILS[district];
  if (!d) throw new Error(`style: quartier inconnu « ${district} » (attendu : ${DISTRICTS.join(", ")})`);
  return JSON.parse(JSON.stringify(d));
}

/** Palette de quartier complète, y compris les garnitures `trim` (copie, quartier inconnu = erreur). */
export function districtTokens(district) {
  const p = DISTRICT_PALETTES[district];
  if (!p) throw new Error(`style: quartier inconnu « ${district} » (attendu : ${DISTRICTS.join(", ")})`);
  return JSON.parse(JSON.stringify(p));
}

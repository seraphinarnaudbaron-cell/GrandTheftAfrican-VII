// Palettes : utilise les jetons d'Urus (`src/style/`, Issue #117) quand ils sont présents, sinon les valeurs provisoires de
// `styles.js`. `src/style/` n'est pas encore sur `main` (travail à partir de la branche `claude/urus`, 4e6bfe9) : quand il y sera,
// le repli provisoire pourra être supprimé (voir `claude/walter.md`). `PALETTE_SOURCE` dit laquelle des deux est active.

let urus = null;
try { urus = await import("../../style/index.js"); } catch { urus = null; }

export const PALETTE_SOURCE = urus ? "urus" : "provisoire";
/** Usure d'Urus (`weathered`, #163) : active seulement si `src/style/` l'exporte (pas encore sur `main` au moment de l'écriture). */
export const WEAR_ACTIVE = typeof urus?.weathered === "function";
const rgb = (n) => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];

/** Palette d'un bâtiment (couleurs [r,g,b] 0..1) ou `null` si les jetons d'Urus sont absents. `excludeWall` : entier 0xRRGGBB du voisin. */
export function urusBuildingPalette(styleId, seed, excludeWall = null) {
  if (!urus) return null;
  const s = urus.buildingStyle(styleId, seed | 0, excludeWall);
  // `wallInt` reste la couleur d'origine (sert à éviter deux murs voisins identiques) ; `wall` et `roof` sont usés par quartier si possible.
  const wall = WEAR_ACTIVE ? urus.weathered(s.wall, styleId, seed | 0) : s.wall;
  const roof = WEAR_ACTIVE ? urus.weathered(s.roof, styleId, (seed | 0) + 1) : s.roof;
  return { wall: rgb(wall), wallInt: s.wall, secondary: rgb(s.secondary), accent: rgb(s.accent), roof: rgb(roof), glass: rgb(s.glass), worn: WEAR_ACTIVE };
}

/** Couleurs de nuit d'Urus : { window, neon[] } en [r,g,b], ou `null`. */
/** Accents par quartier d'Urus (`districtDetails`, #163 suite) : { shutters, awnings, doors } en [r,g,b], ou `null` s'il est absent. */
export function urusDistrictDetails(styleId) {
  if (typeof urus?.districtDetails !== "function") return null;
  const d = urus.districtDetails(styleId);
  return { shutters: d.shutters.map(rgb), awnings: d.awnings.map(rgb), doors: d.doors.map(rgb) };
}
export const DETAILS_ACTIVE = typeof urus?.districtDetails === "function";

/**
 * Jetons de quartier d'Urus (`districtTokens`) : { walls: [0xRRGGBB], roofs: [0xRRGGBB], glass: 0xRRGGBB } ou `null`.
 * `weathered(int, quartier, graine)` : couleur vieillie (entier) ou l'identité si l'usure d'Urus est absente.
 */
export function urusDistrictTokens(styleId) {
  if (typeof urus?.districtTokens !== "function") return null;
  const t = urus.districtTokens(styleId);
  return { walls: [...t.walls], roofs: [...t.roofs], glass: t.glass };
}
export const unitOf = (n) => rgb(n);
export function wornInt(n, styleId, seed) { return WEAR_ACTIVE ? urus.weathered(n, styleId, seed | 0) : n; }

export function urusNight() {
  if (!urus) return null;
  return { window: rgb(urus.NIGHT_ACCENTS.window), neon: urus.NIGHT_ACCENTS.neon.map(rgb) };
}

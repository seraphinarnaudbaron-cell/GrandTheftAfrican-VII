// Couleurs des murs et des toits des bâtiments du Vercors (Urus, D5) : réponse à #338 (« tous les bâtiments se ressemblent ») sur la carte réelle.
// Fonction PURE et déterministe : mêmes champs du bâtiment, mêmes couleurs ; aucun Three.js, aucun Math.random, aucun état.
// Elle ne branche rien : le propriétaire du module `src/art/buildings/vercors/` (Gaspard) l'appelle à la place de `couleurMur` / `couleurToit`.
//
// Mesuré sur `terrain.real.batiments` (2 007 emprises) avec `couleurMur` / `couleurToit` : 13 couleurs de murs distinctes dont 38 % du même
// 0xdcd3c3, 5 couleurs de toits dont 76 % du même brun 0x7b6a5c, parce que 55 % des bâtiments n'ont aucun code de matériau (808 sans valeur,
// 110 chaîne vide). Ici : un code connu garde sa famille (pierre, bois, briques...), un code absent tire une famille plausible selon l'usage,
// et chaque bâtiment choisit sa teinte dans la famille d'après SA position (premier point de l'emprise) : le résultat ne dépend pas de l'ordre.
//
// Entrée `b` (champs de `terrain.real.batiments`) : { usage, murs, toit, pts: [[x, z], ...] } ; `murs` et `toit` sont des codes à 1 ou 2 chiffres
// (nomenclature Cerema « Fichiers fonciers », voir codes.js ; le chiffre des dizaines est le matériau dominant, hypothèse de Gaspard).
// Sortie : { wall, roof, family, shutter } avec `wall`, `roof` et `shutter` (volets) en sRGB 0xRRGGBB, `family` = famille de mur (render | stone | wood | brick | concrete |
// industrial | barn), pour les tests et les captures.

import { VERCORS_BUILDINGS as VB } from "./palettes.js";
import { contrastRatio } from "./color.js";

/** Un toit doit se détacher de son mur : en dessous, on change de teinte (voir `pickRoof`). */
export const MIN_ROOF_CONTRAST = 1.35;

/** Matériau dominant d'un code (chiffre des dizaines, ou le chiffre seul) ; 0 si absent ou illisible. Même règle que codes.js (Gaspard). */
function dominant(code) {
  if (code == null || code === "") return 0;
  const s = String(code).trim();
  if (!/^\d{1,2}$/.test(s)) return 0;
  return s.length === 1 ? Number(s) : Number(s[0]);
}

/** Entier 32 bits mélangé -> 0..1 (même famille que le hash de ground-colors.js, sels propres à ce fichier). */
function hash01(ix, iz, salt) {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iz | 0, 0x165667b1) ^ Math.imul((salt + 0x9e3779b9) | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// murs : code -> [famille, poids] ; 1 pierre, 2 meulière (pierre), 3 béton, 4 briques, 5 aggloméré (crépi), 6 bois, 9 autres (crépi)
// Le code dit la STRUCTURE, pas la finition : sur les 10 photos Street View du propriétaire, les maisons sont presque toutes crépies (blanc, crème) et la
// pierre n'apparaît guère qu'en soubassement. Pierre et béton sont donc le plus souvent crépis (poids estimés à l'œil, pas comptés).
const WALL_BY_CODE = {
  1: [["render", 75], ["stone", 25]], 2: [["render", 75], ["stone", 25]], 3: [["render", 80], ["concrete", 20]],
  4: [["brick", 100]], 5: [["render", 100]], 6: [["wood", 100]], 9: [["render", 100]],
};
// sans code : d'après l'usage, avec des poids [famille, poids] (somme 100) ; le résidentiel est surtout crépi, avec des chalets et des murs de pierre
const WALL_BY_USAGE = {
  "Résidentiel": [["render", 74], ["wood", 16], ["stone", 7], ["concrete", 3]],
  "Indifférencié": [["render", 72], ["wood", 16], ["stone", 7], ["concrete", 5]],
  Annexe: [["wood", 40], ["render", 28], ["stone", 20], ["concrete", 12]],
  "Commercial et services": [["render", 50], ["concrete", 36], ["stone", 14]],
  Agricole: [["barn", 80], ["stone", 20]],
  Industriel: [["industrial", 100]],
  Religieux: [["stone", 70], ["render", 30]],
  Sportif: [["concrete", 60], ["render", 40]],
};
const WALL_DEFAULT = WALL_BY_USAGE["Indifférencié"];
// toits : code -> famille ; 1 tuiles (traité plus bas), 2 ardoises, 3 zinc-aluminium, 4 béton. Le code 9 « autres » est très fréquent dans les données et ne dit rien
// du matériau : il est traité comme un code absent (tirage pondéré), pas comme du bac acier.
const ROOF_BY_CODE = { 2: "slate", 3: "zinc", 4: "concrete" };
const ROOF_UNKNOWN = Object.entries(VB.unknownRoofWeights);

function weighted(list, r) {
  let acc = 0; for (const [k, w] of list) { acc += w; if (r * 100 < acc) return k; }
  return list[list.length - 1][0];
}

// ordre d'essai quand la teinte tirée ne se détache pas du mur : ardoise (sombre), tuile, tuile vieillie, acier, zinc
const ROOF_FALLBACK = ["slate", "tile", "tileBrown", "steel", "zinc"];

/** Teinte de toit de la famille `rf` choisie par `r` (0..1) ; si elle se confond avec le mur, la première qui s'en détache (même famille, puis ROOF_FALLBACK). */
function pickRoof(rf, wall, r) {
  for (const fam of [rf, ...ROOF_FALLBACK]) {
    const list = VB.roofs[fam], start = Math.floor(r * list.length) % list.length;
    for (let i = 0; i < list.length; i++) { const c = list[(start + i) % list.length]; if (contrastRatio(c, wall) >= MIN_ROOF_CONTRAST) return c; }
  }
  return VB.roofs[rf][0]; // inaccessible avec ces palettes (un test le vérifie) ; garde une couleur valide
}

/**
 * Couleurs d'un bâtiment du Vercors : { wall, roof, family } (sRGB 0xRRGGBB). Voir l'en-tête pour les champs de `b`.
 * @param {object} b
 */
export function vercorsBuildingColors(b) {
  const p = b.pts && b.pts[0] ? b.pts[0] : [0, 0], ix = Math.round(p[0] * 10), iz = Math.round(p[1] * 10);
  const mur = dominant(b.murs), toit = dominant(b.toit);
  const family = weighted(WALL_BY_CODE[mur] ?? WALL_BY_USAGE[b.usage] ?? WALL_DEFAULT, hash01(ix, iz, 101));
  const walls = VB.walls[family];
  const wall = walls[Math.floor(hash01(ix, iz, 211) * walls.length) % walls.length];
  // toit : tuiles connues = surtout tuile vieillie (les photos ne montrent presque pas de toit orange) ; code connu = sa famille ; absent = tirage pondéré ; annexes plus souvent en tôle
  let rf = toit === 1 ? (hash01(ix, iz, 307) < 0.2 ? "tile" : "tileBrown") : ROOF_BY_CODE[toit] ?? weighted(ROOF_UNKNOWN, hash01(ix, iz, 401));
  if ((toit === 0 || toit === 9) && b.usage === "Annexe" && hash01(ix, iz, 503) < 0.35) rf = "steel";
  const shutter = VB.shutters[Math.floor(hash01(ix, iz, 701) * VB.shutters.length) % VB.shutters.length];
  return { wall, roof: pickRoof(rf, wall, hash01(ix, iz, 601)), family, shutter };
}

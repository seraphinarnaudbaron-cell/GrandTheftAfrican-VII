// Couleur du sol (Urus, D5) : demandes #236 (`groundColor`) et #296 (fin des étendues d'une seule couleur).
// Fonctions PURES et déterministes : même (x, z) et mêmes entrées, même couleur ; aucun Three.js, aucun Math.random, aucun état.
// Ce fichier ne branche rien : Elsa (`src/world/terrain/mesh.js`) l'appelle pour chaque sommet du sol. Pas de couleur de route ici :
// essayée puis retirée (l'asphalte ne peut pas être plus clair que `GROUND.asphalt` sans casser #214, voir ma fiche), elle ne donnait
// que des routes plus sombres, sans variation visible.
//
// Pourquoi l'ancien sol paraissait d'une seule teinte (lu dans mesh.js, mesuré par `tools/ground-stats.mjs`) : la variation tenait
// à un bruit de 9 m de période et à ±6 % de valeur, alors que les sommets sont espacés de 5 m : à cette échelle le bruit se moyenne
// et ne reste qu'une teinte. Ici, des échelles plus grandes que la maille : dérive de 140 m (vert vif <-> paille), plaques de 26 et
// 19 m (herbe plus ou moins sèche, terre nue), taches de 13 m, touffes de 11 m (valeur). Aucun triangle n'est ajouté. LIMITE MESURÉE
// (tools/ground-capture.py) : à hauteur d'yeux la maille de 5 m ne permet pas de détail plus fin que ~10 m ; pour le grain proche, voir
// le détail de sol de Walter (`src/art/buildings/ground-detail.js`, #296, à brancher par Elsa).
//
// ESPACE DE COULEUR : les sorties `...Linear` sont en linéaire (l'espace de travail de Three.js, celui que stocke `new THREE.Color(hex)`) :
//   `color.setRGB(r, g, b)` les reprend sans conversion. `groundColorHex` rend du sRGB 0xRRGGBB pour les tests et les outils.
//
// Entrées de `groundColorLinear(s, out)` (toutes en mètres, calculées par l'appelant à partir du terrain) :
//   x, z, h          position et hauteur du sol nu (`terrain.bare.getHeightAt`)
//   slope            1 - normale.y (0 = plat)
//   zone             `terrain.bare.getZoneAt(x, z)` : military | river | desert | lake | beach | sea | countryside | hills | mountain | downtown | residential
//   desertW          0..1, poids du désert déjà multiplié par 1,6 et borné (comme l'ancien code) ; défaut 1 dans le désert
//   lakeDepth        niveau du lac - h (m) ; défaut 0
//   urbanW           0..1, poids du sol « construit » (ville, village) ; défaut 0
//   residential      0..1, 0 = béton du centre, 1 = pelouse résidentielle ; défaut 1
//   coast, beachWidth  distance à la côte (m, > 0 vers l'intérieur) et largeur de plage (55 m) : si `coast` est fourni, la plage se
//                    fond dans l'herbe par touffes au lieu de s'arrêter net (Ben, défauts 1 et 2 de son audit)
// Sortie : `out` = [r, g, b] linéaire, 0..1 (tableau réutilisable, aucune allocation si `out` est donné).

import { GROUND_TONES as T } from "./palettes.js";

// ── bruit de valeur (0..1), déterministe, sans état ──────────────────────────────────────────────
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function hash(ix, iz, salt) {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iz, 0x165667b1) ^ Math.imul(salt + 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Bruit de valeur lissé, 0..1 (moyenne 0,5). Les coordonnées sont en « cases » : on divise la position en mètres par la période. */
export function valueNoise(x, z, salt = 0) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz, salt), b = hash(ix + 1, iz, salt), c = hash(ix, iz + 1, salt), d = hash(ix + 1, iz + 1, salt);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Même bruit étiré autour de 0,5 (le bruit de valeur reste près du milieu ; sans cela les extrêmes n'apparaissent presque jamais). */
const sn = (x, z, salt) => clamp(0.5 + (valueNoise(x, z, salt) - 0.5) * 1.8, 0, 1);

// ── couleurs : sRGB 0xRRGGBB -> linéaire, tables calculées une fois ─────────────────────────────────
const lin1 = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const toLin = (hex) => [lin1(((hex >> 16) & 255) / 255), lin1(((hex >> 8) & 255) / 255), lin1((hex & 255) / 255)];
const enc1 = (v) => { const c = clamp(v, 0, 1); return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; };
const L = {};
for (const [k, g] of Object.entries(T)) L[k] = typeof g === "number" ? toLin(g) : Object.fromEntries(Object.entries(g).map(([n, hx]) => [n, toLin(hx)]));

const set = (o, c) => { o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; return o; };
/** o = o + (c - o) * t */
const lerpTo = (o, c, t) => { o[0] += (c[0] - o[0]) * t; o[1] += (c[1] - o[1]) * t; o[2] += (c[2] - o[2]) * t; return o; };
/** Rampe à stops réguliers : t dans 0..1 sur la liste de couleurs. */
function ramp(o, colors, t) {
  const n = colors.length - 1, p = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(p));
  const a = colors[i], b = colors[i + 1], f = p - i;
  o[0] = a[0] + (b[0] - a[0]) * f; o[1] = a[1] + (b[1] - a[1]) * f; o[2] = a[2] + (b[2] - a[2]) * f;
  return o;
}
const scale = (o, k) => { o[0] *= k; o[1] *= k; o[2] *= k; return o; };

const GRASS_RAMP = [L.grass.lush, L.grass.base, L.grass.meadow, L.grass.dry, L.grass.straw];
const LAWN_RAMP = [L.urban.lawnLush, L.urban.lawn, L.urban.lawnDry];
// rampes construites une seule fois (un tableau littéral dans une fonction appelée par sommet = une allocation par appel)
const EARTH_RAMP = [L.earth.dark, L.earth.base, L.earth.light];
const SAND_RAMP = [L.sand.base, L.sand.pale];
const DESERT_RAMP = [L.desert.hollow, L.desert.crest];
const tmp = [0, 0, 0], tmp2 = [0, 0, 0];

/**
 * Les six champs de bruit du sol en (x, z) : dérive, plaques (deux jeux indépendants), milieu, touffes, grain.
 * Aucune allocation par appel (contrat de d5, #296) : le résultat est écrit dans l'objet de travail `F`, réutilisé à chaque appel.
 * Sans danger : tout est synchrone et `groundColorLinear` ne garde aucune référence vers `F` après son retour.
 */
const F = { macro: 0, wide: 0, patch: 0, patch2: 0, mid: 0, tuft: 0, fine: 0 };
function fields(x, z) {
  F.macro = sn(x / 140, z / 140, 11); F.wide = sn(x / 52 - 4.1, z / 52 + 9.7, 97); F.patch = sn(x / 26, z / 26, 23); F.patch2 = sn(x / 19 + 7.3, z / 19 - 3.1, 51);
  F.mid = sn(x / 13 + 2.9, z / 13 + 5.3, 83); F.tuft = valueNoise(x / 11, z / 11, 37); F.fine = valueNoise(x / 6, z / 6, 71);
  return F;
}
/** Facteur de valeur des touffes : ±9 % à 11 m, ±2,5 % à 6 m. */
const tuftK = (f) => 1 + (f.tuft - 0.5) * 0.18 + (f.fine - 0.5) * 0.05;

/** Sol de campagne : herbe vive -> paille selon la dérive, l'altitude et les plaques ; terre nue ; roche en pente ou en altitude. */
function grassland(o, x, z, h, slope, f) {
  const dryness = clamp(0.36 + h / 60 + (f.macro - 0.5) * 0.65 + (f.wide - 0.5) * 0.34 + (f.patch - 0.5) * 0.46 + (f.mid - 0.5) * 0.18, 0, 1);
  ramp(o, GRASS_RAMP, dryness);
  // terre nue : plaques où le bruit dépasse un seuil, plus fréquentes sur les pentes douces
  const bare = smooth(0.7, 0.98, f.patch2) * 0.45 + smooth(0.06, 0.2, slope) * 0.15;
  if (bare > 0) lerpTo(o, ramp(tmp, EARTH_RAMP, f.tuft), clamp(bare, 0, 0.55));
  const rock = clamp(smooth(0.12, 0.4, slope) + smooth(90, 170, h), 0, 1);
  lerpTo(o, L.rock.base, rock);
  lerpTo(o, L.rock.high, smooth(170, 230, h) * 0.6);
  return scale(o, tuftK(f));
}

/** Sable de plage : humide au ras de l'eau (h < 0,45 m : quelques mètres), ligne de laisse (algues) vers 0,5..1 m, sec et pâle plus haut. */
function beachSand(o, h, f) {
  ramp(o, SAND_RAMP, smooth(0.35, 0.85, f.patch));
  lerpTo(o, L.sand.damp, (1 - smooth(0.12, 0.45, h)) * 0.7);
  lerpTo(o, L.sand.wet, (1 - smooth(0.0, 0.15, h)) * 0.7);
  const wrack = smooth(0.35, 0.6, h) * (1 - smooth(0.9, 1.3, h)) * smooth(0.45, 0.7, f.tuft);
  lerpTo(o, L.sand.wrack, wrack * 0.55);
  return scale(o, 1 + (f.tuft - 0.5) * 0.1 + (f.fine - 0.5) * 0.04);
}

/** Désert : crêtes claires / creux ocre (la pente assombrit, comme avant), plaques de croûte dure et de sable pâle. */
function desert(o, slope, desertW, f) {
  const crest = clamp(0.5 + (f.tuft - 0.5) * 0.6 + (0.5 - slope) * 0.6 + (f.macro - 0.5) * 0.5, 0, 1);
  ramp(o, DESERT_RAMP, crest);
  lerpTo(o, L.desert.hardpan, smooth(0.74, 0.95, f.patch2) * 0.5);
  lerpTo(o, L.desert.pale, smooth(0.7, 0.95, f.patch) * 0.4);
  scale(o, 1 + (f.fine - 0.5) * 0.06);
  // bord du désert : fondu vers l'herbe sèche (même poids que l'ancien code)
  return lerpTo(o, L.grass.dry, 1 - clamp(desertW, 0, 1));
}

/**
 * Couleur du sol en (x, z), linéaire. Voir l'en-tête pour les champs de `s`.
 * @param {object} s
 * @param {number[]} [out] tableau [r, g, b] réutilisé
 */
export function groundColorLinear(s, out = [0, 0, 0]) {
  const { x, z } = s, h = s.h ?? 0, slope = s.slope ?? 0, zone = s.zone ?? "countryside";
  const f = fields(x, z);
  if (zone === "military") {
    set(out, L.military);
    lerpTo(out, L.earth.base, smooth(0.62, 0.8, f.patch2) * 0.3); // gravier et terre tassée
    return scale(out, 1 + (f.tuft - 0.5) * 0.1);
  }
  if (zone === "river") {
    set(out, L.sand.base); lerpTo(out, L.water.lakebed, 0.6);
    return scale(out, 1 + (f.tuft - 0.5) * 0.12);
  }
  if (zone === "desert") return desert(out, slope, s.desertW ?? 1, f);
  if (zone === "lake") {
    set(out, L.sand.base); lerpTo(out, L.water.lakebed, clamp((s.lakeDepth ?? 0) / 4, 0, 1));
    return scale(out, 1 + (f.tuft - 0.5) * 0.12);
  }
  if (h < -0.05) { // fond marin
    set(out, L.water.seabedShallow); lerpTo(out, L.water.seabedDeep, clamp(-h / 18, 0, 1));
    return scale(out, 1 + (f.tuft - 0.5) * 0.1);
  }
  if (zone === "sea") return beachSand(out, h, f);
  // campagne, collines, montagne, ville, village, et plage quand `coast` est connu : un seul calcul continu (pas de bord dur)
  const hasCoast = typeof s.coast === "number" && zone !== "downtown" && zone !== "residential";
  if (zone === "beach" && !hasCoast) return beachSand(out, h, f);
  grassland(out, x, z, h, slope, f);
  if (hasCoast) {
    const inland = s.coast - (s.beachWidth ?? 55); // < 0 : sur la plage ; > 0 : dans les terres
    // la plage s'arrête par touffes : le seuil bouge de ±18 m avec le bruit, les touffes d'herbe la percent près du bord
    let sandW = 1 - smooth(-8, 85, inland + (f.patch - 0.5) * 36);
    sandW *= 1 - 0.55 * smooth(0.55, 0.75, f.tuft) * smooth(-40, 0, inland);
    if (sandW > 0) lerpTo(out, beachSand(tmp2, h, f), sandW);
  }
  // sol « construit » fondu dans la campagne (poids calculés par l'appelant, comme dans l'ancien code : issue #204)
  const urbanW = s.urbanW ?? 0;
  if (urbanW > 0) {
    const res = s.residential ?? 1;
    scale(set(tmp, L.urban.downtown), 1 + (f.patch - 0.5) * 0.12 + (f.tuft - 0.5) * 0.04);
    ramp(tmp2, LAWN_RAMP, clamp(0.5 + (f.patch - 0.5) * 1.3 + (f.wide - 0.5) * 0.7 + (f.macro - 0.5) * 0.6, 0, 1));
    scale(tmp2, 1 + (f.tuft - 0.5) * 0.12 + (f.fine - 0.5) * 0.04);
    lerpTo(tmp, tmp2, res);
    lerpTo(out, tmp, urbanW);
  }
  return out;
}

/** Même couleur en sRGB 0xRRGGBB (tests, outils, légendes de captures). */
export function groundColorHex(s) {
  const c = groundColorLinear(s, [0, 0, 0]);
  return (Math.round(enc1(c[0]) * 255) << 16) | (Math.round(enc1(c[1]) * 255) << 8) | Math.round(enc1(c[2]) * 255);
}

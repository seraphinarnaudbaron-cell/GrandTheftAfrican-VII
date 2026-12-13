// Spécification d'un personnage : DONNÉES pures (aucun Three.js), déterministes par graine.
// `makeSpec(seed)` décrit proportions, vêtements, coiffure et couleurs ; `buildSmoothRig` (rig.js) la met en volume.
//
// PALETTE : celle d'Urus (`pedPalette()` dans `src/style/`, jetons de style de D5). `DEFAULT_PALETTE` n'en est qu'une
// copie figée au chargement ; `opts.palette` la remplace (tests, protagonistes). Mêmes clés : skin shirt pants shoes hair hat.

import { createRng } from "./prng.js";
import { pedPalette, GROUND } from "../../style/index.js";
import { zoneProfile, weightedPick } from "./zones.js";

export const DEFAULT_PALETTE = pedPalette();

// Formes de corps : multiplicateurs appliqués aux largeurs de référence de Paco (claude/paco.md, src/characters/config.js).
// Les hauteurs de segments ne changent pas : la taille se règle par `height` (échelle du root), comme chez Paco.
export const ARCHETYPES = {
  lean:     { torsoW: 0.88, torsoD: 0.90, limb: 0.85, leg: 0.88, shoulder: 0.90, heightRange: [1.70, 1.92], build: [0.96, 1.02] },
  average:  { torsoW: 1.00, torsoD: 1.00, limb: 1.00, leg: 1.00, shoulder: 1.00, heightRange: [1.62, 1.88], build: [0.98, 1.06] },
  athletic: { torsoW: 1.10, torsoD: 1.00, limb: 1.15, leg: 1.12, shoulder: 1.12, heightRange: [1.70, 1.92], build: [1.00, 1.06] },
  broad:    { torsoW: 1.18, torsoD: 1.18, limb: 1.12, leg: 1.10, shoulder: 1.12, heightRange: [1.64, 1.86], build: [1.02, 1.10] },
  heavy:    { torsoW: 1.32, torsoD: 1.42, limb: 1.25, leg: 1.22, shoulder: 1.05, heightRange: [1.58, 1.82], build: [1.04, 1.12] },
  petite:   { torsoW: 0.86, torsoD: 0.88, limb: 0.84, leg: 0.86, shoulder: 0.86, heightRange: [1.52, 1.66], build: [0.96, 1.02] },
};
export const HAIR_STYLES = ["bald", "buzz", "short", "long", "bun", "afro"];
export const HATS = ["none", "cap", "beanie"];
export const TOPS = ["tee", "longsleeve", "jacket", "tank"];
export const BOTTOMS = ["trousers", "shorts", "skirt"];

// Luminance relative (formule WCAG) d'une couleur hex.
export function luminance(hex) {
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const r = lin((hex >> 16) & 255), g = lin((hex >> 8) & 255), b = lin(hex & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Rapport de contraste (1 à 21) entre deux couleurs hex. */
export function contrastRatio(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
export const MIN_TOP_BOTTOM_CONTRAST = 1.8; // haut et bas contrastés pour une silhouette lisible (DA §4)
// ── Haut contre le sol (#214) ───────────────────────────────────────────────────────────────────────────────────────────────
// Ce que d5 a vu : le contraste de la COULEUR de base n'est pas celui de l'IMAGE (1,42 contre 1,01 pour le bleu du joueur). Mesuré
// (tools/valeur.py, rendu logiciel, éclairage réel du jeu = createSky + ACES + exposition du ciel, torse de face, sol plat) :
//   luminance_image ≈ ACES(f × luminance_couleur), avec un facteur d'éclairage f très stable d'une couleur à l'autre pour une
//   surface donnée (torse : 0,32 à 0,35 à 12 h) mais TRÈS différent entre torse (vertical) et sol (horizontal), et selon l'heure :
//   le torse est ~3 fois plus sombre que le sol à midi. Un seuil sur la couleur seule ne garantit donc rien dans l'image.
// LIGHTING_SAMPLES = facteurs mesurés le 2026-12-08 à 8 h, 12 h et 18 h (exposition 1,00 / 1,00 / 0,99), pour GROUND.asphalt
// et GROUND.sidewalk d'Urus. La nuit (21 h) n'est PAS couverte : tout est proche du noir (f torse 0,018) et la teinte du ciel domine.
// Ce sont des mesures d'UN montage (personnage « low » de face, sans ombres, rendu SwiftShader) et non du jeu en situation :
// à revérifier si l'éclairage (sky.js), le ton ou l'orientation de la caméra changent. Le seuil est un choix de D5.
export const LIGHTING_SAMPLES = [
  { hour: 8, top: 0.2415, ground: { asphalt: 0.411, sidewalk: 0.346 } },
  { hour: 12, top: 0.337, ground: { asphalt: 1.029, sidewalk: 0.87 } },
  { hour: 18, top: 0.2105, ground: { asphalt: 0.18, sidewalk: 0.173 } },
];
// Sur 8 h/12 h/18 h et route + trottoir ensemble, le meilleur minimum atteignable par un gris est ≈ 1,36, pour une luminance de base de
// 0,205 à 0,23 seulement (0,18 : 1,17 ; 0,26 : 1,18 ; 0,35 : 1,09 ; 0,6 : 1,09) : 1,5 n'est atteignable par aucune couleur, 1,3 par une
// bande étroite, donc toute règle « image » ramène TOUTE la palette à la même valeur (aplatissement).
export const MIN_TOP_IMAGE_CONTRAST = 1.3;

const acesLum = (x) => (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14); // ACES « Narkowicz », appliqué à la luminance
/** Contraste de luminance (WCAG) attendu DANS L'IMAGE entre un haut (couleur de base) et un sol, pour un échantillon d'éclairage. */
export function imageContrast(top, groundKey, sample) {
  const a = acesLum(sample.top * luminance(top)) + 0.05, b = acesLum(sample.ground[groundKey] * luminance(GROUND[groundKey])) + 0.05;
  return Math.max(a, b) / Math.min(a, b);
}
/** Pire contraste image d'un haut, sur tous les échantillons d'éclairage et les deux sols. */
export function worstImageContrast(top, samples = LIGHTING_SAMPLES) {
  let w = Infinity;
  for (const s of samples) for (const g of Object.keys(s.ground)) w = Math.min(w, imageContrast(top, g, s));
  return w;
}

// ── Contraste de la couleur de base (sans éclairage) : outil générique, plus utilisé par makeSpec ─────────────────────────────
export const MIN_TOP_GROUND_CONTRAST = 1.5;
export const GROUNDS_DEFAULT = [GROUND.asphalt, GROUND.sidewalk];

const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const hex = (v) => (Math.round(v[0]) << 16) | (Math.round(v[1]) << 8) | Math.round(v[2]);
const worstContrast = (c, grounds) => Math.min(...grounds.map((g) => contrastRatio(c, g)));

/**
 * Règle la VALEUR (clair/sombre) d'une couleur pour que `metric(couleur)` atteigne `min`, en gardant sa teinte : mélange progressif
 * vers le noir ou vers le blanc (pas de 1/48 en sRGB), on prend le plus petit pas qui convient (le plus sombre à pas égal). Une
 * couleur déjà conforme est rendue telle quelle. Sans solution : la meilleure rencontrée. Déterministe, sans tirage.
 * Renvoie { color, t, toward } (t = 0 : inchangée ; toward : "black" | "white" | null).
 */
export function fitBy(color, metric, min) {
  if (metric(color) >= min) return { color, t: 0, toward: null };
  const c = rgb(color);
  let best = { color, t: 0, toward: null, w: metric(color) };
  for (let i = 1; i <= 48; i++) {
    const t = i / 48;
    for (const toward of ["black", "white"]) {
      const cand = hex(c.map((v) => (toward === "black" ? v * (1 - t) : v + (255 - v) * t)));
      const w = metric(cand);
      if (w >= min) return { color: cand, t, toward };
      if (w > best.w) best = { color: cand, t, toward, w };
    }
  }
  return { color: best.color, t: best.t, toward: best.toward };
}
/** `fitBy` sur le contraste de la couleur de base contre une liste de sols (sans éclairage). */
export function fitContrast(color, grounds, min = MIN_TOP_GROUND_CONTRAST) {
  if (!grounds || !grounds.length) return { color, t: 0, toward: null };
  return fitBy(color, (c) => worstContrast(c, grounds), min);
}
/** `fitBy` sur le contraste attendu dans l'image (LIGHTING_SAMPLES). */
export function fitImageContrast(color, min = MIN_TOP_IMAGE_CONTRAST, samples = LIGHTING_SAMPLES) {
  return fitBy(color, (c) => worstImageContrast(c, samples), min);
}

/**
 * @param {number|string} seed
 * @param {{ palette?:object, archetype?:string, hair?:string, zone?:string }} [opts] forcer l'archétype ou la coiffure ; `topFit` ("base" | "image" : règle la valeur du haut contre route et trottoir ; absent = couleurs de la palette telles quelles)
 *   (tests, protagonistes) ; `zone` (downtown | residential | industrial | seaside) applique le profil du quartier (zones.js).
 *   Sans `zone` (ou zone inconnue) : tirage uniforme historique, résultats inchangés.
 */
export function makeSpec(seed, opts = {}) {
  const pal = { ...DEFAULT_PALETTE, ...(opts.palette || {}) };
  const rng = createRng(`spec:${seed}`);
  const Z = zoneProfile(opts.zone);
  const archKeys = Object.keys(ARCHETYPES);
  const archetype = opts.archetype && ARCHETYPES[opts.archetype] ? opts.archetype : Z ? weightedPick(rng, archKeys, Z.archetype) : rng.pick(archKeys);
  const A = ARCHETYPES[archetype];
  const round = (v, n = 3) => Math.round(v * 10 ** n) / 10 ** n;

  const hairStyle = opts.hair && HAIR_STYLES.includes(opts.hair) ? opts.hair : Z ? weightedPick(rng, HAIR_STYLES, Z.hair) : rng.pick(HAIR_STYLES);
  const hat = hairStyle === "afro" || hairStyle === "bun" ? "none" : rng.chance(Z ? Z.hatChance : 0.22) ? rng.pick(["cap", "beanie"]) : "none";
  const top = Z ? weightedPick(rng, TOPS, Z.top) : rng.pick(TOPS);
  const bottom = Z ? weightedPick(rng, BOTTOMS, Z.bottom) : rng.pick(BOTTOMS);

  let shirt;
  if (Z && Z.shirt && pal.shirt.length === 10) shirt = pal.shirt[Number(weightedPick(rng, pal.shirt.map((_, i) => String(i)), Object.fromEntries(Object.entries(Z.shirt))))];
  else shirt = rng.pick(pal.shirt);
  // Réglage de la valeur du haut contre les sols (#214) : FACULTATIF, désactivé par défaut (voir l'en-tête « Haut contre le sol » :
  // aucune couleur fixe ne tient un contraste suffisant sur route ET trottoir à toutes les heures, et le réglage aplatit la palette).
  // `topFit: "base"` = contraste de la couleur de base >= MIN_TOP_GROUND_CONTRAST ; `"image"` = contraste attendu dans l'image
  // >= MIN_TOP_IMAGE_CONTRAST (LIGHTING_SAMPLES). Aucun tirage : la suite des tirages est la même avec ou sans.
  if (opts.topFit === "base") shirt = fitContrast(shirt, GROUNDS_DEFAULT).color;
  else if (opts.topFit === "image") shirt = fitImageContrast(shirt).color;
  // Bas : on cherche un pantalon contrasté ; au bout de 12 essais, on prend le plus contrasté de la palette (déterministe).
  let pants = rng.pick(pal.pants);
  for (let i = 0; i < 12 && contrastRatio(shirt, pants) < MIN_TOP_BOTTOM_CONTRAST; i++) pants = rng.pick(pal.pants);
  if (contrastRatio(shirt, pants) < MIN_TOP_BOTTOM_CONTRAST) {
    pants = pal.pants.reduce((best, c) => (contrastRatio(shirt, c) > contrastRatio(shirt, best) ? c : best), pal.pants[0]);
  }

  const hairColor = rng.pick(pal.hair);
  const hatColor = rng.pick(pal.hat);
  const shoes = rng.pick(pal.shoes);
  const skin = rng.pick(pal.skin);
  return {
    seed: String(seed),
    zone: Z ? opts.zone : null,
    archetype,
    height: round(rng.range(A.heightRange[0], A.heightRange[1])),
    build: round(rng.range(A.build[0], A.build[1])),
    shape: { torsoW: A.torsoW, torsoD: A.torsoD, limb: A.limb, leg: A.leg, shoulder: A.shoulder },
    hair: { style: hairStyle, color: hairColor },
    hat: { style: hat, color: hatColor },
    outfit: { top, bottom },
    colors: { skin, shirt, pants, shoes, hair: hairColor, hat: hatColor },
  };
}

/** Clé de silhouette : ce qui se voit de loin (forme, coiffure, coupe des vêtements). */
export function silhouetteKey(spec) {
  return [spec.archetype, spec.hair.style, spec.hat.style, spec.outfit.top, spec.outfit.bottom].join("|");
}

/**
 * Une foule de `count` spécifications, déterministe, où deux voisins ne partagent ni la couleur du haut ni la silhouette
 * (DA §4 : pas trois éléments identiques d'affilée ; on fait plus strict, pas deux).
 */
export function makeCrowd(seed, count, opts = {}) {
  const out = [];
  let i = 0;
  while (out.length < count) {
    const spec = makeSpec(`${seed}#${i++}`, opts);
    const prev = out[out.length - 1];
    if (prev && (prev.colors.shirt === spec.colors.shirt || silhouetteKey(prev) === silhouetteKey(spec))) {
      if (i > count * 50 + 200) { out.push(spec); continue; } // garde-fou : ne jamais boucler indéfiniment
      continue;
    }
    out.push(spec);
  }
  return out;
}

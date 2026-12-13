// Brume lointaine par heure et usure par quartier (D5, Urus, tâche #163). Fonctions pures et déterministes.
// PROPOSITIONS : rien n'est branché ; Boris (ciel/brouillard) et Walter (lointain) décident de ce qu'ils lisent.
// Rien n'a été vu sur un GPU. Perspective atmosphérique : la couleur de brume est celle de l'horizon, pour que le
// lointain se fonde dans le ciel au lieu de tracer une frontière ; elle est plus claire et plus bleutée le jour,
// chaude à l'aube et au crépuscule, sombre et froide la nuit. Distances en mètres.

import { makeRng } from "./rng.js";
import { hexToRgb, mix, rgbToHex } from "./color.js";
import { DISTRICTS } from "./palettes.js";

// Images clés (heure de jeu) : { h, color, near, far }. Le premier et le dernier ont la même valeur (boucle 24 h).
export const HAZE_KEYS = [
  { h: 0, color: 0x1a2543, near: 120, far: 900 },
  { h: 5, color: 0x2f3358, near: 120, far: 950 },
  { h: 6.5, color: 0xe6a888, near: 160, far: 1100 },
  { h: 9, color: 0xbcd0e2, near: 250, far: 1400 },
  { h: 13, color: 0xc6d9ea, near: 280, far: 1500 },
  { h: 17, color: 0xe3cfae, near: 250, far: 1300 },
  { h: 19.5, color: 0xd48a6a, near: 180, far: 1100 },
  { h: 21, color: 0x2c2749, near: 120, far: 900 },
  { h: 24, color: 0x1a2543, near: 120, far: 900 },
];

/** Brume à une heure de jeu (0..24, modulo 24), interpolée entre images clés : { color, near, far }. */
export function hazeAt(hours) {
  const h = ((hours % 24) + 24) % 24;
  let i = 0;
  while (i < HAZE_KEYS.length - 2 && h >= HAZE_KEYS[i + 1].h) i++;
  const a = HAZE_KEYS[i], b = HAZE_KEYS[i + 1];
  const t = (h - a.h) / (b.h - a.h);
  return { color: mix(a.color, b.color, t), near: a.near + (b.near - a.near) * t, far: a.far + (b.far - a.far) * t };
}

// Usure par quartier : `dirt` = part de teinte de saleté mélangée (0..1), `fade` = perte de saturation (0..1),
// `jitter` = variation de valeur d'un bâtiment à l'autre. Le centre-ville est entretenu, l'industrie encrassée.
export const WEAR = {
  downtown: { dirt: 0.08, fade: 0.1, jitter: 0.05, tint: 0x8c8f93 },
  residential: { dirt: 0.12, fade: 0.15, jitter: 0.07, tint: 0x8c7d68 },
  industrial: { dirt: 0.22, fade: 0.28, jitter: 0.08, tint: 0x807b6e },
  seaside: { dirt: 0.1, fade: 0.2, jitter: 0.06, tint: 0xa39a86 }, // sel et soleil : délavé plutôt que sale
};

/** Usure d'un quartier (copie), erreur claire si inconnu. */
export function wearOf(district) {
  const w = WEAR[district];
  if (!w) throw new Error(`style: quartier inconnu « ${district} » (attendu : ${DISTRICTS.join(", ")})`);
  return { ...w };
}

/**
 * Couleur vieillie d'une surface : mélange vers la teinte de saleté du quartier, perte de saturation, petite variation
 * de valeur tirée par graine. Même graine, même résultat. Garde la valeur proche de l'originale (±jitter) : l'usure ne
 * noircit jamais, donc les règles de contraste de la palette restent valables à peu de chose près.
 */
export function weathered(color, district, seed = 1) {
  const w = wearOf(district);
  const rng = makeRng(seed);
  const [r, g, b] = hexToRgb(color);
  const grey = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const faded = mix(color, rgbToHex(grey, grey, grey), w.fade);
  const dirty = mix(faded, w.tint, w.dirt);
  const k = 1 + (rng() * 2 - 1) * w.jitter;
  const [dr, dg, db] = hexToRgb(dirty);
  return rgbToHex(dr * k, dg * k, db * k);
}


// Couleur du sol du plateau du Vercors (Urus, D5) : réponse au sol de la carte réelle (#338, #296), qui n'a que prairie et forêt à montrer.
// Fonction PURE et déterministe (même entrées, même couleur ; aucun Three.js, aucun Math.random), sans allocation si `out` est donné.
// Elle ne branche rien : le propriétaire de `src/world/terrain/vercors.js` (Elsa) l'appelle dans `groundColorAt`.
//
// Pourquoi une fonction à part : `groundColorLinear` règle ses teintes sur la montagne de Baie-Nova (230 m). Appliquée au Vercors par une
// « hauteur de style » forcée, elle donnait une prairie jaune-olive dès 1 100 m et une forêt qui n'était que l'herbe multipliée par 0,42.
// Mesuré sur les données IGN (grille de 40 m) : 72 % prairie, 28 % forêt, 1 % de pente > 0,2, 1 % au-dessus de 1 235 m : le sol se joue
// entre prairie et forêt, la roche n'est qu'un accident (affleurements, pentes rares, crêtes).
//
// Entrées de `vercorsGroundColorLinear(s, out)` :
//   x, z     position (m, repère du jeu)
//   alt      altitude réelle en m (IGN) ; défaut 1 050
//   slope    1 - normale.y (0 = plat) ; défaut 0
//   forest   0..1, part de forêt (occupation du sol interpolée) ; défaut 0
//   water    0..1, part d'eau ; défaut 0
// Sortie : `out` = [r, g, b] linéaire 0..1 (même convention que `groundColorLinear` : `color.setRGB(r, g, b)` sans conversion).

import { VERCORS_TONES as V } from "./palettes.js";
import { valueNoise } from "./ground-colors.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lin1 = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const enc1 = (v) => { const c = clamp(v, 0, 1); return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; };
const toLin = (hex) => [lin1(((hex >> 16) & 255) / 255), lin1(((hex >> 8) & 255) / 255), lin1((hex & 255) / 255)];
const L = {};
for (const [k, g] of Object.entries(V)) L[k] = typeof g === "number" ? toLin(g) : Object.fromEntries(Object.entries(g).map(([n, hx]) => [n, toLin(hx)]));

const lerpTo = (o, c, t) => { o[0] += (c[0] - o[0]) * t; o[1] += (c[1] - o[1]) * t; o[2] += (c[2] - o[2]) * t; return o; };
const scale = (o, k) => { o[0] *= k; o[1] *= k; o[2] *= k; return o; };
function ramp(o, colors, t) {
  const n = colors.length - 1, p = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(p)), a = colors[i], b = colors[i + 1], f = p - i;
  o[0] = a[0] + (b[0] - a[0]) * f; o[1] = a[1] + (b[1] - a[1]) * f; o[2] = a[2] + (b[2] - a[2]) * f;
  return o;
}
const MEADOW_RAMP = [L.meadow.lush, L.meadow.base, L.meadow.fresh, L.meadow.dry, L.meadow.straw];
const CONIFER_RAMP = [L.conifer.dark, L.conifer.base, L.conifer.light];
const ROCK_RAMP = [L.rock.shade, L.rock.limestone, L.rock.scree];
const tmp = [0, 0, 0];

// bruit étiré autour de 0,5, comme dans ground-colors.js (le bruit de valeur reste près du milieu)
const sn = (x, z, salt) => clamp(0.5 + (valueNoise(x, z, salt) - 0.5) * 1.8, 0, 1);

/** Couleur du sol du Vercors en (x, z), linéaire. Voir l'en-tête pour les champs de `s`. */
export function vercorsGroundColorLinear(s, out = [0, 0, 0]) {
  const x = s.x, z = s.z, alt = s.alt ?? 1050, slope = s.slope ?? 0, forest = s.forest ?? 0, water = s.water ?? 0;
  // échelles plus grandes que la maille de 5 m (140, 52, 26, 19, 13, 11 m), comme le sol de Baie-Nova ; sels propres au Vercors
  const macro = sn(x / 140 + 31.7, z / 140 - 12.3, 211), wide = sn(x / 52 - 8.1, z / 52 + 3.7, 197), patch = sn(x / 26 + 5.5, z / 26 - 7.9, 223);
  const patch2 = sn(x / 19 - 2.3, z / 19 + 11.1, 251), mid = sn(x / 13 + 6.1, z / 13 + 1.7, 283), tuft = valueNoise(x / 11 + 9.2, z / 11 - 4.4, 237), fine = valueNoise(x / 6 - 3.3, z / 6 + 8.8, 271);

  // prairie : vert frais en bas, un peu plus sèche en altitude ; la dérive de 140 m fait des prés plus ou moins fauchés
  const dryness = clamp(0.2 + (alt - 1000) / 1100 + (macro - 0.5) * 0.6 + (patch - 0.5) * 0.4 + (mid - 0.5) * 0.16, 0, 1);
  ramp(out, MEADOW_RAMP, dryness);
  // terre nue : plaques, un peu plus sur les pentes douces (sentes, taupinières, pâturage)
  lerpTo(out, L.earth, clamp(smooth(0.74, 0.98, patch2) * 0.4 + smooth(0.08, 0.2, slope) * 0.15, 0, 0.5));

  // forêt : lisière irrégulière (le seuil bouge avec le bruit), épicéas et sapins, hêtres par plaques en dessous de 1 100 m
  const fw = smooth(0.12, 0.88, forest + (patch - 0.5) * 0.3 + (mid - 0.5) * 0.12);
  if (fw > 0) {
    ramp(tmp, CONIFER_RAMP, clamp(0.35 + (patch2 - 0.5) * 1.1 + (wide - 0.5) * 0.5, 0, 1));
    lerpTo(tmp, L.beech, (1 - smooth(1060, 1180, alt)) * smooth(0.55, 0.85, wide) * 0.7);
    lerpTo(out, tmp, fw);
  }

  // roche : pentes (rares ici), crêtes au-dessus de 1 235 m, affleurements de calcaire dans les prés d'altitude
  const outcrop = smooth(0.86, 0.98, patch) * smooth(1120, 1230, alt) * (1 - fw) * 0.55;
  const rock = clamp(Math.max(smooth(0.14, 0.3, slope), smooth(1235, 1290, alt), outcrop), 0, 1);
  if (rock > 0) lerpTo(out, ramp(tmp, ROCK_RAMP, clamp(0.45 + (tuft - 0.5) * 0.9, 0, 1)), rock);

  const wt = clamp(water * 1.5, 0, 1);
  if (wt > 0) lerpTo(out, L.water, wt);
  return scale(out, 1 + (tuft - 0.5) * 0.18 + (fine - 0.5) * 0.05); // touffes : ±9 % à 11 m, ±2,5 % à 6 m
}

/** Même couleur en sRGB 0xRRGGBB (tests, outils, légendes de captures). */
export function vercorsGroundColorHex(s) {
  const c = vercorsGroundColorLinear(s, [0, 0, 0]);
  return (Math.round(enc1(c[0]) * 255) << 16) | (Math.round(enc1(c[1]) * 255) << 8) | Math.round(enc1(c[2]) * 255);
}

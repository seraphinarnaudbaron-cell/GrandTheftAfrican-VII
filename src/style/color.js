// Utilitaires de couleur purs (aucune dépendance, aucun Three.js) : conversions, luminance, contraste.
// Les couleurs du style sont des entiers 0xRRGGBB ; le contraste suit la formule WCAG 2.x.

/** 0xRRGGBB -> [r, g, b] en 0..255 */
export function hexToRgb(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

/** [r, g, b] (0..255, arrondis et bornés) -> 0xRRGGBB */
export function rgbToHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (c(r) << 16) | (c(g) << 8) | c(b);
}

const lin = (v) => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};

/** Luminance relative WCAG, 0 (noir) .. 1 (blanc). */
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Rapport de contraste WCAG entre deux couleurs : 1 (identiques) .. 21 (noir/blanc). */
export function contrastRatio(a, b) {
  const la = luminance(a), lb = luminance(b);
  const hi = Math.max(la, lb), lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/** Saturation HSV 0..1 (0 = gris). */
export function saturation(hex) {
  const [r, g, b] = hexToRgb(hex);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx === 0 ? 0 : (mx - mn) / mx;
}

/** Mélange linéaire (en sRGB) de a vers b, t dans 0..1. */
export function mix(a, b, t) {
  const [ar, ag, ab] = hexToRgb(a), [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

/** Multiplie les canaux par k (k < 1 assombrit, k > 1 éclaircit), borné à 0..255. */
export function shade(hex, k) {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * k, g * k, b * k);
}

/** '#rrggbb' pour le CSS et les outils. */
export function toCss(hex) {
  return "#" + hex.toString(16).padStart(6, "0");
}

/** 0xRRGGBB -> [r, g, b] en 0..1 (format des couleurs de sommets de Fidel et de Walter). */
export function hexToUnit(hex) {
  const [r, g, b] = hexToRgb(hex);
  return [r / 255, g / 255, b / 255];
}

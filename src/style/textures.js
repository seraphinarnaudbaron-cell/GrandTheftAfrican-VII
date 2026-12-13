// Générateurs de textures de D5 (Urus) : calcul pur et déterministe, aucun Three.js, aucun Math.random.
// Contrat de Sacha (`game.assets.registerTextureKind(name, fn)`) : fn(size, seed, opts) => { width, height, data }
// avec `data` RGBA 8 bits (Uint8Array de width*height*4), size = puissance de deux de 2 à 2048. Les textures sont découpées en cases entières, donc se
// raccordent en répétition (bords périodiques). Le propriétaire du module qui les utilise les enregistre :
//   import { registerStyleTextures } from "../style/textures.js";  registerStyleTextures(game.assets);
// Couleurs : 0xRRGGBB (comme le reste de `src/style/`). Aucune image externe.

import { makeRng } from "./rng.js";
import { hexToRgb } from "./color.js";
import { DISTRICT_PALETTES, GROUND } from "./palettes.js";

export const STYLE_TEXTURE_KINDS = ["facade", "grime"];

const isPow2 = (n) => Number.isInteger(n) && n >= 2 && n <= 2048 && (n & (n - 1)) === 0;
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

function checkSize(size) {
  if (!isPow2(size)) throw new Error(`style: taille de texture invalide : ${size} (puissance de deux, 2..2048)`);
}

function newImage(size) {
  return { width: size, height: size, data: new Uint8Array(size * size * 4) };
}

function put(img, x, y, hex, k = 1) {
  const [r, g, b] = hexToRgb(hex);
  const i = (y * img.width + x) * 4;
  img.data[i] = clamp(r * k); img.data[i + 1] = clamp(g * k); img.data[i + 2] = clamp(b * k); img.data[i + 3] = 255;
}

/**
 * Façade : mur + grille de fenêtres (vitre, cadre, allège), un étage = une rangée, avec quelques fenêtres allumées.
 * opts : { district = "downtown", wall (0xRRGGBB, sinon tiré dans le quartier), floors = 4, bays = 4, lit = 0 (0..1, part de fenêtres allumées) }.
 * La vitre est celle du quartier (plus sombre que tous les murs) ; une fenêtre allumée prend NIGHT_ACCENTS.window.
 */
export function generateFacade(size = 128, seed = 1, opts = {}) {
  checkSize(size);
  const pal = DISTRICT_PALETTES[opts.district || "downtown"];
  if (!pal) throw new Error(`style: quartier inconnu « ${opts.district} »`);
  const rng = makeRng(seed);
  const wall = opts.wall ?? pal.walls[Math.floor(rng() * pal.walls.length)];
  const floors = Math.max(1, Math.min(size >> 1, opts.floors || 4));
  const bays = Math.max(1, Math.min(size >> 1, opts.bays || 4));
  const lit = Math.max(0, Math.min(1, opts.lit || 0));
  const trim = pal.trim[0];
  const img = newImage(size);
  const cw = size / bays, ch = size / floors;
  // Les décisions aléatoires sont prises par fenêtre, dans un ordre fixe : même graine, mêmes pixels.
  const state = [];
  for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) state.push({ on: rng() < lit, tone: 0.9 + rng() * 0.2 });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const f = Math.min(floors - 1, Math.floor(y / ch)), b = Math.min(bays - 1, Math.floor(x / cw));
      const u = (x - b * cw) / cw, v = (y - f * ch) / ch; // 0..1 dans la case
      const w = state[f * bays + b];
      // Fenêtre : de 0,25 à 0,75 en largeur, de 0,2 à 0,7 en hauteur ; cadre d'un pixel-ish autour ; allège sous la fenêtre.
      const inWin = u > 0.25 && u < 0.75 && v > 0.2 && v < 0.7;
      const inFrame = u > 0.21 && u < 0.79 && v > 0.16 && v < 0.74;
      const sill = u > 0.18 && u < 0.82 && v >= 0.74 && v < 0.8;
      let c;
      if (inWin) c = w.on ? NIGHT_WINDOW : pal.glass;
      else if (inFrame || sill) c = trim;
      else c = wall;
      put(img, x, y, c, inWin && !w.on ? w.tone : 1);
    }
  }
  return img;
}

// Couleur de fenêtre allumée (même valeur que NIGHT_ACCENTS.window ; recopiée pour éviter un import circulaire de données).
const NIGHT_WINDOW = 0xffc66b;

/**
 * Saleté : voile de bruit périodique, destiné à être multiplié (ou mélangé) avec une surface.
 * opts : { base = GROUND.dirt, amount = 0.5 (0..1) }. Le résultat est une carte de teinte `base` dont la valeur varie ;
 * jamais noire ni blanche.
 */
export function generateGrime(size = 128, seed = 1, opts = {}) {
  checkSize(size);
  const base = opts.base ?? GROUND.dirt;
  const amount = Math.max(0, Math.min(1, opts.amount ?? 0.5));
  const rng = makeRng(seed);
  const cells = Math.max(2, Math.min(size, 8));
  const grid = new Float32Array(cells * cells);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  const img = newImage(size);
  const smooth = (t) => t * t * (3 - 2 * t);
  const step = cells / size;
  for (let y = 0; y < size; y++) {
    const gy = y * step, y0 = Math.floor(gy), fy = smooth(gy - y0), ya = y0 % cells, yb = (y0 + 1) % cells;
    for (let x = 0; x < size; x++) {
      const gx = x * step, x0 = Math.floor(gx), fx = smooth(gx - x0), xa = x0 % cells, xb = (x0 + 1) % cells;
      const n = (grid[ya * cells + xa] * (1 - fx) + grid[ya * cells + xb] * fx) * (1 - fy)
        + (grid[yb * cells + xa] * (1 - fx) + grid[yb * cells + xb] * fx) * fy;
      put(img, x, y, base, 0.75 + (n - 0.5) * 0.5 * (0.4 + amount));
    }
  }
  return img;
}

/** Enregistre `facade` et `grime` auprès de `game.assets` (Sacha). Idempotent : un nom déjà pris par D5 est ignoré. */
export function registerStyleTextures(assets) {
  const have = typeof assets.textureKinds === "function" ? assets.textureKinds() : [];
  if (!have.includes("facade")) assets.registerTextureKind("facade", generateFacade);
  if (!have.includes("grime")) assets.registerTextureKind("grime", generateGrime);
}

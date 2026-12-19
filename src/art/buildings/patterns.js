// Motifs de murs (Issue #215, revue d5 : « varier la matière et le motif, pas seulement la teinte »).
// Fonctions PURES et déterministes qui produisent des pixels (aucun canevas, fonctionne sous Node) dans la MÊME disposition que la texture de
// fenêtres de Fidel (`mesh.js` : 8 × 8 cases de 32 px, une case = 4 m de large × 1 étage de haut, texture multipliée par la couleur de
// sommet du mur) : Fidel peut dessiner ces pixels sur son canevas, ou utiliser `wallPatternTextures` (DataTexture), un matériau par motif.
// Un motif = une disposition de fenêtres + une « matière » rendue par de fines lignes (joints de pierre, appareil de brique, panneaux).
// Rien n'est branché : proposition, avec contrat dans `claude/walter.md`.

import * as THREE from "../../render/three.js";
import { mulberry32, hashSeed } from "./rng.js";
import { footprintGap } from "./tint.js";

export const CELL = 32;
export const WALL_PATTERNS = [
  { id: "punched", label: "fenêtres ponctuelles (enduit)", styles: { downtown: 1, residential: 4, industrial: 1, seaside: 4 } },
  { id: "ribbon", label: "bandeaux de fenêtres (béton)", styles: { downtown: 3, residential: 1, industrial: 3, seaside: 1 } },
  { id: "narrow", label: "fenêtres hautes (pierre)", styles: { downtown: 2, residential: 1, industrial: 0, seaside: 1 } },
  { id: "curtain", label: "mur-rideau (verre)", styles: { downtown: 3, residential: 0, industrial: 0, seaside: 0 } },
  { id: "brick", label: "petites fenêtres (brique)", styles: { downtown: 1, residential: 3, industrial: 3, seaside: 0 } },
  { id: "fins", label: "piles verticales (béton)", styles: { downtown: 2, residential: 1, industrial: 0, seaside: 1 } },
  { id: "loft", label: "grandes baies à meneaux (brique)", styles: { downtown: 1, residential: 1, industrial: 3, seaside: 0 } },
  { id: "mosaic", label: "carreaux de vitres (enduit)", styles: { downtown: 0, residential: 2, industrial: 0, seaside: 3 } },
  { id: "louvre", label: "brise-soleil horizontaux (acier)", styles: { downtown: 2, residential: 0, industrial: 1, seaside: 2 } },
];
export const PATTERN_IDS = WALL_PATTERNS.map((p) => p.id);

const GLASS = [0x9b, 0xb6, 0xd2]; // vitre de jour de Fidel (#9bb6d2) : même teinte pour rester compatible
const LIT = [[0xff, 0xd4, 0x8a], [0xbc, 0xd8, 0xff]];

/** Rectangles de verre [x, y, w, h] (pixels dans la case) de chaque fenêtre du motif. */
function windows(id) {
  switch (id) {
    case "ribbon": return [[0, 10, 32, 14]];
    case "narrow": return [[5, 4, 7, 24], [20, 4, 7, 24]];
    case "fins": return [[6, 6, 20, 20]]; // fenêtre large entre deux piles
    case "loft": return [[3, 4, 26, 24]]; // grande baie, meneaux ajoutés au dessin
    case "mosaic": return [[4, 4, 10, 10], [18, 4, 10, 10], [4, 18, 10, 10], [18, 18, 10, 10]];
    case "louvre": return [[0, 9, 32, 15]]; // bandeau barré de lames horizontales au dessin
    case "curtain": return [[2, 2, 9, 14], [12, 2, 9, 14], [22, 2, 9, 14], [2, 17, 9, 14], [12, 17, 9, 14], [22, 17, 9, 14]]; // 6 vitres par case, montants de 1 px entre elles
    case "brick": return [[10, 9, 12, 14]];
    default: return [[6, 7, 20, 17]]; // punched = la fenêtre de Fidel
  }
}

/** Rectangles de verre [x, y, w, h] (pixels dans la case de 32 px) d'un motif : lus par `near.js` pour poser appuis et volets sur les vraies fenêtres. */
export const windowRects = (id) => windows(id).map((r) => [...r]);

/** Valeur de mur (0..255) du pixel (x, y) d'une case : la « matière ». Périodique sur 32 px : se raccorde d'une case à l'autre. */
function wallValue(id, x, y) {
  switch (id) {
    case "brick": { // appareil de brique : assises de 4 px, joints décalés une assise sur deux, briques de valeurs variées (déterministe)
      const row = Math.floor(y / 4), off = (row & 1) * 4, bx = Math.floor((x + off) / 8);
      if (y % 4 === 0 || (x + off) % 8 === 0) return 190;
      return 226 + ((bx * 7 + row * 13) % 5) * 5;
    }
    case "narrow": return y % 8 === 0 ? 214 : 245; // assises de pierre (joints horizontaux tous les 8 px)
    case "fins": return x < 3 || x >= 29 ? 168 : 246; // piles verticales sombres de 3 px aux bords de la case (6 px entre deux cases)
    case "loft": { const row = Math.floor(y / 4), off = (row & 1) * 4; return y % 4 === 0 || (x + off) % 8 === 0 ? 186 : 222 + ((Math.floor((x + off) / 8) * 5 + row * 11) % 4) * 5; } // brique plus sombre qu'en « brick »
    case "mosaic": return (Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 0 ? 248 : 228; // panneaux en damier de 8 px
    case "louvre": return y >= 5 && y <= 8 ? 205 : 238; // casquette de brise-soleil au-dessus du bandeau
    case "ribbon": return y === 8 || y === 25 ? 205 : (x === 0 ? 232 : 250); // acrotères et joints de panneau
    case "curtain": return 120; // cadre sombre : le verre domine
    default: return x === 0 || y === 0 ? 236 : 255; // enduit, joints de panneau discrets
  }
}

/** Pixels du motif `id` : { width, height, day, night } (RGBA, Uint8Array). `seed` règle les fenêtres allumées (40 %, comme chez Fidel). */
export function wallPatternPixels(id, { cells = 8, seed = 7 } = {}) {
  if (!PATTERN_IDS.includes(id)) throw new Error(`motif inconnu : ${id}`);
  const size = cells * CELL, day = new Uint8Array(size * size * 4), night = new Uint8Array(size * size * 4);
  const rnd = mulberry32(hashSeed(seed, id));
  const wins = windows(id);
  const put = (a, x, y, c) => { const o = (y * size + x) * 4; a[o] = c[0]; a[o + 1] = c[1]; a[o + 2] = c[2]; a[o + 3] = 255; };
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const v = wallValue(id, x, y);
      put(day, i * CELL + x, j * CELL + y, [v, v, v]);
      put(night, i * CELL + x, j * CELL + y, [0, 0, 0]);
    }
    for (const [wx, wy, ww, wh] of wins) {
      const lit = rnd() < (id === "curtain" ? 0.3 : 0.4) ? LIT[rnd() < 0.7 ? 0 : 1] : null; // chaque vitre s'allume seule
      for (let y = wy; y < wy + wh; y++) for (let x = wx; x < wx + ww; x++) {
        const dark = (id === "ribbon" && x === 0) || (id === "loft" && (x === 3 + 13 || y === 16)) || (id === "louvre" && (y - 9) % 3 === 2) || (id === "fins" && (x === 6 || x === 25));
        put(day, i * CELL + x, j * CELL + y, dark ? [GLASS[0] - 40, GLASS[1] - 40, GLASS[2] - 40] : GLASS);
        if (lit) put(night, i * CELL + x, j * CELL + y, lit);
      }
    }
  }
  return { width: size, height: size, day, night };
}

/** DataTextures (Node et navigateur) { map, emissive } d'un motif : répétées, mêmes réglages que celles de Fidel. */
export function wallPatternTextures(id, opts = {}) {
  const p = wallPatternPixels(id, opts);
  const make = (data) => {
    const t = new THREE.DataTexture(data, p.width, p.height, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
    return t;
  };
  return { map: make(p.day), emissive: make(p.night) };
}

/** Part de la case occupée par du verre, de 0 à 1 (mesure de lecture, pas un réglage). */
export function glassShare(id) { return windows(id).reduce((s, [, , w, h]) => s + w * h, 0) / (CELL * CELL); }

/**
 * Attribue un motif à chaque bâtiment : tirage pondéré par quartier, en évitant ceux déjà pris par les voisins (écart d'empreintes
 * < `neighborGap`, 30 m) ; au pire, le moins utilisé. Retour : identifiants de même ordre (null si `only` exclut le bâtiment). Déterministe.
 */
export function assignWallPatterns(buildings, opts = {}) {
  const seed = opts.seed ?? 1337, gap = opts.neighborGap ?? 30, styleOf = opts.styleOf ?? ((b) => b.style ?? "residential");
  const order = buildings.map((_, i) => i).sort((p, q) => (buildings[p].id ?? p) - (buildings[q].id ?? q) || p - q);
  const out = new Array(buildings.length).fill(null);
  for (const i of order) {
    const b = buildings[i];
    if (opts.only && !opts.only(b)) continue;
    const style = styleOf(b);
    const pool = WALL_PATTERNS.filter((p) => (p.styles[style] ?? 0) > 0);
    const taken = new Map();
    buildings.forEach((o, j) => { if (out[j] && j !== i && footprintGap(b, o) < gap) taken.set(out[j], (taken.get(out[j]) ?? 0) + 1); });
    const free = pool.filter((p) => !taken.has(p.id));
    const cands = free.length ? free : [...pool].sort((p, q) => (taken.get(p.id) ?? 0) - (taken.get(q.id) ?? 0)).slice(0, 1);
    const rnd = mulberry32(hashSeed(seed, b.id ?? i, "pattern"));
    const total = cands.reduce((s, p) => s + p.styles[style], 0);
    let r = rnd() * total, pick = cands[cands.length - 1];
    for (const p of cands) { r -= p.styles[style]; if (r <= 0) { pick = p; break; } }
    out[i] = pick.id;
  }
  return out;
}

/** Copies des bâtiments avec `pattern` (identifiant) ; `tiers`, `id` et positions ne changent pas. */
export function applyWallPatterns(buildings, opts = {}) {
  const ids = assignWallPatterns(buildings, opts);
  return buildings.map((b, i) => (ids[i] ? { ...b, pattern: ids[i] } : { ...b }));
}

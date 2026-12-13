// Variation de teinte entre bâtiments voisins (Issue #215, constat A3 de l'audit d5 : « façades identiques des deux côtés de la rue »).
// Fonction PURE : entrée = bâtiments au format de Fidel (après `generateCity`/`decorate`), sortie = copies avec `color` et `roofColor` de
// l'Urus du quartier (usés par `weathered` si disponible), deux voisins ne partageant jamais le même mur. Ne touche ni `tiers`, ni
// les colliders, ni la texture de fenêtres (qui reste identique : le motif « grandes fenêtres répétées » n'est pas traité ici).

import { STYLES, styleOfKind } from "./styles.js";
import { urusBuildingPalette } from "./palette.js";
import { hashSeed, mulberry32 } from "./rng.js";

const toInt = (c) => (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255);
const dist255 = (a, b) => Math.hypot((a[0] - b[0]) * 255, (a[1] - b[1]) * 255, (a[2] - b[2]) * 255);

/** Écart (m) entre les empreintes de deux bâtiments (0 s'ils se touchent ou se chevauchent). */
export function footprintGap(a, b) {
  const gx = Math.max(0, Math.abs(a.cx - b.cx) - (a.tiers[0].w + b.tiers[0].w) / 2), gz = Math.max(0, Math.abs(a.cz - b.cz) - (a.tiers[0].d + b.tiers[0].d) / 2);
  return Math.hypot(gx, gz);
}

function neighboursOf(buildings, gap) {
  const cell = 64, grid = new Map(), key = (i, j) => `${i},${j}`, out = buildings.map(() => []);
  buildings.forEach((b, idx) => { const k = key(Math.floor(b.cx / cell), Math.floor(b.cz / cell)); (grid.get(k) ?? grid.set(k, []).get(k)).push(idx); });
  buildings.forEach((b, idx) => {
    const ci = Math.floor(b.cx / cell), cj = Math.floor(b.cz / cell);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const o of grid.get(key(i, j)) ?? []) if (o !== idx && footprintGap(b, buildings[o]) < gap) out[idx].push(o);
  });
  return out;
}

/**
 * Recolore les murs et toits. `opts` : { styleOf(b) → 'downtown'|…, seed (1337), neighborGap (30 m : une rue, ses trottoirs et les retraits ; mesuré sur la ville de Fidel : plus proche voisin du centre-ville à 7,9 m en médiane, façades en vis-à-vis de part et d'autre d'une rue entre 18 et 30 m), only(b) → bool,
 * mode : 'conflicts' (défaut : ne change que les bâtiments presque identiques à un voisin déjà décidé, `near` = 12 sur 255) ou 'all' (tous) }.
 * Retour : tableau de copies de même ordre ; `wallFrom` garde l'ancienne couleur. Déterministe. Sans les jetons d'Urus, repli sur les
 * couleurs provisoires de `styles.js`.
 */
export function recolorBuildings(buildings, opts = {}) {
  const seed = opts.seed ?? 1337, gap = opts.neighborGap ?? 30, mode = opts.mode ?? "conflicts", near = opts.near ?? 12;
  const styleOf = opts.styleOf ?? ((b) => b.style ?? styleOfKind(b.kind));
  const nb = neighboursOf(buildings, gap);
  const order = buildings.map((_, i) => i).sort((p, q) => (buildings[p].id ?? p) - (buildings[q].id ?? q) || p - q);
  const out = buildings.map((b) => ({ ...b }));
  const done = new Set();
  for (const i of order) {
    const b = buildings[i];
    if (opts.only && !opts.only(b)) { done.add(i); continue; }
    const style = styleOf(b);
    // 24 candidats : on garde celui dont le mur s'éloigne le plus des voisins déjà colorés (un simple « pas la même couleur » laissait
    // des voisins presque identiques : mesuré sur la ville de Fidel, centre-ville 7 → 10 paires proches avec cette seule règle).
    const usedCols = nb[i].filter((o) => done.has(o)).map((o) => out[o].color);
    if (mode === "conflicts" && (!usedCols.length || Math.min(...usedCols.map((c) => dist255(c, b.color))) >= near)) { done.add(i); continue; } // pas de conflit : couleur d'origine gardée
    let pick = null, best = -1;
    for (let tr = 0; tr < 24; tr++) {
      const s = hashSeed(seed, b.id ?? i, tr);
      let cand;
      const pal = urusBuildingPalette(style, s, null);
      if (pal) cand = { wall: pal.wall, roof: pal.roof };
      else { // repli provisoire
        const list = (STYLES[style] ?? STYLES.residential).materials.flatMap((m) => m.colors), r = mulberry32(s);
        cand = { wall: list[Math.floor(r() * list.length)], roof: b.roofColor };
      }
      const score = usedCols.length ? Math.min(...usedCols.map((c) => dist255(c, cand.wall))) : 0;
      if (score > best) { best = score; pick = cand; }
      if (!usedCols.length) break;
    }
    out[i] = { ...b, wallFrom: b.color, color: pick.wall, roofColor: b.roof ? pick.roof : b.roofColor };
    done.add(i);
  }
  return out;
}

/** Statistiques de voisinage : paires de voisins, paires « presque identiques » (< 12 sur 255), couleurs distinctes, écart moyen. */
export function tintStats(buildings, { neighborGap = 30, near = 12, only = () => true } = {}) {
  const sel = buildings.filter(only), nb = neighboursOf(sel, neighborGap);
  let pairs = 0, nearPairs = 0, sum = 0;
  sel.forEach((b, i) => { for (const o of nb[i]) if (o > i) { pairs++; const d = dist255(b.color, sel[o].color); sum += d; if (d < near) nearPairs++; } });
  return { buildings: sel.length, pairs, nearIdentical: nearPairs, distinct: new Set(sel.map((b) => toInt(b.color))).size, meanDistance: pairs ? sum / pairs : 0 };
}

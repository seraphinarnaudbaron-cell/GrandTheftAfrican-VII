// Façades par lot (Issue #215, répartition du chef) : `pickFacade(lot, district, seed, around?)` choisit UNE variante de façade
// (motif de fenêtres + matière + relief + couleurs) pour un lot. Pure, déterministe, aucune dépendance à Three.js.
//  - Couleurs : UNIQUEMENT les jetons de quartier d'Urus (`districtTokens`), vieillis par `weathered` ; `source` dit lequel et avec quelle
//    graine, donc le test peut recalculer la couleur exacte. Sans `src/style/`, repli sur les couleurs provisoires du kit.
//  - Voisins : si `around` (liste des lots, ou de ceux alentour) est donné, deux lots voisins (écart d'empreintes < 30 m) ne reçoivent jamais
//    la même variante tant qu'il reste une variante permise libre ; sinon la moins employée alentour. Attribution gloutonne par `id` croissant :
//    le résultat d'un lot ne dépend que de `around` et de `seed`, jamais de l'ordre d'appel.
//  - Sortie compatible avec la ville de Fidel : `pattern` va dans `b.facade` (ses quatre identifiants `punched`, `curtain`, `ribbon`, `narrow`
//    sont repris ; `brick`, `fins`, `loft`, `mosaic`, `louvre` sont de nouvelles variantes à dessiner avec `wallPatternPixels`), `color` dans `b.color`.

import { mulberry32, hashSeed } from "./rng.js";
import { STYLES, styleOfKind } from "./styles.js";
import { urusDistrictTokens, unitOf, wornInt, urusBuildingPalette } from "./palette.js";

/** Variantes de façade. `material` règle le choix de couleur ; `relief` = types de `details` cohérents avec la variante (plinth, cornice, parapet). */
export const FACADE_VARIANTS = [
  { id: "curtain-glass", pattern: "curtain", material: "glass", relief: ["parapet"], kinds: ["office", "tower", "mixed", "hotel"], weights: { downtown: 4, seaside: 1 } },
  { id: "ribbon-concrete", pattern: "ribbon", material: "concrete", relief: ["cornice", "parapet"], kinds: ["office", "tower", "mixed", "apartment", "hotel", "warehouse", "factory"], weights: { downtown: 3, industrial: 3, residential: 1, seaside: 1 } },
  { id: "punched-plaster", pattern: "punched", material: "plaster", relief: ["plinth", "cornice"], kinds: null, weights: { downtown: 1, residential: 4, seaside: 3, industrial: 1 } },
  { id: "narrow-stone", pattern: "narrow", material: "stone", relief: ["plinth", "cornice"], kinds: ["office", "mixed", "apartment", "row", "house", "villa", "hotel"], weights: { downtown: 2, residential: 3, seaside: 1 } },
  { id: "brick-small", pattern: "brick", material: "brick", relief: ["plinth", "cornice"], kinds: ["office", "mixed", "apartment", "row", "house", "warehouse", "factory"], weights: { downtown: 1, residential: 3, industrial: 3 } },
  { id: "fins-concrete", pattern: "fins", material: "concrete", relief: ["parapet"], kinds: ["office", "tower", "apartment", "hotel", "mixed"], weights: { downtown: 3, residential: 1, seaside: 1 } },
  { id: "loft-brick", pattern: "loft", material: "brick", relief: ["plinth"], kinds: ["warehouse", "factory", "mixed", "apartment", "office"], weights: { industrial: 4, downtown: 1, residential: 1 } },
  { id: "mosaic-plaster", pattern: "mosaic", material: "plaster", relief: ["plinth", "cornice"], kinds: ["apartment", "hotel", "villa", "row", "house", "mixed"], weights: { seaside: 4, residential: 2 } },
  { id: "louvre-steel", pattern: "louvre", material: "steel", relief: ["parapet"], kinds: ["office", "tower", "hotel", "mixed", "factory", "warehouse"], weights: { downtown: 2, seaside: 2, industrial: 2 } },
];
/** Identifiants de motifs que Fidel dessine déjà (ses quatre) : les autres sont les variantes nouvelles. */
export const FIDEL_PATTERNS = ["punched", "curtain", "ribbon", "narrow"];

const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const sat = (c) => { const m = Math.max(...c); return m === 0 ? 0 : (m - Math.min(...c)) / m; };
/** Classement des murs d'un quartier selon la matière demandée : le premier = le plus adapté (sur les seuls jetons d'Urus). */
const MATERIAL_SCORE = {
  glass: (c) => c[2] - c[0],                     // le plus bleuté
  concrete: (c) => -sat(c),                       // le plus neutre
  stone: (c) => (lum(c) > 0.6 ? c[0] - c[2] : -1), // chaud et clair
  brick: (c) => c[0] - c[2],                      // le plus rougeâtre
  plaster: (c) => lum(c),                         // le plus clair
  steel: (c) => -lum(c),                          // le plus sombre
};

/** Murs du quartier : jetons d'Urus, sinon couleurs provisoires du kit (entiers 0xRRGGBB dans les deux cas). */
function wallTokens(style) {
  const t = urusDistrictTokens(style);
  if (t) return { walls: t.walls, roofs: t.roofs, urus: true };
  const s = STYLES[style] ?? STYLES.residential, toInt = (c) => (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255);
  return { walls: s.materials.flatMap((m) => m.colors).map(toInt), roofs: s.roofColors.map(toInt), urus: false };
}
const intToUnit = (n) => unitOf(n);

/**
 * Couleur d'un lot : parmi les 3 murs du quartier les mieux adaptés à la matière et 5 graines de vieillissement (15 candidats), celle qui s'éloigne le
 * plus des murs des voisins déjà choisis (`avoid` : couleurs [r,g,b]) ; sans voisin, la première. Jetons d'Urus uniquement.
 */
function colourFor(material, style, rng, seed, avoid = []) {
  const tk = wallTokens(style), score = MATERIAL_SCORE[material] ?? MATERIAL_SCORE.plaster;
  const ranked = tk.walls.map((n) => ({ n, s: score(intToUnit(n)) })).sort((a, b) => b.s - a.s || a.n - b.n).slice(0, 3);
  const roof = tk.roofs[Math.floor(rng() * tk.roofs.length)];
  let best = null, bestScore = -1;
  for (const { n } of ranked) for (let k = 0; k < 5; k++) {
    const s = seed + k * 7919, col = intToUnit(wornInt(n, style, s));
    const d = avoid.length ? Math.min(...avoid.map((a) => Math.hypot((a[0] - col[0]) * 255, (a[1] - col[1]) * 255, (a[2] - col[2]) * 255))) : 0;
    if (d > bestScore) { bestScore = d; best = { token: n, color: col, seed: s }; }
    if (!avoid.length) break;
  }
  return { token: best.token, roofToken: roof, color: best.color, roofColor: intToUnit(wornInt(roof, style, best.seed + 1)), seed: best.seed };
}

function gap(a, b) {
  const wa = a.tiers?.[0]?.w ?? a.w ?? 0, da = a.tiers?.[0]?.d ?? a.d ?? 0, wb = b.tiers?.[0]?.w ?? b.w ?? 0, db = b.tiers?.[0]?.d ?? b.d ?? 0;
  return Math.hypot(Math.max(0, Math.abs(a.cx - b.cx) - (wa + wb) / 2), Math.max(0, Math.abs(a.cz - b.cz) - (da + db) / 2));
}

const allowed = (v, style, kind) => (v.weights[style] ?? 0) > 0 && (!kind || !v.kinds || v.kinds.includes(kind));

/**
 * Attribue une façade à chaque lot. `lots` : [{ id, cx, cz, w, d, tiers?, kind?, style? | district? }] ; `opts` : { seed, districtOf(lot) → 'downtown'|…,
 * neighborGap (30 m), spread (250 m : étalement des variantes dans une même rue ; mesuré 200 à 300 m les meilleurs sur le centre de Fidel), only(lot) }. Retour : un objet par lot (null si `only` l'exclut) :
 * { variant, pattern, material, relief, color, roofColor, style, source: { token, roofToken, seed } }.
 */
export function pickFacades(lots, opts = {}) {
  const seed = opts.seed ?? 1337, gp = opts.neighborGap ?? 30;
  const districtOf = opts.districtOf ?? ((l) => l.style ?? l.district ?? styleOfKind(l.kind));
  const order = lots.map((_, i) => i).sort((p, q) => (lots[p].id ?? p) - (lots[q].id ?? q) || p - q);
  const out = new Array(lots.length).fill(null);
  const near = lots.map((l, i) => lots.reduce((acc, o, j) => (j !== i && gap(l, o) < gp ? (acc.push(j), acc) : acc), []));
  const sp = opts.spread ?? 250;
  const wide = lots.map((l, i) => lots.reduce((acc, o, j) => (j !== i && gap(l, o) < sp ? (acc.push(j), acc) : acc), []));
  for (const i of order) {
    const lot = lots[i];
    if (opts.only && !opts.only(lot)) continue;
    const style = districtOf(lot);
    const pool = FACADE_VARIANTS.filter((v) => allowed(v, style, lot.kind));
    const list = pool.length ? pool : FACADE_VARIANTS.filter((v) => (v.weights[style] ?? 0) > 0);
    const used = new Map();
    for (const j of near[i]) if (out[j]) used.set(out[j].variant, (used.get(out[j].variant) ?? 0) + 1);
    // Étalement : variantes déjà employées dans un rayon de `spread` m (250 par défaut), pour qu'une même rue ne répète pas la même variante
    // tant qu'une autre est permise (les voisins immédiats restent exclus ci-dessus).
    const around = new Map();
    for (const j of wide[i]) if (out[j]) around.set(out[j].variant, (around.get(out[j].variant) ?? 0) + 1);
    const free = list.filter((v) => !used.has(v.id));
    let cands = free.length ? free : [...list].sort((a, b) => (used.get(a.id) ?? 0) - (used.get(b.id) ?? 0)).slice(0, 2);
    // Étalement : parmi les variantes permises, ne garder que les MOINS employées dans les `spread` m alentour (250 par défaut) (une rue emploie toutes les variantes permises
    // avant d'en répéter une) ; le tirage pondéré ne départage plus que les ex æquo.
    const minUse = Math.min(...cands.map((v) => around.get(v.id) ?? 0));
    cands = cands.filter((v) => (around.get(v.id) ?? 0) === minUse);
    const rng = mulberry32(hashSeed(seed, lot.id ?? i, "facade-variant"));
    const wt = (v) => v.weights[style] ?? 1;
    const total = cands.reduce((s, v) => s + wt(v), 0);
    let r = rng() * total, chosen = cands[cands.length - 1];
    for (const v of cands) { r -= wt(v); if (r <= 0) { chosen = v; break; } }
    const cseed = hashSeed(seed, lot.id ?? i, "facade-colour") % 100000;
    const c = colourFor(chosen.material, style, mulberry32(cseed), cseed, near[i].filter((j) => out[j]).map((j) => out[j].color));
    out[i] = { variant: chosen.id, pattern: chosen.pattern, material: chosen.material, relief: [...chosen.relief], color: c.color, roofColor: c.roofColor, style, source: { token: c.token, roofToken: c.roofToken, seed: c.seed } };
  }
  return out;
}

const memo = new WeakMap(); // lots (tableau) -> Map(clé d'options -> résultats)
/**
 * Façade d'UN lot. Sans `around` : choix isolé (aucun voisin connu). Avec `around` (tableau de tous les lots, ou au moins ceux à moins de 90 m)
 * : même résultat que `pickFacades(around)` pour ce lot, donc jamais la même variante qu'un voisin ; le calcul d'ensemble est mémorisé par
 * tableau, donc appeler `pickFacade(b, district, seed, buildings)` pour chaque bâtiment ne coûte qu'un seul calcul.
 * `lot` doit appartenir à `around` (même objet ou même `id`). Avec `around`, le quartier de chaque lot vient de son champ `style` ou `district`
 * (ou de `opts.districtOf(lot)`, sinon du type de bâtiment) : l'argument `district` ne sert qu'au lot isolé, pour que le résultat ne dépende pas
 * du lot appelant.
 */
export function pickFacade(lot, district, seed = 1337, around = null, opts = {}) {
  if (!around) return pickFacades([lot], { seed, districtOf: () => district, ...opts })[0];
  const key = `${seed}|${opts.neighborGap ?? 30}`;
  let byKey = memo.get(around);
  if (!byKey) { byKey = new Map(); memo.set(around, byKey); }
  let all = byKey.get(key);
  if (!all) { all = pickFacades(around, { seed, ...opts }); byKey.set(key, all); }
  let idx = around.indexOf(lot);
  if (idx < 0) idx = around.findIndex((l) => l.id !== undefined && l.id === lot.id);
  if (idx < 0) throw new Error("pickFacade : le lot n'est pas dans `around`");
  return all[idx];
}

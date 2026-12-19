// Index spatial des colliders de bâtiments, propre à la physique (Nils).
//
// Pourquoi : game.city.getCollidersNear (Fidel) crée un Set et des tableaux à chaque appel (mesuré : 0,6 à 5 Ko
// par appel). La physique l'appelle une fois par véhicule en mouvement et par pas : ~10 Ko par véhicule et par pas.
// Ici : une grille uniforme construite UNE fois à partir de game.city.getColliders() (même tableau à chaque
// appel, sans allocation), et une requête qui remplit un tableau réutilisé, sans allocation.
//
// Même critère que Fidel : le collider est retenu si sa boîte touche le carré [x-r, x+r] × [z-r, z+r].
// Les colliders de la ville sont lus, jamais modifiés. Reconstruction automatique si le tableau de la ville change
// (nouvelle instance, ou longueur différente). L'index renvoie des COPIES (enregistrements de forme unique : `id`, `minX`..
// `maxZ`), pas les objets de Fidel. ATTENTION, modification EN PLACE (même tableau, même longueur) : toute la copie est un
// INSTANTANÉ pris à la construction ; un collider déplacé, agrandi, rétréci, abaissé ou retiré en place continue d'être servi tel
// qu'il était jusqu'à game.physics.invalidateColliders() (voir index.js).
// Colliders dynamiques (#199) : `setColliderEnabled` désactive / réactive un collider par son `id` (un octet par collider,
// lu pendant la requête) et `replaceCollider` remplace un collider par d'autres boîtes (l'original est désactivé, les boîtes
// sont ajoutées à l'index, qui est reconstruit tout de suite : ~0,6 ms, à faire au moment de la destruction, pas pendant un
// pas). Ces changements vivent dans l'index de la physique, jamais dans le tableau de la ville : le code de Fidel n'est pas
// modifié et les lecteurs qui appellent `city.getCollidersNear` directement ne les voient pas. Ils sont oubliés si la ville
// change de tableau (nouvelle instance).
// Troncs d'arbres : `game.city.getTrees()` ({ x, y, z, h, r } ; `r` est le rayon de la COURONNE) donne un collider par arbre, id
// numérique TREE_ID0 + indice dans getTrees(), du pied de l'arbre à sa hauteur h. Rayon de tronc : 0,3 m (le repli proposé à Damien et
// à Fidel, en attendant la mesure sur les maillages, #199), représenté par un carré de même aire (demi-côté 0,266 m) puisque tout
// l'index est en boîtes alignées. Ils se désactivent comme les autres (`setColliderEnabled`) et se coupent d'un coup
// (`setTreeColliders(false)`).
// Construction (586 colliders : ~0,6 ms, ~500 Ko alloués) : faite au chargement par physics.init, pas en pleine partie.

const CELL = 16;   // m
const KEY = 100003;

/**
 * Tampon vide destiné à recevoir des objets, dont le type d'éléments est DÉJÀ « objets » : un `[]` neuf est de type « petits
 * entiers » et change de « map » à la première insertion d'un objet, ce qui désoptimise (« wrong map ») les fonctions déjà
 * optimisées qui le lisent (mesuré : `cands.length` dans stepVehicleCollisions, deopt-report.mjs).
 */
export function newObjectBuffer() { const a = [{}]; a.pop(); return a; }

let builds = 0;
/** Nombre de constructions de la grille depuis le début du processus (tests). */
export function colliderIndexBuilds() { return builds; }

export const TREE_ID0 = 2000000;   // id du collider du 1er arbre de city.getTrees() ; les ids de remplacement sont entre 1 000 000 et 2 000 000
const TRUNK_HALF = 0.3 * Math.sqrt(Math.PI) / 2;   // carré de même aire qu'un cercle de 0,3 m de rayon
const EXTRA_ID0 = 1000000;   // ids des boîtes ajoutées par replaceCollider (ceux de la ville sont des indices, bien plus petits)

function build(list, ov, trees) {
  builds++;
  const grid = new Map();
  // Colliders de la ville, puis boîtes de remplacement : une seule suite, une seule forme d'enregistrement.
  const src = list.slice();
  for (const recs of ov.repl.values()) for (const r of recs) src.push(r);
  const baseLength = list.length;
  if (ov.trees) for (let i = 0; i < trees.length; i++) {
    const t = trees[i];
    if (!t || !Number.isFinite(t.x) || !Number.isFinite(t.y) || !Number.isFinite(t.z) || !Number.isFinite(t.h) || t.h <= 0) continue;
    src.push({ id: TREE_ID0 + i, minX: t.x - TRUNK_HALF, maxX: t.x + TRUNK_HALF, minY: t.y, maxY: t.y + t.h, minZ: t.z - TRUNK_HALF, maxZ: t.z + TRUNK_HALF });
  }
  for (let n = 0; n < src.length; n++) {
    const c = src[n];
    const i0 = Math.floor(c.minX / CELL), i1 = Math.floor(c.maxX / CELL);
    const j0 = Math.floor(c.minZ / CELL), j1 = Math.floor(c.maxZ / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = i * KEY + j;
      let cell = grid.get(k);
      if (!cell) { cell = []; grid.set(k, cell); }
      cell.push(n);
    }
  }
  // Chaque collider est COPIÉ dans un enregistrement de forme unique (id et six bornes, champs décimaux) que l'index renvoie à
  // la place de l'objet de Fidel : les colliders peuvent avoir des formes d'objet différentes selon leur origine, et chaque
  // première apparition d'une forme après l'optimisation désoptimisait les fonctions qui les lisent (« wrong map » mesuré par
  // deopt-report.mjs). Les bornes XZ sont aussi dans des tableaux typés pour le test de chevauchement.
  const n = src.length, recs = new Array(n), minX = new Float64Array(n), maxX = new Float64Array(n), minZ = new Float64Array(n), maxZ = new Float64Array(n);
  const off = new Uint8Array(n), byId = new Map();
  for (let k = 0; k < n; k++) {
    const c = src[k];
    const r = { id: 0, minX: 0.5, maxX: 0.5, minY: 0.5, maxY: 0.5, minZ: 0.5, maxZ: 0.5 };   // une seule forme, bornes décimales
    r.id = c.id; r.minX = c.minX; r.maxX = c.maxX; r.minY = c.minY; r.maxY = c.maxY; r.minZ = c.minZ; r.maxZ = c.maxZ;
    recs[k] = r; minX[k] = r.minX; maxX[k] = r.maxX; minZ[k] = r.minZ; maxZ[k] = r.maxZ;
    if (!byId.has(r.id)) byId.set(r.id, k);
    if (ov.off.has(r.id) || ov.repl.has(r.id)) off[k] = 1;
  }
  return { grid, list, trees, recs, length: baseLength, total: n, off, byId, stamp: new Int32Array(n), gen: 0, minX, maxX, minZ, maxZ };
}

/**
 * Remplit `out` (vidé d'abord) avec les colliders touchant le carré (x, z, r) et le renvoie. Sans allocation.
 * `fresh = false` : n'incrémente pas la génération de déduplication, donc un collider déjà ajouté par un appel
 * précédent avec `fresh = false` n'est pas ajouté à nouveau (requêtes en tranches d'un même rayon).
 * Un collider écarté (hors du carré) n'est jamais marqué : une tranche suivante peut encore le retenir.
 */
export function queryInto(idx, x, z, r, out, fresh = true) {
  if (fresh) { idx.gen++; if (idx.gen > 2147483000) { idx.stamp.fill(0); idx.gen = 1; } }
  while (out.length) out.pop();   // `length = 0` libère le stockage du tableau : il serait réalloué à chaque appel (mesuré)
  const { grid, recs, stamp, gen, minX, maxX, minZ, maxZ, off } = idx;
  const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
  const j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const cell = grid.get(i * KEY + j);
    if (!cell) continue;
    for (let k = 0; k < cell.length; k++) {
      const n = cell[k];
      if (stamp[n] === gen || off[n] !== 0) continue;
      if (x + r >= minX[n] && x - r <= maxX[n] && z + r >= minZ[n] && z - r <= maxZ[n]) { stamp[n] = gen; out.push(recs[n]); }
    }
  }
  return out;
}

const NO_TREES = [];
const caches = new WeakMap();   // game -> { city, idx }
const overs = new WeakMap();    // game -> { list, off: Set(id), repl: Map(id -> enregistrements), next }

/** Oublie l'index de ce jeu : le prochain appel le reconstruit (colliders modifiés ou retirés en place). Les désactivations et remplacements sont conservés. */
export function invalidateColliderIndex(game) { caches.delete(game); }

function overridesOf(game, list) {
  let o = overs.get(game);
  if (!o || o.list !== list) { o = { list, off: new Set(), repl: new Map(), next: EXTRA_ID0, trees: true }; overs.set(game, o); }
  return o;
}

/**
 * Index des colliders de `game.city`, ou null si la ville n'expose pas `getColliders()` non vide
 * (le code appelant retombe alors sur `getCollidersNear`).
 */
export function getColliderIndex(game) {
  const city = game.city;
  if (!city || typeof city.getColliders !== "function") return null;
  const list = city.getColliders();
  if (!Array.isArray(list) || list.length === 0) return null;
  let c = caches.get(game);
  const trees = typeof city.getTrees === "function" ? (city.getTrees() ?? NO_TREES) : NO_TREES;
  if (!c || c.city !== city || c.idx.list !== list || c.idx.length !== list.length || c.idx.trees !== trees || c.idx.treesLength !== trees.length) {
    c = { city, idx: build(list, overridesOf(game, list), trees) };
    c.idx.treesLength = trees.length;
    caches.set(game, c);
  }
  return c.idx;
}

/**
 * Désactive (`enabled = false`) ou réactive un collider de la ville par son `id`, pour le raycast, la capsule du joueur et les
 * véhicules (index de la physique). Sans allocation. Réactiver un collider remplacé par `replaceCollider` annule le remplacement.
 * Renvoie false si l'index n'existe pas (ville sans `getColliders()`) ou si l'id est inconnu, sinon true.
 */
export function setColliderEnabled(game, id, enabled) {
  const idx = getColliderIndex(game);
  if (!idx) return false;
  const k = idx.byId.get(id);
  if (k === undefined) return false;
  const ov = overridesOf(game, idx.list);
  if (enabled) {
    ov.off.delete(id);
    if (ov.repl.has(id)) { ov.repl.delete(id); caches.delete(game); getColliderIndex(game); return true; }   // remplacement annulé : reconstruction
    idx.off[k] = 0;
  } else {
    ov.off.add(id);
    idx.off[k] = 1;
  }
  return true;
}

/**
 * Remplace le collider `id` de la ville par `boxes` ([{ minX, maxX, minY, maxY, minZ, maxZ }, ...] en mètres, repère monde ;
 * tableau vide = retrait). L'original est désactivé ; l'index est reconstruit aussitôt (~0,6 ms). Un second appel pour le même
 * `id` remplace le premier. Renvoie les ids des nouvelles boîtes (>= 1 000 000), ou null si l'index n'existe pas, si l'id est
 * inconnu (ou est celui d'une boîte de remplacement) ou si une boîte est invalide (bornes non finies ou min > max).
 */
export function replaceCollider(game, id, boxes) {
  if (!Array.isArray(boxes)) return null;
  const idx = getColliderIndex(game);
  if (!idx) return null;
  const k = idx.byId.get(id);
  if (k === undefined || k >= idx.length) return null;
  const KEYS = ["minX", "maxX", "minY", "maxY", "minZ", "maxZ"];
  for (const b of boxes) {
    if (!b) return null;
    for (const f of KEYS) if (!Number.isFinite(b[f])) return null;
    if (b.minX > b.maxX || b.minY > b.maxY || b.minZ > b.maxZ) return null;
  }
  const ov = overridesOf(game, idx.list);
  const recs = boxes.map((b) => ({ id: ov.next++, minX: b.minX, maxX: b.maxX, minY: b.minY, maxY: b.maxY, minZ: b.minZ, maxZ: b.maxZ }));
  ov.repl.set(id, recs);
  caches.delete(game);
  getColliderIndex(game);
  return recs.map((r) => r.id);
}

/**
 * Active (défaut) ou coupe les colliders de troncs d'arbres ; reconstruit l'index aussitôt (~0,6 ms). Les désactivations par id
 * des autres colliders sont conservées. Renvoie false si l'index n'existe pas.
 */
export function setTreeColliders(game, enabled) {
  const idx = getColliderIndex(game);
  if (!idx) return false;
  const ov = overridesOf(game, idx.list);
  if (ov.trees === !!enabled) return true;
  ov.trees = !!enabled;
  caches.delete(game);
  getColliderIndex(game);
  return true;
}

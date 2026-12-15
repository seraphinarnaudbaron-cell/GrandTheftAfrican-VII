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

function build(list) {
  builds++;
  const grid = new Map();
  for (let n = 0; n < list.length; n++) {
    const c = list[n];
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
  const n = list.length, recs = new Array(n), minX = new Float64Array(n), maxX = new Float64Array(n), minZ = new Float64Array(n), maxZ = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const c = list[k];
    const r = { id: 0, minX: 0.5, maxX: 0.5, minY: 0.5, maxY: 0.5, minZ: 0.5, maxZ: 0.5 };   // une seule forme, bornes décimales
    r.id = c.id; r.minX = c.minX; r.maxX = c.maxX; r.minY = c.minY; r.maxY = c.maxY; r.minZ = c.minZ; r.maxZ = c.maxZ;
    recs[k] = r; minX[k] = r.minX; maxX[k] = r.maxX; minZ[k] = r.minZ; maxZ[k] = r.maxZ;
  }
  return { grid, list, recs, length: n, stamp: new Int32Array(n), gen: 0, minX, maxX, minZ, maxZ };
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
  const { grid, recs, stamp, gen, minX, maxX, minZ, maxZ } = idx;
  const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
  const j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const cell = grid.get(i * KEY + j);
    if (!cell) continue;
    for (let k = 0; k < cell.length; k++) {
      const n = cell[k];
      if (stamp[n] === gen) continue;
      if (x + r >= minX[n] && x - r <= maxX[n] && z + r >= minZ[n] && z - r <= maxZ[n]) { stamp[n] = gen; out.push(recs[n]); }
    }
  }
  return out;
}

const caches = new WeakMap();   // game -> { city, idx }

/** Oublie l'index de ce jeu : le prochain appel le reconstruit (colliders modifiés ou retirés en place). */
export function invalidateColliderIndex(game) { caches.delete(game); }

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
  if (!c || c.city !== city || c.idx.list !== list || c.idx.length !== list.length) {
    c = { city, idx: build(list) };
    caches.set(game, c);
  }
  return c.idx;
}

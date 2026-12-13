// Index spatial des colliders de bâtiments, propre à la physique (Nils).
//
// Pourquoi : game.city.getCollidersNear (Fidel) crée un Set et des tableaux à chaque appel (mesuré : 0,6 à 5 Ko
// par appel). La physique l'appelle une fois par véhicule en mouvement et par pas : ~10 Ko par véhicule et par pas.
// Ici : une grille uniforme construite UNE fois à partir de game.city.getColliders() (même tableau à chaque
// appel, sans allocation), et une requête qui remplit un tableau réutilisé, sans allocation.
//
// Même critère que Fidel : le collider est retenu si sa boîte touche le carré [x-r, x+r] × [z-r, z+r].
// Les colliders sont lus, jamais modifiés. Reconstruction automatique si le tableau de la ville change
// (nouvelle instance, ou longueur différente). ATTENTION, modification EN PLACE (même tableau, même longueur) : les
// coordonnées d'un collider sont relues en direct à chaque requête, mais sa position dans la grille est figée à la
// construction. Donc un collider RÉTRÉCI ou ÉLOIGNÉ est vu tout de suite (il cesse de gêner) ; un collider DÉPLACÉ ou
// AGRANDI hors de ses cellules d'origine est introuvable (ni à l'ancien ni au nouvel endroit) tant qu'on n'a pas appelé
// game.physics.invalidateColliders() (voir index.js), qui force la reconstruction.
// Construction (586 colliders : ~0,6 ms, ~500 Ko alloués) : faite au chargement par physics.init, pas en pleine partie.

const CELL = 16;   // m
const KEY = 100003;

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
  return { grid, list, length: list.length, stamp: new Int32Array(list.length), gen: 0 };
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
  const { grid, list, stamp, gen } = idx;
  const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
  const j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const cell = grid.get(i * KEY + j);
    if (!cell) continue;
    for (let k = 0; k < cell.length; k++) {
      const n = cell[k];
      if (stamp[n] === gen) continue;
      const c = list[n];
      if (x + r >= c.minX && x - r <= c.maxX && z + r >= c.minZ && z - r <= c.maxZ) { stamp[n] = gen; out.push(c); }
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

// Enregistrement UNIFORME (taille, masse) de chaque véhicule, propre à la physique (Nils).
//
// Pourquoi : les `params` de Dante ont plusieurs FORMES d'objet (voitures ; deux-roues avec `ejectSpeed` ; camions et bus avec
// `explosionRadius`). Une fonction qui lit `v.params.size` voit alors plusieurs « maps » ; à chaque première apparition d'une
// forme après l'optimisation (premier deux-roues, premier bus), V8 la désoptimise : `resolvePair` tournait non optimisée pendant
// 40 à 50 images, en boxant chaque décimal (~130 Ko par pas) et en consommant du processeur (diagnostic d'Ada,
// src/core/test/deopt-report.mjs). Ici on lit `params` UNE fois par véhicule, dans un objet de forme unique ; la boucle chaude
// ne touche plus jamais `params`. Les champs numériques sont initialisés par des décimaux : une représentation entière en
// premier lieu serait généralisée plus tard (nouvelle forme, donc nouvelle désoptimisation).

const cache = new Map();   // id de véhicule -> enregistrement
let gen = 0;

function make(p) {
  const r = { src: null, w: 0.5, h: 0.5, l: 0.5, mass: 0.5, gen: 0 };   // une seule forme, champs décimaux
  r.src = p; r.w = p.size.w; r.h = p.size.h; r.l = p.size.l; r.mass = p.mass ?? 1000;   // 1000 kg : seulement si params.mass est absent
  return r;
}

/** Enregistrement { w, h, l, mass } du véhicule `v` (largeur, hauteur, longueur en m ; masse en kg) ; relu si `v.params` change. */
export function bodyOf(v) {
  const p = v.params;
  let r = cache.get(v.id);
  if (r === undefined || r.src !== p) { r = make(p); cache.set(v.id, r); }
  r.gen = gen;
  return r;
}

/** À appeler une fois par pas fixe avec la liste des véhicules : rafraîchit les enregistrements et oublie ceux des véhicules supprimés. */
export function refreshBodies(list) {
  gen = (gen + 1) | 0;
  for (let i = 0; i < list.length; i++) bodyOf(list[i]);
  if (cache.size > list.length) for (const [id, r] of cache) if (r.gen !== gen) cache.delete(id);
}

/** Vide tout (dispose, tests). */
export function clearBodies() { cache.clear(); }

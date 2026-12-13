// Registre de marques FICTIVES de D5 / Xavier : livrées commerciales (src/art/vehicles/) et panneaux publicitaires (abribus).
// Règle (ORGANISATION.md, règle 12 ; issue #166) : aucun nom, logo ni couleur emblématique d'une marque réelle ni de GTA V.
// Méthode : des noms DESCRIPTIFS français tirés de la fiction du jeu (quais, stade, port, hauteurs, noyers : voir la fiche de Fidel),
// pas des mots inventés : les essais de mots inventés (vérifiés par recherche web) tombaient tous sur un nom de famille, un terme
// religieux ou médical, ou une marque voisine. Les logos sont de simples formes géométriques (voir logo.js).
// Le test `test/run.mjs` compare ces noms à une liste de marques réelles et de GTA V connues de l'auteur ; ce n'est PAS une
// recherche de marque déposée exhaustive.

/** @typedef {{id:string, name:string, category:'commerce'|'transport'|'service'|'taxi', logo:string, bg:number, main:number, accent:number}} Brand */

/** @type {Brand[]} */
export const BRANDS = [
  { id: 'halle-quais',    name: 'Halle des Quais',     category: 'commerce',  logo: 'wave',    bg: 0xefe9d8, main: 0x2f7a4d, accent: 0xe0a93b },  // supermarché
  { id: 'express-stade',  name: 'Express du Stade',    category: 'transport', logo: 'chevron', bg: 0xf2f0ea, main: 0xc9402f, accent: 0x23406e },  // livraison
  { id: 'taxis-port',     name: 'Taxis du Port',       category: 'taxi',      logo: 'ring',    bg: 0x2b2e33, main: 0xf2c94c, accent: 0xffffff },  // coopérative de taxis
  { id: 'noyers-fils',    name: 'Noyers & Fils',       category: 'commerce',  logo: 'diamond', bg: 0xeee3cf, main: 0x7a4a24, accent: 0xd9822b },  // matériaux
  { id: 'banque-hauteurs', name: 'Banque des Hauteurs', category: 'service',  logo: 'bars',    bg: 0x23406e, main: 0xf0d58a, accent: 0xffffff },  // banque
  { id: 'eaux-combe',     name: 'Eaux de la Combe',    category: 'commerce',  logo: 'drops',   bg: 0xe8f1f5, main: 0x2f78b5, accent: 0x7fc3d9 },  // eau en bouteille
];

export const brandById = (id) => BRANDS.find((b) => b.id === id) || null;

/** Marque tirée d'un nombre r de [0, 1[ parmi les catégories données (toutes si absent). */
export function pickBrand(r, categories = null) {
  const list = categories ? BRANDS.filter((b) => categories.includes(b.category)) : BRANDS;
  return list[Math.min(list.length - 1, Math.floor(r * list.length))];
}

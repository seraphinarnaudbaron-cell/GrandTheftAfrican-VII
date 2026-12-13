// Noms de rues (logique pure, testable sous Node).
//
// Elsa n'expose pas de noms : la ville les attribue de façon déterministe aux lignes de la grille
// routière. Les noms sont fictifs. Une rue = une ligne droite : `along:'z'` court le long de z à x = coord,
// `along:'x'` court le long de x à z = coord.

import { mulberry32, hashSeed } from "./rng.js";

export const NAME_POOLS = {
  avenue: ["Avenue des Falaises", "Avenue Centrale", "Avenue du Phare", "Avenue de la Baie", "Avenue des Dunes", "Avenue du Port",
    "Avenue des Marées", "Avenue du Large", "Avenue Horizon", "Avenue des Embruns", "Avenue Belle-Rive", "Avenue du Levant"],
  street: ["Rue des Mouettes", "Rue du Chêne", "Rue des Lilas", "Rue du Marché", "Rue des Roses", "Rue des Pêcheurs", "Rue des Saules",
    "Rue du Moulin", "Rue des Pins", "Rue des Ormes", "Rue Belle-Vue", "Rue du Quai", "Rue des Tilleuls", "Rue des Érables", "Rue de la Gare",
    "Rue du Square", "Rue des Violettes", "Rue de l'Horloge", "Rue des Platanes", "Rue du Clocher", "Rue des Cerisiers", "Rue du Lavoir",
    "Rue des Hirondelles", "Rue de la Fontaine", "Rue des Peupliers", "Rue du Stade", "Rue des Acacias", "Rue de la Poste", "Rue des Bouleaux", "Rue des Noyers"],
  village: ["Grand-Rue", "Rue de la Source", "Chemin des Vignes", "Rue de la Mairie", "Chemin du Verger", "Chemin des Prés", "Rue des Granges", "Rue de l'Église"],
};

const VILLAGE_RANGE = 500; // m : une ligne au-delà est une rue du village (la grille urbaine fait ±480 m)
const MATCH = 12;          // m : distance max d'un point à une ligne pour porter son nom

/**
 * Lignes de la grille routière.
 * - avec le graphe d'Elsa (`getRoadGraph()` : edges { type, ax, az, bx, bz }) : lignes d'avenues et de rues ;
 * - sinon (tests, secours) : déduites des intervalles entre blocs voisins.
 * Retourne [{ along:'x'|'z', coord, type:'avenue'|'street' }] triées.
 */
export function deriveStreetLines(blocks, graph = null) {
  const lines = new Map();
  const add = (along, coord, type) => {
    const key = `${along}:${Math.round(coord)}`;
    const cur = lines.get(key);
    if (!cur) lines.set(key, { along, coord: Math.round(coord), type });
    else if (type === "avenue") cur.type = "avenue";
  };
  if (graph?.edges?.length) {
    for (const e of graph.edges) {
      if (e.type !== "avenue" && e.type !== "street") continue;
      if (Math.abs(e.az - e.bz) < 0.5) add("x", e.az, e.type);        // route horizontale : z constant
      else if (Math.abs(e.ax - e.bx) < 0.5) add("z", e.ax, e.type);   // route verticale : x constant
    }
  } else {
    for (const axis of ["x", "z"]) {
      const lo = axis === "x" ? "minX" : "minZ", hi = axis === "x" ? "maxX" : "maxZ", pos = axis === "x" ? "cx" : "cz";
      const other = axis === "x" ? "cz" : "cx";
      const gaps = [];
      const rows = new Map();
      for (const b of blocks) (rows.get(Math.round(b[other])) ?? rows.set(Math.round(b[other]), []).get(Math.round(b[other]))).push(b);
      for (const row of rows.values()) {
        row.sort((p, q) => p[pos] - q[pos]);
        for (let i = 0; i + 1 < row.length; i++) {
          const gap = row[i + 1][lo] - row[i][hi];
          if (gap > 0 && gap < 60) { gaps.push(gap); add(axis === "x" ? "z" : "x", (row[i][hi] + row[i + 1][lo]) / 2, "street"); }
        }
        // lignes extérieures de la rangée, estimées avec l'écart médian
        if (row.length > 1 && gaps.length) {
          const med = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
          add(axis === "x" ? "z" : "x", row[0][lo] - med / 2, "street");
          add(axis === "x" ? "z" : "x", row[row.length - 1][hi] + med / 2, "street");
        }
      }
    }
  }
  return [...lines.values()].sort((a, b) => (a.along === b.along ? a.coord - b.coord : a.along < b.along ? -1 : 1));
}

/** Donne un nom unique à chaque ligne (mélange déterministe de la liste de noms de sa catégorie). */
export function nameStreets(lines, seed = 1337) {
  const rng = mulberry32(hashSeed(seed, 31337));
  const pools = {};
  for (const [k, list] of Object.entries(NAME_POOLS)) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    pools[k] = { list: a, n: 0 };
  }
  return lines.map((l, id) => {
    const area = Math.abs(l.coord) > VILLAGE_RANGE ? "village" : "city";
    const pool = pools[area === "village" ? "village" : l.type];
    const base = pool.list[pool.n % pool.list.length];
    const name = pool.n < pool.list.length ? base : `${base} ${Math.floor(pool.n / pool.list.length) + 1}`;
    pool.n++;
    return { id, along: l.along, coord: l.coord, type: l.type, area, name };
  });
}

/** Rue la plus proche d'un point, parmi les lignes d'une direction ; null si plus loin que `MATCH`. */
export function nearestStreet(streets, along, v, max = MATCH) {
  let best = null, bd = max;
  for (const s of streets) {
    if (s.along !== along) continue;
    const d = Math.abs(s.coord - v);
    if (d <= bd) { bd = d; best = s; }
  }
  return best;
}

/** Nom de la rue qui passe à moins de `MATCH` m de (x, z) (la plus proche), sinon null. */
export function streetNameAt(streets, x, z) {
  const a = nearestStreet(streets, "z", x), b = nearestStreet(streets, "x", z);
  if (a && b) return Math.abs(a.coord - x) <= Math.abs(b.coord - z) ? a.name : b.name;
  return (a ?? b)?.name ?? null;
}

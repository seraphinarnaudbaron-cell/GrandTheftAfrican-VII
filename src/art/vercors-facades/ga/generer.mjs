// Génère facades.json pour le secteur est-sud (agent Ga). Usage : node src/art/vercors-facades/ga/generer.mjs
// Matériau : codes BD TOPO / fichiers fonciers quand ils sont renseignés. Teintes : toujours un choix plausible.
import { readFileSync, writeFileSync } from 'node:fs';

const lire = (u) => JSON.parse(readFileSync(new URL(u, import.meta.url), 'utf8'));
const brut = lire('../../../world/terrain/data/villard-5m.bati.json');
const bati = Array.isArray(brut) ? brut : brut.batiments;
const { batiments } = lire('./secteur.json');

// Murs : 1 pierre, 2 meulière, 3 béton, 4 briques, 5 aggloméré, 6 bois (0 indéterminé, 9 autres).
const MATERIAU = { 1: 'pierre', 2: 'pierre', 3: 'beton', 4: 'crepi', 5: 'crepi', 6: 'bois' };
const NOM_MUR = { 1: 'pierre', 2: 'meulière', 3: 'béton', 4: 'briques', 5: 'aggloméré', 6: 'bois' };
const MURS = {
  crepi: ['#e8dfcc', '#d9d2c4', '#e3cfae', '#efe8da', '#d8c3a5', '#cfc6b4'],
  pierre: ['#9c948a', '#aaa296', '#8d867c'],
  bois: ['#8a5a36', '#a06c42', '#6f4a2e', '#b5855a'],
  beton: ['#c4c2bc', '#b7b5ae', '#d0cec7'],
};
// Toits : 1 tuiles, 2 ardoises, 3 zinc/aluminium, 4 béton (0 indéterminé, 9 autres).
const NOM_TOIT = { 1: 'tuiles', 2: 'ardoises', 3: 'zinc/aluminium', 4: 'béton' };
const TOITS = {
  1: ['#7a4334', '#8b4a38', '#6b4a3a'],
  2: ['#3f444b', '#4a4f55'],
  3: ['#8e959b', '#7d858c'],
  4: ['#8a8883', '#9a9893'],
};
const TOIT_PLAUSIBLE = ['#5a3d33', '#6b4a3a', '#4a4f55', '#7a4334'];

// Tirage stable : le même numéro donne toujours la même teinte.
const choix = (liste, n, sel) => liste[((Math.imul(n + sel, 2654435761) >>> 0) >>> 16) % liste.length];
const code = (c, table) => [...String(c ?? '')].find((d) => d in table);

const sortie = {};
for (const n of batiments) {
  const b = bati[n];
  if (!b) throw new Error(`bâtiment ${n} absent de villard-5m.bati.json`);
  const m = code(b.murs, NOM_MUR);
  const t = code(b.toit, NOM_TOIT);
  const materiau = m ? MATERIAU[m] : b.usage === 'Annexe' ? 'bois' : 'crepi';
  const sm = m ? `murs BD TOPO ${b.murs} (${NOM_MUR[m]})` : 'murs : choix plausible';
  const st = t ? `toit BD TOPO ${b.toit} (${NOM_TOIT[t]})` : 'toit : choix plausible';
  sortie[n] = {
    mur: choix(MURS[materiau], n, 1),
    toit: choix(t ? TOITS[t] : TOIT_PLAUSIBLE, n, 7),
    materiau,
    source: `${sm} ; ${st} ; teintes : choix plausible`,
  };
}
writeFileSync(new URL('./facades.json', import.meta.url), JSON.stringify({ batiments: sortie }, null, 1) + '\n');

const v = Object.values(sortie);
const compte = v.reduce((a, x) => ((a[x.materiau] = (a[x.materiau] || 0) + 1), a), {});
console.log(v.length, 'bâtiments', compte,
  '| murs sourcés', v.filter((x) => x.source.startsWith('murs BD')).length,
  '| toits sourcés', v.filter((x) => x.source.includes('toit BD')).length);

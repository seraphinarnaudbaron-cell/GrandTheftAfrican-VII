// Vérifie des fichiers de mission : node src/missions/outils/valider.mjs [fichier.json …] (sans argument : tous ceux de missions/index.json).
import { readFile } from 'node:fs/promises';
import { verifierMission } from './verifier.js';
import { MISSIONS } from '../data/index.js';

const base = new URL('./missions/', import.meta.url);
const fichiers = process.argv.length > 2 ? process.argv.slice(2) : JSON.parse(await readFile(new URL('index.json', base), 'utf8')).map((f) => new URL(f, base));
const pris = MISSIONS.map((m) => m.id);
let ko = 0;
for (const f of fichiers) {
  const nom = String(f).split('/').pop();
  let erreurs, def;
  try { def = JSON.parse(await readFile(f, 'utf8')); erreurs = verifierMission(def, { pris, connus: [...pris, def.id] }); }
  catch (e) { erreurs = [`fichier illisible : ${e.message}`]; }
  if (erreurs.length) { ko++; console.log(`REFUSÉE ${nom}\n  - ${erreurs.join('\n  - ')}`); }
  else { console.log(`OK ${nom}`); pris.push(def.id); }
}
process.exit(ko ? 1 : 0);

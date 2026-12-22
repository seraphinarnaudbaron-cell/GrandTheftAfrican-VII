// Module « missions-outils » (Da, Issue #423) : charge les missions écrites en JSON (dossier missions/), sans code.
// Ajouter une mission = créer un fichier .json et l'inscrire dans missions/index.json.
import { verifierMission } from './verifier.js';

const DOSSIER = new URL('./missions/', import.meta.url);

async function lireJson(url) {
  if (url.protocol === 'file:') {   // tests sous Node
    const { readFile } = await import('node:fs/promises');
    return JSON.parse(await readFile(url, 'utf8'));
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

/** Lit la liste, vérifie et enregistre chaque mission. Une mission refusée n'empêche pas les autres. */
export async function charger(game, lire = lireJson) {
  const bilan = { chargees: [], refusees: [] };
  let fichiers = [];
  try { fichiers = await lire(new URL('index.json', DOSSIER)); } catch (e) { bilan.refusees.push({ fichier: 'index.json', erreurs: [e.message] }); }
  for (const fichier of fichiers) {
    try {
      const def = await lire(new URL(fichier, DOSSIER));
      const pris = game.missions.list().map((m) => m.id);
      const erreurs = verifierMission(def, { pris, connus: [...pris, def.id] });
      if (erreurs.length) { bilan.refusees.push({ fichier, erreurs }); continue; }
      game.missions.register(def);
      bilan.chargees.push(def.id);
    } catch (e) { bilan.refusees.push({ fichier, erreurs: [e.message] }); }
  }
  for (const r of bilan.refusees) console.warn(`[missions-outils] ${r.fichier} refusée :\n- ${r.erreurs.join('\n- ')}`);
  return bilan;
}

export function init(game) {
  if (!game.missions) { console.warn('[missions-outils] module missions absent : rien à charger'); return undefined; }
  return charger(game).then((b) => { game.missionsOutils = b; });
}

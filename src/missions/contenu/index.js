// Ava : module qui enregistre les cinq missions de contenu dans le moteur de Mona (API publique game.missions.register).
// Aucun fichier de src/missions/ (Mona) n'est modifié. Les lieux `poi` des objectifs sont résolus par le module missions au démarrage ;
// seuls les déclencheurs sont résolus ici, car le format attend des coordonnées.
import MISSIONS from './missions.js';

/** Remplace `trigger: { poi, radius }` par `{ x, z, radius }`. Lieu introuvable : mission sans marqueur (lançable par start(id)). */
export function resoudreDeclencheur(def, getPOIs) {
  const t = def.trigger;
  if (!t || !t.poi) return def;
  const p = (getPOIs(t.poi.kind) || [])[t.poi.index ?? 0];
  return { ...def, trigger: p ? { x: p.x, z: p.z, radius: t.radius } : null };
}

let jeu = null; let lieuxResolus = false;

// La ville peut ne pas être prête quand ce module s'initialise : les missions sont inscrites tout de suite, et les marqueurs de départ
// sont posés dès que les lieux existent (réinscription : register() remplace la définition de même id).
function inscrire() {
  if (!jeu || !jeu.missions || !jeu.missions.register) return;
  const getPOIs = (kind) => (jeu.city && jeu.city.getPOIs ? jeu.city.getPOIs(kind) : []);
  lieuxResolus = !!(jeu.city && jeu.city.getPOIs && jeu.city.getPOIs().length);
  for (const def of MISSIONS) {
    try { jeu.missions.register(resoudreDeclencheur(def, getPOIs)); } catch (e) { console.error(`[missions/contenu] ${e.message}`); }
  }
}

export function init(game) { jeu = game; lieuxResolus = false; inscrire(); }

export function update() {
  if (!lieuxResolus && jeu && jeu.city && jeu.city.getPOIs && jeu.city.getPOIs().length) inscrire();
}

// Point d'entrée. Réservé à claude en chef.
// Charge le noyau (Ada), puis les modules listés dans src/modules.js.
//
// Décision Three.js : r160, copie locale dans src/render/vendor/, importée
// uniquement via src/render/three.js (jamais depuis un CDN : une seule copie).
// Pas d'importmap : les modules importent via src/render/three.js.
import { createGame, init as initCore, watchVisibility } from "./core/index.js";
import { MODULES } from "./modules.js";

const game = createGame({ commands: true }); // commandes /spawn, /aide... actives (demande du proprietaire, #487/#640)
watchVisibility(game); // pause automatique quand l'onglet est cache (#640)
initCore(game); // expose window.__game pour le debug

for (const { name, path, opts } of MODULES) {
  try {
    const mod = await import(path);
    game.register(name, mod, opts);
  } catch (err) {
    console.error(`[main] module "${name}" ignoré (${path}) :`, err);
  }
}

await game.start();
console.log("GTA-wish : démarrage");

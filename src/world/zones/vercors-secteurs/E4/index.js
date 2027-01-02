// Jo : pose les haies et arbres du secteur E4 (objets.json) sur la carte du Vercors seulement, avec le chargeur de secteurs
// de Derrick (#347) et les modèles procéduraux de src/art/props. Aucun effet sur Baie-Nova. Sur le modèle de E6/index.js (Wa).
import { loadSecteurs, buildSecteurs } from '../loader/secteurs.js';
import { construire } from './clotures.js';

let clotures = null, groupe = null, maj = null, game = null, acc = 0;
export function init(g) {
  game = g; if (!g.terrain?.real || !g.render?.addToScene) return;   // `terrain.real` n'existe que sur la carte du Vercors
  const c = construire(g.terrain); clotures = c.groupe; g.render.addToScene(clotures, { castShadow: false, receiveShadow: false }); g.clotureE4 = c.stats;
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL('../', import.meta.url).href, ids: ['E4'] });
    const z = buildSecteurs({ secteurs, terrain: g.terrain });
    if (game !== g || !z.stats.instances) return;
    z.group.name = 'sector-E4'; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurE4 = { stats: z.stats };
  })().catch((e) => console.warn('[secteur E4] aucun jardin posé :', e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() { clotures?.parent?.remove(clotures); clotures = null; groupe?.parent?.remove(groupe); groupe?.traverse((o) => o.geometry?.dispose?.()); groupe = maj = game = null; }

// Si : pose la végétation et les rochers du secteur D4d (objets.json) sur ?carte=vercors seulement, avec le chargeur de Derrick (#347).
// Budget rural (budget-secteurs.md) : 1 variante par modèle, cellules de 500 m. Aucun effet sur Baie-Nova.
import { loadSecteurs, buildSecteurs } from '../loader/secteurs.js';

let groupe = null, maj = null, game = null, acc = 0;
export function init(g) {
  game = g; if (!g.terrain?.real || !g.render?.addToScene) return;
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL('../', import.meta.url).href, ids: ['D4d'] });
    const variantes = Object.fromEntries(['tree_broadleaf', 'tree_conifer', 'bush_green', 'bush_olive', 'rock_granite'].map((k) => [k, 1]));
    const z = buildSecteurs({ secteurs, terrain: g.terrain, rendu: { cellule_m: 500, variantes } });
    if (game !== g || !z.stats.instances) return;
    z.group.name = 'sector-D4d'; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurD4d = { stats: z.stats };
  })().catch((e) => console.warn('[secteur D4d] aucun objet posé :', e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() { groupe?.parent?.remove(groupe); groupe?.traverse((o) => o.geometry?.dispose?.()); groupe = maj = game = null; }

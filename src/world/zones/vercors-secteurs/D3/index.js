// Mia : pose les arbres, buissons et abribus du secteur D3 (objets.json) sur la carte du Vercors, avec le chargeur de secteurs de Derrick (#347).
// Même branchement que le secteur E6 : seul D3 est demandé, donc aucune requête 404 pour les secteurs non livrés. Sans effet sur Baie-Nova.
import { loadSecteurs, buildSecteurs } from '../loader/secteurs.js';
import { PROPS } from '../../../../art/props/index.js';

let groupe = null, maj = null, game = null, acc = 0;
export function init(g) {
  game = g; if (!g.terrain?.real || !g.render?.addToScene) return;
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL('../', import.meta.url).href, ids: ['D3'] });
    const z = buildSecteurs({ secteurs, terrain: g.terrain, props: PROPS });
    if (game !== g || !z.stats.instances) return;
    z.group.name = 'sector-D3'; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurD3 = { stats: z.stats, getGroup: () => groupe };
  })().catch((e) => console.warn('[secteur D3] aucun objet posé :', e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() { groupe?.parent?.remove(groupe); groupe?.traverse((o) => o.geometry?.dispose?.()); groupe = maj = game = null; }

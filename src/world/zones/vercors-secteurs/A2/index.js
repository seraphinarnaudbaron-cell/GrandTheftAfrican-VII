// Nu : pose les rochers, buissons, souches et troncs du secteur A2 (objets.json) sur la carte du Vercors seulement, avec le chargeur de secteurs de Derrick (#347),
// limité à A2 (aucune requête vers les autres secteurs). Même branchement que le secteur E6 (Wa). Aucun effet sur Baie-Nova. `?a2=0` désactive (captures « avant »).
import { loadSecteurs, buildSecteurs } from '../loader/secteurs.js';
import { PIECES } from './pieces.js';

let groupe = null, maj = null, game = null, acc = 0, pret = Promise.resolve();
export function init(g, opts = {}) {
  game = g; groupe = maj = null; acc = 0; pret = Promise.resolve();
  const recherche = typeof location !== 'undefined' ? location.search : '';
  if (!g.terrain?.real || !g.render?.addToScene || new URLSearchParams(recherche).get('a2') === '0') return;
  g.secteurA2 = { whenReady: () => pret, stats: null };
  pret = (async () => {
    const secteurs = await loadSecteurs({ base: new URL('../', import.meta.url).href, ids: ['A2'], readFile: opts.readFile });
    const z = buildSecteurs({ secteurs, terrain: g.terrain, props: PIECES });
    if (game !== g || !z.stats.instances) return;
    z.group.name = 'sector-A2'; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurA2.stats = z.stats;
  })().catch((e) => console.warn('[secteur A2] aucun objet posé :', e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() { groupe?.parent?.remove(groupe); groupe?.traverse((o) => o.geometry?.dispose?.()); if (game?.secteurA2) delete game.secteurA2; groupe = maj = game = null; }

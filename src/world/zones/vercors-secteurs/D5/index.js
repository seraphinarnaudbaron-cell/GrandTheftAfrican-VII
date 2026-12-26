// Lili : pose le mobilier urbain du secteur D5 (objets.json) sur la carte du Vercors seulement, avec le chargeur de secteurs de Derrick (#347).
// Même branchement que le secteur A2 (Nu). Aucun effet sur Baie-Nova. `?d5=0` désactive (captures « avant »).
import { loadSecteurs, buildSecteurs } from '../loader/secteurs.js';
import { creerControleTerrain } from '../loader/controle.js';
import { PIECES } from './pieces.js';
import { boites } from './collisions.js';
import { brancher } from '../F1/collisions.js';

let retirer = null, groupe = null, maj = null, game = null, acc = 0, pret = Promise.resolve();
export function init(g, opts = {}) {
  game = g; groupe = maj = null; acc = 0; pret = Promise.resolve();
  const recherche = typeof location !== 'undefined' ? location.search : '';
  if (!g.terrain?.real || !g.render?.addToScene || new URLSearchParams(recherche).get('d5') === '0') return;
  g.secteurD5 = { whenReady: () => pret, stats: null };
  pret = (async () => {
    const secteurs = await loadSecteurs({ base: new URL('../', import.meta.url).href, ids: ['D5'], readFile: opts.readFile, refuse: creerControleTerrain(g.terrain) });
    const z = buildSecteurs({ secteurs, terrain: g.terrain, props: PIECES });
    if (game !== g || !z.stats.instances) return;
    z.group.name = 'sector-D5'; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    retirer = brancher(g, boites(secteurs.D5.objets, g.terrain.getHeightAt));
    groupe = z.group; maj = z.update; g.secteurD5.stats = { ...z.stats, refusees: secteurs.D5.refusees };
  })().catch((e) => console.warn('[secteur D5] aucun objet posé :', e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() { retirer?.(); retirer = null; groupe?.parent?.remove(groupe); groupe?.traverse((o) => o.geometry?.dispose?.()); if (game?.secteurD5) delete game.secteurD5; groupe = maj = game = null; }

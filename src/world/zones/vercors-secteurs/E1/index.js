// Nino : habillage rural du secteur E1 (objets.json, pièces de assets/vercors/E1/) sur la carte du Vercors seulement, avec le chargeur de Derrick (#347).
import { loadSecteurs, buildSecteurs } from '../loader/secteurs.js';
import { PIECES } from '../../../../../assets/vercors/E1/pieces.mjs';

let groupe = null, maj = null, game = null, acc = 0;
export function init(g) {
  game = g; if (!g.terrain?.real || !g.render?.addToScene) return;
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL('../', import.meta.url).href, ids: ['E1'] });
    const z = buildSecteurs({ secteurs, terrain: g.terrain, props: PIECES, rendu: { cellule_m: 500, masquage_m: 350, variantes: Object.fromEntries(Object.keys(PIECES).map((k) => [k, 1])) } });
    if (game !== g || !z.stats.instances) return;
    z.group.name = 'sector-E1'; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurE1 = { stats: z.stats };
  })().catch((e) => console.warn('[secteur E1] rien posé :', e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() { groupe?.parent?.remove(groupe); groupe?.traverse((o) => o.geometry?.dispose?.()); groupe = maj = game = null; }

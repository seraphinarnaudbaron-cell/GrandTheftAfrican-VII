// Wa : pose les clôtures du secteur E6 (objets.json) sur la carte du Vercors seulement, avec le chargeur de secteurs de Derrick (#347)
// auquel on passe les pièces de assets/decor/wa/ (ses PROPS n'ont pas de clôtures). Aucun effet sur Baie-Nova.
import { loadSecteurs, buildSecteurs } from '../loader/secteurs.js';
import { PIECES } from '../../../../../assets/decor/wa/pieces.mjs';

let groupe = null, maj = null, game = null, acc = 0;
export function init(g) {
  game = g; if (!g.terrain?.real || !g.render?.addToScene) return;   // `terrain.real` n'existe que sur ?carte=vercors
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL('../', import.meta.url).href, ids: ['E6'] });
    const z = buildSecteurs({ secteurs, terrain: g.terrain, props: PIECES, rendu: { cellule_m: 500, variantes: Object.fromEntries(Object.keys(PIECES).map((k) => [k, 1])) } });   // budget rural : 1 variante, cellules de 500 m (budget-secteurs.md)
    if (game !== g || !z.stats.instances) return;
    z.group.name = 'sector-E6'; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurE6 = { stats: z.stats };
  })().catch((e) => console.warn('[secteur E6] aucune clôture posée :', e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() { groupe?.parent?.remove(groupe); groupe?.traverse((o) => o.geometry?.dispose?.()); groupe = maj = game = null; }

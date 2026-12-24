// Loïc : pose les objets du secteur A3 (objets.json) sur la carte du Vercors, avec le chargeur de secteurs de Derrick (#347),
// sur le modèle du secteur E6. Aucun effet sans `terrain.real`. Pas de colliders.
import { loadSecteurs, buildSecteurs } from "../loader/secteurs.js";

let groupe = null, maj = null, game = null, acc = 0;
export function init(g) {
  game = g; if (!g.terrain?.real || !g.render?.addToScene) return;
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL("../", import.meta.url).href, ids: ["A3"] });
    const z = buildSecteurs({ secteurs, terrain: g.terrain });
    if (game !== g || !z.stats.instances) return;
    z.group.name = "sector-A3"; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurA3 = { stats: z.stats, group: z.group };
  })().catch((e) => console.warn("[secteur A3] rien de posé :", e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() {
  groupe?.parent?.remove(groupe); groupe?.traverse((o) => o.geometry?.dispose?.());
  if (game) delete game.secteurA3;
  groupe = maj = game = null;
}

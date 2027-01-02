// Secteur F3 (Romy) : clôtures, murets, haies et berges sur la carte du Vercors, avec le chargeur de Derrick (#347). `?f3=non` désactive.
// Décor plausible, pas relevé (voir generer.mjs). Même modèle que C1/index.js. Pas de collisions.
import { loadSecteurs, buildSecteurs, creerControleTerrain } from "../loader/secteurs.js";

let groupe = null, maj = null, game = null, acc = 0;
export function init(g) {
  game = g;
  if (!g.terrain?.real || !g.render?.addToScene || g.secteurs) return;
  if (typeof location !== "undefined" && new URLSearchParams(location.search).get("f3") === "non") return;
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL("../", import.meta.url).href, ids: ["F3"], refuse: creerControleTerrain(g.terrain) });
    const z = buildSecteurs({ secteurs, terrain: g.terrain });
    if (game !== g || !z.stats.instances) return;
    z.group.name = "sector-F3"; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurF3 = { stats: z.stats, refusees: secteurs.F3.refusees };
  })().catch((e) => console.warn("[secteur F3] rien de posé :", e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() {
  groupe?.parent?.remove(groupe); groupe?.traverse((o) => { if (o.isInstancedMesh) o.dispose?.(); });
  if (game?.secteurF3) delete game.secteurF3;
  groupe = maj = game = null;
}

// Sa — secteur F5 sur la carte du Vercors seulement : véhicules garés (écart constaté sur les photos, #514). `?f5=non` désactive.
// Décor sans collision.
import { loadSecteurs, buildSecteurs, creerControleTerrain } from "../loader/secteurs.js";
import { chargerModeles } from "./modeles.js";

let groupe = null, maj = null, game = null, acc = 0;
export function init(g) {
  game = g;
  if (!g.terrain?.real || !g.render?.addToScene || g.secteurs) return;
  if (typeof location !== "undefined" && new URLSearchParams(location.search).get("f5") === "non") return;
  (async () => {
    const props = await chargerModeles();
    const secteurs = await loadSecteurs({ base: new URL("../", import.meta.url).href, ids: ["F5"], refuse: creerControleTerrain(g.terrain, { margeRoute: 0.6 }) });
    const z = buildSecteurs({ secteurs, terrain: g.terrain, props,
      rendu: { cellule_m: 1200, variantes: Object.fromEntries(Object.keys(props).map((k) => [k, 1])) } });
    if (game !== g || !z.stats.instances) return;
    z.group.name = "sector-F5"; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurF5 = { stats: z.stats, refusees: secteurs.F5.refusees };
  })().catch((e) => console.warn("[secteur F5] rien de posé :", e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() {
  groupe?.parent?.remove(groupe); groupe?.traverse((o) => { if (o.isInstancedMesh) o.dispose?.(); });
  if (game?.secteurF5) delete game.secteurF5;
  groupe = maj = game = null;
}

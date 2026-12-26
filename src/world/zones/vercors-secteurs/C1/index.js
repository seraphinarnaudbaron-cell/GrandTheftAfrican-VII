// Secteur C1 (Soren) : décor des berges sur la carte du Vercors, avec le chargeur de Derrick (#347). `?c1=non` désactive.
// Décor plausible, pas relevé (voir generer.mjs). S'efface si le chargeur global (`game.secteurs`) est enregistré un jour.
import { loadSecteurs, buildSecteurs, creerControleTerrain } from "../loader/secteurs.js";

let groupe = null, maj = null, game = null, acc = 0;
export function init(g) {
  game = g;
  if (!g.terrain?.real || !g.render?.addToScene || g.secteurs) return;
  if (typeof location !== "undefined" && new URLSearchParams(location.search).get("c1") === "non") return;
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL("../", import.meta.url).href, ids: ["C1"], refuse: creerControleTerrain(g.terrain) });
    // une variante et une grande cellule : un appel de dessin par modèle
    const z = buildSecteurs({ secteurs, terrain: g.terrain, rendu: { cellule_m: 1200, variantes: { bush_green: 1, rock_limestone: 1, stump: 1 } } });
    if (game !== g || !z.stats.instances) return;
    z.group.name = "sector-C1"; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurC1 = { stats: z.stats, refusees: secteurs.C1.refusees };
  })().catch((e) => console.warn("[secteur C1] rien de posé :", e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() {
  groupe?.parent?.remove(groupe); groupe?.traverse((o) => { if (o.isInstancedMesh) o.dispose?.(); });
  if (game?.secteurC1) delete game.secteurC1;
  groupe = maj = game = null;
}

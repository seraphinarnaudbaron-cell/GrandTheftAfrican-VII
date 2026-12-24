// Ao — détails du secteur A1 (rochers, bois mort, souches, buissons) sur la carte du Vercors seulement, avec le chargeur
// de Derrick (#347) auquel on passe les modèles de assets/vercors/A1/. `?a1=non` désactive.
// Si le chargeur global (`game.secteurs`) est enregistré un jour, ce module s'efface pour ne rien doubler
// (les modèles arbre_mort et tronc_couche devront alors lui être passés).
import { loadSecteurs, buildSecteurs, creerControleTerrain } from "../loader/secteurs.js";
import { MODELES } from "../../../../../assets/vercors/A1/modeles.js";

let groupe = null, maj = null, game = null, acc = 0;
export function init(g) {
  game = g;
  if (!g.terrain?.real || !g.render?.addToScene || g.secteurs) return;
  if (typeof location !== "undefined" && new URLSearchParams(location.search).get("a1") === "non") return;
  (async () => {
    const controle = creerControleTerrain(g.terrain);
    const secteurs = await loadSecteurs({ base: new URL("../", import.meta.url).href, ids: ["A1"], refuse: controle });
    // une seule variante et une grande cellule : un appel de dessin par modèle (budget « sauvage » : 15)
    const z = buildSecteurs({ secteurs, terrain: g.terrain, props: MODELES,
      rendu: { cellule_m: 1200, variantes: Object.fromEntries(Object.keys(MODELES).map((k) => [k, 1])) } });
    if (game !== g || !z.stats.instances) return;
    z.group.name = "sector-A1"; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurA1 = { stats: z.stats, refusees: secteurs.A1.refusees };
  })().catch((e) => console.warn("[secteur A1] rien de posé :", e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() {
  groupe?.parent?.remove(groupe); groupe?.traverse((o) => { if (o.isInstancedMesh) o.dispose?.(); });
  if (game?.secteurA1) delete game.secteurA1;
  groupe = maj = game = null;
}

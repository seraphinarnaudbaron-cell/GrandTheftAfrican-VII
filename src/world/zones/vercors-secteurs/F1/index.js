// Ne : affiche le secteur F1 (objets.json : pierriers, buissons, sapins) sur la carte du Vercors seulement, avec le chargeur de Derrick (#347)
// limité à F1 (aucune requête vers les secteurs non livrés) et son contrôle de terrain. Même modèle que E6/index.js. Aucun effet sur Baie-Nova.
import { loadSecteurs, buildSecteurs } from "../loader/secteurs.js";
import { creerControleTerrain } from "../loader/controle.js";
import { boites, brancher } from "./collisions.js";

let groupe = null, maj = null, game = null, retirer = null, acc = 0;

export function init(g) {
  game = g; acc = 0;
  if (!g.terrain?.real || !g.render?.addToScene) return; // `terrain.real` n'existe que sur ?carte=vercors
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL("../", import.meta.url).href, ids: ["F1"], refuse: creerControleTerrain(g.terrain) });
    const z = buildSecteurs({ secteurs, terrain: g.terrain });
    // Le hameau B2 ne crée `game.city` que s'il est vide : on attend qu'il ait fini avant d'y ajouter nos boîtes.
    await g.hameauB2?.whenReady?.();
    if (game !== g || !z.stats.instances) return;
    const liste = boites(secteurs.F1.objets, g.terrain.getHeightAt);
    retirer = brancher(g, liste);
    z.group.name = "sector-F1";
    g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurF1 = { stats: z.stats, refusees: secteurs.F1.refusees, colliders: liste };
  })().catch((e) => console.warn("[secteur F1] rien posé :", e.message ?? e));
}

export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}

export function dispose() { retirer?.(); retirer = null; groupe?.parent?.remove(groupe); groupe?.traverse((o) => { if (o.isInstancedMesh) o.dispose?.(); }); groupe = maj = game = null; }

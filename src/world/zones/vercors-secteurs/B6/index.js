// Secteur B6 (Ro) : végétation et petit mobilier procéduraux décrits par objets.json.
// Réutilise le chargeur de Derrick (../loader/secteurs.js) pour le seul secteur B6, avec son contrôle routes / bâtiments / eau.
// Si le chargeur central est un jour enregistré dans src/modules.js, retirer ce module (sinon B6 serait posé deux fois).
import { loadSecteurs, buildSecteurs, creerControleTerrain } from "../loader/secteurs.js";
import { boites, brancher } from "./collisions.js";

// Peu d'appels de dessin (grandes cellules, 2 variantes d'arbres) ; détail coupé au-delà de 400 m (Boris, #348).
export const RENDU = { cellule_m: 1000, masquage_m: 400, variantes: { tree_conifer: 2, tree_broadleaf: 2, bush_green: 1, rock_limestone: 1, fence_wood: 1, bus_shelter: 1 } };
let game = null, zone = null, retirer = null, acc = 0;

export function init(g) {
  game = g; zone = null; acc = 0;
  const terrain = g.terrain;
  if (!terrain?.real || !g.render?.addToScene) return; // carte Baie-Nova ou rendu absent : rien à poser
  const pret = (async () => {
    const controle = creerControleTerrain(terrain);
    const secteurs = await loadSecteurs({ base: new URL("../", import.meta.url).href, ids: ["B6"], refuse: (o, id) => controle(o, id) });
    zone = buildSecteurs({ secteurs, terrain, rendu: RENDU });
    g.render.addToScene(zone.group, { castShadow: false, receiveShadow: false });
    // Le hameau B2 ne crée `game.city` que s'il est vide : on attend qu'il ait fini avant d'y ajouter nos boîtes.
    await g.hameauB2?.whenReady?.();
    if (game !== g || !zone.stats.instances) return;
    const liste = boites(secteurs.B6.objets, terrain.getHeightAt);
    retirer = brancher(g, liste);
    g.vercorsB6.colliders = liste;
    g.vercorsB6.stats = { ...zone.stats, refusees: secteurs.B6.refusees, problemes: secteurs.B6.problemes.slice(0, 5) };
  })().catch((e) => console.warn("[vercors-b6] repli, rien posé :", e.message ?? e));
  g.vercorsB6 = { stats: null, whenReady: () => pret, getGroup: () => zone?.group ?? null };
}

export function update(dt) {
  acc += dt;
  const cam = game?.render?.camera;
  if (!zone || !cam || acc < 0.1) return;
  acc = 0; zone.update(cam.position);
}

export function dispose() {
  retirer?.(); retirer = null;
  zone?.group.removeFromParent();
  zone = game = null;
}

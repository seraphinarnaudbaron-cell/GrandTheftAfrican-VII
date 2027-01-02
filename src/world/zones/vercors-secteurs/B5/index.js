// Te : secteur B5 du Vercors, véhicules garés (teintes et boue). Visuel seulement. Sans effet sur Baie-Nova.
import { loadSecteurs, creerControleTerrain } from "../loader/secteurs.js";
import { fusionnerVoitures } from "./voitures.js";

let game = null, groupe = null;

export function init(g) {
  game = g;
  if (!g.terrain?.real || !g.render?.addToScene) return;
  loadSecteurs({ base: new URL("../", import.meta.url).href, ids: ["B5"], refuse: creerControleTerrain(g.terrain) })
    .then((s) => {
      if (game !== g) return;
      groupe = fusionnerVoitures(s.B5.objets, (x, z) => g.terrain.getHeightAt(x, z));
      g.render.addToScene(groupe, { castShadow: false, receiveShadow: false });
      g.secteurB5 = { voitures: s.B5.objets.length, refusees: s.B5.refusees, maillages: groupe.children.length };
    })
    .catch((e) => console.warn("[secteur B5] rien de posé :", e.message ?? e));
}

export function update() {}

export function dispose() {
  groupe?.parent?.remove(groupe);
  groupe?.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  if (game?.secteurB5) delete game.secteurB5;
  groupe = game = null;
}

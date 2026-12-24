// Module « vercors-c4d » (Zoé) : pose le décor de C4d/objets.json avec le chargeur de secteurs (loader/, #347).
// Carte du Vercors seulement ; sur une autre carte rien n'est chargé. Ne gère que C4d.
import * as chargeur from "../loader/secteurs.js";

let actif = false;
export function init(g) {
  actif = !!g.terrain?.real;
  if (actif) chargeur.init(g, { ids: ["C4d"] });
}
export function update(dt) { if (actif) chargeur.update(dt); }
export function dispose() { if (actif) chargeur.dispose(); actif = false; }

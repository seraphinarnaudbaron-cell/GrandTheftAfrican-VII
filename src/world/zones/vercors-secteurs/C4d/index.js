// Module « vercors-c4d » (Zoé) : pose le décor de C4d/objets.json avec le chargeur de secteurs (loader/, #347).
// Carte du Vercors seulement ; sur une autre carte rien n'est chargé. Ne gère que C4d.
import * as chargeur from "../loader/secteurs.js";
import * as THREE from "../../../../render/three.js";
import { construire } from "./r20.js";
import { construire as construireP10 } from "./p10.js";

let actif = false, r20 = null, p10 = null;
export function init(g) {
  actif = !!g.terrain?.real;
  if (!actif) return;
  chargeur.init(g, { ids: ["C4d"] });
  r20 = construire(THREE, (x, z) => g.terrain.getHeightAt(x, z));
  g.render?.scene?.add(r20);
  p10 = construireP10(THREE, (x, z) => g.terrain.getHeightAt(x, z));
  g.render?.scene?.add(p10);
}
export function update(dt) { if (actif) chargeur.update(dt); }
export function dispose() { if (actif) chargeur.dispose(); r20?.parent?.remove(r20); r20 = null; p10?.parent?.remove(p10); p10 = null; actif = false; }

import zC4b from "../../world/zones/vercors-secteurs/C4b/reperes.js";
import zC4a from "../../world/zones/vercors-secteurs/C4a/reperes.js";
import zC4d from "../../world/zones/vercors-secteurs/C4d/reperes.js";
import zD3 from "../../world/zones/vercors-secteurs/D3/reperes.js";
import zD2 from "../../world/zones/vercors-secteurs/D2/reperes.js";
import zC3 from "../../world/zones/vercors-secteurs/C3/reperes.js";
import zB3 from "../../world/zones/vercors-secteurs/B3/reperes.js";
import zD4a from "../../world/zones/vercors-secteurs/D4a/reperes.js";
import zD4b from "../../world/zones/vercors-secteurs/D4b/reperes.js";
import zD4d from "../../world/zones/vercors-secteurs/D4d/reperes.js";
import zE4 from "../../world/zones/vercors-secteurs/E4/reperes.js";
import zE5 from "../../world/zones/vercors-secteurs/E5/reperes.js";
import zE6 from "../../world/zones/vercors-secteurs/E6/reperes.js";
import zD6 from "../../world/zones/vercors-secteurs/D6/reperes.js";
// Emprises (index dans villard-5m.bati.json) remplacées par un bâtiment repère, avec l'arête de leur façade avant. Identifiées avec les noms d'OpenStreetMap.
const BASE = {
  27: { arete: 4 },                 // Le Cerf
  42: { arete: 4 },                 // Le Central Bar
  677: { arete: 1 },                // Maison du Patrimoine
  970: { arete: 20, profMax: 12 },  // épicerie (Spar)
  967: { arete: 2, largeur: 8.5 },  // chalet voisin
  968: { sans: true },              // annexe recouverte par le chalet (sinon elle dépasse)
};
/** Un fichier par zone (un seul auteur chacun) : src/world/zones/vercors-secteurs/<id>/reperes.js. */
export const ZONES = { C4b: zC4b, C4a: zC4a, C4d: zC4d, D3: zD3, D2: zD2, C3: zC3, B3: zB3, D4a: zD4a, D4b: zD4b, D4d: zD4d, E4: zE4, E5: zE5, E6: zE6, D6: zD6 };
export const REPERES = Object.assign({}, BASE, ...Object.values(ZONES));
export const reperesActifs = () => !(typeof location !== "undefined" && /[?&]reperes=0(&|$)/.test(location.search || ""));

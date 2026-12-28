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
import r_jade from "../../world/zones/vercors-secteurs/C4b/reperes-jade.js";
import r_nino from "../../world/zones/vercors-secteurs/C4b/reperes-nino.js";
import r_lou from "../../world/zones/vercors-secteurs/C4b/reperes-lou.js";
import r_do from "../../world/zones/vercors-secteurs/C4b/reperes-do.js";
import r_nu from "../../world/zones/vercors-secteurs/C4a/reperes-nu.js";
import r_nina from "../../world/zones/vercors-secteurs/C4a/reperes-nina.js";
import r_ava from "../../world/zones/vercors-secteurs/C4a/reperes-ava.js";
import r_cy from "../../world/zones/vercors-secteurs/C4a/reperes-cy.js";
import r_se from "../../world/zones/vercors-secteurs/C4d/reperes-se.js";
import r_ra from "../../world/zones/vercors-secteurs/C4d/reperes-ra.js";
import r_max from "../../world/zones/vercors-secteurs/D3/reperes-max.js";
import r_noa from "../../world/zones/vercors-secteurs/D3/reperes-noa.js";
import r_luna from "../../world/zones/vercors-secteurs/D3/reperes-luna.js";
import r_lana from "../../world/zones/vercors-secteurs/D3/reperes-lana.js";
import r_ro from "../../world/zones/vercors-secteurs/D3/reperes-ro.js";
import r_ni from "../../world/zones/vercors-secteurs/D3/reperes-ni.js";
import r_ao from "../../world/zones/vercors-secteurs/D3/reperes-ao.js";
import r_di from "../../world/zones/vercors-secteurs/D3/reperes-di.js";
import r_tu from "../../world/zones/vercors-secteurs/D2/reperes-tu.js";
import r_paul from "../../world/zones/vercors-secteurs/C3/reperes-paul.js";
import r_su from "../../world/zones/vercors-secteurs/C3/reperes-su.js";
import r_liam from "../../world/zones/vercors-secteurs/C3/reperes-liam.js";
import r_remi from "../../world/zones/vercors-secteurs/C3/reperes-remi.js";
import r_ka from "../../world/zones/vercors-secteurs/B3/reperes-ka.js";
import r_enzo from "../../world/zones/vercors-secteurs/B3/reperes-enzo.js";
import r_eli from "../../world/zones/vercors-secteurs/D4b/reperes-eli.js";
import r_ne from "../../world/zones/vercors-secteurs/D4d/reperes-ne.js";
import r_eva from "../../world/zones/vercors-secteurs/E4/reperes-eva.js";
import r_chloe from "../../world/zones/vercors-secteurs/E4/reperes-chloe.js";
import r_ja from "../../world/zones/vercors-secteurs/E4/reperes-ja.js";
import r_tim from "../../world/zones/vercors-secteurs/E5/reperes-tim.js";
import r_sa from "../../world/zones/vercors-secteurs/E5/reperes-sa.js";
import r_yan from "../../world/zones/vercors-secteurs/E5/reperes-yan.js";
import r_du from "../../world/zones/vercors-secteurs/E5/reperes-du.js";
import r_loic from "../../world/zones/vercors-secteurs/E5/reperes-loic.js";
import r_va from "../../world/zones/vercors-secteurs/E5/reperes-va.js";
import r_wi from "../../world/zones/vercors-secteurs/E5/reperes-wi.js";
import r_te from "../../world/zones/vercors-secteurs/E6/reperes-te.js";
import r_rose from "../../world/zones/vercors-secteurs/D6/reperes-rose.js";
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
export const ZONES = { C4b: zC4b, C4a: zC4a, C4d: zC4d, D3: zD3, D2: zD2, C3: zC3, B3: zB3, D4a: zD4a, D4b: zD4b, D4d: zD4d, E4: zE4, E5: zE5, E6: zE6, D6: zD6, C4b_jade: r_jade, C4b_nino: r_nino, C4b_lou: r_lou, C4b_do: r_do, C4a_nu: r_nu, C4a_nina: r_nina, C4a_ava: r_ava, C4a_cy: r_cy, C4d_se: r_se, C4d_ra: r_ra, D3_max: r_max, D3_noa: r_noa, D3_luna: r_luna, D3_lana: r_lana, D3_ro: r_ro, D3_ni: r_ni, D3_ao: r_ao, D3_di: r_di, D2_tu: r_tu, C3_paul: r_paul, C3_su: r_su, C3_liam: r_liam, C3_remi: r_remi, B3_ka: r_ka, B3_enzo: r_enzo, D4b_eli: r_eli, D4d_ne: r_ne, E4_eva: r_eva, E4_chloe: r_chloe, E4_ja: r_ja, E5_tim: r_tim, E5_sa: r_sa, E5_yan: r_yan, E5_du: r_du, E5_loic: r_loic, E5_va: r_va, E5_wi: r_wi, E6_te: r_te, D6_rose: r_rose };
export const REPERES = Object.assign({}, BASE, ...Object.values(ZONES));
export const reperesActifs = () => !(typeof location !== "undefined" && /[?&]reperes=0(&|$)/.test(location.search || ""));

// Module « vercors-batiments » (Gaspard) : rend les 2 007 emprises BD TOPO du Vercors avec toits à pans, cheminées, couleurs de murs et de toits
// d'après les codes matériaux (voir codes.js), à la place des boîtes à toit plat du terrain (`src/world/terrain/vercors-mesh.js`, Elsa).
//
// Ne fait rien hors `?carte=vercors` (pas de `terrain.real`). N'écrit dans aucun fichier d'un autre propriétaire : il MASQUE (`visible = false`)
// le groupe de remplacement `terrain.mesh.buildings` au démarrage, et le rétablit à `dispose()`.
// Budget d'appels : 12 lots = 12 maillages, comme le rendu de remplacement (ROAD_BATCHES = 12 dans mesh.js). Un lot est construit par image.
// Ombres : castShadow = false (le remplacement en portait ; le plafond d'ombres de Boris est de 60 appels à moins de 60 m, voir D2).
import { REPERES, reperesActifs } from "../vercors-reperes-ids.js";
import * as THREE from "../../../render/three.js";
import { buildVercorsBuildings } from "./roofs.js";
import { createFacadeMaterial, disposeFacadeArrays, lightingFactor } from "../vercors-facade.js"; // façades et facteur de nuit (Walter, #516) : aucune dépendance à la ville de Baie-Nova

export const LOTS = 12;
let game = null, group = null, mat = null, lots = [], stats = vide(), masque = null, unsub = [], hoursNow = 12, overcastNow = 0;
function vide() { return { actif: false, lots: 0, lotsFaits: 0, batiments: 0, triangles: 0, pignon: 0, croupe: 0, plat: 0, cheminees: 0, ms: 0 }; }

export function init(g) {
  game = g;
  const t = g.terrain, liste = t?.real?.batiments;
  if (!liste?.length) return; // carte procédurale : rien à faire
  mat = createFacadeMaterial(); // couleurs de sommets conservées + motif de façade sur les murs (Walter, #516) ; 1 matériau, mêmes appels de rendu
  const relight = () => mat?.userData.setNight(lightingFactor(hoursNow, overcastNow));
  if (g.on) {
    unsub.push(g.on("time:update", (d) => { if (d && typeof d.hours === "number") { hoursNow = d.hours; relight(); } }));
    unsub.push(g.on("weather:update", (d) => { if (d && typeof d.overcast === "number") { overcastNow = d.overcast; relight(); } }));
  }
  group = new THREE.Group(); group.name = "vercors-batiments-group";
  g.render?.addToScene?.(group, { castShadow: false, receiveShadow: true });
  // les bâtiments « repères » (vercors-reperes.js) remplacent ces emprises ; les collisions gardent la liste complète
  const generiques = reperesActifs() ? liste.filter((_, i) => !REPERES[i]) : liste;
  lots = Array.from({ length: LOTS }, (_, i) => generiques.slice(Math.floor((i * generiques.length) / LOTS), Math.floor(((i + 1) * generiques.length) / LOTS)));
  stats = { ...vide(), actif: true, lots: LOTS };
  if (t.mesh?.buildings) { masque = t.mesh.buildings; masque.visible = false; }
  g.vercorsBatiments = { getStats: () => stats, getGroup: () => group, getColliders };
}

/** Construit un lot par image jusqu'à la fin. */
export function update() {
  if (!group || !lots.length) return;
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const { mesh, stats: s } = buildVercorsBuildings(game.terrain, lots.shift(), mat, `vercors-batiments-${stats.lotsFaits}`);
  group.add(mesh);
  stats.lotsFaits++; for (const k of ["batiments", "triangles", "pignon", "croupe", "plat", "cheminees"]) stats[k] += s[k];
  stats.ms += (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
}

export function dispose() {
  if (group) { game?.render?.removeFromScene?.(group); group.traverse?.((o) => o.isMesh && o.geometry?.dispose?.()); }
  for (const u of unsub) u?.(); unsub = [];
  mat?.dispose?.(); disposeFacadeArrays();
  if (masque) masque.visible = true;
  if (game?.vercorsBatiments) delete game.vercorsBatiments;
  group = null; mat = null; lots = []; masque = null; game = null; stats = vide();
}

export const getStats = () => stats;
export const getGroup = () => group;
export default { init, update, dispose, getStats, getGroup };

// --- Collisions (demande de Cléo) : exposées, pas encore LUES par la physique (à brancher par Nils). ---
import { collidersVercors } from "./colliders.js";
let boites = null, boitesDe = null;
/** Même tableau à chaque appel (la physique indexe par instance), construit à la première demande. */
export function getColliders() {
  const liste = game?.terrain?.real?.batiments;
  if (!liste) return [];
  if (boitesDe !== liste) { boitesDe = liste; boites = collidersVercors(game.terrain, liste); }
  return boites;
}

// Module « vercors-sentiers » (Camille, mission P2 « sentiers et forêts ») : sur la carte réelle du Vercors (`?carte=vercors`, terrain.real), pose
//   1. les sentiers, chemins et escaliers de la BD TOPO en rubans lissés à bords adoucis (sentiers.js), à la place de ceux de `vercors-mesh.js` ;
//   2. les FORÊTS : arbres instanciés (feuillus et conifères de Xavier, `src/art/props/trees.js`) sur les zones boisées de la BD TOPO, avec leur type
//      réel (foret.js, données `data/foret.bin`), en deux niveaux de détail (modèle détaillé de près, cône ou boule de loin) et masquage par distance.
// Ne fait rien hors carte réelle. N'écrit dans aucun fichier d'un autre propriétaire ; il filtre à l'exécution les triangles de sentiers du maillage de
// routes d'Elsa (réversible, `dispose()` les rétablit). Budget d'appels de dessin : 1 pour les sentiers ; la forêt = 1 appel par cellule visible et par type
// (voir `getStats().foret`), à mesurer dans le vrai jeu.
// Source des données : IGN, BD TOPO, Licence Ouverte 2.0 (déjà créditée avec la carte).
import * as THREE from "../../../render/three.js";
import { makeInstancedGridLOD } from "../../../render/lod.js";
import { buildTree } from "../../../art/props/trees.js";
import { ROUTE_STYLE } from "../vercors-mesh.js";
import { loadForet, placerArbres } from "./foret.js";
import { buildSentiers, creerFiltreRoutes, NATURES } from "./sentiers.js";

/** Réglages de la forêt (choix locaux, à ajuster à la mesure). */
export const FORET = { pas: 7, cellule_m: 250, detail_m: 130, masquage_m: 950 };
const PERIODE = 0.1; // s entre deux mises à jour du masquage

const arbres = []; // troncs au format de `city.getTrees()` ({x, y, z, h, r : rayon de couronne}), pour la physique
let game = null, group = null, sentiers = null, mats = [], filtre = null, forets = [], pret = null, etape = 0, acc = 0, accFiltre = 0, stats = vide();
const cam = new THREE.Vector3();
function vide() { return { actif: false, sentiers: null, foret: null, filtre: { maillages: 0, triangles_retires: 0 }, ms: {} }; }
const maintenant = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** Géométrie lointaine très simple (≈ 10 à 20 triangles), à teinte moyenne de l'arbre détaillé. */
function geometrieLointaine(arbre, conifere) {
  const P = arbre.geometry.attributes.position, C = arbre.geometry.attributes.color; let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < P.count; i++) if (P.getY(i) > arbre.height * 0.4) { r += C.getX(i); g += C.getY(i); b += C.getZ(i); n++; }
  r /= n || 1; g /= n || 1; b /= n || 1;
  let geo = conifere ? new THREE.ConeGeometry(arbre.crownRadius, arbre.height, 5, 1, true).translate(0, arbre.height / 2, 0)
    : new THREE.IcosahedronGeometry(arbre.crownRadius, 0).translate(0, arbre.height * 0.68, 0);
  geo = geo.toNonIndexed(); geo.deleteAttribute("uv"); geo.computeVertexNormals();
  const col = new Float32Array(geo.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) { col[i] = r; col[i + 1] = g; col[i + 2] = b; }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}

function construireForet(g, donnees) {
  const t0 = maintenant(), t = g.terrain;
  const placement = placerArbres({ meta: t.meta, foret: donnees, terrain: t }, { spacing: FORET.pas });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true }); mats.push(mat);
  const groupe = new THREE.Group(); groupe.name = "vercors-foret-group";
  for (const [liste, type] of [[placement.coniferes, "conifer"], [placement.feuillus, "broadleaf"]]) {
    if (!liste.length) continue;
    const arbre = buildTree(11, type), lointain = geometrieLointaine(arbre, type === "conifer");
    const transforms = liste.map((a) => ({ position: new THREE.Vector3(a.x, a.y, a.z), rotationY: a.ry, scale: a.s }));
    const lod = makeInstancedGridLOD([{ geometry: arbre.geometry, material: mat, maxDist: FORET.detail_m }, { geometry: lointain, material: mat, maxDist: Infinity }], transforms, { cell: FORET.cellule_m, name: `vercors-foret-${type}` });
    groupe.add(lod); forets.push({ lod, type });
    for (const a of liste) arbres.push({ x: a.x, y: a.y, z: a.z, h: arbre.height * a.s, r: arbre.crownRadius * a.s });
  }
  g.render?.addToScene?.(groupe, { castShadow: false, receiveShadow: false });
  group = groupe;
  stats.foret = { ...placement.stats, pas_m: FORET.pas, cellule_m: FORET.cellule_m, detail_m: FORET.detail_m, masquage_m: FORET.masquage_m, cellules: forets.reduce((s, f) => s + f.lod.userData.levels[0].userData.cells.length, 0), cellules_visibles: 0, appels_estimes: 0 };
  stats.ms.foret = Math.round(maintenant() - t0);
}

function miseAJourForet() {
  const c = game.render?.camera?.position; if (!c) return;
  cam.copy(c); let visibles = 0;
  for (const f of forets) {
    f.lod.update(cam); // choisit le niveau de détail de chaque cellule
    for (const lvl of f.lod.userData.levels) for (const m of lvl.userData.cells) {
      if (!m.visible) continue;
      const s = m.boundingSphere, d = Math.hypot(s.center.x - cam.x, s.center.z - cam.z) - s.radius;
      if (d > FORET.masquage_m) m.visible = false; else visibles++;
    }
  }
  stats.foret.cellules_visibles = visibles; // ≈ appels de dessin de la forêt avant coupe par le champ de la caméra (Three ne dessine que les cellules dans le champ)
}

export function init(g) {
  game = g;
  const t = g.terrain;
  if (!t?.real?.routes) return; // carte procédurale : rien à faire
  stats = { ...vide(), actif: true };
  // réglage d'Elsa (demande du 2026-12-21) : les lots de routes pas encore construits ne dessinent plus sentiers, chemins et escaliers ;
  // le filtre ci-dessous reste le secours pour les lots déjà construits et pour un terrain qui n'a pas ce réglage.
  for (const nature of NATURES) t.hiddenRoadNatures?.add(nature);
  filtre = creerFiltreRoutes(ROUTE_STYLE);
  pret = loadForet().then((d) => { if (!d) throw new Error("data/foret.bin introuvable"); return d; });
  pret.catch((e) => { stats.erreur = String(e.message ?? e); if (typeof console !== "undefined") console.warn("[vercors-sentiers] forêt non posée :", e.message ?? e); });
  g.vercorsSentiers = { getTrees: () => arbres, getStats: () => stats, getGroup: () => group, getSentiers: () => sentiers, config: FORET };
}

export function update(dt = 0) {
  if (!stats.actif) return;
  accFiltre += dt;
  // 1. sentiers (une fois, dès que le terrain existe) ; le filtre des routes d'Elsa tourne tant que ses lots arrivent (construits par morceaux)
  if (etape === 0) {
    etape = 1;
    const t0 = maintenant(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mats.push(mat);
    const { mesh, stats: s } = buildSentiers(game.terrain, game.terrain.real.routes, mat);
    if (mesh) { sentiers = mesh; game.render?.addToScene?.(mesh, { castShadow: false, receiveShadow: true }); }
    stats.sentiers = s; stats.ms.sentiers = Math.round(maintenant() - t0);
  }
  if (filtre && (accFiltre > 0.5 || etape === 1)) {
    accFiltre = 0;
    const roads = game.terrain.mesh?.roads;
    if (roads) for (const m of roads.children) { const r = filtre.filtrer(m); if (r) { stats.filtre.triangles_retires += r; stats.filtre.maillages = filtre.nb; } }
  }
  // 2. forêt : une fois les données lues (frame suivante, pour étaler le coût)
  if (etape === 1 && pret) {
    etape = 2;
    pret.then((d) => { try { construireForet(game, d); etape = 3; } catch (e) { stats.erreur = String(e.message ?? e); console.warn("[vercors-sentiers] forêt non posée :", e); } }).catch(() => {});
  }
  if (etape === 3) { acc += dt; if (acc >= PERIODE) { acc = 0; miseAJourForet(); } }
}

export function dispose() {
  for (const nature of NATURES) game?.terrain?.hiddenRoadNatures?.delete(nature);
  filtre?.rendre();
  arbres.length = 0;
  if (sentiers) { game?.render?.removeFromScene?.(sentiers); sentiers.geometry.dispose(); }
  if (group) { game?.render?.removeFromScene?.(group); group.traverse?.((o) => o.isMesh && o.geometry?.dispose?.()); }
  for (const m of mats) m.dispose?.();
  if (game?.vercorsSentiers) delete game.vercorsSentiers;
  game = null; group = null; sentiers = null; mats = []; filtre = null; forets = []; pret = null; etape = 0; acc = 0; accFiltre = 0; stats = vide();
}

export const getStats = () => stats;
export const getGroup = () => group;
export default { init, update, dispose, getStats, getGroup };

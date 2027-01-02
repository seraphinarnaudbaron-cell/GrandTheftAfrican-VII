// Module « vercors-sentiers » (Camille, mission P2 « sentiers et forêts ») : sur la carte réelle du Vercors (`?carte=vercors`, terrain.real), pose
//   1. les sentiers, chemins et escaliers de la BD TOPO en rubans lissés à bords adoucis (sentiers.js), à la place de ceux de `vercors-mesh.js`
//      (masqués par le réglage `terrain.hiddenRoadNatures` d'Elsa) ;
//   2. les FORÊTS : arbres instanciés (feuillus et conifères de Xavier, `src/art/props/trees.js`) sur les zones boisées de la BD TOPO, avec leur type
//      réel (foret.js, données `data/foret.bin`), en deux niveaux de détail (modèle détaillé de près, cône ou boule de loin) et masquage par distance.
// Quand `details` (Er) affiche ses arbres (700 m au plus), il ne reste ici que des silhouettes au-delà de 750 m (`FOND`) pour les versants lointains.
// Ne fait rien hors carte réelle. N'écrit dans aucun fichier d'un autre propriétaire. Budget d'appels de dessin : 1 pour les sentiers ; la forêt = 1 appel par cellule visible et par type
// (voir `getStats().foret`), à mesurer dans le vrai jeu.
// Source des données : IGN, BD TOPO, Licence Ouverte 2.0 (déjà créditée avec la carte).
import * as THREE from "../../../render/three.js";
import { makeInstancedGrid, makeInstancedGridLOD } from "../../../render/lod.js";
import { buildTree } from "../../../art/props/trees.js";
import { loadForet, placerArbres } from "./foret.js";
import { buildSentiers, NATURES } from "./sentiers.js";

/** Réglages de la forêt (choix locaux, à ajuster à la mesure). */
export const FORET = { pas: 7, cellule_m: 250, detail_m: 130, masquage_m: 950 };
/** Au-delà de ce nombre d'objets posés par le module `details` (Er, données d'Em), la forêt d'ici se masque pour ne pas doubler les arbres
 *  (demande d'Er et proposition d'Em, 2026-12-23). En dessous (module absent, en panne, ou quelques haies seulement), la forêt reste. */
export const SEUIL_DETAILS = 5000;
/** Forêt « de fond » quand `details` affiche les arbres : il ne dessine rien au-delà de 700 m (`SEUILS`, details/tuiles.js). On y garde les
 *  silhouettes légères, coupées arbre par arbre en deçà de `pres_m` ; `loin_m` = au-delà du brouillard (FOG_FAR = 1400, render/sky.js). */
export const FOND = { pres_m: 750, loin_m: 1450, cellule_m: 500 };
const AUCUN = []; // troncs rendus quand la forêt est masquée (même tableau à chaque appel)
const PERIODE = 0.1; // s entre deux mises à jour du masquage

const arbres = []; // troncs au format de `city.getTrees()` ({x, y, z, h, r : rayon de couronne}), pour la physique
let game = null, group = null, sentiers = null, mats = [], forets = [], pret = null, fond = null, etape = 0, acc = 0, stats = vide();
const cam = new THREE.Vector3();
function vide() { return { actif: false, sentiers: null, foret: null, ms: {} }; }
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

/** Matériau des silhouettes lointaines : un arbre à moins de `pres_m` de la caméra (à l'horizontale) sort de l'écran. */
function materiauFond() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPres = { value: FOND.pres_m };
    shader.vertexShader = "uniform float uPres;\n" + shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
#ifdef USE_INSTANCING
  if (distance((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz, cameraPosition.xz) < uPres) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif`);
  };
  mat.customProgramCacheKey = () => "vercors-foret-fond";
  return mat;
}

function construireForet(g, donnees) {
  const t0 = maintenant(), t = g.terrain;
  const placement = placerArbres({ meta: t.meta, foret: donnees, terrain: t }, { spacing: FORET.pas });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true }); mats.push(mat);
  const groupe = new THREE.Group(); groupe.name = "vercors-foret-group";
  const matFond = materiauFond(); mats.push(matFond);
  fond = new THREE.Group(); fond.name = "vercors-foret-fond"; fond.visible = false;
  for (const [liste, type] of [[placement.coniferes, "conifer"], [placement.feuillus, "broadleaf"]]) {
    if (!liste.length) continue;
    const arbre = buildTree(11, type), lointain = geometrieLointaine(arbre, type === "conifer");
    const transforms = liste.map((a) => ({ position: new THREE.Vector3(a.x, a.y, a.z), rotationY: a.ry, scale: a.s }));
    const lod = makeInstancedGridLOD([{ geometry: arbre.geometry, material: mat, maxDist: FORET.detail_m }, { geometry: lointain, material: mat, maxDist: Infinity }], transforms, { cell: FORET.cellule_m, name: `vercors-foret-${type}` });
    groupe.add(lod); forets.push({ lod, type });
    fond.add(makeInstancedGrid(lointain, matFond, transforms, { cell: FOND.cellule_m, castShadow: false, name: `vercors-foret-fond-${type}` }));
    for (const a of liste) arbres.push({ x: a.x, y: a.y, z: a.z, h: arbre.height * a.s, r: arbre.crownRadius * a.s });
  }
  g.render?.addToScene?.(groupe, { castShadow: false, receiveShadow: false });
  group = groupe;
  g.render?.addToScene?.(fond, { castShadow: false, receiveShadow: false });
  stats.foret = { ...placement.stats, pas_m: FORET.pas, cellule_m: FORET.cellule_m, detail_m: FORET.detail_m, masquage_m: FORET.masquage_m, cellules: forets.reduce((s, f) => s + f.lod.userData.levels[0].userData.cells.length, 0), cellules_visibles: 0, appels_estimes: 0 };
  stats.ms.foret = Math.round(maintenant() - t0);
}

function miseAJourFond() {
  const c = game.render?.camera?.position; if (!c) return;
  let visibles = 0;
  for (const grille of fond.children) for (const m of grille.userData.cells) {
    const s = m.boundingSphere, d = Math.hypot(s.center.x - c.x, s.center.z - c.z);
    m.visible = d + s.radius > FOND.pres_m && d - s.radius < FOND.loin_m; // une cellule entièrement proche n'a rien à montrer
    if (m.visible) visibles++;
  }
  stats.foret.fond_cellules_visibles = visibles;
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
  // réglage d'Elsa : `vercors-mesh.js` ne dessine plus ces natures (à poser ici, avant la construction des lots de routes)
  for (const nature of NATURES) t.hiddenRoadNatures?.add(nature);
  pret = loadForet().then((d) => { if (!d) throw new Error("data/foret.bin introuvable"); return d; });
  pret.catch((e) => { stats.erreur = String(e.message ?? e); if (typeof console !== "undefined") console.warn("[vercors-sentiers] forêt non posée :", e.message ?? e); });
  g.vercorsSentiers = { getTrees: () => (stats.foret?.masquee ? AUCUN : arbres), getStats: () => stats, getGroup: () => group, getSentiers: () => sentiers, config: FORET };
}

export function update(dt = 0) {
  if (!stats.actif) return;
  // 1. sentiers (une fois, dès que le terrain existe)
  if (etape === 0) {
    etape = 1;
    const t0 = maintenant(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mats.push(mat);
    const { mesh, stats: s } = buildSentiers(game.terrain, game.terrain.real.routes, mat);
    if (mesh) { sentiers = mesh; game.render?.addToScene?.(mesh, { castShadow: false, receiveShadow: true }); }
    stats.sentiers = s; stats.ms.sentiers = Math.round(maintenant() - t0);
  }
  // 2. forêt : une fois les données lues (frame suivante, pour étaler le coût)
  if (etape === 1 && pret) {
    etape = 2;
    pret.then((d) => { try { construireForet(game, d); etape = 3; } catch (e) { stats.erreur = String(e.message ?? e); console.warn("[vercors-sentiers] forêt non posée :", e); } }).catch(() => {});
  }
  if (etape === 3) {
    acc += dt;
    if (acc >= PERIODE) {
      acc = 0;
      const masquee = (game.details?.donnees?.poses ?? 0) >= SEUIL_DETAILS; // `details` charge ses données après nous : on regarde à chaque tour
      stats.foret.masquee = masquee; group.visible = !masquee; fond.visible = masquee;
      if (masquee) { stats.foret.cellules_visibles = 0; miseAJourFond(); } else { stats.foret.fond_cellules_visibles = 0; miseAJourForet(); }
    }
  }
}

export function dispose() {
  for (const nature of NATURES) game?.terrain?.hiddenRoadNatures?.delete(nature);
  arbres.length = 0;
  if (sentiers) { game?.render?.removeFromScene?.(sentiers); sentiers.geometry.dispose(); }
  if (group) { game?.render?.removeFromScene?.(group); group.traverse?.((o) => o.isMesh && o.geometry?.dispose?.()); }
  if (fond) { game?.render?.removeFromScene?.(fond); } // géométries partagées avec le niveau lointain, déjà libérées
  for (const m of mats) m.dispose?.();
  if (game?.vercorsSentiers) delete game.vercorsSentiers;
  game = null; group = null; sentiers = null; mats = []; forets = []; fond = null; pret = null; etape = 0; acc = 0; stats = vide();
}

export const getStats = () => stats;
export const getGroup = () => group;
export default { init, update, dispose, getStats, getGroup };

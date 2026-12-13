// Module « zones » (Ben) : lit les fichiers de placement des zones (campagne), les valide, et pose arbres, palmiers et rochers
// en cellules instanciées. Règle de référence (D2, #228, #274) : cellules de 500 m, masquage à 700 m, 3 variantes par arbre,
// 2 par palmier, 1 par type de rocher, sans ombres portées, plafond de 40 appels de dessin de Boris pour la végétation.
//
// Données lues (mon dossier) : src/world/zones/campagne/layout.json (arbres, palmiers) et layout-rochers.json (rochers).
// Format : { entrees: [{ asset, x, z, ry, echelle, note }], validation?: {...}, rendu?: {...} } ; y n'est jamais écrit :
// il est lu au chargement avec terrain.getHeightAt. Les fichiers sont lus par `loadZone` de Sacha (src/assets/zones.js) ;
// le bloc `validation` d'un fichier (minNormalY, minSpacing, roadMargin, waterMargin) est appliqué par-dessus les défauts du
// validateur ; toute entrée refusée est écartée (jamais posée) et comptée dans getStats().
//
// Repli voulu : fichier absent ou illisible, asset inconnu, géométrie qui échoue, rien ne se pose et le jeu continue (aucune exception).
//
// API : init(game) (asynchrone en interne : `whenReady()` attend la fin du chargement), update(dt) (masquage par distance),
//       dispose(), getStats(), getGroup(), whenReady() ; aussi exposés dans `game.zones` après init. Fonctions pures exportées pour les tests : loadZones, buildZoneInstances, variante.
//
// Masquage : distance de la caméra au CENTRE de la boundingSphere de la cellule moins son rayon. Les cellules de makeInstancedGrid
// sont posées en (0, 0, 0) : createDistanceCuller, qui lit la position de l'objet, ne convient pas.
// Ombres : render.addToScene(obj) impose castShadow = true ; on passe donc { castShadow: false, receiveShadow: false }.
import * as THREE from "../../render/three.js";
import { makeInstancedGrid } from "../../render/lod.js";
import { PROPS, PROP_KINDS } from "../../art/props/index.js";
import { loadZone, validateLayout } from "../../assets/zones.js";

/** Fichiers de zone lus, relatifs à ce module. */
export const ZONE_FILES = ["campagne/layout.json", "campagne/layout-rochers.json"];

/** Règle de rendu de référence, utilisée si un fichier n'a pas de bloc `rendu`. */
export const RENDU_DEFAUT = {
  cellule_m: 500, masquage_m: 700, ombres: false,
  variantes: { tree_broadleaf: 3, tree_conifer: 3, palm: 2, rock_granite: 1, rock_sandstone: 1, rock_basalt: 1 },
};
const OPTIONS_VALIDATION = ["minNormalY", "minSpacing", "roadMargin", "waterMargin"];
const PERIODE_MASQUAGE = 0.1; // s entre deux mises à jour du masquage

let game = null, group = null, update_ = null, stats = emptyStats(), ready = Promise.resolve(), acc = 0;
const camPos = new THREE.Vector3();

function emptyStats() {
  return { fichiers: [], groupes: 0, instances: 0, cellules: 0, cellule_m: 0, masquage_m: 0, refusees: 0, inconnus: {}, erreurs: [] };
}

/** Variante déterministe d'après la position (le format des fichiers ne porte pas de variante) : entier de 0 à n-1. */
export function variante(x, z, n) {
  return Math.floor((((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) + 1) % 1 * Math.max(1, n));
}

/**
 * Lit et valide les fichiers de zone. Ne lève jamais.
 * @param {object} o { files, base?, fetchFn?, readFile?, terrain, catalogue? }
 *   - readFile(chemin) -> texte (Node) ; sinon fetch(base + fichier) (navigateur)
 * @returns {Promise<Array<{ path, entries, rendu, refusees, violations, lu }>>}
 */
export async function loadZones({ files = ZONE_FILES, base = "", fetchFn, readFile, terrain, catalogue = PROP_KINDS } = {}) {
  const out = [];
  for (const f of files) {
    const path = base + f;
    try {
      // 1. lecture + schéma seul (sans terrain ni catalogue) : on récupère le bloc `validation` du fichier
      const lu = await loadZone(path, { fetchFn, readFile });
      if (!lu.layout) { out.push({ path, entries: [], rendu: null, refusees: 0, violations: lu.result.problems ?? [], lu: false }); continue; }
      const options = {};
      for (const k of OPTIONS_VALIDATION) if (Number.isFinite(lu.layout.validation?.[k])) options[k] = lu.layout.validation[k];
      // 2. validation complète avec le terrain, le catalogue connu et les options propres au fichier
      const r = validateLayout(lu.layout, { terrain, catalogue, ...options });
      const entries = lu.entries.filter((_, i) => r.accepted.includes(i));
      out.push({ path, entries, rendu: lu.layout.rendu ?? null, refusees: lu.entries.length - entries.length, violations: r.problems ?? [], lu: true });
    } catch (e) {
      out.push({ path, entries: [], rendu: null, refusees: 0, violations: [`${path} : ${e.message ?? e}`], lu: false });
    }
  }
  return out;
}

/**
 * Construit les cellules instanciées.
 * @param {object} o { layouts: [{ entries, rendu }], terrain, props?, makeGrid?, material? , rendu? }
 * @returns {{ group, update(cameraPosition), stats }}
 */
export function buildZoneInstances({ layouts, terrain, props = PROPS, makeGrid = makeInstancedGrid, material: mat, rendu } = {}) {
  const R = { ...RENDU_DEFAUT, ...(rendu || layouts.map((l) => l.rendu).find(Boolean) || {}) };
  R.variantes = { ...RENDU_DEFAUT.variantes, ...(R.variantes || {}) };
  const m = mat || new THREE.MeshLambertMaterial({ vertexColors: true });
  const nbVariantes = (asset) => R.variantes[asset] ?? (asset.startsWith("rock") ? 1 : 3);
  const groupes = {};
  for (const l of layouts) for (const e of l.entries) {
    const v = variante(e.x, e.z, nbVariantes(e.asset)), k = `${e.asset}#${v}`;
    (groupes[k] = groupes[k] || { asset: e.asset, v, liste: [] }).liste.push({
      position: new THREE.Vector3(e.x, terrain.getHeightAt(e.x, e.z), e.z), rotationY: e.ry ?? 0, scale: e.echelle ?? 1,
    });
  }
  const g = new THREE.Group(); g.name = "zones"; g.userData.ombres = false;
  const cellules = [], st = emptyStats();
  for (const { asset, v, liste } of Object.values(groupes)) {
    let r = null;
    try { r = props[asset] ? props[asset](v) : null; } catch (e) { st.erreurs.push(`${asset} : ${e.message ?? e}`); }
    if (!r || !r.geometry) { st.inconnus[asset] = (st.inconnus[asset] || 0) + liste.length; continue; } // repli : on ne pose rien
    const grille = makeGrid(r.geometry, m, liste, { cell: R.cellule_m, castShadow: R.ombres === true, receiveShadow: false, name: `zones-${asset}-${v}` });
    for (const c of grille.userData.cells || []) cellules.push(c);
    g.add(grille); st.groupes++; st.instances += liste.length;
  }
  st.cellules = cellules.length; st.cellule_m = R.cellule_m; st.masquage_m = R.masquage_m;
  const update = (cam) => { for (const c of cellules) { const bs = c.boundingSphere; if (bs) c.visible = bs.center.distanceTo(cam) - bs.radius <= R.masquage_m; } };
  return { group: g, update, stats: st, cellules };
}

export function init(g) {
  game = g; acc = 0; stats = emptyStats();
  g.zones = { whenReady: () => ready, getStats: () => stats, getGroup: () => group, ZONE_FILES };  // API publique : game.zones
  ready = (async () => {
    try {
      const terrain = game.terrain;
      if (!terrain || typeof terrain.getHeightAt !== "function") throw new Error("terrain indisponible : aucune zone posée");
      const base = new URL("./", import.meta.url).href;
      const layouts = await loadZones({ files: ZONE_FILES, base, terrain });
      const z = buildZoneInstances({ layouts, terrain });
      stats = { ...z.stats, fichiers: layouts.map((l) => ({ path: l.path, lu: l.lu, acceptees: l.entries.length, refusees: l.refusees, violations: l.violations.slice(0, 5) })), refusees: layouts.reduce((s, l) => s + l.refusees, 0) };
      if (z.stats.instances > 0 && game.render?.addToScene) {
        game.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
        group = z.group; update_ = z.update;
      }
      game.emit?.("zones:ready", { instances: z.stats.instances, groupes: z.stats.groupes, cellules: z.stats.cellules });
    } catch (e) {
      stats.erreurs.push(String(e.message ?? e));
      if (typeof console !== "undefined") console.warn("[zones] repli, rien n'est posé :", e.message ?? e);
    }
  })();
  // pas de `return ready` : le noyau attend la promesse d'un init asynchrone, et le chargement des fichiers ne doit pas retarder le démarrage
}

export function update(dt) {
  if (!update_ || !game?.render?.camera) return;
  acc += dt;
  if (acc < PERIODE_MASQUAGE) return;
  acc = 0;
  game.render.camera.getWorldPosition(camPos);
  update_(camPos);
}

export function dispose() {
  if (group) {
    game?.render?.removeFromScene?.(group);
    group.traverse?.((o) => { if (o.isMesh) o.geometry?.dispose?.(); });
  }
  if (game && game.zones) delete game.zones;
  group = null; update_ = null; game = null; stats = emptyStats();
}

export const whenReady = () => ready;
export const getStats = () => stats;
export const getGroup = () => group;

export default { init, update, dispose, getStats, getGroup, whenReady };

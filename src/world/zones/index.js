// Module « zones » (Ben) : lit les fichiers de placement des zones (campagne), les valide, et pose arbres, palmiers et rochers
// en cellules instanciées. Règle de référence (D2, #228, #274) : cellules de 500 m, masquage à 700 m, 3 variantes par arbre,
// 2 par palmier, 1 par type de rocher, sans ombres portées, plafond de 40 appels de dessin de Boris pour la végétation.
//
// Données lues : src/world/zones/campagne/layout.json (arbres, palmiers) et layout-rochers.json (rochers) (mon dossier) ; src/world/zones/ville/layout.json
// (bâtiments importés, dossier d'Aristide) : une entrée dont l'asset n'est pas un prop procédural est un BÂTIMENT du catalogue d'assets, posé par
// `game.zinedine.assets.build("batiment", id, { echelle })` (#294), avec repli sur la maquette de l'adaptateur ; les props n'attendent pas les modèles.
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
import { buildArbresImportes, buildPropsUrbains } from "./importes.js";
import { PROPS, PROP_KINDS } from "../../art/props/index.js";
import { loadZone, validateLayout } from "../../assets/zones.js";

/** Fichiers de zone lus, relatifs à ce module. */
export const ZONE_FILES = ["campagne/layout.json", "campagne/layout-rochers.json", "ville/layout.json", "campagne/layout-densite.json", "campagne/layout-densite-rochers.json", "ville/arbres.json", "campagne/layout-mobilier.json", "ville/mobilier.json"];  // lot D (#296) ajouté à la fin : les tests indexent les trois premiers

/** Fichiers de zone de la carte réelle (Vercors) : aucun depuis le 2026-12-24 (le propriétaire a demandé de retirer la forêt de ben, qui doublait celle de `vercors-sentiers`). Pour la remettre : "vercors/layout-foret.json". */
export const ZONE_FILES_VERCORS = [];

/** Règle de rendu de référence, utilisée si un fichier n'a pas de bloc `rendu`. */
export const RENDU_DEFAUT = {
  cellule_m: 500, masquage_m: 700, ombres: false,
  variantes: { tree_broadleaf: 3, tree_conifer: 3, palm: 2, rock_granite: 1, rock_sandstone: 1, rock_basalt: 1 },
};
const OPTIONS_VALIDATION = ["minNormalY", "minSpacing", "roadMargin", "waterMargin"];
const PERIODE_MASQUAGE = 0.1; // s entre deux mises à jour du masquage

let game = null, group = null, groupBat = null, groupImp = null, groupUrb = null, layoutsProps = [], update_ = null, stats = emptyStats(), ready = Promise.resolve(), acc = 0;
const camPos = new THREE.Vector3();

function emptyStats() {
  return { fichiers: [], groupes: 0, instances: 0, cellules: 0, cellule_m: 0, masquage_m: 0, refusees: 0, inconnus: {}, erreurs: [], batiments: { demandes: 0, poses: 0, importes: 0, replis: 0, liste: [] } };
}

/** Variante déterministe d'après la position (le format des fichiers ne porte pas de variante) : entier de 0 à n-1. */
export function variante(x, z, n) {
  return Math.floor((((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) + 1) % 1 * Math.max(1, n));
}

/**
 * Lit et valide les fichiers de zone. Ne lève jamais.
 * @param {object} o { files, base?, fetchFn?, readFile?, terrain, catalogue?, filtre? }
 *   - filtre(entrée) -> booléen : ne garde (et ne valide) que ces entrées ; les autres sont ignorées, ni comptées ni refusées
 *   - readFile(chemin) -> texte (Node) ; sinon fetch(base + fichier) (navigateur)
 * @returns {Promise<Array<{ path, entries, rendu, refusees, violations, lu }>>}
 */
export async function loadZones({ files = ZONE_FILES, base = "", fetchFn, readFile, terrain, catalogue = PROP_KINDS, filtre = null } = {}) {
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
      const layout = filtre ? { ...lu.layout, entrees: lu.entries.filter(filtre) } : lu.layout;
      const candidates = filtre ? layout.entrees : lu.entries;
      const r = validateLayout(layout, { terrain, catalogue, ...options });
      const entries = candidates.filter((_, i) => r.accepted.includes(i));
      out.push({ path, entries, rendu: lu.layout.rendu ?? null, refusees: candidates.length - entries.length, violations: r.problems ?? [], lu: true });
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


/** Vrai si l'identifiant n'est pas un prop procédural (donc, s'il est valide, un bâtiment du catalogue d'assets). */
export const estProp = (e) => PROP_KINDS.includes(e.asset);

/** Identifiants du catalogue de décor importé (`assets.catalogue("decor")`) : les props urbains posables par le module. */
export function idsDecor(assets) {
  try { return new Set((assets?.catalogue?.("decor") ?? []).filter((e) => e && e.id).map((e) => e.id)); } catch (e) { return new Set(); }
}

/** Catalogue de validation : les props procéduraux plus les bâtiments du catalogue importé (`assets.catalogue("batiment")`). */
export function catalogueAvecBatiments(assets) {
  const cat = Object.fromEntries(PROP_KINDS.map((k) => [k, {}]));
  try { for (const e of assets?.catalogue?.("batiment") ?? []) if (e && e.id) cat[e.id] = { triangles: e.triangles }; } catch (e) { /* catalogue illisible : aucun bâtiment connu */ }
  return cat;
}

/**
 * Pose des bâtiments importés : un objet par entrée, construit par `assets.build("batiment", id, { echelle })` (Zinedine, #245), origine au sol
 * au centre de l'emprise, façade = +Z ; le cap `ry` du fichier est appliqué ici. L'adaptateur renvoie sa maquette (boîte de Fidel) si le modèle manque
 * ou dépasse le budget : on la pose quand même (repli), jamais d'exception. Les niveaux de détail et les ombres sont réglés par l'adaptateur.
 * @returns {{ group, stats, objets }}
 */
export function buildBatiments({ layouts, terrain, assets } = {}) {
  const g = new THREE.Group(); g.name = "zones-batiments";
  const st = { demandes: 0, poses: 0, importes: 0, replis: 0, erreurs: [], liste: [] }, objets = [];
  for (const l of layouts ?? []) for (const e of l.entries) {
    st.demandes++;
    let o = null;
    try { o = assets?.build ? assets.build("batiment", e.asset, { echelle: e.echelle ?? 1 }) : null; } catch (err) { st.erreurs.push(`${e.asset} : ${err.message ?? err}`); }
    if (!o) { st.replis++; continue; }                              // aucun adaptateur : on ne pose rien
    o.position.set(e.x, terrain.getHeightAt(e.x, e.z), e.z);
    o.rotation.y = e.ry ?? 0;
    o.updateMatrixWorld?.(true);
    g.add(o); objets.push(o); st.poses++;
    const externe = o.userData?.external === true;
    if (externe) st.importes++; else st.replis++;   // external:false = maquette de repli
    st.liste.push({ asset: e.asset, x: e.x, z: e.z, ry: e.ry ?? 0, externe, taille: o.userData?.size ?? null });   // pour Fidel : parcelles occupées
  }
  return { group: g, stats: st, objets };
}

export function init(g) {
  // Carte réelle (Vercors) : les fichiers de ZONE_FILES sont en coordonnées de Baie-Nova (retour anticipé posé par le chef le 2026-12-21) ; on lit alors ZONE_FILES_VERCORS à la place (forêt réelle, `gen-foret-vercors.mjs`).
  const FICHIERS = g?.terrain?.real ? ZONE_FILES_VERCORS : ZONE_FILES;
  game = g; acc = 0; stats = emptyStats();
  g.zones = { whenReady: () => ready, getStats: () => stats, getGroup: () => group, getBatimentsGroup: () => groupBat, getArbresImportesGroup: () => groupImp?.group ?? null, getPropsUrbainsGroup: () => groupUrb?.group ?? null, ZONE_FILES };  // API publique : game.zones
  const fichiers = (layouts) => layouts.map((l) => ({ path: l.path, lu: l.lu, acceptees: l.entries.length, refusees: l.refusees, violations: l.violations.slice(0, 5) }));
  const base = new URL("./", import.meta.url).href;
  // Temps 1 : les props procéduraux (arbres, palmiers, rochers), tout de suite, sans attendre les modèles importés.
  const props = (async () => {
    const terrain = game.terrain;
    if (!terrain || typeof terrain.getHeightAt !== "function") throw new Error("terrain indisponible : aucune zone posée");
    const layouts = await loadZones({ files: FICHIERS, base, terrain, filtre: estProp });
    layoutsProps = layouts;
    const z = buildZoneInstances({ layouts, terrain });
    stats = { ...stats, ...z.stats, fichiers: fichiers(layouts), refusees: layouts.reduce((s, l) => s + l.refusees, 0) };
    if (z.stats.instances > 0 && game.render?.addToScene) {
      game.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
      group = z.group; update_ = z.update;
    }
    game.emit?.("zones:ready", { instances: z.stats.instances, groupes: z.stats.groupes, cellules: z.stats.cellules });
  })().catch((e) => { stats.erreurs.push(String(e.message ?? e)); if (typeof console !== "undefined") console.warn("[zones] repli, aucun prop posé :", e.message ?? e); });
  // Temps 2 : les bâtiments importés, une fois le catalogue et les modèles de Zinedine chargés (`game.zinedine.ready`). Sans Zinedine : rien.
  const batiments = (async () => {
    await props;
    const assets = game.zinedine?.assets;
    if (!assets || !game.terrain?.getHeightAt) return;
    try { await game.zinedine.ready; } catch (e) { /* chargement des véhicules échoué : les bâtiments restent possibles */ }
    const decor = idsDecor(assets);   // les identifiants du catalogue de décor sont des props urbains (temps 4), pas des bâtiments
    const layouts = await loadZones({ files: FICHIERS, base, terrain: game.terrain, catalogue: catalogueAvecBatiments(assets), filtre: (e) => !estProp(e) && !decor.has(e.asset) });
    const ids = [...new Set(layouts.flatMap((l) => l.entries.map((e) => e.asset)))];
    await Promise.all(ids.map((id) => assets.ensure?.("batiment", id)));
    const z = buildBatiments({ layouts, terrain: game.terrain, assets });
    stats.batiments = z.stats;
    stats.fichiers = stats.fichiers.map((f) => { const l = layouts.find((x) => x.path === f.path); return l ? { ...f, batiments_acceptes: l.entries.length, batiments_refuses: l.refusees, violations_batiments: l.violations.slice(0, 5) } : f; });
    stats.refusees += layouts.reduce((s, l) => s + l.refusees, 0);
    if (z.stats.poses > 0 && game.render?.addToScene) {
      game.render.addToScene(z.group, { keepShadows: true });          // l'adaptateur règle les ombres (niveau proche seulement)
      groupBat = z.group;
    }
    game.emit?.("zones:batiments", { ...z.stats });
  })().catch((e) => { stats.erreurs.push(String(e.message ?? e)); if (typeof console !== "undefined") console.warn("[zones] repli, aucun bâtiment posé :", e.message ?? e); });
  // Temps 3 (#336) : les arbres importés (chênes, sapins du catalogue de décor) à la place des procéduraux, quand les modèles sont chargés. Sans eux : rien ne change.
  const importes = (async () => {
    await props;
    const assets = game.zinedine?.assets;
    if (!assets || !group || !game.terrain?.getHeightAt) return;
    try { await game.zinedine.ready; } catch (e) { /* les modèles de décor peuvent quand même être là */ }
    const z = buildArbresImportes({ layouts: layoutsProps, terrain: game.terrain, assets, variante });
    stats.arbres_importes = z.stats;
    if (!z.stats.remplaces.length || !game.render?.addToScene) { z.dispose(); return; }
    game.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    for (const grille of group.children) if (z.stats.remplaces.some((a) => grille.name.startsWith(`zones-${a}-`))) grille.visible = false;   // les procéduraux remplacés ne sont plus dessinés
    groupImp = z; const base_ = update_; update_ = (cam) => { base_?.(cam); z.update(cam); };
    game.emit?.("zones:arbres-importes", { remplaces: z.stats.remplaces, instances: z.stats.instances });
  })().catch((e) => { stats.erreurs.push(String(e.message ?? e)); if (typeof console !== "undefined") console.warn("[zones] arbres importés : repli sur les procéduraux :", e.message ?? e); });
  // Temps 4 (#336) : les props urbains importés (bancs, poubelles, bornes…) : entrées des fichiers de zone dont l'identifiant est dans le catalogue de décor.
  const urbains = (async () => {
    await props;
    const assets = game.zinedine?.assets;
    if (!assets || !game.terrain?.getHeightAt || !group) return;
    try { await game.zinedine.ready; } catch (e) { /* les modèles de décor peuvent quand même être là */ }
    const decor = idsDecor(assets); if (!decor.size) return;
    const cat = Object.fromEntries([...PROP_KINDS.map((k) => [k, {}]), ...assets.catalogue("decor").map((e) => [e.id, { triangles: e.triangles }])]);
    const layouts = await loadZones({ files: FICHIERS, base, terrain: game.terrain, catalogue: cat, filtre: (e) => decor.has(e.asset) && !estProp(e) });
    const ids = [...new Set(layouts.flatMap((l) => l.entries.map((e) => e.asset)))];
    if (!ids.length) return;
    await Promise.all(ids.map((id) => assets.ensure?.("decor", id)));
    const z = buildPropsUrbains({ layouts, terrain: game.terrain, assets });
    stats.props_urbains = { ...z.stats, refusees: layouts.reduce((s, l) => s + l.refusees, 0) };
    if (!z.stats.poses || !game.render?.addToScene) { z.dispose(); return; }
    game.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupUrb = z; const base_ = update_; update_ = (cam) => { base_?.(cam); z.update(cam); };
    game.emit?.("zones:props-urbains", { ...z.stats });
  })().catch((e) => { stats.erreurs.push(String(e.message ?? e)); if (typeof console !== "undefined") console.warn("[zones] props urbains non posés :", e.message ?? e); });
  ready = Promise.all([props, batiments, importes, urbains]).then(() => undefined);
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
  if (groupImp) { game?.render?.removeFromScene?.(groupImp.group); groupImp.dispose(); }
  if (groupUrb) { game?.render?.removeFromScene?.(groupUrb.group); groupUrb.dispose(); }
  if (groupBat) game?.render?.removeFromScene?.(groupBat);   // jamais de dispose() : les bâtiments partagent géométries et matériaux avec la source chargée (adapters.js)
  if (game && game.zones) delete game.zones;
  group = null; groupBat = null; groupImp = null; groupUrb = null; layoutsProps = []; update_ = null; game = null; stats = emptyStats();
}

export const whenReady = () => ready;
export const getStats = () => stats;
export const getGroup = () => group;
export const getBatimentsGroup = () => groupBat;
export const getArbresImportesGroup = () => groupImp?.group ?? null;
export const getPropsUrbainsGroup = () => groupUrb?.group ?? null;

export default { init, update, dispose, getStats, getGroup, getBatimentsGroup, getArbresImportesGroup, getPropsUrbainsGroup, whenReady };

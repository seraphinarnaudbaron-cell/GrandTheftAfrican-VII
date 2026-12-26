// Ville et bâtiments (Fidel).
// Bâtiments procéduraux sur les blocs d'Elsa, mobilier urbain, colliders AABB.
//
// Enregistrement (chef) : game.register("city", city, { deps: ["render", "terrain"] });
// Après init : game.city = API complète (voir claude/fidel.md, « Infos pour les autres »).

import { DEFAULT_SEED, QUARTERS, generateCity, generateProps, buildColliders, buildPropColliders, shelterSpots, frontOf, lightingFactor, makeBaseBlock, quarterAt, sprinklerLevel } from "./layout.js";
import { decorateBuilding, styleOfDistrict, pickFacades } from "../../art/buildings/index.js";
import { fallbackBlocks } from "./blocks.js";
import { createCityMeshes } from "./mesh.js";
import { createSignalMeshes } from "./signals.js";
import { createPlacementModel } from "./placement.js";
import { planStreetDecor, buildStreetDecor, avoidShelters } from "./decor.js";
import { planBusShelters, buildBusShelters, SHELTER_W, SHELTER_D, SHELTER_H } from "./transit.js";
import { pushColliders } from "./add-colliders.js";
export { addColliders, boxesAlong } from "./add-colliders.js";
import { markPalms, buildPalms } from "./palms.js";
import { deriveStreetLines, nameStreets, streetNameAt } from "./streets.js";

export { DEFAULT_SEED, nightFactor } from "./layout.js";

const CELL = 40; // m, taille des cases de l'index spatial

// Camp Aiguebelle : prêt, testé, vu en capture, mais DÉSACTIVÉ par défaut. Raison : l'ajouter décale le pas fixe du test
// `src/physics/test/vehicles.test.js` (13 cas valides sur 24 sans le camp, 11 avec, seuil 12) et rend `tools/check.mjs` rouge
// pour tout le monde. À passer à `true` dès que ce test est corrigé (voir claude/fidel.md, Demandes @nils).
/** Maillages de la ville qui projettent une ombre : l'architecture seulement. */
export const SHADOW_CASTERS = /^city-(walls|roofs)/;

export const CAMP_ENABLED_BY_DEFAULT = false;

// Kit de façades (D5 / Walter, `src/art/buildings/`). On ne garde que ce qui manque à mes façades et qui ne dépend pas
// de SA porte : mes murs portent déjà les fenêtres (texture), la porte, les auvents, vitrines, balcons, cheminées et
// enseignes (mesuré : le kit complet multiplie les triangles d'architecture par ~10, surtout 23 000 fenêtres en 3D).
// Pas de `pilaster` : ses bandes verticales sont calées sur les fenêtres du kit, pas sur ma texture (vu en capture : elles coupent
// mes fenêtres et mes enseignes). Pas de `porch`/`sign` : placés par rapport à SA porte, pas à la mienne.
const KIT_DETAILS = new Set(["plinth", "cornice", "parapet"]);
const KIT_ROOFTOP = new Set(["stairs"]);

/** Décorateur « kit » : copie du bâtiment avec les détails du kit retenus, ajoutés aux miens (jamais remplacés). */
export function kitDecorator({ lod = "high" } = {}) {
  return (b, block) => {
    const style = block.district === "military" ? "industrial" : styleOfDistrict(block.district); // le camp prend le style industriel du kit
    const o = decorateBuilding(b, { style, front: frontOf(b, block), replaceDetails: false, lod });
    return {
      ...o,
      details: [...(b.details ?? []), ...o.details.slice((b.details ?? []).length).filter((d) => KIT_DETAILS.has(d.type))],
      rooftop: [...(b.rooftop ?? []), ...o.rooftop.slice((b.rooftop ?? []).length).filter((r) => KIT_ROOFTOP.has(r.type))],
    };
  };
}
let state = null;

function terrainBlocks(game, opts) {
  const sources = [opts.terrain, game.terrain];
  try { sources.push(game.get?.("terrain")); } catch { /* module absent */ }
  for (const t of sources) {
    if (t && typeof t.getBlocks === "function") {
      const blocks = t.getBlocks();
      if (blocks?.length) return blocks;
    }
  }
  return null;
}

function buildIndex(colliders) {
  const grid = new Map();
  const key = (i, j) => i * 100003 + j;
  for (const c of colliders) {
    for (let i = Math.floor(c.minX / CELL); i <= Math.floor(c.maxX / CELL); i++) {
      for (let j = Math.floor(c.minZ / CELL); j <= Math.floor(c.maxZ / CELL); j++) {
        const k = key(i, j);
        (grid.get(k) ?? grid.set(k, []).get(k)).push(c);
      }
    }
  }
  // Sans allocation : un tampon de sortie fourni par l'appelant, et un tampon d'estampilles (au lieu d'un `Set`) pour ne
  // rendre chaque collider qu'une fois quand il couvre plusieurs cases. Demande d'Ada : Gaia et Hugo l'appellent en boucle.
  const stamp = new Uint32Array(colliders.length);
  let qid = 0;
  function near(x, z, r, out = []) {
    out.length = 0;
    if (++qid >= 0xffffffff) { stamp.fill(0); qid = 1; }
    const i1 = Math.floor((x + r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = Math.floor((x - r) / CELL); i <= i1; i++) {
      for (let j = Math.floor((z - r) / CELL); j <= j1; j++) {
        const cell = grid.get(key(i, j));
        if (!cell) continue;
        for (let n = 0; n < cell.length; n++) {
          const c = cell[n];
          if (stamp[c.id] === qid) continue;
          stamp[c.id] = qid;
          if (x + r >= c.minX && x - r <= c.maxX && z + r >= c.minZ && z - r <= c.maxZ) out.push(c);
        }
      }
    }
    return out;
  }
  return { near };
}

/**
 * init(game, opts)
 * opts.seed   : graine (défaut DEFAULT_SEED)
 * opts.blocks : blocs imposés (sinon terrain.getBlocks(), sinon grille de secours)
 * opts.terrain: module terrain explicite
 * opts.mesh   : false pour ne rien ajouter à la scène (tests, serveur)
 * opts.base   : true = remplir le camp militaire (`terrain.base`) ; défaut : `CAMP_ENABLED_BY_DEFAULT` (désactivé pour l'instant)
 * opts.kit    : kit de façades de D5 (défaut actif) ; false pour le désactiver, { lod: 'low'|'high' } pour le régler
 * opts.decorate : (building, block) => copie du bâtiment habillée ; remplace le kit ; `tiers` et `id` inchangés, sinon ignorée
 * opts.patterns : false = ancien choix de motifs (4 motifs de ma génération). Par défaut ACTIVÉ (#338, 2026-12-19) : motifs de façade choisis par
 *                `pickFacades` (D5, 9 motifs, voisins < 30 m différents), mes couleurs gardées. Mesuré dans le jeu (Chromium logiciel, même vue) :
 *                +15 appels de rendu (182 → 197), +2 642 triangles, +16 textures (≈ 3,3 Mio) ; captures : src/world/city/reports/2026-12-19-patterns/
 * opts.palms : false = garder les arbres partout (par défaut, les parcs proches de la mer ont des palmiers, #166)
 * opts.busShelters : false = ne pas poser les abribus de Xavier aux arrêts de bus de Gaia (#166)
 * opts.decor : false = ne pas poser le mobilier de rue importé (poubelles, bornes, boîtes aux lettres, parcmètres de Damiens, #297)
 * opts.layout : false = ne pas lire `zones/ville/layout.json` pour appliquer les entrées `remplace` (navigateur seulement, #294)
 * opts.replace : zones `[{ x, z, r }]` (m) où les bâtiments GÉNÉRÉS sont retirés pour laisser la place à des bâtiments importés
 *                (hors lieux désignés et camp ; et les PARCS dont l'emprise contient le centre de la zone) ; en jeu, passer par `game.city.replaceBuildings(...)` (voir plus bas)
 */
export function init(game, opts = {}) {
  dispose();
  // Carte réelle (Vercors, `terrain.real`) : la ville procédurale de Baie-Nova n'a rien à y faire (tours vitrées posées sur le village) ; les bâtiments viennent de
  // `terrain.real.batiments` (module vercors-batiments). `opts.force` ou `?carte=baie-nova` : comportement d'avant. Ajouté par claude en chef le 2026-12-21, à toi de lire, Fidel.
  if (game?.terrain?.real && !opts.force) return;
  const seed = opts.seed ?? DEFAULT_SEED;
  const blocks = opts.blocks ?? terrainBlocks(game, opts) ?? fallbackBlocks();
  // Kit de façades : `opts.kit` (false = désactivé ; { lod:'low'|'high' }) ; actif par défaut.
  const kit = opts.kit ?? true;
  const decorate = opts.decorate ?? (kit === false ? undefined : kitDecorator(typeof kit === "object" ? kit : {}));
  // Camp militaire d'Elsa (`terrain.base`) : bloc supplémentaire, hors `getBlocks()`.
  const tsrc = opts.terrain ?? game.terrain;
  const wantBase = opts.base ?? CAMP_ENABLED_BY_DEFAULT; // true / false ; `init(game, opts)` ne reçoit des options que depuis les tests et shoot.py
  const base = wantBase ? (tsrc?.base ?? tsrc?.terrain?.base ?? null) : null;
    // Motifs de façade de D5 (#308, #338), choisis AVANT un éventuel remplacement : retirer un bâtiment ne change pas le motif de ses voisins.
  const applyPatterns = opts.patterns === false ? undefined : (list) => {
    const picks = pickFacades(list, { seed, districtOf: (b) => (b.quarter === "downtown" ? "downtown" : "residential"), only: (b) => !b.poi && b.quarter !== "military" });
    list.forEach((b, i) => { if (picks[i]) b.facade = picks[i].pattern; });
  };
const { buildings, parks, pois, grounds, baseProps, replaced, replacedParks } = generateCity(blocks, seed, { decorate, base, replace: opts.replace, finalize: applyPatterns });
  const allBlocks = base ? [...blocks, makeBaseBlock(base)] : blocks;
  // Noms de rues : lignes du graphe de routes d'Elsa (sinon déduites des blocs), nommées de façon déterministe.
  let graph = opts.graph ?? null;
  if (!graph) { try { graph = (opts.terrain ?? game.terrain)?.getRoadGraph?.() ?? null; } catch { graph = null; } }
  const streets = nameStreets(deriveStreetLines(blocks, graph), seed);
  const props = [...generateProps(blocks, seed, parks, streets), ...baseProps];
  // Panneaux STOP (Gaia) : le trafic ne s'arrête pas aux STOP ; on ne dessine pas l'octogone aux carrefours à FEUX (le mât et les noms de rues restent).
  const lights = (graph?.nodes ?? []).filter((n) => n.signal);
  for (const p of props) if (p.type === "sign") p.stop = !lights.some((n) => Math.hypot(n.x - p.x, n.z - p.z) < 20);
  const trees = [...parks.flatMap((p) => p.trees), ...buildings.flatMap((b) => b.garden ?? [])]; // parcs + jardins des villas (Les Hauteurs)
  const colliders = buildColliders(buildings);
  // Lampadaires et bancs (Nils, #199) : colliders `type: "prop"` SANS `buildingId`, après ceux des bâtiments. Pas dans `getColliders()` tant que
  // personne ne les demande (`opts.propColliders: true` ou `api.attachPropColliders()`), car des tests de physique supposent que tout collider est un bâtiment.
  const propColliders = buildPropColliders(props, colliders.length);
  if (opts.propColliders === true) colliders.push(...propColliders);
  let index = buildIndex(colliders);

  let meshes = null;
  // Palmiers (#166) : marqués AVANT le maillage des arbres, dessinés à part ; sans `terrain.isWater` (tests), aucun.
  const palms = opts.palms === false ? [] : markPalms(parks, game.terrain?.isWater);
  if (opts.mesh !== false) {
    meshes = createCityMeshes(buildings, props, parks, grounds);
    if (game.render?.addToScene) {
      // `addToScene` applique la MÊME valeur d'ombre à tous les maillages du groupe : on la corrige ensuite. Seuls les murs et les
      // toits (l'architecture) projettent une ombre ; pelouses, enseignes, vitrines, panneaux de rues, props instanciés (lampadaires,
      // arbres, bancs…) non : gain par image sur la passe d'ombres, calculé sur mes maillages : −4 appels et ≈ −4 200 triangles (pelouses 500, enseignes 940, vitrines 570, noms de rues ≈ 2 200).
      game.render.addToScene(meshes.group, { castShadow: true, receiveShadow: true });
      meshes.group.traverse((o) => { if (o.isMesh && !SHADOW_CASTERS.test(o.name)) o.castShadow = false; });
    } else if (game.scene?.add) {
      game.scene.add(meshes.group);
    }
  }
  let palmMeshes = null;
  if (opts.mesh !== false && palms.length) {
    palmMeshes = buildPalms(palms);
    if (game.render?.addToScene) game.render.addToScene(palmMeshes.group, { castShadow: false, receiveShadow: false }); else if (game.scene?.add) game.scene.add(palmMeshes.group);
  }

  const unsub = [];
  let hoursNow = 12, overcastNow = 0;
  const relight = () => { meshes?.setNight(lightingFactor(hoursNow, overcastNow)); meshes?.setSprinklers(sprinklerLevel(hoursNow, overcastNow)); };
  if (meshes && game.on) {
    unsub.push(game.on("time:update", (d) => { if (d && typeof d.hours === "number") { hoursNow = d.hours; relight(); } }));
    // Ciel très couvert (pluie, orage) : lampadaires et fenêtres s'allument même de jour (`weather:update { overcast }`).
    unsub.push(game.on("weather:update", (d) => { if (d && typeof d.overcast === "number") { overcastNow = d.overcast; relight(); } }));
  }

  const pushRespawns = () => {
    const player = game.player;
    if (typeof player?.setRespawnPoints !== "function") return;
    for (const kind of ["hospital", "police"]) player.setRespawnPoints(kind, api.getRespawnPoints(kind));
  };
  let placement = null; // construit à la demande (quelques ms), pas à l'init
  const placementModel = () => (placement ??= createPlacementModel({ blocks: allBlocks, buildings, parks, props, trees, pois }));
  const shelters = shelterSpots(buildings), busSpots = []; // `busSpots` : abribus (kind 'bus_shelter'), remplis quand les arrêts de Gaia existent
  const scratch = []; // tampon interne de getBuildingAt / isInsideBuilding (pas d'allocation par appel)
  const api = {
    seed, blocks, buildings, parks, trees, props, colliders, pois, streets,
    group: meshes?.group ?? null,
    getBuildings: () => buildings,
    getProps: () => props,
    getParks: () => parks,
    /** Rues nommées : [{ id, along:'x'|'z', coord, type:'avenue'|'street', area:'city'|'village', name }] (along:'z' = x constant). */
    getStreets: () => streets,
    /**
     * Placement (concepteurs de zone) : peut-on poser un objet d'emprise `r` en (x, z) ?
     * `canPlace(x, z, { r, allow, clearance })` -> { ok, zone, reason?, with? } ; zones : lot, park, plaza, sidewalk, corner, road, camp, outside.
     */
    canPlace: (x, z, o) => placementModel().canPlace(x, z, o),
    zoneOf: (x, z) => placementModel().zoneOf(x, z),
    /** Emplacements libres le long des trottoirs : [{ id, x, y, z, heading, blockId }]. */
    getSidewalkSlots: (o) => placementModel().sidewalkSlots(o),
    /** Côté rue d'un objet en (x, z) : { nx, nz, side, ry (degrés, pour un asset dont la façade `avant` vaut '+z' par défaut), blockId }. */
    frontAt: (x, z, o) => placementModel().frontAt(x, z, o),
    /** Remplissage glouton : combien d'objets d'emprise `r` tiennent (par `quarter`, `allow`, `gap`) : [{ id, x, y, z, blockId }]. */
    packSlots: (o) => placementModel().packSlots(o),
    /**
     * Valide un fichier de placement `[{ asset, x, z, ry, echelle, note, remplace? }]` : { ok, violations, warnings, stats, replaces }.
     * `remplace: true` : l'entrée prend la place des bâtiments générés qu'elle touche (liste dans `replaces`, nombre dans `stats.replacedBuildings`).
     */
    validateLayout: (entries, o) => placementModel().validateLayout(entries, o),
    /** Zones `{ x, z, r, index }` des entrées `remplace: true` (rayon = emprise du catalogue × échelle) : à donner à `replaceBuildings`. */
    replacementAreas: (entries, o) => placementModel().replacementAreas(entries, o),
    /** Bâtiments générés retirés par `replace` : [{ id (ancien), blockId, kind, quarter, cx, cz, w, d }] (vide par défaut). */
    replaced,
    /** Parcs retirés par `replace` (un bâtiment importé prend leur place) : [{ id, blockId, cx, cz, w, d, trees, benches }]. */
    replacedParks,
    /**
     * Retire les bâtiments GÉNÉRÉS qui touchent des zones et reconstruit la ville (≈ 100 ms : à appeler UNE fois, avec toutes les zones,
     * pas une fois par entrée). `areas` : `[{ x, z, r }]`, ou des entrées de fichier de placement (celles qui ont `remplace: true`, avec
     * `o.footprints`). Absolu, pas cumulatif : la liste donnée remplace la précédente ; `[]` rétablit la ville d'origine. Jamais retirés :
     * hôpitaux, commissariats, boutiques, camp. Les identifiants de bâtiment sont renumérotés (0..n-1) ; `game.city` devient une NOUVELLE
     * API et `city:ready` est réémis : relire `game.city` après l'appel, ne pas garder l'ancienne référence.
     * @returns {{ removed: object[], buildings: number }}
     */
    replaceBuildings(areas, o = {}) {
      const list = (areas ?? []).some((a) => typeof a?.asset === "string") ? api.replacementAreas(areas, o) : (areas ?? []);
      const next = init(game, { ...opts, replace: list });
      return { removed: next.replaced, removedParks: next.replacedParks, buildings: next.buildings.length };
    },
    /** Quartiers : [{ id:'downtown'|'heights'|'modest'|'suburb'|'village', name, note, blocks }] (nord = -z). */
    getQuarters: () => Object.entries(QUARTERS).map(([id, q]) => ({ id, ...q, blocks: new Set(buildings.filter((x) => x.quarter === id).map((x) => x.blockId)).size })).filter((q) => q.blocks > 0),
    /** Quartier au point (x, z) : { id, name, blockId } (bloc contenant ou le plus proche à moins de 40 m), sinon null. */
    getQuarterAt: (x, z) => quarterAt(allBlocks, x, z),
    /** Camp militaire d'Elsa (`terrain.base`) ou null ; ses bâtiments ont `quarter:'military'`, ses dalles sont dans `grounds`. */
    base,
    grounds,
    /** Nom de la rue à moins de 12 m de (x, z), sinon null (utile pour minimap / GPS). */
    getStreetName: (x, z) => streetNameAt(streets, x, z),
    /** Lieux d'intérêt : [{ id, kind:'hospital'|'police', name, buildingId, x, y, z, heading }] (point sur le trottoir, face à la route). */
    getPOIs: (kind) => (kind ? pois.filter((p) => p.kind === kind) : pois),
    /** Format attendu par game.player.setRespawnPoints(kind, [...]). */
    getRespawnPoints: (kind) => pois.filter((p) => p.kind === kind).map(({ x, y, z, heading }) => ({ x, y, z, heading })),
    /** Arbres : { x, y, z, h, r } (tronc ~0,3 m de rayon, couronne de rayon r). */
    getTrees: () => trees,
    getColliders: () => colliders,
    /**
     * Colliders AABB des lampadaires (poteau de 0,2 m, 7 m de haut) et des bancs (boîte alignée sur les axes, 0,9 m de haut) :
     * `{ id, type:'prop', propId, minX..maxZ, minY, maxY }` SANS `buildingId`, `id` = indice dans `getColliders()` une fois attachés.
     * Absents de `getColliders()` par défaut ; `attachPropColliders()` les y ajoute EN PLACE (même tableau, longueur plus grande : l'index de
     * physique de Nils se reconstruit quand la longueur change) et reconstruit mon index. Idempotent. Retourne le nombre ajouté.
     */
    getPropColliders: () => propColliders,
    attachPropColliders() {
      if (colliders.length > propColliders[0]?.id) return 0;
      colliders.push(...propColliders); index = buildIndex(colliders);
      return propColliders.length;
    },
    /**
     * Colliders AABB dont la boîte touche le disque (x, z, r). `out` (facultatif) : tableau à réutiliser, vidé puis rempli et
     * rendu : aucune allocation par appel (à privilégier dans une boucle par image). Sans `out`, un nouveau tableau.
     */
    getCollidersNear: (x, z, r = 0, out) => index.near(x, z, r, out),
    /** Ajoute des boîtes `{ minX..maxZ, minY, maxY }` d'un secteur (#576) : `{ added, ids, remove() }`. */
    addColliders: (boxes) => pushColliders(game, colliders, boxes, () => { index = buildIndex(colliders); }),
    /** Bâtiment dont l'emprise contient (x, z), sinon null. */
    getBuildingAt(x, z) {
      const hits = index.near(x, z, 0, scratch);
      for (const c of hits) if (c.buildingId !== undefined) return buildings[c.buildingId]; // les colliders de lampadaires et de bancs n'ont pas de bâtiment
      return null;
    },
    /** Vrai si (x, z) est dans l'emprise d'un bâtiment (marge en m). */
    isInsideBuilding: (x, z, margin = 0) => index.near(x, z, margin, scratch).some((c) => c.buildingId !== undefined),
    /** 0 (jour) .. 1 (nuit) : allume fenêtres et lampadaires. Normalement piloté par time:update. */
    setNight: (n) => meshes?.setNight(n),
    /**
     * Abris contre la pluie (#97, Hugo) : auvents et porches des façades, [{ x, y, z, heading, w, d, kind:'awning'|'porch', buildingId, minX, maxX, minZ, maxZ, minY }].
     * (x, z) est le centre du dessous, `y` le sol ; `heading` regarde vers la rue (avant = (sin h, cos h)) ; `minY` : dessous de l'auvent.
     */
    getShelters: () => (busSpots.length ? [...shelters, ...busSpots] : shelters),
    /** Vrai si le point (x, z) est sous un auvent ou un porche (et, si `y` est donné, entre le sol et le dessous de l'auvent). */
    isSheltered(x, z, y) {
      for (const sh of busSpots.length ? [...shelters, ...busSpots] : shelters) if (x >= sh.minX && x <= sh.maxX && z >= sh.minZ && z <= sh.maxZ && (y === undefined || (y <= sh.minY + 0.05 && y >= sh.y - 0.5))) return true;
      return false;
    },
    /** Abribus posés (#166) : { placements: [{ id, x, y, z, ry, variant, stop }], skipped: [{ stop, reason }], stats } ; vide tant que les arrêts de Gaia n'existent pas. */
    getBusShelters: () => ({ placements: state?.shelterPlan?.placements ?? [], skipped: state?.shelterPlan?.skipped ?? [], stats: state?.shelters?.stats ?? null }),
    /** Mobilier de rue importé posé (#297) : { placements: [{ asset, x, y, z, ry, slot }], stats } ; vide tant que les modèles ne sont pas chargés. */
    getDecor: () => ({ placements: state?.decorPlan ?? [], stats: state?.decor?.stats ?? null }),
    /** Poteaux de feux posés (vide tant que le trafic n'a pas de réseau) : [{ nodeId, axis, x, y, z, heading, state }]. */
    getSignalPoles: () => state?.signals?.poles ?? [],
    dispose,
  };

  // Feux tricolores : le réseau de Gaia n'existe qu'après `terrain:ready` ; on réessaie jusqu'à le trouver.
  const trySignals = () => {
    const st = state;
    // Par défaut les feux sont dessinés par le rendu de Boris (render/world.js) : pas de doublon.
    // `opts.signals` : true = poteaux de la ville, false = jamais.
    const want = opts.signals;
    const enabled = want === true || (want !== false && !game.render?.world?.signals);
    if (!st || st.signals || !enabled || opts.mesh === false || typeof game.traffic?.getSignalHeads !== "function") return !!st?.signals;
    const heads = game.traffic.getSignalHeads(0, 0, 1e6);
    if (!heads.length) return false;
    st.signals = createSignalMeshes(heads);
    if (game.render?.addToScene) game.render.addToScene(st.signals.group, { castShadow: false, receiveShadow: false });
    else if (game.scene?.add) game.scene.add(st.signals.group);
    return true;
  };
  if (game.on) {
    unsub.push(game.on("traffic:signal-change", (d) => { if (d && state?.signals) state.signals.setState(d.nodeId, d.axis, d.state); else trySignals(); }));
    unsub.push(game.on("terrain:ready", () => trySignals()));
  }

  // Mobilier de rue importé (#297) : une fois les modèles de Zinedine chargés, posé sur les trottoirs, instancié par matériau.
  const tryDecor = async () => {
    const st = state, assets = game.zinedine?.assets;
    if (!st || st.decor || st.decorPending || opts.decor === false || opts.mesh === false || typeof assets?.catalogue !== "function") return;
    st.decorPending = true;
    try {
      const have = new Set(assets.catalogue("decor").map((e) => e.id));
      const stops = opts.busShelters === false ? null : game.traffic?.getStops?.(); // les abribus sont déterministes : on les évite même s'ils ne sont pas encore posés
      const plan = avoidShelters(planStreetDecor(api).filter((p) => have.has(p.asset)), stops?.length ? planBusShelters(api, stops).placements : []);
      await Promise.all([...new Set(plan.map((p) => p.asset))].map((id) => assets.ensure("decor", id)));
      if (state !== st) return; // la ville a été reconstruite entre-temps
      const built = buildStreetDecor(plan, assets);
      if (!built.stats.instances) { built.dispose(); return; }
      if (game.render?.addToScene) game.render.addToScene(built.group, { castShadow: false, receiveShadow: false });
      else if (game.scene?.add) game.scene.add(built.group);
      st.decor = built; st.decorPlan = plan.filter((p) => !built.stats.ignores.includes(p.asset));
    } catch { /* le mobilier est facultatif : la ville reste intacte */ } finally { st.decorPending = false; }
  };
  // Bâtiments importés qui prennent la place de maisons ou de parcs générés (#294) : la ville lit elle-même le fichier de placement d'Aristide
  // (entrées `remplace: true`) et se reconstruit UNE fois. Navigateur seulement ; pas de boucle : la reconstruction reçoit `replace` et ne relit pas.
  const loadLayoutReplace = async () => {
    const st = state;
    if (!st || opts.replace !== undefined || opts.layout === false || opts.mesh === false || typeof fetch !== "function" || typeof location === "undefined") return;
    try {
      const get = (rel) => fetch(new URL(rel, import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const [lay, cat] = await Promise.all([get("../zones/ville/layout.json"), get("../../../assets/batiments/catalogue.json")]);
      const entries = (Array.isArray(lay) ? lay : lay?.placements ?? lay?.entrees ?? []).filter((e) => e?.remplace);
      if (!entries.length || state !== st) return;
      const footprints = {};
      for (const a of Array.isArray(cat) ? cat : cat?.assets ?? []) if (a?.taille_m) footprints[a.id] = Math.max(Number(a.taille_m.l) || 0, Number(a.taille_m.p) || 0) / 2;
      api.replaceBuildings(entries, { footprints });
    } catch { /* fichier absent ou illisible : la ville reste telle quelle */ }
  };
  Promise.resolve().then(loadLayoutReplace); // après l'affectation de `state` (sinon `state` vaut encore null ici)
  // Abribus (#166) : posés dès que le trafic de Gaia a ses arrêts (réseau construit à la demande : on interroge une fois par demi-seconde).
  const tryShelters = () => {
    const st = state, stops = game.traffic?.getStops?.();
    if (!st || st.shelters || opts.busShelters === false || opts.mesh === false || !stops?.length) return;
    st.sheltersDone = true;
    try {
      const plan = planBusShelters(api, stops);
      st.shelterPlan = plan;
      if (!plan.placements.length) return;
      const built = buildBusShelters(plan.placements);
      if (game.render?.addToScene) game.render.addToScene(built.group, { castShadow: false, receiveShadow: false }); else if (game.scene?.add) game.scene.add(built.group);
      st.shelters = built;
      for (const p of plan.placements) {
        const c = Math.abs(Math.cos(p.ry)), n = Math.abs(Math.sin(p.ry)), hx = (SHELTER_W / 2) * c + (SHELTER_D / 2) * n, hz = (SHELTER_W / 2) * n + (SHELTER_D / 2) * c;
        busSpots.push({ x: p.x, y: p.y, z: p.z, heading: p.ry, w: SHELTER_W, d: SHELTER_D, kind: "bus_shelter", buildingId: null, minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz, minY: p.y + SHELTER_H - 0.1 });
      }
    } catch { /* facultatif */ }
  };
  if (game.on) unsub.push(game.on("zinedine:ready", () => tryDecor()));
  game.zinedine?.ready?.then?.(() => tryDecor());

  pushRespawns(); // si le joueur est déjà là ; sinon dès qu'il est prêt
  if (game.on) unsub.push(game.on("core:module-ready", (d) => { if (d?.name === "player") pushRespawns(); else if (d?.name === "traffic") trySignals(); }));
  state = { api, palmMeshes, meshes, unsub, game, signals: null, timer: 0, trySignals, trySheltersFn: tryShelters, shelters: null, shelterPlan: null, sheltersDone: false, decor: null, decorPlan: null, decorPending: false };
  trySignals();
  game.city = api;
  game.emit?.("city:ready", { buildings: buildings.length, colliders: colliders.length, city: api });
  return api;
}

/** Appelé à chaque image : resynchronise les feux proches de la caméra (le trafic n'émet que sous 300 m du joueur). */
export function update(dt) {
  if (!state) return;
  state.meshes?.tick(dt);
  state.timer += dt;
  if (state.timer < 0.5) return;
  state.timer = 0;
  if (!state.shelters && !state.sheltersDone) state.trySheltersFn?.();
  const cam0 = state.game.camera?.position;
  if (cam0 && state.shelters) state.shelters.update(cam0);
  if (cam0 && state.palmMeshes) state.palmMeshes.update(cam0);
  if (cam0 && state.decor) state.decor.update(cam0);
  if (!state.signals) { state.trySignals(); return; }
  const cam = state.game.camera?.position;
  if (cam && typeof state.game.traffic?.getSignalHeads === "function") state.signals.sync(state.game.traffic.getSignalHeads(cam.x, cam.z, 250));
}

export function dispose() {
  if (!state) return;
  for (const u of state.unsub) u?.();
  state.meshes?.dispose();
  state.signals?.dispose();
  state.decor?.dispose();
  state.shelters?.dispose();
  state.palmMeshes?.dispose();
  if (state.game.city === state.api) state.game.city = null;
  state = null;
}

// Raccourcis (renvoient du vide tant que init() n'a pas été appelé).
export const getBuildings = () => state?.api.buildings ?? [];
export const getProps = () => state?.api.props ?? [];
export const getSignalPoles = () => state?.api.getSignalPoles() ?? [];
export const getParks = () => state?.api.parks ?? [];
export const getStreets = () => state?.api.streets ?? [];
export const getQuarters = () => state?.api.getQuarters() ?? [];
export const getQuarterAt = (x, z) => state?.api.getQuarterAt(x, z) ?? null;
export const getStreetName = (x, z) => state?.api.getStreetName(x, z) ?? null;
export const getPOIs = (kind) => state?.api.getPOIs(kind) ?? [];
export const getRespawnPoints = (kind) => state?.api.getRespawnPoints(kind) ?? [];
export const getTrees = () => state?.api.trees ?? [];
export const getColliders = () => state?.api.colliders ?? [];
export const getCollidersNear = (x, z, r = 0, out) => state?.api.getCollidersNear(x, z, r, out) ?? (out ? (out.length = 0, out) : []);
export const getBuildingAt = (x, z) => state?.api.getBuildingAt(x, z) ?? null;
export const isInsideBuilding = (x, z, margin = 0) => state?.api.isInsideBuilding(x, z, margin) ?? false;

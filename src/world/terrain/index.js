// Module Terrain et carte (Elsa). Point d'entrée : init(game), update(dt).
// API complète documentée dans claude/elsa.md (section « Infos pour les autres »).
//
// Les fonctions de requête (getHeightAt, getZoneAt, getRoadGraph...) sont disponibles
// dès l'import, sans attendre init() : le terrain pur est créé tout de suite (quelques ms).
// init(game) ajoute le groupe de maillage à la scène (si le rendu de Boris est présent) ;
// le maillage se construit ensuite par petites tranches dans update(), les chunks proches
// du joueur d'abord. Événements : `terrain:progress` { progress } puis `terrain:ready`.

import { createTerrain } from "./core.js";
import { createVercorsTerrain, loadVercorsData } from "./vercors.js";
import { createTerrainBuilder } from "./mesh.js";
import { renderMapImage as renderMap } from "./minimap.js";

export { MAP, ZONES, ROAD_TYPES } from "./map.js";

// Carte : le relief réel du Vercors (défaut DANS LE NAVIGATEUR depuis le 2026-12-21, décision du propriétaire : « le paysage ne ressemble toujours pas au Vercors »,
// Issue #331, voir vercors.js) ou la carte procédurale « Baie-Nova » avec `?carte=baie-nova`. Sous Node (tests, outils : pas de `location`) : Baie-Nova, inchangé.
// Écrit par claude en chef, à toi de lire, Elsa (changement d'une ligne, ancien défaut : Baie-Nova).
const carteParam = typeof location !== "undefined" ? new URLSearchParams(location.search).get("carte") : null;
const carteVercors = typeof location !== "undefined" && carteParam !== "baie-nova" && carteParam !== "baienova";
export const terrain = carteVercors ? createVercorsTerrain(await loadVercorsData()) : createTerrain();
terrain.ready = false;     // vrai quand le maillage est entièrement construit
terrain.progress = 0;      // 0..1
terrain.mesh = null;       // le constructeur (group, ground, roads, water...) après init

export const getHeightAt = terrain.getHeightAt;
export const getNormalAt = terrain.getNormalAt;
export const getZoneAt = terrain.getZoneAt;
export const getZoneInfo = terrain.getZoneInfo;
export const isWater = terrain.isWater;
export const isInsideMap = terrain.isInsideMap;
export const getSpawnPoints = terrain.getSpawnPoints;
export const getRoadGraph = terrain.getRoadGraph;
export const getBlocks = terrain.getBlocks;
export const getCrosswalks = terrain.getCrosswalks;
export const isSidewalk = terrain.isSidewalk;
export const isRestricted = terrain.isRestricted;
/** Image RGBA de minimap : voir minimap.js. `renderMapImage({ size, roads, region })`. */
export const renderMapImage = (opts) => renderMap(terrain, opts);
terrain.renderMapImage = renderMapImage; // aussi accessible via game.terrain.renderMapImage(opts)

let builder = null;
let game = null;
let budgetMs = 4;
let maxBudgetMs = 8;
const unsub = [];

/** Branche la hauteur du sol sur les modules qui en ont besoin (aujourd'hui : véhicules de Dante). */
function wire(g) {
  g.vehicles?.setGroundProvider?.(getHeightAt);
}

function emit(name, data) {
  if (game && typeof game.emit === "function") game.emit(name, data);
}

function finishIfDone() {
  terrain.progress = builder ? builder.progress : 1;
  if (!terrain.ready && (!builder || builder.done)) {
    terrain.ready = true;
    emit("terrain:ready", { size: terrain.map.size, bounds: terrain.bounds, terrain });
  }
}

/**
 * @param {object} g  objet `game` d'Ada.
 * @param {object} [opts]
 * @param {boolean} [opts.water]        false = pas de plan d'eau (si quelqu'un d'autre le gère).
 * @param {boolean} [opts.mesh]         false = pas de maillage (tests, serveur) ; terrain.ready passe à vrai tout de suite.
 * @param {boolean} [opts.progressive]  false = tout construire dans init (≈ 0,6 s bloquantes). Défaut : true.
 * @param {number}  [opts.budgetMs]     temps de construction par image (défaut 4 ms) quand `game.budget` (Ada) est absent.
 * @param {number}  [opts.maxBudgetMs]  plafond par image avec `game.budget.msLeft()` (défaut 8 ms).
 * @param {{x:number,z:number}} [opts.focus]  point autour duquel construire en premier (défaut : point d'apparition du joueur).
 */
export function init(g, opts = {}) {
  game = g || {};
  game.terrain = terrain;
  budgetMs = opts.budgetMs ?? 4;
  maxBudgetMs = opts.maxBudgetMs ?? 8;
  terrain.ready = false;

  if (opts.mesh !== false) {
    builder = createTerrainBuilder(terrain, { water: opts.water, focus: opts.focus });
    terrain.mesh = builder;
    const scene = game.render?.scene ?? game.scene;
    if (scene && typeof scene.add === "function") scene.add(builder.group);
    if (opts.progressive === false) builder.finish();
  }
  builder?.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });

  // Câblage automatique, quel que soit l'ordre d'enregistrement : maintenant, puis à chaque module prêt.
  wire(game);
  if (typeof game.on === "function") {
    const add = (name, fn) => { const off = game.on(name, fn); if (typeof off === "function") unsub.push(off); };
    add("core:module-ready", () => wire(game));
    // Le joueur apparaît quelque part : on construit d'abord autour de lui.
    add("player:spawn", (d) => { const p = d?.player?.position ?? d?.position; if (p) setFocus(p.x, p.z); });
  }
  finishIfDone();
  return terrain;
}

/** Construit en priorité autour de (x, z). Sans effet une fois tout construit. */
export function setFocus(x, z) {
  if (builder && !builder.done) builder.setFocus(x, z);
}

/** À appeler à chaque image par le noyau : poursuit la construction du maillage dans le budget. */
export function update() {
  builder?.waterLook?.tick((typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000); // l'eau bouge même une fois tout construit
  if (!builder || builder.done) { finishIfDone(); return; } // finishIfDone() d'abord : un constructeur terminé par un tiers doit quand même émettre terrain:ready (Tom)
  // Avec le budget de frame d'Ada : on prend ce qui reste (moins 2 ms de marge), borné ; au moins une tâche par image.
  const left = game?.budget?.msLeft?.();
  const ms = typeof left === "number" ? Math.min(maxBudgetMs, Math.max(0, left - 2)) : budgetMs;
  builder.step(ms);
  // Les meshes ajoutés depuis la dernière image reçoivent les ombres.
  for (const m of builder.ground.children) if (!m.receiveShadow) { m.castShadow = false; m.receiveShadow = true; }
  for (const m of builder.roads.children) if (!m.receiveShadow) { m.castShadow = false; m.receiveShadow = true; }
  for (const m of builder.bridges.children) if (!m.receiveShadow) { m.castShadow = true; m.receiveShadow = true; }
  for (const m of builder.base.children) if (!m.receiveShadow) { m.castShadow = true; m.receiveShadow = true; }
  for (const m of builder.buildings.children) if (!m.receiveShadow) { m.castShadow = true; m.receiveShadow = true; }
  emit("terrain:progress", { progress: builder.progress });
  finishIfDone();
}

/** Retire le maillage de la scène et libère la mémoire GPU. */
export function dispose() {
  while (unsub.length) unsub.pop()();
  if (!builder) return;
  builder.group.parent?.remove(builder.group);
  builder.dispose();
  builder = null;
  terrain.mesh = null;
  terrain.ready = false;
  terrain.progress = 0;
}

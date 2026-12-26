// Module « vercors-eau » (Soren ; suite des Issues #331 et #334) : ponts et eau de la carte du Vercors (`terrain.real`). Ne fait rien ailleurs.
//  1. donne la hauteur des tabliers à `terrain.getHeightAt` par `terrain.addDeckProvider` (extension d'Elsa) ;
//  2. donne le niveau des plans d'eau à `terrain.isWater` / `getWaterLevelAt` par `terrain.addWaterProvider` ;
//  3. ajoute à la scène les ponts, les lits, l'eau (mesh.js) ;
//  4. complète `river` et `waterY` des arêtes de pont du graphe routier (posées par `vercors-roads.js`).
// Les ponts ne sont PAS poussés dans `terrain.bridges` : `mesh.js` les redessinerait aux formes de Baie-Nova. Ils sont dans `game.vercorsEau.bridges`.
// Les ruisseaux sont visuels : quelques dizaines de centimètres, sans effet sur la nage. Données : IGN, BD TOPO, Licence Ouverte 2.0 (« Source : IGN »).

import { createBridges } from "./ponts.js";
import { createPonds } from "./plans.js";
import { buildEauMeshes } from "./mesh.js";
import { buildParapets } from "./parapets.js";

/** Lit `data/<nom>.eau.json` (Node : fichier ; navigateur : fetch relatif à ce module). `null` si le fichier manque (ponts sans eau). */
export async function loadEau(nom = "villard-5m") {
  const u = new URL(`./data/${nom}.eau.json`, import.meta.url);
  try {
    if (typeof window === "undefined" && typeof process !== "undefined") { const fs = await import("node:fs/promises"), url = await import("node:url"); return JSON.parse(await fs.readFile(url.fileURLToPath(u), "utf8")); }
    const r = await fetch(u);
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

let game = null, group = null, removers = [];

export async function init(g) {
  game = g;
  const t = g?.terrain;
  if (!t?.real?.routes) return; // Baie-Nova : rien
  if (!t.addDeckProvider) { console.warn("[vercors-eau] terrain.addDeckProvider absent : fusionner claude/elsa (extensions pour les ponts) avant ce module"); return; }
  const deck = createBridges(t.real.routes, [], t.bare.getHeightAt);
  removers.push(t.addDeckProvider(deck.deckAt)); // tout de suite : les autres modules lisent la hauteur dès leur initialisation

  const eau = await loadEau();
  if (game !== g) return; // démonté pendant le chargement
  const B = createBridges(t.real.routes, eau?.cours ?? [], t.bare.getHeightAt);
  B.markGraph(t.getRoadGraph());
  const ponds = createPonds(eau?.plans ?? [], t.bare.getHeightAt);
  removers.push(t.addWaterProvider(ponds.levelAt));
  group = buildEauMeshes(t.bare, eau, B.bridges, B.nearBridge);
  g.render?.addToScene?.(group, { castShadow: false, receiveShadow: true });
  g.vercorsEau = { bridges: B.bridges, parapets: buildParapets(B.bridges, t.real.routes, deck.deckAt), ponds: ponds.list, getGroup: () => group, source: "Source : IGN (BD TOPO)" };
}

export function update() {}

export function dispose() {
  for (const r of removers) r?.();
  if (group) { game?.render?.removeFromScene?.(group); group.userData.dispose?.(); }
  if (game?.vercorsEau) delete game.vercorsEau;
  game = null; group = null; removers = [];
}

export default { init, update, dispose };

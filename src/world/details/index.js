// Er : affiche les calques réels de assets/vercors-reference/ (arbres, haies…) sur la carte du Vercors.
// Sans carte du Vercors, sans calque ou sans modèle : le module ne fait rien et le signale en console.
import * as THREE from "../../render/three.js";
import { GLTFLoader } from "../../import/vendor/GLTFLoader.js";
import { ranger, troncsPres, sansDoublons, mobilierOSM, horsEmprises } from "./tuiles.js";
import { creerMoteur } from "./moteur.js";
import { construireLignes } from "./lignes.js";

// Calques sous assets/vercors-reference/. Un fichier absent est ignoré (message en console).
export const CALQUES = {
  reels: ["ed/arbres.json"],                        // arbres détectés au LiDAR (Ed) : prioritaires
  simules: ["em/vegetation.json"],                  // végétation BD TOPO (Em), dédoublonnée avec les précédents
  lignes: ["el/cloture.json", "el/muret.json"],     // tracés dessinés par lignes.js
  osm: ["el/banc.json", "el/mobilier.json"],        // lampadaires non affichés : à coordonner avec Loïc ; panneaux : nature absente des données
};
// Parkings de `vercors-infra` (Po) : la végétation simulée en est écartée (#707).
const PARKINGS = new URL("../zones/vercors-infra/parkings.json", import.meta.url).href;
const RACINE = new URL("../../../assets/", import.meta.url).href;

let jeu = null, moteur = null, lignes = null;

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} : ${url}`);
  return r.json();
}

// Première géométrie d'un GLB, transformation du nœud appliquée.
async function geometrie(loader, url) {
  const gltf = await loader.loadAsync(url);
  let geo = null;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.isMesh && !geo) geo = o.geometry.clone().applyMatrix4(o.matrixWorld); });
  if (!geo) throw new Error(`aucun maillage dans ${url}`);
  return geo;
}

async function chargerModeles() {
  const base = `${RACINE}vercors/en/`;
  const catalogue = await json(`${base}catalogue.json`);
  const loader = new GLTFLoader(), modeles = {}, geometries = {};
  await Promise.all(catalogue.map(async (e) => {
    try {
      const niveaux = [...e.niveaux].sort((a, b) => a.lod - b.lod);
      geometries[e.id] = await Promise.all(niveaux.map((n) => geometrie(loader, base + n.fichier)));
      modeles[e.id] = { hauteur: niveaux[0].hauteur };
    } catch (err) { console.warn(`[details] modèle ${e.id} écarté :`, err.message ?? err); }
  }));
  // Mobilier de Eo : un seul niveau, affiché jusqu'au deuxième seuil.
  const eo = `${RACINE}vercors/eo/`;
  await Promise.all((await json(`${eo}catalogue.json`).catch(() => [])).map(async (e) => {
    try {
      const n = e.niveaux?.[0];
      const g = await geometrie(loader, eo + (n?.fichier ?? e.fichier));
      geometries[e.id] = [g, g, null];
      modeles[e.id] = { hauteur: n?.hauteur ?? e.taille_m.h, sansTronc: e.id !== "poteau_bois" };
    } catch (err) { console.warn(`[details] modèle ${e.id} écarté :`, err.message ?? err); }
  }));
  return { modeles, geometries };
}

export function init(game) {
  jeu = game;
  const terrain = game.terrain;
  if (!terrain?.real || !game.render?.addToScene) return;   // `terrain.real` n'existe que sur ?carte=vercors
  (async () => {
    const lire = async (liste) => (await Promise.all(liste.map((c) => json(`${RACINE}vercors-reference/${c}`)
      .then((d) => (Array.isArray(d) ? d : d.objets ?? []))
      .catch((e) => { console.warn("[details] calque absent :", e.message); return []; })))).flat();
    const [{ modeles, geometries }, reels, simules, osm, correspondance, traces, parkings] = await Promise.all([chargerModeles(), lire(CALQUES.reels), lire(CALQUES.simules), lire(CALQUES.osm),
      json(`${RACINE}vercors/eo/correspondance.json`).catch(() => ({})), lire(CALQUES.lignes),
      json(PARKINGS).then((d) => d.emprises ?? []).catch(() => [])]);
    const gardes = horsEmprises(sansDoublons(reels, simules), parkings);
    const objets = reels.concat(gardes, mobilierOSM(osm, correspondance).objets);
    if (jeu !== game || !objets.length) return;
    const refuse = terrain.checkPlacement ? (x, z) => terrain.checkPlacement(x, z, 0.3) !== null : undefined;
    const { tuiles, stats } = ranger(objets, modeles, refuse);
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    moteur = creerMoteur({ tuiles, geometries, material, hauteur: (x, z) => terrain.getHeightAt(x, z) });
    game.render.addToScene(moteur.group, { castShadow: false, receiveShadow: false });
    const surRoute = terrain.checkPlacement ? (x, z) => terrain.checkPlacement(x, z, 0.3) === "route" : undefined;
    lignes = construireLignes(traces, (x, z) => terrain.getHeightAt(x, z), surRoute);
    game.render.addToScene(lignes, { castShadow: false, receiveShadow: false });
    game.details = { stats: moteur.stats, donnees: stats, tronconsCoupes: lignes.userData.coupes, troncsPres: (x, z, r) => troncsPres(tuiles, modeles, x, z, r) };
  })().catch((e) => console.warn("[details] rien n'est affiché :", e.message ?? e));
}

export function update() {
  const camera = jeu?.render?.camera;
  if (moteur && camera) moteur.update(camera.position);
}

export function dispose() {
  moteur?.dispose();
  lignes?.parent?.remove(lignes);
  lignes?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  if (jeu) delete jeu.details;
  moteur = lignes = jeu = null;
}

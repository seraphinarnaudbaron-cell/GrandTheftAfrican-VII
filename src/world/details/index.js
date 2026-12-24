// Er : affiche les calques réels de assets/vercors-reference/ (arbres, haies…) sur la carte du Vercors.
// Sans carte du Vercors, sans calque ou sans modèle : le module ne fait rien et le signale en console.
import * as THREE from "../../render/three.js";
import { GLTFLoader } from "../../import/vendor/GLTFLoader.js";
import { ranger, troncsPres } from "./tuiles.js";
import { creerMoteur } from "./moteur.js";

export const CALQUES = ["em/vegetation.json"];   // ajouter ici ceux de Ed et El quand ils seront livrés
const RACINE = new URL("../../../assets/", import.meta.url).href;

let jeu = null, moteur = null;

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} : ${url}`);
  return r.json();
}

async function chargerModeles() {
  const base = `${RACINE}vercors/en/`;
  const catalogue = await json(`${base}catalogue.json`);
  const loader = new GLTFLoader(), modeles = {}, geometries = {};
  await Promise.all(catalogue.map(async (e) => {
    try {
      const niveaux = [...e.niveaux].sort((a, b) => a.lod - b.lod);
      geometries[e.id] = await Promise.all(niveaux.map(async (n) => {
        const gltf = await loader.loadAsync(base + n.fichier);
        let geo = null;
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((o) => { if (o.isMesh && !geo) geo = o.geometry.clone().applyMatrix4(o.matrixWorld); });
        if (!geo) throw new Error(`aucun maillage dans ${n.fichier}`);
        return geo;
      }));
      modeles[e.id] = { hauteur: niveaux[0].hauteur };
    } catch (err) { console.warn(`[details] modèle ${e.id} écarté :`, err.message ?? err); }
  }));
  return { modeles, geometries };
}

export function init(game) {
  jeu = game;
  const terrain = game.terrain;
  if (!terrain?.real || !game.render?.addToScene) return;   // `terrain.real` n'existe que sur ?carte=vercors
  (async () => {
    const [{ modeles, geometries }, calques] = await Promise.all([
      chargerModeles(),
      Promise.all(CALQUES.map((c) => json(`${RACINE}vercors-reference/${c}`).catch((e) => { console.warn("[details] calque absent :", e.message); return []; }))),
    ]);
    const objets = calques.flat();
    if (jeu !== game || !objets.length) return;
    const refuse = terrain.checkPlacement ? (x, z) => terrain.checkPlacement(x, z, 0.3) !== null : undefined;
    const { tuiles, stats } = ranger(objets, modeles, refuse);
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    moteur = creerMoteur({ tuiles, geometries, material, hauteur: (x, z) => terrain.getHeightAt(x, z) });
    game.render.addToScene(moteur.group, { castShadow: false, receiveShadow: false });
    game.details = { stats: moteur.stats, donnees: stats, troncsPres: (x, z, r) => troncsPres(tuiles, modeles, x, z, r) };
  })().catch((e) => console.warn("[details] rien n'est affiché :", e.message ?? e));
}

export function update() {
  const camera = jeu?.render?.camera;
  if (moteur && camera) moteur.update(camera.position);
}

export function dispose() {
  moteur?.dispose();
  if (jeu) delete jeu.details;
  moteur = jeu = null;
}

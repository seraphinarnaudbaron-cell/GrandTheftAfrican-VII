// Module « hameau-b2 » (Noé) : pose le hameau du secteur B2 décrit par hameau.json. Carte du Vercors seulement ;
// sur une autre carte, ou si le fichier manque, rien ne se pose et le jeu continue. Un seul maillage : un appel de dessin.
// Collisions : collisions.js (seulement si aucune ville n'existe). NON FAIT : masquage par distance au-delà du tri de la caméra.
import * as THREE from "../../../../render/three.js";
import { construire } from "./modeles.js";
import { boites, facade } from "./collisions.js";

let game = null, mesh = null, ville = null, chargement = Promise.resolve(), stats = { poses: 0, ecartes: 0, parModele: {}, triangles: 0, erreurs: [] };

export function init(g, opts = {}) {
  game = g; mesh = null; stats = { poses: 0, ecartes: 0, parModele: {}, triangles: 0, erreurs: [] };
  g.hameauB2 = { whenReady: () => chargement, getStats: () => stats, getMesh: () => mesh };
  chargement = (async () => {
    const terrain = g.terrain;
    if (!terrain?.real || typeof terrain.getHeightAt !== "function") return;   // pas la carte du Vercors
    const url = new URL("./hameau.json", import.meta.url).href;
    const texte = opts.readFile ? await opts.readFile(url) : await (await fetch(url)).text();
    const r = construire(JSON.parse(texte).objets, terrain.getHeightAt);
    stats = { ...stats, ...r.stats };
    // Sur le Vercors, la ville de Fidel ne se construit pas : sans game.city, rien ne bloque. On ne remplace jamais une ville existante.
    if (!g.city && r.stats.poses) { const liste = boites(JSON.parse(texte).objets, terrain.getHeightAt); ville = facade(liste); g.city = ville; stats.colliders = liste.length; }
    if (!r.stats.triangles || !g.render?.addToScene) return;
    mesh = new THREE.Mesh(r.geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mesh.name = "hameau-b2";
    g.render.addToScene(mesh, { castShadow: true, receiveShadow: false });   // ombres reçues coupées : elles striaient les toits
  })().catch((e) => { stats.erreurs.push(String(e.message ?? e)); console.warn("[hameau-b2] rien posé :", e.message ?? e); });
}

export function update() {}

export function dispose() {
  if (mesh) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null; }
  if (game) { if (ville && game.city === ville) delete game.city; delete game.hameauB2; }
  ville = null;
}

// Module « commerces-c2 » (Va) : pose les 6 rez-de-chaussée commerçants (assets/batiments/va/) aux places décrites par objets.json.
// Carte du Vercors seulement ; si le terrain n'est pas réel ou si un fichier manque, rien ne se pose et le jeu continue.
// La nuit (courbe `nightFactor`, heure de game.environment), l'intérieur et les enseignes s'éclairent.
// NON FAIT : collisions (les façades n'avancent que de 1 m devant des murs existants), tri par distance.
import * as THREE from "../../../../render/three.js";
import { GLTFLoader } from "../../../../import/vendor/GLTFLoader.js";
import { nightFactor } from "../../../../art/buildings/vercors-facade.js";

// Émission jour -> nuit des matériaux « fond » (intérieur) et « enseigne ».
const EMISSION = { fond: [[0.05, 0.035, 0.018], [1, 0.62, 0.28]], enseigne: [[0.04, 0.04, 0.04], [0.55, 0.55, 0.55]] };

// Fusion : un maillage pour les parties unies (couleurs par sommet), un pour les vitres, un pour l'intérieur, un par enseigne (texture).
function fusionner(racine) {
  const seaux = new Map(), lot = new THREE.Group();
  racine.updateMatrixWorld(true);
  racine.traverse((o) => {
    if (!o.isMesh) return;
    const nom = o.material.name, uni = nom === "mur" || nom === "bois" || nom === "article";
    const cle = uni ? "uni" : nom === "enseigne" ? o.uuid : nom;
    if (!seaux.has(cle)) seaux.set(cle, { materiau: uni ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }) : o.material, uni, P: [], N: [], U: [], C: [], I: [] });
    const b = seaux.get(cle), g = o.geometry.clone().applyMatrix4(o.matrixWorld), base = b.P.length / 3;
    b.P.push(...g.attributes.position.array); b.N.push(...g.attributes.normal.array); b.U.push(...g.attributes.uv.array);
    if (uni) { const c = o.material.color; for (let i = 0; i < g.attributes.position.count; i++) b.C.push(c.r, c.g, c.b); }
    for (const i of g.index.array) b.I.push(base + i);
    g.dispose(); o.geometry.dispose(); if (uni) o.material.dispose();
  });
  for (const b of seaux.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(b.P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(b.N, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(b.U, 2)); if (b.uni) g.setAttribute("color", new THREE.Float32BufferAttribute(b.C, 3));
    g.setIndex(b.I); lot.add(new THREE.Mesh(g, b.materiau));
  }
  lot.name = racine.name; return lot;
}

let game = null, groupe = null, chargement = Promise.resolve(), stats = { poses: 0, erreurs: [] };

export function init(g) {
  game = g; groupe = null; stats = { poses: 0, erreurs: [] };
  g.commercesC2 = { whenReady: () => chargement, getStats: () => stats, getGroup: () => groupe };
  chargement = (async () => {
    const terrain = g.terrain;
    if (!terrain?.real || typeof terrain.getHeightAt !== "function" || !g.render?.addToScene || typeof document === "undefined") return;
    const objets = await (await fetch(new URL("./objets.json", import.meta.url))).json();
    const loader = new GLTFLoader();
    const lot = new THREE.Group(); lot.name = "commerces-c2";
    for (const o of objets) {
      const gltf = await loader.loadAsync(new URL(`../../../../../assets/batiments/va/${o.modele}.glb`, import.meta.url).href);
      gltf.scene.position.set(o.x, terrain.getHeightAt(o.x, o.z), o.z);
      gltf.scene.rotation.y = o.rot;
      lot.add(gltf.scene); stats.poses++;
    }
    if (game !== g) return;
    groupe = fusionner(lot); g.render.addToScene(groupe, { castShadow: false, receiveShadow: false });
  })().catch((e) => { stats.erreurs.push(String(e.message ?? e)); console.warn("[commerces-c2] rien posé :", e.message ?? e); });
}

export function update() {
  if (!groupe) return;
  const k = nightFactor(game.environment?.hour ?? 12);
  if (k === stats.nuit) return;
  stats.nuit = k;
  for (const m of groupe.children) {
    const e = EMISSION[m.material.name];
    if (e) m.material.emissive.setRGB(...e[0].map((jour, i) => jour + (e[1][i] - jour) * k));
  }
}

export function dispose() {
  if (groupe) { groupe.removeFromParent(); groupe.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); groupe = null; }
  if (game) delete game.commercesC2;
  game = null;
}

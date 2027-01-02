// Ty : secteur D2 du Vercors. Mobilier de rue (objets.json, modèles d'Eo) avec le chargeur de Derrick (#347),
// voitures garées (src/art/vehicles) et trottoirs avec la géométrie de Mia (D3), appliquée à l'emprise D2. Visuel seulement. Sans effet sur Baie-Nova.
import * as THREE from "../../../../render/three.js";
import { GLTFLoader } from "../../../../import/vendor/GLTFLoader.js";
import { loadSecteurs, buildSecteurs, creerControleTerrain } from "../loader/secteurs.js";
import { fusionnerVoitures } from "./voitures.js";
import { construireReels, voituresReelles } from "./reels.js";
import { construireTrottoirs } from "../D3/trottoirs/geometrie.js";

const MODELES = ["lampadaire_lanterne", "banc_bois", "poubelle_ville", "borne"];
const ZONE = { x0: 0, x1: 400, z0: -800, z1: -400 };
let game = null, groupe = null, maj = null, acc = 0;

async function chargerModeles() {
  const loader = new GLTFLoader(), props = {};
  await Promise.all(MODELES.map(async (id) => {
    const gltf = await loader.loadAsync(new URL(`../../../../../assets/vercors/eo/${id}.glb`, import.meta.url).href);
    let geometry = null;
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => { if (o.isMesh && !geometry) geometry = o.geometry.clone().applyMatrix4(o.matrixWorld); });
    if (geometry) props[id] = () => ({ geometry });
  }));
  return props;
}

function trottoirs(t) {
  const r = construireTrottoirs({ routes: t.real.routes, batiments: t.real.batiments, hauteur: (x, z) => t.getHeightAt(x, z), zone: ZONE });
  if (!r.positions.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(r.positions, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.name = "trottoirs-D2";
  return { mesh, stats: r.stats };
}

export function init(g) {
  game = g;
  if (!g.terrain?.real || !g.render?.addToScene) return;
  (async () => {
    const [props, secteurs] = await Promise.all([
      chargerModeles(),
      loadSecteurs({ base: new URL("../", import.meta.url).href, ids: ["D2"], refuse: creerControleTerrain(g.terrain) }),
    ]);
    if (game !== g) return;
    const releve = await (await fetch(new URL("reels.json", import.meta.url))).json();
    if (game !== g) return;
    const hauteur = (x, z) => g.terrain.getHeightAt(x, z);
    const vehicules = [...secteurs.D2.objets.filter((o) => o.type === "vehicule"), ...voituresReelles(releve)];
    secteurs.D2.objets = secteurs.D2.objets.filter((o) => o.type !== "vehicule");
    const autos = fusionnerVoitures(vehicules, hauteur);
    const z = buildSecteurs({ secteurs, terrain: g.terrain, props, rendu: { variantes: Object.fromEntries(MODELES.map((m) => [m, 1])) } });
    const sol = trottoirs(g.terrain);
    z.group.name = "sector-D2";
    if (sol) z.group.add(sol.mesh);
    z.group.add(autos);
    z.group.add(construireReels(releve, hauteur, props));
    g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update;
    g.secteurD2 = { stats: { ...z.stats, refusees: secteurs.D2.refusees, trottoirs: sol?.stats ?? null, voitures: vehicules.length, releves: releve.objets.length, murs: releve.murs.length, maillagesVoitures: autos.children.length }, getGroup: () => groupe };
  })().catch((e) => console.warn("[secteur D2] rien de posé :", e.message ?? e));
}

export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}

export function dispose() {
  groupe?.parent?.remove(groupe);
  groupe?.traverse((o) => { if (o.isInstancedMesh) o.dispose?.(); else if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  if (game?.secteurD2) delete game.secteurD2;
  groupe = maj = game = null;
}

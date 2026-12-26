// Mia : pose les arbres, buissons et abribus (objets.json) et le mobilier de rue (mobilier.json) du secteur D3 sur la carte du Vercors, avec le chargeur de secteurs de Derrick (#347).
// Même branchement que le secteur E6 : seul D3 est demandé, donc aucune requête 404 pour les secteurs non livrés. Sans effet sur Baie-Nova.
import { loadSecteurs, buildSecteurs } from '../loader/secteurs.js';
import { PROPS } from '../../../../art/props/index.js';
import * as THREE from '../../../../render/three.js';
import { makeInstancedGridFromObject } from '../../../../render/lod.js';
import { GLTFLoader } from '../../../../import/vendor/GLTFLoader.js';

let groupe = null, meubles = null, maj = null, game = null, acc = 0;

// Mobilier : un InstancedMesh par modèle (cellule de 500 m : D3 entier), soit 1 appel par modèle.
async function poserMobilier(g) {
  const liste = await (await fetch(new URL('./mobilier.json', import.meta.url))).json();
  const loader = new GLTFLoader(), tout = new THREE.Group(), stats = { instances: 0, modeles: 0 };
  tout.name = 'mobilier-D3';
  for (const modele of new Set(liste.map((o) => o.modele))) {
    const gltf = await loader.loadAsync(new URL(`../../../../../assets/decor/${modele}/instance.glb`, import.meta.url).href);
    const poses = liste.filter((o) => o.modele === modele).map((o) => ({ position: new THREE.Vector3(o.x, g.terrain.getHeightAt(o.x, o.z) + 0.1, o.z), rotationY: o.rot, scale: 1 }));   // + 0,10 : dessus du trottoir
    tout.add(makeInstancedGridFromObject(gltf.scene, poses, { cell: 500, name: modele }));
    stats.instances += poses.length; stats.modeles++;
  }
  if (game !== g) return;
  g.render.addToScene(tout, { castShadow: false, receiveShadow: false });
  meubles = tout; g.mobilierD3 = { stats };
}
export function init(g) {
  game = g; if (!g.terrain?.real || !g.render?.addToScene) return;
  poserMobilier(g).catch((e) => console.warn('[secteur D3] mobilier non posé :', e.message ?? e));
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL('../', import.meta.url).href, ids: ['D3'] });
    const z = buildSecteurs({ secteurs, terrain: g.terrain, props: PROPS });
    if (game !== g || !z.stats.instances) return;
    z.group.name = 'sector-D3'; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurD3 = { stats: z.stats, getGroup: () => groupe };
  })().catch((e) => console.warn('[secteur D3] aucun objet posé :', e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() { for (const o of [groupe, meubles]) { o?.parent?.remove(o); o?.traverse((m) => m.geometry?.dispose?.()); } groupe = meubles = maj = game = null; }

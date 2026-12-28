// Chef : affiche les objets.json des secteurs des rues de Villard qui n'ont pas encore leur propre module.
// Un secteur qui ajoute son index.js doit être retiré de IDS (Issue to:chef), sinon ses objets seraient posés deux fois.
import { loadSecteurs, buildSecteurs, creerControleTerrain } from './loader/secteurs.js';
import * as THREE from '../../../render/three.js';

export const IDS = ['B3', 'C3', 'C4b', 'D4a', 'D4b', 'D6', 'E5'];
let game = null, groupe = null, maj = null, mat = null, acc = 0;
const pos = new THREE.Vector3();

export function init(g) {
  game = g; if (!g.terrain?.real || !g.render?.addToScene) return;
  const controle = creerControleTerrain(g.terrain);
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL('./', import.meta.url).href, ids: IDS, refuse: controle });
    const z = buildSecteurs({ secteurs, terrain: g.terrain });
    if (game !== g || !z.stats.instances) return;
    g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; mat = z.material;
  })().catch((e) => console.warn('[villard] objets non posés :', e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0;
  game.render.camera.getWorldPosition(pos); maj(pos);
}
export function dispose() {
  if (groupe) { groupe.parent?.remove(groupe); groupe.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); }
  mat?.dispose(); game = groupe = maj = mat = null;
}
export default { init, update, dispose };

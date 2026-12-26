// Chalets du secteur C5 (Ti). Ne fait rien hors `?carte=vercors`. Charge les 10 GLB de assets/batiments/ti/ seulement quand le joueur est à moins de
// PORTEE m du secteur (« à la demande »), les pose sur le relief d'après objets.json (calculé par placer.py : hors routes, eau et bâtiments). 1 appel de dessin par chalet.
// Limite connue : pas de collision (le joueur traverse les chalets).
import * as THREE from '../../../../render/three.js';
import { GLTFLoader } from '../../../../import/vendor/GLTFLoader.js';
import { boitesEmprise } from './boites.js';

export const PORTEE = 350;
const BOITE = { x0: -400, x1: 0, z0: 400, z1: 800 };
export const distanceAuSecteur = (x, z) => Math.hypot(Math.max(BOITE.x0 - x, 0, x - BOITE.x1), Math.max(BOITE.z0 - z, 0, z - BOITE.z1));

let boites = [];
let game = null, groupe = null, demande = false, stats = { demande: false, poses: 0, erreurs: 0, denivele: [] };

export function init(g) {
  game = g; demande = false; boites = []; stats = { demande: false, poses: 0, erreurs: 0, denivele: [] };
  if (!g.terrain?.real) return;
  groupe = new THREE.Group(); groupe.name = 'chalets-c5-ti'; g.render?.addToScene?.(groupe, { castShadow: true, receiveShadow: true });
  g.chaletsTi = { getColliders: () => boites,   // boîtes prêtes pour la physique (pas encore branchées : aucune API d'ajout)
    getStats: () => stats, getGroup: () => groupe };
}

async function charger() {
  demande = true; stats.demande = true;
  const loader = new GLTFLoader(); const cible = groupe;
  let objets = [];
  try { objets = await (await fetch(new URL('./objets.json', import.meta.url))).json(); } catch (e) { stats.erreurs++; console.warn('chalets C5 : objets.json illisible', e); return; }
  for (const o of objets) {
    try {
      const gltf = await loader.loadAsync(new URL(`../../../../../assets/batiments/ti/${o.modele}.glb`, import.meta.url).href);
      if (cible !== groupe) return;   // module libéré entre-temps
      const m = gltf.scene; m.name = o.modele; m.rotation.y = o.rot;
      const boite = new THREE.Box3(); m.traverse((x) => { if (x.isMesh) { x.geometry.computeBoundingBox(); boite.union(x.geometry.boundingBox); } });
      const c = Math.cos(o.rot), s = Math.sin(o.rot), h = [];
      for (const u of [boite.min.x, 0, boite.max.x]) for (const v of [boite.min.z, 0, boite.max.z]) h.push(game.terrain.getHeightAt(o.x + u * c + v * s, o.z - u * s + v * c));
      const bas = Math.min(...h), haut = Math.max(...h);
      m.position.set(o.x, Math.min(bas + 0.55, haut), o.z);   // socle enterré de 0,6 m : aucun vide sous la maison
      // murs seulement (sans débord de toit ni balcon) : emprise du socle, sommets y < 0
      let l = 0, p = 0; m.traverse((x) => { if (x.isMesh) { const a = x.geometry.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) < -0.5) { l = Math.max(l, Math.abs(a.getX(i))); p = Math.max(p, -a.getZ(i));   /* arrière : pas de marche de seuil */ } } });
      boites.push(...boitesEmprise(o.x, o.z, o.rot, l, p, bas, m.position.y + boite.max.y));
      stats.denivele.push({ modele: o.modele, m: +(haut - bas).toFixed(2) });
      m.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
      cible.add(m); stats.poses++;
    } catch (e) { stats.erreurs++; console.warn(`chalets C5 : ${o.modele} non chargé`, e); }
  }
}

export function update() {
  if (!groupe || demande) return;
  const p = game.player?.position;
  if (p && distanceAuSecteur(p.x, p.z) < PORTEE) charger();
}

export function dispose() {
  groupe?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
  groupe?.removeFromParent(); groupe = null; game = null;
}

export default { init, update, dispose };

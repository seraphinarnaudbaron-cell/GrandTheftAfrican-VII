// Véhicules garés du secteur C6 (Se). Ne fait rien hors `?carte=vercors`. Charge les GLB `-jeu` de assets/vehicules/se/ (CC BY 4.0, vinish.dev, modifiés)
// seulement à moins de PORTEE m du secteur et les pose sur le relief d'après objets.json (placer.py). Limite : pas de collision.
import * as THREE from '../../../../render/three.js';
import { GLTFLoader } from '../../../../import/vendor/GLTFLoader.js';

export const PORTEE = 250;
export const distanceAuSecteur = (x, z) => Math.hypot(Math.max(-400 - x, 0, x), Math.max(800 - z, 0, z - 1200));
let game = null, groupe = null, demande = false, stats = { demande: false, poses: 0, erreurs: 0 };

export function init(g) {
  game = g; demande = false; stats = { demande: false, poses: 0, erreurs: 0 };
  if (!g.terrain?.real) return;
  groupe = new THREE.Group(); groupe.name = 'vehicules-c6-se'; g.render?.addToScene?.(groupe, { castShadow: true, receiveShadow: false });
  g.vehiculesC6 = { getStats: () => stats, getGroup: () => groupe };
}

async function charger() {
  demande = true; stats.demande = true;
  const loader = new GLTFLoader(), cible = groupe, cache = new Map();
  try {
    const objets = await (await fetch(new URL('./objets.json', import.meta.url))).json();
    for (const o of objets) {
      const url = new URL(`../../../../../assets/vehicules/se/${o.modele}-jeu.glb`, import.meta.url).href;
      if (!cache.has(url)) cache.set(url, loader.loadAsync(url));
      try {
        const m = (await cache.get(url)).scene.clone(true);
        const boite = new THREE.Box3().setFromObject(m);
        m.position.set(o.x, game.terrain.getHeightAt(o.x, o.z) - boite.min.y, o.z); m.rotation.y = o.rot;
        if (cible === groupe) { cible.add(m); stats.poses++; }
      } catch (e) { stats.erreurs++; console.warn('[vehicules-c6]', o.modele, e.message); }
    }
  } catch (e) { stats.erreurs++; console.warn('[vehicules-c6] objets.json illisible', e.message); }
}

export function update() {
  if (demande || !groupe || !game?.render?.camera) return;
  const p = game.render.camera.position;
  if (distanceAuSecteur(p.x, p.z) < PORTEE) charger();
}

export function dispose() { groupe?.removeFromParent(); groupe = null; if (game) delete game.vehiculesC6; }

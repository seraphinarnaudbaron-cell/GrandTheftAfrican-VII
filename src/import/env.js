// Éclairage par image (HDRI) : reflets réalistes sur carrosseries, vitres et chromes des véhicules importés.
// Sans fichier `files/env/sky.hdr`, ne fait rien (les voitures gardent leur éclairage d'origine). Format : Radiance .hdr équirectangulaire.
// Three r160 n'a pas `scene.environmentIntensity` : on n'active PAS `scene.environment` (ça changerait tout le décor de Fidel,
// Elsa et Boris) mais on pose la carte sur les matériaux des véhicules importés (`applyEnv`), avec une intensité réglable.
import * as THREE from "../render/three.js";
import { RGBELoader } from "./vendor/RGBELoader.js";

let envTexture = null;
export const getEnv = () => envTexture;

/** Pose la carte d'environnement sur les matériaux PBR d'un véhicule importé (clones propres à l'instance). */
export function applyEnv(root, intensity = 0.8) {
  if (!envTexture) return;
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) if (m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) { m.envMap = envTexture; m.envMapIntensity = intensity; m.needsUpdate = true; }
  });
}

/** Défaut d'export fréquent (Blender, MakeHuman) : métal = 1 SANS carte de métal. Lu tel quel, le matériau est un miroir parfait : NOIR sans carte
 *  de reflets (constaté sur les piétons de Colin en jeu). On le traite comme un diélectrique, une fois, sur les matériaux partagés. `entry.metal: true` le garde. */
export function dielectrique(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) if (m && m.isMeshStandardMaterial && !m.userData.dielectriqueFait) { m.userData.dielectriqueFait = true; if (!m.metalnessMap && m.metalness >= 0.99) m.metalness = 0; }
  });
}

export function loadEnvironment(game, url, { scene = false, intensity = 0.6 } = {}) {
  const r = game.render;
  if (!r || !r.renderer || !r.scene) return Promise.resolve(false);
  return new Promise((res) => {
    new RGBELoader().load(url, (tex) => {
      try {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        const pmrem = new THREE.PMREMGenerator(r.renderer);
        envTexture = pmrem.fromEquirectangular(tex).texture;
        tex.dispose(); pmrem.dispose();
        if (scene) r.scene.environment = envTexture;      // option : sur toute la scène (déconseillé en r160)
        res(true);
      } catch (e) { res(false); }
    }, undefined, () => res(false));
  });
}

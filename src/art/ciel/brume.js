// Horizon et brume pâles en journée sur le Vercors (#752), d'après les images du propriétaire (référence seulement).
// Aucun appel de dessin en plus. Retouche à l'exécution le brouillard et `uBottom` de render (accord de Boris requis).
import * as THREE from '../../render/three.js';

export const reglages = { actif: true, force: 0.9, teinte: 0xe2e9ee };

/** Part de teinte pâle : 0 au lever, au coucher, la nuit, sous l'eau ; diminue quand le ciel se couvre. */
export function partBrume(hauteurSoleil, couvert, sousLeau, force = reglages.force) {
  if (sousLeau) return 0;
  const t = Math.min(1, Math.max(0, (hauteurSoleil - 0.25) / 0.4));
  return force * t * t * (3 - 2 * t) * Math.max(0, 1 - couvert);
}

export function installerBrume(ciel, scene) {
  const teinte = new THREE.Color(), ecrit = new THREE.Color(-1, -1, -1), avant = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    avant.apply(this, args);
    const brouillard = scene.fog.color;
    if (!reglages.actif || brouillard.equals(ecrit)) return;   // render n'a rien réécrit : ne pas cumuler
    const k = partBrume(ciel.sun._dir.y, ciel.state.overcast, ciel.state.underwater);
    if (k <= 0) return;
    brouillard.lerp(teinte.setHex(reglages.teinte), k);
    ecrit.copy(brouillard);
    ciel.dome.material.uniforms.uBottom.value.copy(brouillard);   // horizon = brouillard, comme dans sky.js
  };
}

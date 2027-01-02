// Ciel (Al) : remplace l'affichage des étoiles de `sky-stars` sans modifier src/render/.
// On lit l'opacité (nuit), la couverture nuageuse et la visibilité (sous l'eau) calculées par render.
import * as THREE from '../../render/three.js';
import { genererEtoiles } from './etoiles.js';
import { creerNuagesHauts } from './nuages.js';
import { installerBrume } from './brume.js';

let ciel = null, points = null, nuages = null, temps = 0;

export function init(game) {
  const render = game.render;
  if (!render?.sky?.stars) return;
  ciel = render.sky;
  const d = genererEtoiles(), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(d.position, 3));
  geo.setAttribute('taille', new THREE.BufferAttribute(d.taille, 1));
  geo.setAttribute('eclat', new THREE.BufferAttribute(d.eclat, 1));
  geo.setAttribute('phase', new THREE.BufferAttribute(d.phase, 1));
  geo.setAttribute('teinte', new THREE.BufferAttribute(d.teinte, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uNuit: { value: 0 }, uTemps: { value: 0 }, uRatio: { value: 1 } },
    vertexShader: `attribute float taille, eclat, phase; attribute vec3 teinte; uniform float uTemps, uRatio, uNuit;
      varying vec4 vC;
      void main(){
        float haut = normalize(position).y;
        float s = 1.0 + 0.18 * sin(uTemps * 2.3 + phase) * (1.0 - smoothstep(0.1, 0.7, haut));
        vC = vec4(teinte, uNuit * eclat * s * smoothstep(0.0, 0.12, haut));
        gl_PointSize = taille * uRatio;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `varying vec4 vC;
      void main(){
        float a = vC.a * smoothstep(0.5, 0.2, length(gl_PointCoord - 0.5));
        if (a < 0.01) discard;
        gl_FragColor = vec4(vC.rgb, a);
        #include <colorspace_fragment>
      }`,
  });
  points = new THREE.Points(geo, mat);
  points.name = 'ciel-etoiles';
  points.frustumCulled = false;
  points.onBeforeRender = (renderer, scene, camera) => {   // suit la caméra et le ciel à chaque image, même en pause
    mat.uniforms.uRatio.value = renderer.getPixelRatio();
    const couvert = ciel.state.overcast;
    mat.uniforms.uNuit.value = ciel.stars.material.opacity * Math.max(0, 1 - 1.3 * couvert);   // ciel très couvert : presque plus d’étoiles
  };
  nuages = creerNuagesHauts(ciel);
  ciel.stars.parent.add(points, nuages);
  // #752 : Vercors seulement.
  if (new URLSearchParams(globalThis.location?.search).get('carte') !== 'baie-nova') installerBrume(ciel, ciel.stars.parent);
  ciel.stars.material.visible = false;   // sky.js ne réécrit jamais ce champ ; son opacité reste calculée
}

export function update(dt) {
  if (!points) return;
  temps += dt;
  nuages.position.copy(ciel.dome.position);
  // Coupés comme ceux de render sous l'eau et sur une machine lente (uCloudQ = 0).
  nuages.visible = ciel.dome.visible && ciel.dome.material.uniforms.uCloudQ.value > 0.5;
  points.material.uniforms.uTemps.value = temps;
  points.position.copy(ciel.stars.position);
  points.visible = ciel.stars.visible && ciel.stars.material.opacity > 0.01;
}

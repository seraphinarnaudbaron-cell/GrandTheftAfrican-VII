// Nuages hauts (cirrus) : une demi-sphère à part (+1 appel de dessin), sans modifier src/render/.
// On lit la couleur, la qualité et le temps des nuages de `sky-dome` (lecture seule).
import * as THREE from '../../render/three.js';

export function creerNuagesHauts(ciel) {
  const U = ciel.dome.material.uniforms;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false,
    uniforms: { uTemps: U.uTime, uCouleur: U.uCloudCol, uForce: { value: 0 } },
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTemps, uForce; uniform vec3 uCouleur; varying vec3 vDir;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec3 d = normalize(vDir);
        vec2 p = d.xz / (d.y + 0.18);
        p = mat2(0.34, 0.94, -0.94, 0.34) * p + vec2(uTemps * 0.004, 0.0);
        float voile = bruit(p * vec2(0.8, 1.3));
        float w = p.y + 0.12 * bruit(p * 0.9);
        float fibres = bruit(vec2(p.x * 1.6, w * 7.0)) * 0.65 + bruit(vec2(p.x * 3.7, w * 17.0)) * 0.35;
        float a = smoothstep(0.42, 0.85, voile) * smoothstep(0.35, 0.8, fibres) * smoothstep(0.03, 0.3, d.y) * uForce;
        if (a < 0.005) discard;
        gl_FragColor = vec4(uCouleur * 1.12, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const maille = new THREE.Mesh(new THREE.SphereGeometry(1650, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  maille.name = 'ciel-nuages-hauts';
  maille.frustumCulled = false;
  maille.renderOrder = 1;   // devant les étoiles
  maille.onBeforeRender = () => { mat.uniforms.uForce.value = 0.6 * Math.max(0, 1 - 1.3 * ciel.state.overcast); };
  return maille;
}

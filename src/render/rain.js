// Pluie : un seul draw call (LineSegments), animée entièrement dans le vertex shader.
// La boîte de pluie suit la caméra ; la densité et l'opacité suivent `rain` (0..1) ; elle s'efface sous un abri.
import * as THREE from './three.js';

const BOX = new THREE.Vector3(60, 32, 60);
const SPEED = 24, LEN = 0.7;

export function createRain(scene, { count = 2600 } = {}) {
  const pos = new Float32Array(count * 2 * 3), end = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = Math.random() * BOX.x, y = Math.random() * BOX.y, z = Math.random() * BOX.z;
    for (let k = 0; k < 2; k++) { pos.set([x, y, z], (i * 2 + k) * 3); end[i * 2 + k] = k; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  geo.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: {
      uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: BOX.clone() },
      uWind: { value: new THREE.Vector2(2.5, 1.0) }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0.8, 0.86, 0.95) },
    },
    vertexShader: `
      attribute float aEnd; uniform float uTime, uOpacity; uniform vec3 uCam, uBox; uniform vec2 uWind; varying float vA;
      void main(){
        vec3 p = position; p.y -= uTime * ${SPEED.toFixed(1)}; p.xz += uWind * uTime;
        p = mod(p - uCam, uBox) - uBox * 0.5 + uCam;
        vec3 move = normalize(vec3(uWind.x, -${SPEED.toFixed(1)}, uWind.y));
        p -= move * ${LEN.toFixed(2)} * aEnd;                       // l'extrémité haute de la traînée
        float edge = 1.0 - smoothstep(0.35, 0.5, length((p.xz - uCam.xz) / uBox.xz));   // fondu aux bords de la boîte
        vA = uOpacity * edge * (1.0 - 0.7 * aEnd);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying float vA;
      void main(){
        gl_FragColor = vec4(uColor, vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.name = 'rain';
  lines.frustumCulled = false; lines.renderOrder = 10; lines.visible = false;
  scene.add(lines);

  const st = { rain: 0, shelter: 0, shelterTarget: 0, density: 0, light: 1, t: 0 };
  return {
    lines, material: mat, state: st, count,
    setRain(v) { st.rain = Math.min(1, Math.max(0, +v || 0)); },
    /** sheltered : true si la caméra est sous un toit, dans un tunnel… ; light : 0..1 (éclairage ambiant du ciel). */
    update(dt, cameraPosition, { sheltered = false, light = 1 } = {}) {
      st.t += dt; st.light = light;
      st.shelterTarget = sheltered ? 1 : 0;
      st.shelter += (st.shelterTarget - st.shelter) * Math.min(1, dt * 4);
      const eff = st.rain * (1 - st.shelter);
      const n = Math.floor(count * Math.min(1, eff * 1.15));
      geo.setDrawRange(0, n * 2); st.density = n;
      lines.visible = n > 0;
      const u = mat.uniforms;
      u.uTime.value = st.t; u.uCam.value.copy(cameraPosition);
      u.uOpacity.value = 0.55 * Math.min(1, 0.4 + eff);
      u.uColor.value.setRGB(0.8, 0.86, 0.95).multiplyScalar(0.25 + 0.75 * Math.min(1, Math.max(0, light)));
    },
    dispose() { scene.remove(lines); geo.dispose(); mat.dispose(); },
  };
}

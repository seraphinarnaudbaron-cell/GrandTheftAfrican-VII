// Post-traitement léger, maison (aucune dépendance) : rendu dans une cible HDR (MSAA),
// puis une passe plein écran : flou radial de vitesse, vignette, étalonnage, tone mapping + sRGB.
import * as THREE from './three.js';

export function createPost(renderer, { samples = 4 } = {}) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    type: THREE.HalfFloatType, samples, depthBuffer: true, colorSpace: THREE.LinearSRGBColorSpace,
  });

  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      tScene: { value: target.texture },
      uSpeedBlur: { value: 0 },        // 0..1 : flou radial (vitesse)
      uVignette: { value: 0.35 },      // 0..1
      uSaturation: { value: 1.05 },
      uContrast: { value: 1.04 },
      uTint: { value: new THREE.Color(1, 1, 1) },  // teinte globale (dégâts, effets)
      uTintAmount: { value: 0 },
      uLift: { value: 0.8 },                           // relèvement des ombres (0 = aucun) : pow(c, 0.78) mélangé, avant tone mapping
      uFloor: { value: new THREE.Color(0.0035, 0.0040, 0.0060) },   // plancher de lumière (linéaire) pour les zones quasi noires
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tScene; uniform float uSpeedBlur, uVignette, uSaturation, uContrast, uTintAmount, uLift; uniform vec3 uFloor;
      uniform vec3 uTint; varying vec2 vUv;
      // (les fonctions de tone mapping / colorspace sont déjà injectées par Three dans les ShaderMaterial)
      void main(){
        vec2 d = vUv - 0.5;
        vec3 c = vec3(0.0);
        float k = uSpeedBlur * 0.06 * dot(d, d) * 4.0;      // flou plus fort vers les bords
        for (int i = 0; i < 6; i++) c += texture2D(tScene, vUv - d * k * float(i)).rgb;
        c /= 6.0;
        c = mix(c, pow(max(c, vec3(1e-5)), vec3(0.78)), uLift) + uFloor * (1.0 - smoothstep(0.0, 0.02, dot(c, vec3(0.333))));   // ombres lisibles (#213)
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, uSaturation);
        c = (c - 0.18) * uContrast + 0.18;
        c = mix(c, c * uTint, uTintAmount);
        c *= 1.0 - uVignette * smoothstep(0.35, 0.95, length(d) * 1.45);
        gl_FragColor = vec4(max(c, 0.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const post = {
    enabled: true, uniforms: mat.uniforms, target,
    setSize(w, h) { const pr = renderer.getPixelRatio(); target.setSize(Math.floor(w * pr), Math.floor(h * pr)); },
    render(sceneToDraw, camera) {
      if (!post.enabled) { renderer.setRenderTarget(null); renderer.render(sceneToDraw, camera); return; }
      renderer.setRenderTarget(target);
      renderer.render(sceneToDraw, camera);
      renderer.setRenderTarget(null);
      renderer.render(scene, cam);
    },
    dispose() { target.dispose(); mat.dispose(); quad.geometry.dispose(); },
  };
  return post;
}

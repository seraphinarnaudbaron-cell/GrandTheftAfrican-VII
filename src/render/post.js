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
      tBloom: { value: null }, uBloom: { value: 0 },    // bloom : texture floue au quart de résolution et force (0 = désactivé, aucune passe supplémentaire)
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tScene, tBloom; uniform float uBloom, uSpeedBlur, uVignette, uSaturation, uContrast, uTintAmount, uLift; uniform vec3 uFloor;
      uniform vec3 uTint; varying vec2 vUv;
      // (les fonctions de tone mapping / colorspace sont déjà injectées par Three dans les ShaderMaterial)
      void main(){
        vec2 d = vUv - 0.5;
        vec3 c = vec3(0.0);
        float k = uSpeedBlur * 0.06 * dot(d, d) * 4.0;      // flou plus fort vers les bords
        for (int i = 0; i < 6; i++) c += texture2D(tScene, vUv - d * k * float(i)).rgb;
        c /= 6.0;
        if (uBloom > 0.0) c += texture2D(tBloom, vUv).rgb * uBloom;                                   // halo des lumières (avant le relèvement des ombres et le tone mapping)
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

  // ---- Bloom (optionnel, désactivé par défaut) : extraction des zones lumineuses -> flou gaussien séparable au quart de résolution -> ajout dans la passe finale.
  const quarter = () => [Math.max(1, Math.ceil(target.width / 4)), Math.max(1, Math.ceil(target.height / 4))];
  const [qw, qh] = quarter();
  const rtOpts = { type: THREE.HalfFloatType, depthBuffer: false, colorSpace: THREE.LinearSRGBColorSpace };
  const rtA = new THREE.WebGLRenderTarget(qw, qh, rtOpts), rtB = new THREE.WebGLRenderTarget(qw, qh, rtOpts);
  const passVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const brightMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tScene: { value: target.texture }, uThreshold: { value: 0.75 } }, vertexShader: passVert,
    fragmentShader: `uniform sampler2D tScene; uniform float uThreshold; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tScene, vUv).rgb; float l = max(max(c.r, c.g), c.b); float k = smoothstep(uThreshold, uThreshold + 0.6, l); gl_FragColor = vec4(c * k, 1.0); }` });
  const blurMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2(1, 0) } }, vertexShader: passVert,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
      void main(){ vec3 s = texture2D(tSrc, vUv).rgb * 0.227027;
        s += (texture2D(tSrc, vUv + uDir * 1.3846).rgb + texture2D(tSrc, vUv - uDir * 1.3846).rgb) * 0.3162162;
        s += (texture2D(tSrc, vUv + uDir * 3.2308).rgb + texture2D(tSrc, vUv - uDir * 3.2308).rgb) * 0.0702703;
        gl_FragColor = vec4(s, 1.0); }` });
  const bloomQuad = new THREE.Mesh(quad.geometry, brightMat); bloomQuad.frustumCulled = false;
  const bloomScene = new THREE.Scene(); bloomScene.add(bloomQuad);
  const runBloom = () => {
    const w = rtA.width, h = rtA.height;
    bloomQuad.material = brightMat; renderer.setRenderTarget(rtA); renderer.render(bloomScene, cam);
    blurMat.uniforms.tSrc.value = rtA.texture; blurMat.uniforms.uDir.value.set(1 / w, 0); bloomQuad.material = blurMat; renderer.setRenderTarget(rtB); renderer.render(bloomScene, cam);
    blurMat.uniforms.tSrc.value = rtB.texture; blurMat.uniforms.uDir.value.set(0, 1 / h); renderer.setRenderTarget(rtA); renderer.render(bloomScene, cam);
    mat.uniforms.tBloom.value = rtA.texture;
  };

  const post = {
    bloomPasses: 0,   // passes plein écran du bloom dessinées à l'image précédente (pour retirer leur coût des statistiques)
    /** Bloom : strength 0..1 (0 = désactivé, aucune passe), threshold = luminance HDR à partir de laquelle un pixel rayonne. */
    setBloom({ strength, threshold } = {}) { if (typeof strength === 'number') mat.uniforms.uBloom.value = Math.max(0, strength); if (typeof threshold === 'number') brightMat.uniforms.uThreshold.value = threshold; },
    enabled: true, uniforms: mat.uniforms, target,
    setSize(w, h) { const pr = renderer.getPixelRatio(); target.setSize(Math.floor(w * pr), Math.floor(h * pr)); const [a, b] = quarter(); rtA.setSize(a, b); rtB.setSize(a, b); },
    render(sceneToDraw, camera) {
      const gpu = post.gpu;   // chronomètre GPU optionnel (gputimer.js) : passes séquentielles, jamais imbriquées
      if (!post.enabled) { renderer.setRenderTarget(null); gpu?.begin('scene'); renderer.render(sceneToDraw, camera); gpu?.end(); return; }
      renderer.setRenderTarget(target);
      gpu?.begin('scene'); renderer.render(sceneToDraw, camera); gpu?.end();
      post.bloomPasses = 0;
      if (mat.uniforms.uBloom.value > 0) { gpu?.begin('bloom'); runBloom(); gpu?.end(); post.bloomPasses = 3; }
      renderer.setRenderTarget(null);
      gpu?.begin('final'); renderer.render(scene, cam); gpu?.end();
    },
    dispose() { target.dispose(); rtA.dispose(); rtB.dispose(); brightMat.dispose(); blurMat.dispose(); mat.dispose(); quad.geometry.dispose(); },
  };
  return post;
}

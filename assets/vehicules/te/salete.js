// Saleté de carrosserie (Te). Prototype NON branché au jeu : s'applique au matériau `userData.paint` d'un véhicule.
// Boue en bas de caisse, bord irrégulier déterministe (graine). Aucun asset externe.
import { Vector3, Matrix4, Box3, Float32BufferAttribute } from '../../../src/render/vendor/three.module.min.js';

// Géométries salies, partagées entre les véhicules d'un même modèle (clé : géométrie source + position dans le véhicule).
const caches = new WeakMap();

export function appliquerSalete(racine, { niveau = 0.6, graine = 1, couleur = [0.055, 0.035, 0.022] } = {}) {
  const peinture = racine.userData && racine.userData.paint;
  if (!peinture || niveau <= 0) return 0;
  racine.updateWorldMatrix(true, true);
  const inverse = new Matrix4().copy(racine.matrixWorld).invert();
  const maillages = [], boite = new Box3(), v = new Vector3();
  racine.traverse((o) => {
    if (!o.isMesh || o.material !== peinture) return;
    const rel = new Matrix4().multiplyMatrices(inverse, o.matrixWorld);
    const p = o.geometry.attributes.position, pos = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(rel); v.toArray(pos, i * 3); boite.expandByPoint(v); }
    maillages.push([o, pos]);
  });
  if (!maillages.length) return 0;
  const m = peinture.clone();           // matériau propre à ce véhicule
  const u = { uBas: { value: boite.min.y }, uHaut: { value: boite.max.y - boite.min.y }, uNiveau: { value: Math.min(1, niveau) },
    uGraine: { value: (graine % 97) * 1.37 }, uBoue: { value: new Vector3(...couleur) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec3 posSalete; varying vec3 vSalete;\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSalete = posSalete;');
    s.fragmentShader = `varying vec3 vSalete; uniform float uBas, uHaut, uNiveau, uGraine; uniform vec3 uBoue;
      float bruit(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        float n=dot(i,vec3(1.0,57.0,113.0))+uGraine;
        #define H(k) fract(sin(n+k)*43758.5453)
        return mix(mix(mix(H(0.0),H(1.0),f.x),mix(H(57.0),H(58.0),f.x),f.y), mix(mix(H(113.0),H(114.0),f.x),mix(H(170.0),H(171.0),f.x),f.y), f.z); }
      float masqueSalete(){ float h=(vSalete.y-uBas)/uHaut; float b=bruit(vSalete*7.0)*0.65+bruit(vSalete*23.0)*0.35;
        return step(0.001,uNiveau) * smoothstep(0.0,0.16, uNiveau*0.62 - h + (b-0.5)*0.34); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n float sal = masqueSalete(); diffuseColor.rgb = mix(diffuseColor.rgb, uBoue, sal*0.92);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.95, sal);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 0.0, sal);');
  };
  m.userData.salete = u.uNiveau;       // m.userData.salete.value = 0 pour l'enlever (épave, lavage)
  m.customProgramCacheKey = () => 'te-salete';
  for (const [o, pos] of maillages) {
    const source = o.geometry, cle = Array.from(pos.slice(0, 9), (x) => x.toFixed(3)).join() + ':' + pos.length;
    let parCle = caches.get(source);
    if (!parCle) caches.set(source, (parCle = new Map()));
    let geo = parCle.get(cle);
    if (!geo) { geo = source.clone(); geo.setAttribute('posSalete', new Float32BufferAttribute(pos, 3)); parCle.set(cle, geo); }
    o.geometry = geo; o.material = m;
  }
  racine.userData.paint = m;
  return maillages.length;
}

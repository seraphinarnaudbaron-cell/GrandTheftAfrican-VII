// Environnement de ciel procédural (#328) : reflets et éclairage ambiant directionnel sur TOUTE la scène (terrain, bâtiments, routes...).
// La carte vient du dôme du ciel (donc elle suit l'heure, la météo et les éclairs), rendue dans une carte cubique filtrée (PMREM) toutes les
// ~0,5 s quand le ciel a changé. Pas de fichier HDRI, pas de réseau. Le disque du soleil n'y figure pas (le soleil est déjà une DirectionalLight).
// Three r160 n'a pas `scene.environmentIntensity` : l'intensité se règle par matériau (`material.envMapIntensity`, valeur d'origine gardée dans
// `userData.skyEnvBase`) ; les matériaux qui ont leur PROPRE `envMap` (véhicules importés, voir import/env.js) ne sont pas touchés.
import * as THREE from './three.js';

/** Applique `k` à l'intensité d'environnement des matériaux PBR de `root` qui utilisent l'environnement de la scène. Renvoie le nombre de matériaux changés. */
export function scaleSceneEnv(root, k, seen = new Set()) {
  let n = 0;
  root.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isLine) return;
    for (const m of [].concat(o.material)) {
      if (!m || seen.has(m) || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) || m.envMap) continue;
      seen.add(m);
      if (m.userData.skyEnvBase === undefined) m.userData.skyEnvBase = m.envMapIntensity;
      const v = m.userData.skyEnvBase * k;
      if (m.envMapIntensity !== v) { m.envMapIntensity = v; n++; }
    }
  });
  return n;
}

const SIZE = 10;
export function createSkyEnvironment(renderer, scene, sky, { enabled = false, intensity = 1, hemiCut = 0.5, groundDark = 0.45, interval = 0.5 } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const base = sky.dome.material;
  const mat = base.clone();                                    // clone : uniformes propres (le soleil et le temps ne doivent pas bouger ici)
  mat.fragmentShader = mat.fragmentShader.replace('gl_FragColor = vec4(c, 1.0);', `c *= mix(${groundDark.toFixed(3)}, 1.0, smoothstep(-0.15, 0.1, d.y)); gl_FragColor = vec4(c, 1.0);`);
  mat.uniforms.uBodyVis.value = 0; mat.uniforms.uTime.value = 0; mat.uniforms.uCloudQ.value = 1;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat); mesh.scale.setScalar(SIZE); envScene.add(mesh);

  const env = { enabled: false, intensity, hemiCut, texture: null, refreshes: 0, lastSig: '' };
  let target = null, since = 0, scan = 0;
  const seen = new Set();

  const signature = () => {
    const u = base.uniforms, q = (c) => `${Math.round(c.r * 48)},${Math.round(c.g * 48)},${Math.round(c.b * 48)}`;
    return `${q(u.uTop.value)}|${q(u.uBottom.value)}|${Math.round(u.uCover.value * 20)}|${q(u.uCloudCol.value)}|${Math.round(u.uFlash.value * 10)}`;
  };
  function refresh(force = false) {
    if (!env.enabled) return false;
    const sig = signature();
    if (!force && sig === env.lastSig) return false;
    env.lastSig = sig;
    const u = base.uniforms, m = mat.uniforms;
    m.uTop.value.copy(u.uTop.value); m.uBottom.value.copy(u.uBottom.value); m.uCover.value = u.uCover.value;
    m.uCloudCol.value.copy(u.uCloudCol.value); m.uFlash.value = u.uFlash.value;
    const next = pmrem.fromScene(envScene, 0, 0.1, 100);
    scene.environment = next.texture;
    if (target) target.dispose();
    target = next; env.texture = next.texture; env.refreshes++;
    return true;
  }
  const applyMaterials = () => { seen.clear(); return scaleSceneEnv(scene, env.enabled ? env.intensity : 1, seen); };
  const applyHemi = () => { sky.state.hemiCut = env.enabled ? env.hemiCut : 0; sky.setTimeOfDay(sky.state.hour); };

  env.setEnabled = (on) => {
    on = !!on; if (on === env.enabled) return env.enabled;
    env.enabled = on;
    if (on) refresh(true); else { scene.environment = null; if (target) { target.dispose(); target = null; env.texture = null; } env.lastSig = ''; }
    applyMaterials(); applyHemi(); return env.enabled;
  };
  env.set = ({ intensity: i, hemiCut: h } = {}) => { if (i !== undefined) env.intensity = i; if (h !== undefined) env.hemiCut = h; applyMaterials(); applyHemi(); };
  env.update = (dt) => {
    if (!env.enabled) return;
    since += dt; scan += dt;
    if (since >= interval) { since = 0; refresh(); }
    if (scan >= 1) { scan = 0; applyMaterials(); }          // matériaux créés après coup (tuiles, bâtiments chargés plus tard)
  };
  env.dispose = () => { env.setEnabled(false); pmrem.dispose(); mat.dispose(); mesh.geometry.dispose(); };
  if (enabled) env.setEnabled(true);
  return env;
}

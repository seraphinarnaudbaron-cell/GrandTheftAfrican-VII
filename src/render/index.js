// Module Rendu 3D (Boris). Point d'entrée : init(game) puis update(dt) à chaque image.
// API complète documentée dans claude/boris.md (section « Infos pour les autres »).
import * as THREE from './three.js';
import { createCameraRig } from './cameras.js';
import { createSky } from './sky.js';
import { createSkyEnvironment, scaleSceneEnv } from './envmap.js';
import { createGpuTimer } from './gputimer.js';
import { createPost } from './post.js';
import { createWorldView, useArt, setVehicleDetail, setExternalPolicy } from './world.js';
import { createRain } from './rain.js';
import { createPoliceView } from './police.js';
export { scaleSceneEnv };
export { makeLOD, makeInstanced, makeInstancedGrid, makeInstancedGridLOD, makeInstancedGridFromObject, estimateDrawCalls, createDistanceCuller, SECTOR_BUDGET, checkSectorBudget } from './lod.js';

export { THREE };

export const render = {
  THREE,
  renderer: null,
  scene: null,
  camera: null,
  rig: null,
  sky: null,
  canvas: null,
  autoRender: true,
  adaptive: true,           // coupe le post-traitement si le jeu est trop lent (render.adaptive = false pour désactiver)
  post: null,
  world: null,
  police: null,
  rain: null,
  stats: { calls: 0, triangles: 0, fps: 0, frameMs: 0, frameMsMax: 0, fpsRaw: 0, gpuMs: null, gpuPassMs: null, geometries: 0, textures: 0, programs: 0, externalVehicles: 0 },   // externalVehicles : véhicules en modèle importé (plafond de setExternalPolicy) ; frameMs / fpsRaw : horloge réelle, NON écrêtés (contrairement à dt)
};

let game = null;
let fpsAcc = 0, fpsFrames = 0, lastNow = 0, msAcc = 0, msMax = 0;
const unsub = [];

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  render.renderer.setSize(w, h);
  render.post?.setSize(w, h);
  render.camera.aspect = w / h;
  render.camera.updateProjectionMatrix();
}

/** L'événement vehicle:enter / vehicle:exit concerne-t-il le joueur ? (characterId « player », ou véhicule marqué inVehicle). */
/** combat:cover (Iris) : seul l'abri du JOUEUR (`byPlayer`) décale la caméra ; la sortie (`state: "leave"`) la recentre. Retourne vrai si l'événement a été pris en compte. */
export function applyCoverEvent(rig, d) {
  if (!rig || !d || !d.byPlayer) return false;
  rig.setCover(d.state === 'enter' ? d.normal : null);
  return true;
}

export function isPlayerVehicleEvent(game, d) {
  if (!d) return false;
  if (d.characterId === 'player') return true;
  const inV = game && game.state && typeof game.state.get === 'function' ? game.state.get('inVehicle') : undefined;
  return inV !== undefined && inV !== null && d.vehicleId !== undefined && inV === d.vehicleId;
}

/**
 * @param {object} g  objet `game` d'Ada (tous les champs sont optionnels ici).
 * @param {object} [opts]
 * @param {HTMLElement} [opts.parent]      où insérer le canvas (défaut : document.body)
 * @param {number} [opts.pixelRatioMax]    plafond du pixel ratio (défaut 2)
 * @param {boolean} [opts.shadows]         ombres du soleil (défaut true)
 * @param {boolean} [opts.pointerLock]     clic sur le canvas = capture souris pour orienter la caméra (défaut true)
 */
export function init(g, opts = {}) {
  game = g || {};
  const { parent = document.body, pixelRatioMax = 2, shadows = true, pointerLock = true, postProcessing = true, skyEnvironment = false } = opts;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioMax));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.info.autoReset = false;   // on remet à zéro nous-mêmes pour compter scène + ombres, pas seulement la dernière passe
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  parent.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 2200);
  camera.position.set(0, 5, 10);

  render.renderer = renderer;
  render.scene = scene;
  render.camera = camera;
  render.canvas = renderer.domElement;
  render.rig = createCameraRig(camera);
  render.post = createPost(renderer);
  render.post.enabled = postProcessing;
  render.sky = createSky(scene);
  renderer.toneMappingExposure = render.sky.state.exposure;
  render.gpu = createGpuTimer(renderer);   // éteint par défaut : render.gpu.enable(true) ; render.gpu.supported dit si l'extension existe
  if (render.post) render.post.gpu = render.gpu;
  render.skyEnv = createSkyEnvironment(renderer, scene, render.sky, { enabled: skyEnvironment });   // #328 : environnement de ciel sur toute la scène (désactivé par défaut tant que non validé)

  render.rain = createRain(scene);
  render.world = createWorldView(game, render);
  render.police = createPoliceView(game, render);   // hélicoptères, herses, agents à pied (Jules, #191)   // véhicules, feux, visibilité, sonde de sol

  // Expose le rendu aux autres modules via game.
  game.render = render;
  game.scene = scene;
  game.camera = camera;

  const h0 = game.state && typeof game.state.get === 'function' ? game.state.get('hour') : undefined;
  if (typeof h0 === 'number') setTimeOfDay(h0);
  const r0 = game.state && typeof game.state.get === 'function' ? game.state.get('rain') : undefined;
  if (typeof r0 === 'number') setRain(r0);

  window.addEventListener('resize', resize);
  unsub.push(() => window.removeEventListener('resize', resize));

  if (pointerLock) {
    const onClick = () => { if (document.pointerLockElement !== render.canvas) render.canvas.requestPointerLock?.(); };
    const onMove = (e) => { if (document.pointerLockElement === render.canvas) render.rig.look(e.movementX, e.movementY); };
    render.canvas.addEventListener('click', onClick);
    document.addEventListener('mousemove', onMove);
    unsub.push(() => { render.canvas.removeEventListener('click', onClick); document.removeEventListener('mousemove', onMove); });
  }

  // Branchement sur le bus d'événements d'Ada s'il existe (noms en module:action).
  const on = (name, fn) => {
    // Bus d'Ada : game.on(nom, fn) renvoie une fonction de désabonnement.
    const ev = typeof game.on === 'function' ? game : (game.events || game.bus);
    if (ev && typeof ev.on === 'function') { const off = ev.on(name, fn); if (typeof off === 'function') unsub.push(off); }
  };
  on('state:hour', (d) => { if (d && typeof d.value === 'number') setTimeOfDay(d.value); });   // convention Gaia/Opale : game.state.set('hour', h)
  on('time:update', (d) => { if (d && typeof d.hours === 'number') setTimeOfDay(d.hours); });
  on('time:hour', (d) => { const h = typeof d === 'number' ? d : d && d.hours; if (typeof h === 'number') setTimeOfDay(h); });
  // rig.vehicleId : véhicule que la caméra suit (la sonde de collision l'ignore pour ne pas se cogner dedans).
  // Seul le véhicule du JOUEUR compte : les conducteurs du trafic émettent aussi vehicle:enter / vehicle:exit.
  on('vehicle:enter', (d) => {
    if (!isPlayerVehicleEvent(game, d)) return;
    if (d.vehicle) setCameraTarget(d.vehicle);
    render.rig.vehicleId = d.vehicleId; render.rig.setCover(null); setCameraMode('car');
  });
  on('vehicle:exit', (d) => {
    if (!isPlayerVehicleEvent(game, d)) return;
    render.rig.vehicleId = undefined; if (d.player) setCameraTarget(d.player); setCameraMode('follow');
  });
  on('player:spawn', (d) => { if (d && d.player) setCameraTarget(d.player); });
  // Abri du joueur (Iris, #325) : la caméra passe à l'épaule opposée au mur (cameras.js, `setCover`) et revient à la sortie.
  on('combat:cover', (d) => applyCoverEvent(render.rig, d));
  on('player:aim', (d) => { if (render.rig.mode !== 'car') setCameraMode(d && d.aiming ? 'aim' : 'follow'); });
  on('camera:look', (d) => { if (d) render.rig.look(d.dx || 0, d.dy || 0); });
  on('camera:shake', (d) => render.rig.shake(d && d.amp, d && d.duration));
  on('player:underwater', (d) => setUnderwater(!!(d && d.underwater)));   // Cleo : tête sous la surface
  on('weather:lightning', (d) => flashLightning(d && typeof d.strength === 'number' ? d.strength : 1));
  on('state:rain', (d) => { if (d && typeof d.value === 'number') setRain(d.value); });
  on('weather:change', (d) => { if (d && typeof d.rain === 'number') setRain(d.rain); });
  on('weather:update', (d) => { if (d) setWeather(d); });
  on('screen:effects', (d) => setScreenEffects(d));
  on('camera:mode', (d) => setCameraMode(typeof d === 'string' ? d : d && d.mode));

  return render;
}

function emit(name, data) {
  const ev = typeof game?.emit === 'function' ? game : game?.events;
  ev?.emit?.(name, data);
}

// ---- API publique ---------------------------------------------------------

/**
 * Ajoute un Object3D à la scène.
 * ATTENTION aux ombres : par défaut `castShadow` et `receiveShadow` sont forcés à VRAI sur tous les maillages (la plupart des modules veulent des
 * ombres et Three les désactive par défaut). Pour les contrôler : `{ castShadow: false }` (appliqué à tous les maillages), ou
 * `{ keepShadows: true }` pour NE RIEN toucher et garder les réglages déjà posés sur chaque maillage (niveaux de détail, bâtiments dont seul le
 * niveau proche projette une ombre : ils doivent se régler eux-mêmes avant l'appel). `keepShadows` l'emporte sur les deux autres options.
 */
export function addToScene(obj, { castShadow = true, receiveShadow = true, keepShadows = false } = {}) {
  if (!keepShadows) obj.traverse?.((o) => { if (o.isMesh) { o.castShadow = castShadow; o.receiveShadow = receiveShadow; } });
  render.scene.add(obj);
  return obj;
}
export function removeFromScene(obj) { render.scene.remove(obj); }

/** Cible de la caméra : Object3D ou { position: Vector3, heading?: number, speed?: number }. */
export function setCameraTarget(target, { snap = false } = {}) {
  render.rig.setTarget(target);
  if (snap) render.rig.snap();
}
/** 'follow' (à pied) | 'aim' (visée) | 'car' (poursuite) | 'free'. */
export function setCameraMode(mode) { render.rig.setMode(mode); emit('camera:modeChanged', { mode: render.rig.mode }); }
export function getCameraYaw() { return render.rig.getYaw(); }
export function getCameraForward(out) { return render.rig.getForward(out); }
export function getCameraRight(out) { return render.rig.getRight(out); }
export function shakeCamera(amp, duration) { render.rig.shake(amp, duration); }

let lastHour = NaN, forceSky = false;
/** Heure de jeu 0..24 : pilote ciel, soleil, brouillard, exposition. */
export function setTimeOfDay(hours) {
  const h = ((hours % 24) + 24) % 24;
  if (Math.abs(h - lastHour) < 1e-4 && !forceSky) return;   // state:hour et time:update arrivent ensemble : un seul calcul
  lastHour = h; forceSky = false;
  const exp = render.sky.setTimeOfDay(hours);
  render.renderer.toneMappingExposure = exp;
}

/** Météo (pilotée par Opale) : overcast 0..1 (ciel couvert), fogScale (1 = normal, 0.3 = brouillard épais). */
export function setWeather(w) { render.renderer.toneMappingExposure = render.sky.setWeather(w); }

/**
 * Décor fixe : calcule la matrice une dernière fois puis coupe la mise à jour automatique (économise le calcul de matrice à chaque image).
 * À appeler APRÈS avoir placé l'objet (position, rotation, échelle) et l'avoir ajouté à la scène ; ne plus le déplacer ensuite
 * (ou remettre `matrixAutoUpdate = true`). Réservé aux objets qui ne bougent jamais (terrain, bâtiments, mobilier urbain).
 */
export function freezeStatic(obj) {
  obj.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  obj.updateMatrixWorld(true);
  return obj;
}

/** Groupes à niveaux de détail par distance (`makeInstancedGridLOD`) : mis à jour à chaque image avec la position de la caméra. Renvoie la fonction de désinscription. */
const lodGroups = new Set();
export function registerLOD(group) { lodGroups.add(group); return () => lodGroups.delete(group); }

/** Un point (monde, en mètres) est-il dans le champ de la caméra ? Pour éviter les apparitions visibles (police, trafic). */
export function isVisible(x, y, z, radius = 6) { return render.world ? render.world.isVisible(x, y, z, radius) : true; }

/** Éclair (Opale : orage) : `render.flashLightning(strength 0..1)` ou événement `weather:lightning {strength}`. */
export function flashLightning(strength = 1) { render.sky?.flash(strength); }

/** Pluie 0..1 (Opale : game.state.get('rain') ou événement weather:change). Dessinée en 1 draw call, effacée sous un abri. */
export function setRain(v) { render.rain?.setRain(v); }
/** Couleurs et lumières du ciel de l'image courante (objet réutilisé, lecture seule) : zenith, horizon, fog, hemiSky, hemiGround, sun, sunIntensity, sunDir, cover, night. */
export function getSkyColors() { return render.sky.colors(); }

/** Sous l'eau (Cleo : player:underwater) : filtre bleuté, brouillard dense, ciel masqué ; revient à l'état précédent en sortant. */
let fxBeforeWater = null;
export function setUnderwater(on) {
  if (!render.sky) return;
  render.sky.setUnderwater(!!on);
  const u = render.post && render.post.uniforms;
  if (u) {
    if (on && !fxBeforeWater) fxBeforeWater = { s: u.uSaturation.value, v: u.uVignette.value, t: u.uTint.value.getHex(), a: u.uTintAmount.value };
    if (on) setScreenEffects({ tint: 0x3f98c0, tintAmount: 0.55, saturation: 0.8, vignette: 0.55 });
    else if (fxBeforeWater) { setScreenEffects({ tint: fxBeforeWater.t, tintAmount: fxBeforeWater.a, saturation: fxBeforeWater.s, vignette: fxBeforeWater.v }); fxBeforeWater = null; }
  }
  render.renderer.toneMappingExposure = render.sky.state.exposure;
}

/** Réglages graphiques (Rosa) : résolution max, ombres, post-traitement. */
export function setPixelRatioMax(n) {
  if (!render.renderer) return;
  render.pixelRatioMax = Math.max(0.5, +n || 1);
  render.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, render.pixelRatioMax));
  resize();
}
export function setShadows(on) { if (render.sky) render.sky.sun.castShadow = !!on; }
export function setPostProcessing(on) { if (render.post) { render.post.enabled = !!on; render.adaptive = !!on; } }
/** Bloom (halo des lumières) : `{ strength: 0..1, threshold }` ; `strength: 0` (défaut) = désactivé et sans aucune passe. Coupé en premier si le jeu est lent. */
export function setBloom(o) { render.post?.setBloom(o); }
export function setClouds(on) { render.sky?.setClouds(!!on); }

/** Effets d'écran : { vignette, saturation, contrast, tint: 0xRRGGBB, tintAmount: 0..1 } (ex. dégâts = tint rouge). */
export function setScreenEffects(fx = {}) {
  const u = render.post?.uniforms; if (!u) return;
  if ('vignette' in fx) u.uVignette.value = fx.vignette;
  if ('saturation' in fx) u.uSaturation.value = fx.saturation;
  if ('contrast' in fx) u.uContrast.value = fx.contrast;
  if ('tint' in fx) u.uTint.value.set(fx.tint);
  if ('tintAmount' in fx) u.uTintAmount.value = fx.tintAmount;
}

/** Fournit un test de collision caméra : (origin, dirNormalisée, maxDist) => distance | null. À brancher sur Nils. */
export function setCameraCollisionProbe(fn) { render.rig.setCollisionProbe(fn); }

/** Dessine l'image courante (appelé automatiquement par update si autoRender). */
export function draw() {
  const r = render.renderer;
  r.info.reset();
  render.gpu?.frame();
  if (render.post) render.post.render(render.scene, render.camera); else r.render(render.scene, render.camera);
  const extra = render.post && render.post.enabled ? 1 + render.post.bloomPasses : 0;   // les passes plein écran (finale + bloom) ne sont pas de la scène
  render.stats.calls = r.info.render.calls - extra;
  render.stats.triangles = r.info.render.triangles - 2 * extra;
  // Mémoire GPU suivie par Three (doit redescendre quand un objet est retiré et libéré) : overlay de Tess, mesures de d1.
  render.stats.geometries = r.info.memory.geometries; render.stats.textures = r.info.memory.textures; render.stats.programs = r.info.programs ? r.info.programs.length : 0;
  // Véhicules en modèle importé, la seule catégorie que le plafond `max` régule (bâtiments, personnages et décor importés ont leurs propres budgets) : garde-fou de budget (#247).
  render.stats.externalVehicles = render.world && typeof render.world.externalCount === 'function' ? render.world.externalCount() : 0;
  if (render.gpu) { render.gpu.collect(performance.now()); render.stats.gpuMs = render.gpu.gpuMs; render.stats.gpuPassMs = render.gpu.passMs; }   // temps GPU réel (null si absent/éteint)
}

/** update(dt) : caméra + ciel (dt réel, module non pausable). */
export function update(dt) {
  if (!render.renderer) return;
  render.rig.update(dt);
  render.sky.update(dt);
  render.skyEnv?.update(dt);
  render.world?.update(dt);
  for (const g of lodGroups) g.update(render.camera.position);
  render.police?.update(dt);
  const p = render.rig.target && render.rig.target.position ? render.rig.target.position : render.camera.position;
  render.sky.follow(p, render.camera.position, render.rig.target && typeof render.rig.target.heading === 'number' ? render.rig.target.heading : 0);
  updateShade(dt, p);
  render.sky.setLegActive(render.rig.mode !== 'car' && render.rig.mode !== 'cockpit');   // appoint des jambes : à pied seulement
  render.sky.setPostActive(!!(render.post && render.post.enabled));   // ambiance relevée quand le post-traitement est coupé (#213, mesure d'Urus)
  if (render.post) render.post.uniforms.uFloor.value.setRGB(0.0035, 0.0040, 0.0060).multiplyScalar(1 + 1.5 * render.sky.state.night);   // plancher plus haut la nuit (#213)
  // Brouillard lié à la hauteur de la caméra au-dessus de sa cible : 1× au sol, jusqu'à 4× à 85 m et plus.
  const alt = render.camera.position.y - (render.rig.target && render.rig.target.position ? render.rig.target.position.y : 0);
  const vs = 1 + 3 * Math.min(1, Math.max(0, (alt - 25) / 60));
  render.sky.setViewScale(render.sky.state.viewScale + (vs - render.sky.state.viewScale) * Math.min(1, dt * 2));
  if (render.post) {   // flou de vitesse en voiture, proportionnel à la vitesse (m/s)
    const u = render.post.uniforms.uSpeedBlur;
    const want = render.rig.mode === 'car' ? Math.min(1, Math.max(0, (render.rig.speed - 15) / 35)) : 0;
    u.value += (want - u.value) * Math.min(1, dt * 4);
  }
  updateRain(dt);
  // Temps d'image réel (performance.now), sans l'écrêtage à 0,1 s de l'horloge du jeu : fiable même sous 10 FPS.
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (lastNow) { const ms = now - lastNow; msAcc += ms; if (ms > msMax) msMax = ms; }
  lastNow = now;
  fpsAcc += dt; fpsFrames++;
  if (fpsAcc >= 0.5) {
    render.stats.fps = Math.round(fpsFrames / fpsAcc);
    if (fpsFrames > 0 && msAcc > 0) { render.stats.frameMs = +(msAcc / fpsFrames).toFixed(2); render.stats.fpsRaw = +(1000 / render.stats.frameMs).toFixed(1); render.stats.frameMsMax = +msMax.toFixed(1); }
    fpsAcc = 0; fpsFrames = 0; msAcc = 0; msMax = 0;
    adaptQuality(0.5);
  }
}

// Ombre sous le joueur (#213, mesure d'Urus) : un rayon vers le soleil (physique de Nils) toutes les 0,25 s : s'il rencontre un obstacle, le joueur est à l'ombre
// et l'appoint bas des jambes s'allume ; lissé pour éviter le clignotement. Sans physique : on considère le sol éclairé (appoint éteint de jour).
let shadeT = 0, shadeTarget = 0;
function updateShade(dt, p) {
  shadeT -= dt;
  if (shadeT <= 0) {
    shadeT = 0.25;
    const phys = game && game.physics, d = render.sky.sun._dir;
    if (phys && typeof phys.raycast === 'function' && d && render.sky.state.night < 0.5 && !(render.rig.target && render.rig.target.inVehicle)) {
      const hit = phys.raycast({ x: p.x, y: p.y + 1.0, z: p.z }, { x: d.x, y: d.y, z: d.z }, 150);
      shadeTarget = typeof hit === 'number' ? 1 : 0;
    } else shadeTarget = 0;
  }
  const k = render.sky.state.shade + (shadeTarget - render.sky.state.shade) * Math.min(1, dt * 6);
  if (Math.abs(k - render.sky.state.shade) > 1e-3) render.sky.setShade(k);
}

/** Abri contre la pluie : deux rayons verticaux (physique de Nils, 40 m) ; la caméra est à plusieurs mètres AU-DESSUS du joueur, donc sous un auvent plus bas qu'elle
 *  le rayon de la caméra ne touche rien : on lance aussi un rayon depuis la tête du joueur (ou le toit du véhicule piloté, sans se toucher lui-même). */
export function computeShelter(game, camera, rig) {
  const phys = game && game.physics;
  if (!phys || typeof phys.raycast !== 'function') return { camera: false, target: false, any: false };
  const up = { x: 0, y: 1, z: 0 };
  const camHit = typeof phys.raycast({ x: camera.x, y: camera.y, z: camera.z }, up, 40) === 'number';
  let tgtHit = false;
  const t = rig && rig.target && rig.target.position;
  if (t && Number.isFinite(t.x) && Number.isFinite(t.y) && Number.isFinite(t.z)) {
    const inCar = rig.vehicleId !== undefined && rig.vehicleId !== null;
    const head = { x: t.x, y: t.y + (inCar ? 2.2 : 1.9), z: t.z };
    if (head.y < camera.y + 40) tgtHit = typeof phys.raycast(head, up, 40, inCar ? { ignoreVehicleId: rig.vehicleId } : undefined) === 'number';
  }
  return { camera: camHit, target: tgtHit, any: camHit || tgtHit };
}

// Abri : toutes les 0,25 s ; sous un toit, un auvent, dans un tunnel, la pluie s'efface. `render.shelter` = dernier résultat de computeShelter (lisible par Opale et les autres).
let shelterT = 0, sheltered = false;
function updateRain(dt) {
  if (!render.rain) return;
  shelterT -= dt;
  if (shelterT <= 0 && render.rain.state.rain > 0) {
    shelterT = 0.25;
    render.shelter = computeShelter(game, render.camera.position, render.rig);
    sheltered = render.shelter.any;
  }
  render.rain.update(dt, render.camera.position, { sheltered, light: render.sky.hemi.intensity / 1.4 });
}

// Qualité adaptative : si le jeu reste sous LOW_FPS pendant LOW_SECONDS, on coupe le post-traitement (coût en fill-rate :
// cible HDR MSAA). Jamais de remontée automatique, pour éviter le va-et-vient. Les véhicules de D5 ont le même nombre de
// draw calls que notre maillage simple : plus de repli automatique des véhicules (setVehicleDetail('simple') reste manuel).
const LOW_FPS = 28, LOW_SECONDS = 3;
let lowFor = 0;
function adaptQuality(step) {
  if (!render.adaptive) { lowFor = 0; return; }
  const bloomOn = render.post && render.post.uniforms.uBloom.value > 0;
  const postOn = render.post && render.post.enabled, cloudsOn = render.sky && render.sky.dome.material.uniforms.uCloudQ.value > 0.5;
  if (!postOn && !cloudsOn && !bloomOn) { lowFor = 0; return; }
  lowFor = render.stats.fps < LOW_FPS ? lowFor + step : 0;
  if (lowFor < LOW_SECONDS) return;
  lowFor = 0;
  // Étape 1 : post-traitement ; étape 2 : nuages (le ciel reste un dégradé avec soleil / lune) ; jamais de remontée automatique.
  if (bloomOn && postOn) { render.post.setBloom({ strength: 0 }); emit('render:quality', { bloom: false, reason: 'fps', fps: render.stats.fps }); }
  else if (postOn) { render.post.enabled = false; emit('render:quality', { post: false, reason: 'fps', fps: render.stats.fps }); }
  else { render.sky.setClouds(false); emit('render:quality', { clouds: false, reason: 'fps', fps: render.stats.fps }); }
}

/** lateUpdate(dt) : dessine, après tous les update des autres modules (hook d'Ada). */
export function lateUpdate() {
  if (render.renderer && render.autoRender) draw();
}

export function dispose() {
  render.rain?.dispose();
  render.police?.dispose();
  unsub.splice(0).forEach((f) => f());
  render.world?.dispose();
  render.renderer?.dispose();
  render.canvas?.remove();
}

Object.assign(render, { addToScene, removeFromScene, setCameraTarget, setCameraMode, getCameraYaw, getCameraForward, getCameraRight, shakeCamera, setTimeOfDay, setWeather, setRain, getSkyColors, setUnderwater, flashLightning, freezeStatic, isVisible, registerLOD, useArt, setExternalPolicy, setVehicleDetail, setPixelRatioMax, setShadows, setPostProcessing, setClouds, setBloom, setScreenEffects, setCameraCollisionProbe, draw, update, lateUpdate, dispose });

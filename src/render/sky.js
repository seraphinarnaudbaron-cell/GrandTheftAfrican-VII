// Ciel, soleil, lumières, brouillard pilotés par l'heure de jeu (0 à 24).
// Opale possède l'horloge ; ici on ne fait que traduire une heure en éclairage.
import * as THREE from './three.js';

// Points clés : heure -> couleurs et intensités. Interpolés linéairement.
const KEYS = [
  { h: 0,  top: 0x040815, bottom: 0x14203f, fog: 0x14203f, sun: 0x6f86c8, sunI: 0.0,  hemiI: 0.8, exp: 1.0 },
  { h: 5,  top: 0x0b1535, bottom: 0x2b2f55, fog: 0x2b2f55, sun: 0xff9a5c, sunI: 0.0,  hemiI: 0.9, exp: 1.0 },
  { h: 6.5,top: 0x3a5a9a, bottom: 0xff9966, fog: 0xe9a07a, sun: 0xffb27a, sunI: 0.9,  hemiI: 1.45, exp: 1.0 },
  { h: 9,  top: 0x3f86d6, bottom: 0xbcd8f0, fog: 0xbcd0e2, sun: 0xfff2dc, sunI: 2.2,  hemiI: 1.5,  exp: 1.0 },
  { h: 13, top: 0x2f78d0, bottom: 0xcfe3f5, fog: 0xc6d9ea, sun: 0xffffff, sunI: 2.6,  hemiI: 1.6,  exp: 1.0 },
  { h: 17, top: 0x3a78c4, bottom: 0xf0d9b0, fog: 0xe3cfae, sun: 0xffe2b0, sunI: 2.0,  hemiI: 1.4, exp: 1.0 },
  { h: 19.5,top:0x3b3f7a, bottom: 0xff7a4a, fog: 0xd0765a, sun: 0xff7b3a, sunI: 0.8,  hemiI: 1.35,  exp: 0.98 },
  { h: 21, top: 0x0b1230, bottom: 0x2a2347, fog: 0x2a2347, sun: 0x6f86c8, sunI: 0.0,  hemiI: 0.8,  exp: 1.0 },
  { h: 24, top: 0x040815, bottom: 0x14203f, fog: 0x14203f, sun: 0x6f86c8, sunI: 0.0,  hemiI: 0.8, exp: 1.0 },
];

// Brouillard de distance : cache la fin du monde (carte de 3400 m de diagonale chez Elsa) et les chunks non chargés.
const FOG_NEAR = 250, FOG_FAR = 1400;
const _a = new THREE.Color();
const _b = new THREE.Color();

function sample(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
  const k0 = KEYS[i], k1 = KEYS[i + 1];
  const t = (h - k0.h) / (k1.h - k0.h);
  const col = (key) => new THREE.Color().copy(_a.set(k0[key])).lerp(_b.set(k1[key]), t);
  const num = (key) => k0[key] + (k1[key] - k0[key]) * t;
  return {
    top: col('top'), bottom: col('bottom'), fog: col('fog'), sun: col('sun'),
    sunI: num('sunI'), hemiI: num('hemiI'), exp: num('exp'),
  };
}

export function createSky(scene, { shadowSize = 2048, shadowRange = 120 } = {}) {
  // Dôme de ciel en dégradé vertical (shader minimal, suit la caméra).
  // Dôme : dégradé + nuages (bruit fractal, dérive lente) + disque du soleil / de la lune, le tout dans un seul fragment shader.
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() }, uFlash: { value: 0 },
      uTime: { value: 0 }, uCloudQ: { value: 1 }, uCover: { value: 0.35 }, uCloudCol: { value: new THREE.Color(1, 1, 1) },
      uBodyDir: { value: new THREE.Vector3(0, 1, 0) }, uBodyCol: { value: new THREE.Color(1, 1, 1) }, uBodyVis: { value: 0 }, uBodyIsMoon: { value: 0 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uTop; uniform vec3 uBottom; uniform float uFlash, uTime, uCloudQ, uCover, uBodyVis, uBodyIsMoon; uniform vec3 uCloudCol, uBodyCol, uBodyDir; varying vec3 vDir;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int k = 0; k < 3; k++) { s += a * vnoise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vDir);
        float t = smoothstep(-0.05, 0.75, d.y);
        vec3 c = mix(uBottom, uTop, t);
        // Soleil / lune : disque net + halo.
        float cb = clamp(dot(d, normalize(uBodyDir)), -1.0, 1.0), ang = acos(cb);
        float disc = smoothstep(0.034, 0.028, ang) * uBodyVis;
        float glow = exp(-ang * mix(9.0, 20.0, uBodyIsMoon)) * mix(0.35, 0.18, uBodyIsMoon) * uBodyVis;
        c += uBodyCol * (disc * mix(6.0, 1.6, uBodyIsMoon) + glow);
        // Nuages : plan projeté, dérive lente, fondus vers l'horizon ; couverture pilotée par la météo.
        if (d.y > 0.0 && uCloudQ > 0.5) {
          vec2 p = d.xz / (d.y + 0.18) * 1.5 + vec2(uTime * 0.012, uTime * 0.005);
          float n = fbm(p);
          float cov = smoothstep(1.02 - uCover, 1.02 - uCover + 0.3, n);
          cov *= smoothstep(0.0, 0.2, d.y);
          vec3 cc = uCloudCol * (1.0 - 0.3 * cov * smoothstep(0.45, 0.8, n));        // dessous plus sombre dans les cœurs épais
          c = mix(c, cc, cov * (1.0 - 0.75 * disc));
        }
        c = mix(c, vec3(0.8, 0.86, 1.0), uFlash * 0.85);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), skyMat);
  dome.name = 'sky-dome';
  dome.scale.setScalar(1800);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  scene.add(dome);

  // Étoiles : visibles seulement la nuit.
  const starGeo = new THREE.BufferGeometry();
  const N = 700, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * Math.PI * 2, v = Math.acos(Math.random() * 0.95 + 0.05);
    pos.set([Math.cos(u) * Math.sin(v) * 1700, Math.cos(v) * 1700, Math.sin(u) * Math.sin(v) * 1700], i * 3);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.name = 'sky-stars';
  stars.frustumCulled = false;
  scene.add(stars);

  const hemi = new THREE.HemisphereLight(0xbcd8f0, 0x4a4036, 0.8);
  scene.add(hemi);
  // Lumière d'appoint du joueur (#213) : toujours présente (le nombre de lumières ne change jamais : pas de recompilation des shaders), intensité nulle de jour.
  const fill = new THREE.PointLight(0xa4b8ee, 0, 18, 2); fill.name = 'player-fill'; scene.add(fill);
  // Appoint BAS et PROCHE (jambes, #213 suite, mesure d'Urus) : 1 m devant le joueur, 0,7 m de haut (à mi-jambe : plus bas, la lumière dessine une tache blanche sur l'asphalte), portée 5 ; actif seulement à l'ombre ou la nuit (jamais sur un sol éclairé directement par le soleil : il détruirait la lisibilité qui existe).
  const legFill = new THREE.PointLight(0xffffff, 0, 5, 2); legFill.name = 'player-leg-fill'; scene.add(legFill);

  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const c = sun.shadow.camera;
  c.left = -shadowRange; c.right = shadowRange; c.top = shadowRange; c.bottom = -shadowRange;
  c.near = 1; c.far = 600;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.5;
  scene.add(sun, sun.target);

  scene.fog = new THREE.Fog(0xc6d9ea, FOG_NEAR, FOG_FAR);

  const state = { hour: 12, exposure: 1, overcast: 0, fogScale: 1, viewScale: 1, underwater: false, postActive: true, night: 0, shade: 0, legOn: true, smog: 0, hemiBase: 0.8, hemiCut: 0, flashT: -1, flashAmp: 0, flash: 0 };
  const HAZE = new THREE.Color(0x9c8a5a);
  const MOON = new THREE.Color(0x5b72a8), MOON_GROUND = new THREE.Color(0x232c44), FILL_MAX = 9, LEG_MAX = 3.2;   // ambiance lunaire (nuit, aube, crépuscule) et lumière d'appoint du joueur
  const WATER = new THREE.Color(0x1f6a8a);
  const focus = new THREE.Vector3();

  function setTimeOfDay(hour) {
    state.hour = ((hour % 24) + 24) % 24;
    const s = sample(state.hour);
    const sunBase = s.sunI;   // intensité du soleil avant météo : sert à savoir s'il fait nuit (le ciel couvert ne doit pas teinter la journée en lunaire)
    // Smog : voile jaune-brun, contraste réduit, soleil atténué (GTA V « Smog »).
    if (state.smog > 0) { const m = state.smog; s.top.lerp(HAZE, 0.35 * m); s.bottom.lerp(HAZE, 0.6 * m); s.fog.lerp(HAZE, 0.6 * m); s.sunI *= 1 - 0.3 * m; }
    // Météo : ciel couvert = couleurs grisées, soleil atténué, brouillard plus proche.
    const o = state.overcast, grey = new THREE.Color(0.55, 0.57, 0.6);
    if (o > 0) {
      const lum = (c) => { const l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722; return grey.clone().multiplyScalar(Math.min(1, l * 1.6 + 0.15)); };
      for (const k of ['top', 'bottom', 'fog']) s[k].lerp(lum(s[k]), o * 0.8);
      s.sunI *= 1 - 0.75 * o; s.hemiI *= 1 + 0.25 * o;
    }
    applyFog();
    skyMat.uniforms.uTop.value.copy(s.top);
    skyMat.uniforms.uBottom.value.copy(s.fog);          // l'horizon du ciel reprend exactement la couleur du brouillard (coupure à 1400 m invisible)
    scene.fog.color.copy(s.fog);
    if (state.underwater) {   // sous l'eau : brouillard bleu-vert (plus sombre la nuit), pas de ciel ni d'étoiles
      scene.fog.color.copy(WATER).multiplyScalar(0.3 + 0.7 * Math.min(1, s.hemiI / 1.5));
      scene.background = scene.fog.color.clone();
    } else scene.background = null;
    dome.visible = !state.underwater; stars.visible = !state.underwater;
    // Sans post-traitement (jeu lent), le relèvement des ombres n'agit pas : on le compense par l'ambiance, proportionnellement à l'obscurité (nulle en plein jour).
    const nightK = Math.min(1, Math.max(0, 1 - sunBase / 1.2));
    state.hemiBase = s.hemiI * (state.postActive ? 1 : 1 + 2.6 * nightK) * (1 - state.hemiCut * (1 - nightK)); hemi.intensity = state.hemiBase + 3 * state.flash;   // hemiCut : part de l'ambiance reprise par l'environnement de ciel (envmap.js), nulle la nuit
    hemi.color.copy(s.top).lerp(s.bottom, 0.4).lerp(new THREE.Color(0xffffff), 0.25);
    hemi.groundColor.copy(s.fog).multiplyScalar(0.55);
    // Plancher d'ambiance (#213) : sans soleil, l'ambiance prend une teinte lunaire lisible au lieu d'un quasi-noir.
    state.night = Math.min(1, Math.max(0, 1 - sunBase / 1.2));
    hemi.color.lerp(MOON, state.night * 0.9); hemi.groundColor.lerp(MOON_GROUND, state.night);
    fill.intensity = FILL_MAX * state.night;
    updateLegFill();   // rebond du sol : reprend la teinte de l'horizon
    sun.color.copy(s.sun);
    if (state.smog > 0) { hemi.color.lerp(HAZE, 0.45 * state.smog); hemi.groundColor.lerp(HAZE, 0.3 * state.smog); sun.color.lerp(HAZE, 0.3 * state.smog); }   // la lumière aussi jaunit
    sun.intensity = s.sunI;
    // Soleil : jour 6 h -> 18 h (arc complet). Nuit : lune faible, arc de 20 h à 4 h ;
    // entre 18-20 h et 4-6 h on reste bas sur l'horizon (crépuscule / aube).
    const h = state.hour;
    const day = h >= 6 && h < 18;
    let elev, azim;
    if (day) { const a = ((h - 6) / 12) * Math.PI; elev = Math.sin(a); azim = Math.cos(a); }
    else {
      const hn = h >= 20 ? h - 20 : h + 4;                  // 0..8 entre 20 h et 4 h
      if (hn >= 0 && hn <= 8) { const a = (hn / 8) * Math.PI; elev = Math.sin(a) * 0.8; azim = Math.cos(a); }
      else { elev = 0; azim = h >= 18 && h < 20 ? -1 : 1; }
    }
    const night = !day;
    const dir = new THREE.Vector3(azim * 0.9, Math.max(elev, 0.1), 0.35).normalize();
    sun._dir = dir;
    // Corps céleste : soleil le jour, lune la nuit (même trajectoire opposée). Nuages : couverture selon la météo, teinte selon la lumière.
    const U = skyMat.uniforms;
    const moon = sunBase < 0.1;                                                   // soleil tant qu'il éclaire (y compris bas sur l'horizon à l'aube et au soir), sinon lune
    U.uBodyDir.value.copy(dir); U.uBodyIsMoon.value = moon ? 1 : 0;
    U.uBodyVis.value = moon ? (1 - 0.6 * state.overcast) : Math.min(1, sunBase / 0.6) * (1 - 0.8 * state.overcast);
    U.uBodyCol.value.copy(moon ? new THREE.Color(0.85, 0.9, 1.0) : s.sun);
    U.uCover.value = Math.min(1, 0.32 + 0.68 * state.overcast + 0.12 * state.smog);
    const lightK = 0.3 + 0.7 * Math.min(1, sunBase / 2.0);                       // nuages éclairés selon la hauteur du soleil
    U.uCloudCol.value.copy(s.fog).lerp(new THREE.Color(1, 1, 1), 0.55 * (1 - state.overcast * 0.6)).multiplyScalar(lightK);
    if (state.overcast > 0) U.uCloudCol.value.lerp(new THREE.Color(0.42, 0.44, 0.48).multiplyScalar(lightK), state.overcast * 0.7);
    if (night) sun.intensity = Math.max(sun.intensity, 0.25);       // clair de lune (couleur bleutée via la palette)
    const nightness = Math.min(1, Math.max(0, 1 - sunBase / 0.9));
    starMat.opacity = Math.min(1, nightness * 1.2);
    state.exposure = s.exp;
    placeSun();
    return state.exposure;
  }

  function placeSun() {
    const d = sun._dir || new THREE.Vector3(0.5, 0.8, 0.3).normalize();
    sun.position.copy(focus).addScaledVector(d, 250);
    sun.target.position.copy(focus);
    sun.target.updateMatrixWorld();
  }

  // Le soleil et son ombre suivent le point d'intérêt (le joueur).
  function follow(position, cameraPosition, heading = 0) {
    // Arrondi pour limiter le scintillement des ombres quand on se déplace.
    focus.set(Math.round(position.x / 4) * 4, Math.round(position.y / 4) * 4, Math.round(position.z / 4) * 4);
    placeSun();
    dome.position.copy(cameraPosition);
    stars.position.copy(cameraPosition);
    // L'appoint reste au-dessus du joueur, un peu du côté de la caméra : il éclaire le torse et le sol proche.
    const dx = cameraPosition.x - position.x, dz = cameraPosition.z - position.z, dl = Math.hypot(dx, dz) || 1;
    fill.position.set(position.x + (dx / dl) * 1.6, position.y + 3.0, position.z + (dz / dl) * 1.6);
    const hx = Math.sin(heading), hz = Math.cos(heading);                                  // devant le joueur (cap : devant = (sin h, 0, cos h))
    legFill.position.set(position.x + hx * 1.0, position.y + 0.7, position.z + hz * 1.0);
  }

  function applyFog() {
    if (state.underwater) { scene.fog.near = 0.5; scene.fog.far = 45; return; }
    const o = state.overcast, k = state.fogScale * state.viewScale * (1 - 0.35 * state.smog);
    scene.fog.near = FOG_NEAR * (1 - 0.8 * o) * k; scene.fog.far = FOG_FAR * (1 - 0.65 * o) * k;
  }
  /** Éclair : double impulsion en ~0,6 s (flash de ciel + lumière ambiante). strength 0..1. */
  function flash(strength = 1) { state.flashT = 0; state.flashAmp = Math.min(1, Math.max(0, strength)); }
  const g = (t, start, dur) => (t >= start && t < start + dur ? 1 - (t - start) / dur : 0);
  function update(dt) {
    skyMat.uniforms.uTime.value += dt;   // dérive des nuages
    if (state.flashT < 0) return;
    state.flashT += dt; const t = state.flashT;
    const v = Math.max(g(t, 0, 0.09), 0.7 * g(t, 0.16, 0.12), 0.4 * g(t, 0.34, 0.2)) * state.flashAmp;
    state.flash = v; skyMat.uniforms.uFlash.value = v; hemi.intensity = state.hemiBase + 3 * v;
    if (t > 0.6) { state.flashT = -1; state.flash = 0; skyMat.uniforms.uFlash.value = 0; hemi.intensity = state.hemiBase; }
  }
  /** Le post-traitement est-il actif ? (sinon l'ambiance compense le relèvement des ombres qu'il apporte) */
  /** Part de ciel « à l'ombre » sous le joueur (0 = sol éclairé directement, 1 = à l'ombre), mesurée par un rayon vers le soleil. */
  function setShade(k) { state.shade = Math.min(1, Math.max(0, k)); updateLegFill(); }
  function updateLegFill() { legFill.intensity = state.legOn ? LEG_MAX * Math.max(state.night, state.shade) : 0; }
  /** Actif seulement à pied : en voiture (caméra voiture / habitacle) l'appoint des jambes n'a pas de sens. */
  function setLegActive(on) { on = !!on; if (state.legOn === on) return; state.legOn = on; updateLegFill(); }
  function setPostActive(on) { on = !!on; if (state.postActive === on) return; state.postActive = on; setTimeOfDay(state.hour); }
  /** Nuages (qualité) : coupés automatiquement si le jeu est trop lent ; le disque du soleil / de la lune reste. */
  function setClouds(on) { skyMat.uniforms.uCloudQ.value = on ? 1 : 0; }
  function setUnderwater(on) { state.underwater = !!on; return setTimeOfDay(state.hour); }
  /** Distance de vue (1 = au sol). Plus la caméra est haute, plus le brouillard recule (vues aériennes, hélico). */
  function setViewScale(k) { if (Math.abs(k - state.viewScale) < 0.02) return; state.viewScale = k; applyFog(); }

  function setWeather({ overcast, fogScale, smog } = {}) {
    if (typeof smog === 'number') state.smog = Math.min(1, Math.max(0, smog));
    if (typeof overcast === 'number') state.overcast = Math.min(1, Math.max(0, overcast));
    if (typeof fogScale === 'number') state.fogScale = Math.max(0.05, fogScale);
    return setTimeOfDay(state.hour);
  }

  setTimeOfDay(state.hour);
  // Couleurs et lumières du ciel pour les autres modules (reflet analytique d'une route mouillée, #512 ; pas de carte d'environnement).
  // Objet RÉUTILISÉ (aucune allocation par appel) : à lire, jamais à modifier ni à garder d'une image à l'autre. Couleurs en espace de travail linéaire de Three
  // (THREE.Color), prêtes à passer comme `vec3` à un shader ; `sunDir` est la direction VERS le soleil (ou la lune la nuit), unitaire.
  const _colors = { zenith: new THREE.Color(), horizon: new THREE.Color(), fog: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), sun: new THREE.Color(),
    sunIntensity: 0, sunDir: new THREE.Vector3(0, 1, 0), hemiIntensity: 0, cover: 0, night: 0, flash: 0 };
  function colors() {
    const u = skyMat.uniforms;
    _colors.zenith.copy(u.uTop.value); _colors.horizon.copy(u.uBottom.value); _colors.fog.copy(scene.fog.color);
    _colors.hemiSky.copy(hemi.color); _colors.hemiGround.copy(hemi.groundColor); _colors.hemiIntensity = hemi.intensity;
    _colors.sun.copy(sun.color); _colors.sunIntensity = sun.intensity; _colors.sunDir.copy(sun._dir || _colors.sunDir);
    _colors.cover = u.uCover.value; _colors.night = state.night; _colors.flash = u.uFlash.value;
    return _colors;
  }
  return { colors, setTimeOfDay, setWeather, setViewScale, setUnderwater, setClouds, setPostActive, setShade, setLegActive, flash, update, fill, legFill, follow, hemi, sun, dome, stars, state };
}

// Effets visuels des véhicules (Dante) : fumée de pneus, traces de dérapage, fumée d'un moteur abîmé, flammes, épave qui fume.
// Tout se déduit de `vehicle.state` (skidding, wheelspin, smoking, onFire, destroyed) : aucun asset, aucune ressource externe.
// Coût : 3 objets dans la scène = 3 appels de dessin quel que soit le nombre de véhicules (deux nuages de points à tampon
// fixe, un InstancedMesh pour les traces). Seuls les véhicules à moins de `maxDistance` mètres de la caméra émettent.
// Chargé à la demande par index.js (import dynamique) : un jeu ou un test sans rendu n'importe jamais Three.js d'ici.
import * as THREE from "../render/three.js";

const SMOKE_MAX = 360, FIRE_MAX = 160, MARKS_MAX = 400, SPRAY_MAX = 300;
// Chaussée mouillée (`game.state.wetness`, #512) : gerbes d'eau au-delà de ces seuils ; moins de fumée de pneus, plus de traces de gomme.
const SPRAY_MIN_WET = 0.15, SPRAY_MIN_SPEED = 6, SPRAY_MAX_DIST = 55, NO_MARK_WET = 0.4;
const WRECK_FLAMES_S = 25, WRECK_SMOKE_S = 90; // une épave brûle 25 s puis fume 90 s, puis plus rien (coût borné)

const VERT = `
attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
uniform float uScale; varying float vAlpha; varying vec3 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.5), 0.0, 220.0);
  vAlpha = aAlpha; vColor = aColor;
}`;
const FRAG = `
varying float vAlpha; varying vec3 vColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = 1.0 - dot(c, c) * 4.0;
  if (a <= 0.0) discard;
  gl_FragColor = vec4(vColor, a * a * vAlpha);
}`;

/** Nuage de points à tampon circulaire : la plus ancienne particule est écrasée quand le tampon est plein. */
function createCloud(n, additive) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, uniforms: { uScale: { value: 600 } },
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; // positions en coordonnées monde, la boîte englobante ne suit pas
  points.renderOrder = additive ? 3 : 2;
  const life = new Float32Array(n), age = new Float32Array(n).fill(1), vel = new Float32Array(n * 3);
  const s0 = new Float32Array(n), s1 = new Float32Array(n), a0 = new Float32Array(n);
  return { n, next: 0, live: 0, points, geo, mat, pos, col, size, alpha, life, age, vel, s0, s1, a0 };
}

function emit(c, x, y, z, vx, vy, vz, life, size0, size1, alpha0, r, g, b) {
  const i = c.next; c.next = (i + 1) % c.n;
  c.pos[i * 3] = x; c.pos[i * 3 + 1] = y; c.pos[i * 3 + 2] = z;
  c.vel[i * 3] = vx; c.vel[i * 3 + 1] = vy; c.vel[i * 3 + 2] = vz;
  c.col[i * 3] = r; c.col[i * 3 + 1] = g; c.col[i * 3 + 2] = b;
  c.life[i] = life; c.age[i] = 0; c.s0[i] = size0; c.s1[i] = size1; c.a0[i] = alpha0;
  c.size[i] = size0; c.alpha[i] = alpha0;
}

function stepCloud(c, dt, drag, rise) {
  let live = 0;
  for (let i = 0; i < c.n; i++) {
    if (c.age[i] >= c.life[i]) { c.size[i] = 0; c.alpha[i] = 0; continue; }
    live++;
    c.age[i] += dt;
    const t = Math.min(1, c.age[i] / c.life[i]);
    const k = Math.max(0, 1 - drag * dt);
    c.vel[i * 3] *= k; c.vel[i * 3 + 2] *= k;
    c.vel[i * 3 + 1] += rise * dt;
    c.pos[i * 3] += c.vel[i * 3] * dt; c.pos[i * 3 + 1] += c.vel[i * 3 + 1] * dt; c.pos[i * 3 + 2] += c.vel[i * 3 + 2] * dt;
    c.size[i] = c.s0[i] + (c.s1[i] - c.s0[i]) * t;
    c.alpha[i] = c.a0[i] * (1 - t) * Math.min(1, t * 8); // apparition douce, disparition progressive
  }
  c.live = live;
  c.geo.attributes.position.needsUpdate = true; c.geo.attributes.aSize.needsUpdate = true;
  c.geo.attributes.aAlpha.needsUpdate = true; c.geo.attributes.aColor.needsUpdate = true;
}

/**
 * @param {object} game  le jeu ; lit `game.vehicles`, et le rendu de Boris sous ses deux formes : le module (`game.get("render")` :
 *                       `addToScene`, `removeFromScene`) et l'objet d'état (`game.render` : `scene`, `camera`, `renderer`).
 * @param {object} [opts]  maxDistance (m, défaut 90), rng (défaut Math.random), enabled (défaut true)
 */
export function createVehicleFx(game, opts = {}) {
  const mod = game.get?.("render"), obj = game.render;
  const addToScene = mod?.addToScene ?? obj?.addToScene, removeFromScene = mod?.removeFromScene ?? obj?.removeFromScene;
  if (!addToScene) return null;
  const render = { get camera() { return obj?.camera ?? mod?.camera; }, get renderer() { return obj?.renderer ?? mod?.renderer; } };
  const rng = opts.rng ?? Math.random, maxD2 = (opts.maxDistance ?? 90) ** 2;
  let enabled = opts.enabled !== false;

  const smoke = createCloud(SMOKE_MAX, false), fire = createCloud(FIRE_MAX, true);
  const spray = createCloud(SPRAY_MAX, false); // tampon à part : la pluie ne doit pas chasser la suie et la fumée
  spray.points.visible = false;              // aucun appel de dessin de plus par temps sec
  const markGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const markMat = new THREE.MeshBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const marks = new THREE.InstancedMesh(markGeo, markMat, MARKS_MAX);
  marks.frustumCulled = false; marks.count = 0; marks.renderOrder = 1;
  let markNext = 0, markCount = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  for (const o of [marks, smoke.points, fire.points, spray.points]) addToScene(o, { castShadow: false, receiveShadow: false });

  const per = new Map();     // id -> { smoke, fire, soot, engine (reliquats d'émission), last: [[x,z],[x,z]] | null }
  const wrecks = new Map();  // id -> secondes depuis la destruction (gardé même hors de portée : une épave ne rebrûle pas au retour)
  const stats = { marks: 0, smoke: 0, fire: 0, spray: 0, emitters: 0 };

  // Une trace relie deux points du sol : posée à la hauteur réelle du terrain (`ground`, sinon `y` du véhicule) et inclinée selon la
  // pente le long du trajet, donc elle ne s'enfonce ni ne flotte sur une côte. La pente latérale est négligée (0,24 m de large).
  const AX = new THREE.Vector3(), AY = new THREE.Vector3(), AZ = new THREE.Vector3(), BASIS = new THREE.Matrix4();
  function addMark(x0, z0, x1, z1, y0, y1) {
    const dx = x1 - x0, dz = z1 - z0, dy = y1 - y0, len = Math.hypot(dx, dy, dz) || 1e-6;
    AZ.set(dx / len, dy / len, dz / len);
    AX.crossVectors(UP, AZ);
    if (AX.lengthSq() < 1e-8) AX.set(1, 0, 0); // trace verticale impossible en pratique, garde-fou
    AX.normalize(); AY.crossVectors(AZ, AX);
    Q.setFromRotationMatrix(BASIS.makeBasis(AX, AY, AZ));
    P.set((x0 + x1) / 2 + AY.x * 0.05, (y0 + y1) / 2 + AY.y * 0.05, (z0 + z1) / 2 + AY.z * 0.05); S.set(0.24, 1, len + 0.06);
    marks.setMatrixAt(markNext, M.compose(P, Q, S));
    markNext = (markNext + 1) % MARKS_MAX; markCount = Math.min(MARKS_MAX, markCount + 1);
    marks.count = markCount; marks.instanceMatrix.needsUpdate = true;
  }

  const groundY = (x, z, fallback) => game.vehicles?.groundHeight?.(x, z) ?? fallback; // hauteur du terrain si le jeu en fournit une

  function update(dt) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    const cam = render.camera?.position;
    const h = render.renderer?.domElement?.height || 720, fov = render.camera?.fov || 62;
    const scale = h / (2 * Math.tan((fov * Math.PI) / 360));
    smoke.mat.uniforms.uScale.value = scale; fire.mat.uniforms.uScale.value = scale; spray.mat.uniforms.uScale.value = scale;
    const wet = Math.min(1, Math.max(0, game.state?.get?.("wetness") || 0));
    let emitters = 0;

    if (enabled && game.vehicles) {
      const seen = new Set();
      for (const v of game.vehicles.list()) {
        const s = v.state;
        // Horloge de l'épave : avance où que soit la caméra (sinon une épave détruite au loin brûlerait 25 s à l'arrivée du joueur).
        let wreckT = 0;
        if (s.destroyed) { wreckT = (wrecks.get(v.id) ?? 0) + dt; wrecks.set(v.id, wreckT); }
        const d2 = cam ? (s.x - cam.x) ** 2 + (s.z - cam.z) ** 2 : 0;
        if (cam && d2 > maxD2) { per.delete(v.id); continue; }
        const rolling = s.skidding || s.wheelspin;
        const burning = s.onFire && !s.destroyed, smoking = s.smoking && !s.destroyed && !s.onFire;
        const spraying = wet > SPRAY_MIN_WET && s.speed > SPRAY_MIN_SPEED && !s.destroyed && d2 < SPRAY_MAX_DIST ** 2;
        if (!rolling && !burning && !smoking && !s.destroyed && !spraying) { per.delete(v.id); continue; }
        seen.add(v.id);
        let e = per.get(v.id);
        if (!e) per.set(v.id, (e = { smoke: 0, fire: 0, soot: 0, engine: 0, spray: 0, last: null, lastY: [0, 0] }));
        emitters++;
        const sz = v.params.size, sn = Math.sin(s.heading), cs = Math.cos(s.heading);
        const at = (along, side, up) => [s.x + sn * along + cs * side, s.y + up, s.z + cs * along - sn * side];

        // Pneus : fumée blanche et traces aux roues arrière.
        if (rolling && (s.speed > 2 || s.wheelspin)) {
          const k = Math.min(1, 0.4 + s.speed / 20);
          e.smoke += 24 * k * 2 * (1 - 0.84 * wet) * dt; // sur l'eau, les pneus fument très peu
          while (e.smoke >= 1) {
            e.smoke -= 1;
            const [x, y, z] = at(-sz.l * 0.32, (rng() < 0.5 ? -1 : 1) * sz.w * 0.42, 0.15);
            emit(smoke, x, y, z, s.vx * 0.25 + (rng() - 0.5) * 0.8, 0.5 + rng() * 0.5, s.vz * 0.25 + (rng() - 0.5) * 0.8, 1.2 + rng() * 0.9, 0.9, 3.2 + rng(), 0.5, 0.88, 0.88, 0.87);
          }
          if (s.speed > 2 && wet < NO_MARK_WET) {
            const wheels = [at(-sz.l * 0.32, -sz.w * 0.42, 0), at(-sz.l * 0.32, sz.w * 0.42, 0)];
            if (e.last) {
              for (let w = 0; w < 2; w++) {
                const d = Math.hypot(wheels[w][0] - e.last[w][0], wheels[w][2] - e.last[w][1]);
                if (d > 4) { e.last[w] = [wheels[w][0], wheels[w][2]]; e.lastY[w] = groundY(wheels[w][0], wheels[w][2], s.y); }
                else if (d >= 0.45) { addMark(e.last[w][0], e.last[w][1], wheels[w][0], wheels[w][2], e.lastY[w], groundY(wheels[w][0], wheels[w][2], s.y)); e.last[w] = [wheels[w][0], wheels[w][2]]; e.lastY[w] = groundY(wheels[w][0], wheels[w][2], s.y); }
              }
            } else { e.last = wheels.map((p) => [p[0], p[2]]); e.lastY = wheels.map((p) => groundY(p[0], p[2], s.y)); }
          } else e.last = null;
        } else e.last = null;

        // Pluie : brume d'eau projetée en arrière par les roues arrière, plus forte avec la vitesse et l'humidité.
        if (spraying) {
          e.spray += 110 * wet * Math.min(1, 0.35 + (s.speed - SPRAY_MIN_SPEED) / 20) * dt;
          const back = s.vf >= 0 ? 1 : -1; // en marche arrière, l'eau part vers l'avant du véhicule
          while (e.spray >= 1) {
            e.spray -= 1;
            const [x, y, z] = at(-back * sz.l * 0.34, (rng() < 0.5 ? -1 : 1) * sz.w * 0.42, 0.12);
            emit(spray, x, y, z, s.vx * 0.55 + (rng() - 0.5) * 1.4, 1 + rng() * 1.6, s.vz * 0.55 + (rng() - 0.5) * 1.4, 0.55 + rng() * 0.45, 0.55, 2.4 + rng() * 1.0, 0.55 * wet, 0.82, 0.86, 0.92);
          }
        }

        // Moteur abîmé : fumée sombre qui monte du capot.
        if (smoking) {
          e.engine += 14 * dt;
          while (e.engine >= 1) {
            e.engine -= 1;
            const [x, y, z] = at(sz.l * 0.34, (rng() - 0.5) * sz.w * 0.4, sz.h * 0.55);
            emit(smoke, x, y, z, s.vx * 0.5 + (rng() - 0.5) * 0.5, 1.2 + rng() * 0.8, s.vz * 0.5 + (rng() - 0.5) * 0.5, 1.6 + rng(), 0.5, 2.2, 0.45, 0.28, 0.28, 0.28);
          }
        }

        // Feu : flammes additives et suie noire au-dessus du capot.
        if (burning || (s.destroyed && wreckT < WRECK_SMOKE_S)) {
          const flames = burning ? 42 : wreckT < WRECK_FLAMES_S ? 16 : 0;
          const soot = burning ? 16 : 11;
          e.fire += flames * dt; e.soot += soot * dt;
          while (e.fire >= 1) {
            e.fire -= 1;
            const [x, y, z] = at(sz.l * (0.15 + rng() * 0.2), (rng() - 0.5) * sz.w * 0.7, sz.h * (0.35 + rng() * 0.25));
            emit(fire, x, y, z, s.vx * 0.5 + (rng() - 0.5) * 0.6, 1.6 + rng() * 1.4, s.vz * 0.5 + (rng() - 0.5) * 0.6, 0.45 + rng() * 0.35, 0.9, 0.3, 0.85, 1.0, 0.45 + rng() * 0.25, 0.08);
          }
          while (e.soot >= 1) {
            e.soot -= 1;
            const [x, y, z] = at(sz.l * 0.2, (rng() - 0.5) * sz.w * 0.5, sz.h * 0.8);
            emit(smoke, x, y, z, s.vx * 0.5 + (rng() - 0.5) * 0.8, 2.2 + rng() * 1.6, s.vz * 0.5 + (rng() - 0.5) * 0.8, 2.4 + rng() * 1.4, 1.2, 4.8, 0.55, 0.1, 0.1, 0.1);
          }
        }
      }
      for (const id of per.keys()) if (!seen.has(id)) per.delete(id);
      if (wrecks.size > 64) { const alive = new Set(game.vehicles.list().map((v) => v.id)); for (const id of wrecks.keys()) if (!alive.has(id)) wrecks.delete(id); }
    }

    stepCloud(smoke, dt, 0.9, 0.15);
    stepCloud(fire, dt, 1.4, 0.5);
    stepCloud(spray, dt, 2.2, -5); // l'eau retombe
    spray.points.visible = spray.live > 0;
    stats.marks = markCount; stats.smoke = smoke.live; stats.fire = fire.live; stats.spray = spray.live; stats.emitters = emitters;
  }

  function dispose() {
    for (const o of [marks, smoke.points, fire.points, spray.points]) removeFromScene?.(o);
    for (const g of [markGeo, smoke.geo, fire.geo, spray.geo]) g.dispose();
    for (const m of [markMat, smoke.mat, fire.mat, spray.mat]) m.dispose();
    marks.dispose?.(); per.clear(); wrecks.clear();
  }

  return { update, dispose, stats, setEnabled(on) { enabled = !!on; }, objects: { marks, smoke: smoke.points, fire: fire.points, spray: spray.points } };
}

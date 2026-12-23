// Caméras : suivi à pied, visée par-dessus l'épaule, poursuite en voiture, libre (debug).
// Convention de cap : une cible a position (Vector3) et heading (radians, rotation autour de Y).
// Le "devant" de la cible est (sin(heading), 0, cos(heading)) : heading = 0 regarde vers +Z.
import * as THREE from './three.js';

export const CAMERA_MODES = ['follow', 'aim', 'car', 'first', 'cockpit', 'free'];

const PRESETS = {
  follow: { dist: 4.2, height: 1.65, side: 0.0, fov: 62, lag: 12, pitchMin: -0.9, pitchMax: 1.2, pitch: 0.18 },
  aim:    { dist: 2.6, height: 1.55, side: 0.8, fov: 52, lag: 22, pitchMin: -1.0, pitchMax: 1.2, pitch: 0.05 },
  car:    { dist: 7.5, height: 2.1,  side: 0.0, fov: 68, lag: 7,  pitchMin: -0.3, pitchMax: 0.9, pitch: 0.2 },
  first:  { dist: 0,   height: 1.65, side: 0.0, fov: 72, lag: 60, pitchMin: -1.45, pitchMax: 1.45, pitch: 0 },
  cockpit:{ dist: 0,   height: 1.2,  side: 0.0, fov: 74, lag: 40, pitchMin: -0.8, pitchMax: 0.8, pitch: 0 },
  free:   { dist: 0,   height: 0,    side: 0.0, fov: 70, lag: 30, pitchMin: -1.5, pitchMax: 1.5, pitch: 0 },
};

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _want = new THREE.Vector3();
const _look = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _prev = new THREE.Vector3();

const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

const COVER_SIDE = 0.7;   // décalage latéral (m) à l'épaule opposée au mur, en suivi à pied ; en visée on garde la valeur du preset, de l'autre côté

export function createCameraRig(camera, { sensitivity = 0.0022 } = {}) {
  const rig = {
    mode: 'follow',
    target: null,          // { position: Vector3, heading?: number, speed?: number } ou Object3D
    yaw: 0,                // orientation de la caméra autour de Y (rad)
    pitch: PRESETS.follow.pitch,
    sensitivity,
    shakeT: 0, shakeDur: 0, shakeAmp: 0,
    carIdleT: 0,           // temps depuis la dernière entrée souris (recentrage en voiture)
    probe: null,           // (from, to) -> distance libre avant obstacle, ou null
    pos: camera.position.clone(),
    speed: 0,
    fov: camera.fov,
    onModeChange: null,
    cover: null,           // abri en cours : { nx, nz } = normale du mur tournée VERS le joueur (combat:cover), null sinon
  };
  const cur = { ...PRESETS.follow };
  const lastTarget = new THREE.Vector3();
  let hasLast = false;

  const heading = () => {
    const t = rig.target;
    if (!t) return rig.yaw;
    if (typeof t.heading === 'number') return t.heading;
    if (t.rotation && typeof t.rotation.y === 'number') return t.rotation.y;
    return rig.yaw;
  };

  rig.setTarget = (t) => {
    rig.target = t; hasLast = false;
    if (t && (typeof t.heading === 'number' || (t.rotation && typeof t.rotation.y === 'number'))) rig.yaw = heading() + Math.PI; // derrière la cible
  };
  rig.setMode = (mode) => {
    if (!PRESETS[mode] || mode === rig.mode) return;
    const prev = rig.mode;
    rig.mode = mode;
    if (mode === 'car' || mode === 'cockpit') rig.yaw = heading() + Math.PI;         // se replace derrière le véhicule
    if (prev === 'car' && mode === 'follow') rig.pitch = PRESETS.follow.pitch;
    if (typeof rig.onModeChange === 'function') rig.onModeChange(mode, prev);
  };
  rig.look = (dx, dy) => {
    rig.yaw -= dx * rig.sensitivity;
    const p = PRESETS[rig.mode];
    rig.pitch = THREE.MathUtils.clamp(rig.pitch + dy * rig.sensitivity, p.pitchMin, p.pitchMax);
    rig.carIdleT = 0;
  };
  rig.shake = (amp = 0.15, dur = 0.35) => { rig.shakeAmp = amp; rig.shakeDur = dur; rig.shakeT = dur; };
  rig.setCollisionProbe = (fn) => { rig.probe = fn; };
  /** Abri (combat:cover) : `normal` = { x, z } du mur vers le joueur ; `null` (ou rien) à la sortie. Le décalage suit le preset, en douceur. */
  rig.setCover = (normal) => { rig.cover = normal && Number.isFinite(normal.x) && Number.isFinite(normal.z) ? { nx: normal.x, nz: normal.z } : null; };
  rig.getYaw = () => rig.yaw;
  // Vecteurs au sol dans lesquels le joueur doit se déplacer (pour que "avant" = vers l'écran).
  rig.getForward = (out = new THREE.Vector3()) => out.set(-Math.sin(rig.yaw), 0, -Math.cos(rig.yaw));
  rig.getRight = (out = new THREE.Vector3()) => out.set(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw));

  rig.update = (dt) => {
    dt = Math.min(dt, 0.1);
    const t = rig.target;
    const preset = PRESETS[rig.mode];

    // Transition douce des réglages de preset.
    const kp = damp(8, dt);
    // À l'abri (suivi ou visée), l'épaule se place du côté OPPOSÉ au mur : le joueur voit au-delà de l'angle ; sans abri, valeur du preset.
    let sideTarget = preset.side;
    if (rig.cover && (rig.mode === 'follow' || rig.mode === 'aim')) {
      const wallRight = -(rig.cover.nx * Math.cos(rig.yaw) - rig.cover.nz * Math.sin(rig.yaw));   // > 0 : le mur est à droite de la caméra
      sideTarget = -THREE.MathUtils.clamp(wallRight * 2, -1, 1) * (rig.mode === 'aim' ? Math.abs(PRESETS.aim.side) : COVER_SIDE);
    }
    for (const k of ['dist', 'height', 'fov']) cur[k] += (preset[k] - cur[k]) * kp;
    cur.side += (sideTarget - cur.side) * kp;
    cur.lag = preset.lag;

    if (!t || !t.position) { camera.updateMatrixWorld(); return; }

    // Vitesse estimée de la cible (pour le FOV en voiture) si elle ne la fournit pas.
    if (hasLast) {
      const v = _prev.copy(t.position).sub(lastTarget).length() / Math.max(dt, 1e-4);
      rig.speed += ((typeof t.speed === 'number' ? t.speed : v) - rig.speed) * damp(6, dt);
    }
    lastTarget.copy(t.position); hasLast = true;

    if (rig.mode === 'cockpit') {            // on regarde dans le sens de la voiture, léger décalage libre
      rig.carIdleT += dt;
      if (rig.carIdleT > 0.8) { rig.yaw = lerpAngle(rig.yaw, heading() + Math.PI, damp(5, dt)); rig.pitch += (0 - rig.pitch) * damp(4, dt); }
    }
    if (rig.mode === 'car') {
      // Recentrage automatique derrière le véhicule quand on ne touche plus la souris.
      rig.carIdleT += dt;
      if (rig.carIdleT > 1.2) {
        rig.yaw = lerpAngle(rig.yaw, heading() + Math.PI, damp(2.5, dt));
        rig.pitch += (preset.pitch - rig.pitch) * damp(2, dt);
      }
    }

    // Position voulue : sur une sphère autour d'un point de visée, décalée sur le côté en visée.
    _fwd.set(-Math.sin(rig.yaw), 0, -Math.cos(rig.yaw));
    _right.set(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw));

    if (rig.mode === 'first' || rig.mode === 'cockpit') {
      // Œil à la position de la tête ; on regarde dans la direction yaw / pitch.
      const cpf = Math.cos(rig.pitch), spf = Math.sin(rig.pitch);
      _want.copy(t.position); _want.y += cur.height;
      _want.addScaledVector(_fwd, 0.18);
      rig.pos.lerp(_want, damp(cur.lag, dt));
      camera.position.copy(rig.pos);
      _look.copy(rig.pos).add(_dir.set(_fwd.x * cpf, spf, _fwd.z * cpf));
      camera.lookAt(_look);
      const wf = cur.fov; if (Math.abs(camera.fov - wf) > 0.01) { camera.fov += (wf - camera.fov) * damp(6, dt); camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
      return;
    }
    _look.copy(t.position); _look.y += cur.height;
    _look.addScaledVector(_right, cur.side);

    const cp = Math.cos(rig.pitch), sp = Math.sin(rig.pitch);
    _want.copy(_look)
      .addScaledVector(_fwd, -cur.dist * cp);
    _want.y += cur.dist * sp;

    // Collision caméra : on rapproche si un obstacle coupe le segment cible -> caméra.
    if (rig.probe) {
      _dir.copy(_want).sub(_look);
      const len = _dir.length();
      if (len > 1e-3) {
        _dir.divideScalar(len);
        const hit = rig.probe(_look, _dir, len);
        if (typeof hit === 'number' && hit < len) _want.copy(_look).addScaledVector(_dir, Math.max(0.4, hit - 0.25));
      }
    }

    rig.pos.lerp(_want, damp(cur.lag, dt));
    camera.position.copy(rig.pos);

    // Tremblement (explosions, chocs).
    if (rig.shakeT > 0) {
      rig.shakeT -= dt;
      const a = rig.shakeAmp * Math.max(0, rig.shakeT / rig.shakeDur);
      camera.position.x += (Math.random() - 0.5) * a;
      camera.position.y += (Math.random() - 0.5) * a;
      camera.position.z += (Math.random() - 0.5) * a;
    }

    // En véhicule, la vue suit le cap/tangage de la caméra (souris, recentrage) et ne « vise » pas la position exacte du véhicule :
    // la position étant lissée, chaque à-coup du véhicule faisait tourner toute la vue (tremblements, #525).
    if (rig.mode === 'car') camera.lookAt(_dir.copy(_fwd).multiplyScalar(cp).setY(-sp).add(camera.position));
    else camera.lookAt(_look);

    // FOV : un peu plus large à grande vitesse en voiture.
    const speedFov = rig.mode === 'car' ? Math.min(14, Math.max(0, rig.speed - 12) * 0.35) : 0;
    const wantFov = cur.fov + speedFov;
    if (Math.abs(camera.fov - wantFov) > 0.01) {
      camera.fov += (wantFov - camera.fov) * damp(6, dt);
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  };

  // Placement immédiat sans interpolation (téléportation, changement de personnage).
  rig.snap = () => {
    if (!rig.target) return;
    rig.pos.copy(rig.target.position);
    for (let i = 0; i < 40; i++) rig.update(0.1);
    hasLast = false;
  };

  return rig;
}

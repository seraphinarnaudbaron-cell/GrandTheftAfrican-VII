// Modèle de conduite arcade à corps rigide (sans dépendance, testable en Node).
// Repère : heading = rotation.y du modèle (modèle orienté vers +Z), avant = (sin h, cos h),
// droite = (-cos h, sin h). steer > 0 = droite, heading qui diminue = virage à droite.

const G = 9.81;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Interpolation linéaire sur une courbe [[x, y], ...] triée par x. */
export function curve(points, t) {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (t <= points[i][0]) {
      const a = points[i - 1], b = points[i];
      return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
    }
  }
  return points[points.length - 1][1];
}

export function createState(p, { id = 0, x = 0, y = 0, z = 0, heading = 0 } = {}) {
  return {
    id, x, y, z, heading, vx: 0, vz: 0, yawRate: 0, steer: 0,
    vf: 0, vl: 0, speed: 0, slip: 0,
    pitch: 0, roll: 0, rpm: p.idleRpm, gear: 1,
    skidding: false, wheelspin: false, braking: false, horn: false, lights: false, siren: false,
    engineOn: true, smoking: false, onFire: false, burn: 0, destroyed: false,
    health: { engine: p.engineHealth, body: p.bodyHealth, tires: Array(p.tires).fill(false), windshield: false },
  };
}

const burstCount = (s) => s.health.tires.reduce((n, b) => n + (b ? 1 : 0), 0);
export function gripFactor(s) { return 1 - (0.6 * burstCount(s)) / s.health.tires.length; }
export function engineFactor(s) {
  if (s.destroyed || s.health.engine <= 0) return 0;
  return s.health.engine >= 300 ? 1 : 0.35 + (0.65 * s.health.engine) / 300;
}

const HANDBRAKE_YAW_DECAY = 1.5; // 1/s : vitesse à laquelle la rotation s'éteint en glissade au frein à main (plus petit = tête-à-queue plus long)

/** Avance le véhicule d'un pas fixe dt. input : {throttle, brake, steer, handbrake}. */
export function stepModel(s, p, input, dt, env = {}) {
  let thr = clamp(input.throttle || 0, 0, 1);
  let brk = clamp(input.brake || 0, 0, 1);
  const steerIn = clamp(input.steer || 0, -1, 1);
  const hb = !!input.handbrake;
  const ef = engineFactor(s);
  // Chaussée mouillée (env.wetness 0..1, Opale) : jusqu'à 35 % d'adhérence en moins.
  // `env.gripMul` : compétence de conduite du joueur (game.skills, #554) ; 1 pour tout autre conducteur.
  const gf = gripFactor(s) * (1 - 0.35 * clamp(env.wetness || 0, 0, 1)) * (env.gripMul || 1);
  s.engineOn = ef > 0;
  if (!s.engineOn) thr = 0;

  // Direction lissée (retour au centre plus rapide).
  const returning = steerIn * s.steer <= 0 || Math.abs(steerIn) < Math.abs(s.steer);
  const sr = p.steerRate * (returning ? 1.6 : 1);
  s.steer += clamp(steerIn - s.steer, -sr * dt, sr * dt);

  // Rotation (modèle bicyclette), avant calcul des vitesses locales.
  let fx = Math.sin(s.heading), fz = Math.cos(s.heading);
  let vf = s.vx * fx + s.vz * fz;
  const ang = (s.steer * p.maxSteerAngle) / (1 + (vf / p.steerSpeedRef) ** 2);
  let target = (-vf / p.wheelbase) * Math.tan(ang) * (1 + (hb ? p.driftYawBoost : 0));
  // Le virage ne peut pas demander plus d'accélération latérale que le grip (sinon survirage pur).
  const yawCap = Math.min(p.maxYawRate, (1.05 * p.grip * gf * G) / Math.max(Math.abs(vf), 3)) * (1 + (hb ? p.driftYawBoost : 0));
  target = clamp(target, -yawCap, yawCap);
  // Inertie de lacet au frein à main (#578) : `target` est proportionnel à la vitesse vers l'AVANT, que le frein à main annule alors que la
  // voiture glisse encore de travers ; sans ceci, la rotation s'éteint et le cap se fige à ~80°. En pleine glissade, si la direction ne
  // ferait que ralentir la rotation, celle-ci ne décroît que lentement (le volant peut toujours l'accentuer). Voitures et camions seulement.
  let response = p.yawResponse;
  if (hb && p.type !== "moto" && p.type !== "bicycle") {
    const speed = Math.hypot(s.vx, s.vz), side = Math.abs(-s.vx * Math.cos(s.heading) + s.vz * Math.sin(s.heading));
    if (speed > 3 && side > 0.35 * speed && (target * s.yawRate <= 0 || Math.abs(target) < Math.abs(s.yawRate))) response = HANDBRAKE_YAW_DECAY;
  }
  s.yawRate += (target - s.yawRate) * Math.min(1, dt * response);
  s.heading += s.yawRate * dt;

  // Vitesses dans le repère du véhicule (avec le nouveau cap).
  fx = Math.sin(s.heading); fz = Math.cos(s.heading);
  const rx = -Math.cos(s.heading), rz = Math.sin(s.heading);
  vf = s.vx * fx + s.vz * fz;
  let vl = s.vx * rx + s.vz * rz;
  const vf0 = vf;

  // Pente du terrain : mesurée sous l'avant/l'arrière et la droite/gauche du véhicule.
  let slopeF = 0, terrainPitch = 0, terrainRoll = 0;
  if (env.heightAt) {
    const hl = p.size.l / 2, hw = p.size.w / 2;
    slopeF = (env.heightAt(s.x + fx * hl, s.z + fz * hl) - env.heightAt(s.x - fx * hl, s.z - fz * hl)) / (2 * hl);
    const slopeR = (env.heightAt(s.x + rx * hw, s.z + rz * hw) - env.heightAt(s.x - rx * hw, s.z - rz * hw)) / (2 * hw);
    terrainPitch = -Math.atan(slopeF);
    terrainRoll = -Math.atan(slopeR);
    vf -= G * Math.sin(Math.atan(slopeF)) * dt; // la gravité tire vers le bas de la pente
  }

  // Longitudinal.
  const grip = p.grip * gf;
  const tractionMax = grip * G;
  const topFactor = 1 - (0.25 * burstCount(s)) / s.health.tires.length;
  let drive = 0, brakeDecel = 0;
  if (thr > 0) {
    if (vf < -0.5) brakeDecel = thr * p.brake;
    else drive = thr * p.accel * curve(p.torque, vf / (p.maxSpeed * topFactor)) * ef;
  }
  if (brk > 0) {
    if (vf > 0.5) brakeDecel = Math.max(brakeDecel, brk * p.brake);
    else if (thr === 0) drive = -brk * p.reverseAccel * (1 - clamp(-vf / p.maxReverse, 0, 1)) * ef;
  }
  if (hb) brakeDecel = Math.max(brakeDecel, p.handbrakeBrake);
  s.wheelspin = Math.abs(drive) > tractionMax;
  drive = clamp(drive, -tractionMax, tractionMax);
  brakeDecel = Math.min(brakeDecel, tractionMax * 0.95); // on ne freine pas plus fort que l'adhérence

  const sign = vf >= 0 ? 1 : -1;
  const coast = thr === 0 && brk === 0 ? p.engineBrake : 0;
  const resist = p.drag * vf * Math.abs(vf) + sign * (p.rolling + coast);
  vf += (drive - resist) * dt;
  if (brakeDecel > 0) {
    const dv = brakeDecel * dt;
    vf = Math.abs(vf) <= dv ? 0 : vf - Math.sign(vf) * dv;
  }
  if (thr === 0 && brk === 0 && Math.abs(vf) < 0.1 && Math.abs(slopeF) < 0.03) vf = 0; // arrêt net à l'inertie
  s.braking = brakeDecel > 0 && Math.abs(vf0) > 0.5;

  // Latéral : l'adhérence ramène la dérive vers 0, bornée par le grip.
  const gripLat = grip * G * (hb ? p.handbrakeGripFactor : 1);
  vl += clamp(-vl, -gripLat * dt, gripLat * dt);
  const slide = Math.abs(vl);
  vf -= Math.sign(vf) * Math.min(Math.abs(vf), slide * p.slideDrag * dt);
  s.slip = slide / Math.max(Math.abs(vf), 2);

  // Retour au repère monde et intégration.
  s.vx = vf * fx + vl * rx;
  s.vz = vf * fz + vl * rz;
  s.x += s.vx * dt;
  s.z += s.vz * dt;
  s.y = env.heightAt ? env.heightAt(s.x, s.z) : s.y;
  s.vf = vf; s.vl = vl; s.speed = Math.hypot(s.vx, s.vz);
  s.skidding = (s.slip > 0.35 && s.speed > 4) || (s.wheelspin && s.speed < 15) || (s.braking && brakeDecel >= tractionMax && s.speed > 4);

  // Attitude (visuel) : tangage selon l'accélération, roulis selon le virage.
  const aLong = (vf - vf0) / dt + G * Math.sin(Math.atan(slopeF)); // sans la part due à la pente
  const aLat = -s.yawRate * vf; // > 0 = accélération vers la gauche en virage à droite
  const smooth = Math.min(1, dt * 8);
  s.pitch += (clamp(-aLong * 0.004, -0.08, 0.08) + terrainPitch - s.pitch) * smooth;
  const roll = p.type === "moto" ? clamp(Math.atan2(-s.yawRate * vf, G), -0.9, 0.9) : clamp(-aLat * 0.004, -0.07, 0.07);
  s.roll += (roll + terrainRoll - s.roll) * smooth;

  // Régime moteur et rapport (pour Leo).
  const gearSpeed = (p.maxSpeed * 0.9) / p.gears;
  const av = Math.abs(vf);
  const g = Math.min(p.gears - 1, Math.floor(av / gearSpeed));
  const frac = clamp((av - g * gearSpeed) / gearSpeed, 0, 1);
  const rpmGear = p.idleRpm + (p.redlineRpm - p.idleRpm) * clamp(0.25 + 0.75 * frac, 0, 1);
  const rpmTarget = s.engineOn ? p.idleRpm + (rpmGear - p.idleRpm) * (0.4 + 0.6 * thr) : 0;
  s.rpm += (rpmTarget - s.rpm) * Math.min(1, dt * 10);
  s.gear = vf < -0.5 ? -1 : g + 1;
  return s;
}

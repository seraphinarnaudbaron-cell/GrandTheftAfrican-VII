// Contrôleur du personnage à pied : logique PURE (ni Three.js ni DOM), testée sous Node.
// Mouvement cinématique (gravité, saut, marche, sol) ; la collision contre le décor est déléguée à env.resolve
// (la capsule de Nils : game.physics.resolveCapsule), qui corrige la position voulue.
//
// Conventions : heading = rotation autour de Y, devant = (sin h, cos h). y = pieds du personnage.

import { CONFIG } from "./config.js";
import { findLedge, startClimb, stepClimb } from "./climb.js";
import { coverVelocity, coverHeading } from "./cover.js";

export function createPlayer(opts = {}) {
  return {
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    heading: 0,
    state: "idle", // idle | walk | run | sprint | crouch | crouchwalk | jump | fall | climb (+ swim, swimidle, dive, diveidle)
    onGround: true,
    climb: null,        // escalade en cours (voir climb.js : { t, T, u, height, … }), sinon null
    crouching: false,
    aiming: false,
    covering: false,    // à l'abri contre un mur (Iris détecte, voir cover.js) : on ne fait que glisser le long
    coyote: 0,
    jumpBuffer: 0,
    stamina: CONFIG.stamina.max,
    staminaDelay: 0,
    exhausted: false,
    swimming: false,
    endurance: 0,       // compétence 0..100 : réduit la consommation, 100 = sprint illimité
    lungs: 0,           // capacité pulmonaire 0..100 : allonge l'apnée
    breath: null,       // air restant (s) ; null = réserve pleine (calculée à la demande)
    underwater: false,  // tête sous l'eau
    drownTimer: 0,
    diveTime: 0,        // secondes sous l'eau depuis le dernier point de capacité pulmonaire
    runDistance: 0,     // mètres courus depuis le dernier point d'endurance
    sneakDistance: 0,   // mètres parcourus accroupi depuis le dernier point de discrétion
    // Autres compétences 0..100 (MECANIQUES §3) : seule la discrétion progresse ici ; le tir, la conduite, le pilotage,
    // la force et la capacité spéciale sont alimentés par `skill:gain` (Iris, Dante, Nils…) ou par la capacité spéciale.
    skills: { shooting: 0, strength: 0, stealth: 0, flying: 0, driving: 0, special: 0 },
    ...opts,
  };
}

/**
 * Pas de nage : le personnage flotte à la surface (pieds à `niveau - floatOffset`), avance à la vitesse de nage,
 * ne saute pas et ne subit ni chute ni marche. Sprint = nage rapide, qui use la barre d'endurance.
 */
function swimStep(p, intent, dt, env, level, events) {
  const C = CONFIG;
  const mag = Math.min(1, Math.hypot(intent.dx, intent.dz));
  const has = mag > 0.01;
  const len = Math.hypot(intent.dx, intent.dz) || 1;
  const fast = !!intent.sprint && has && !p.exhausted;
  const top = C.speed[fast ? "swimsprint" : "swim"] * Math.max(mag, has ? 0.5 : 0);
  const wx = has ? (intent.dx / len) * top : 0;
  const wz = has ? (intent.dz / len) * top : 0;
  const ax = wx - p.vx, az = wz - p.vz;
  const d = Math.hypot(ax, az);
  const maxD = (has ? C.accel.ground * 0.4 : C.accel.groundStop * 0.4) * dt; // l'eau freine et retient
  if (d <= maxD) { p.vx = wx; p.vz = wz; } else { p.vx += (ax / d) * maxD; p.vz += (az / d) * maxD; }

  p.heading = turnToward(p.heading, has ? Math.atan2(intent.dx, intent.dz) : p.heading, C.turnRate * 0.6 * dt);
  p.crouching = false; p.aiming = false;
  p.jumpBuffer = 0; p.coyote = 0;

  let nx = p.x + p.vx * dt;
  let nz = p.z + p.vz * dt;
  // Accroupi dans l'eau = plonger (jusqu'à `diveDepth`, sans passer sous le fond) ; sinon on remonte à la surface
  const targetY = intent.crouch
    ? Math.max(env.groundAt(p.x, p.z) + 0.05, level - C.water.diveDepth)
    : level - C.water.floatOffset;
  let ny = p.y + (targetY - p.y) * Math.min(1, C.water.surfaceRate * dt);
  if (env.resolve) {
    const r = env.resolve(setXYZ(FROM, p.x, p.y, p.z), setXYZ(TO, nx, ny, nz), capsuleOf(p));
    if (r) { nx = r.x; ny = r.y; nz = r.z; }
  }
  p.x = nx; p.y = ny; p.z = nz;
  p.vy = 0;
  p.onGround = false;

  const S = C.stamina;
  if (fast) {
    p.stamina -= S.drain * (1 - Math.min(100, p.endurance) / 100) * dt;
    p.staminaDelay = S.regenDelay;
    if (p.stamina <= 0) { p.stamina = 0; p.exhausted = true; }
  } else if (!(intent.sprint && has)) {
    p.staminaDelay = Math.max(0, p.staminaDelay - dt);
    if (p.staminaDelay === 0) p.stamina = Math.min(S.max, p.stamina + S.regen * dt);
    if (p.exhausted && p.stamina >= S.recover) p.exhausted = false;
  }

  // L'endurance progresse aussi en nageant (MECANIQUES §3)
  const speed = Math.hypot(p.vx, p.vz);
  if (speed > 0.5) {
    p.runDistance += speed * dt;
    if (p.runDistance >= C.enduranceMetersPerPoint) {
      const n = Math.floor(p.runDistance / C.enduranceMetersPerPoint);
      p.runDistance -= n * C.enduranceMetersPerPoint;
      for (let k = 0; k < Math.min(n, 4); k++) events.push({ type: "skill", skill: "endurance", amount: 1 }); // n > 1 : saut de temps
    }
  }
  const under = p.y + C.capsule.height * 0.9 < level; // tête sous la surface
  breathStep(p, dt, under, events);
  p.state = (under ? "dive" : "swim") + (speed > 0.3 ? "" : "idle");
}

/**
 * Réserve d'air : elle baisse tête sous l'eau, revient vite à l'air libre ; à sec on se noie (perte de santé
 * régulière). Le temps passé sous l'eau fait progresser la capacité pulmonaire.
 */
function breathStep(p, dt, under, events) {
  const B = CONFIG.water.breath;
  const max = B.base + B.perLung * Math.min(100, p.lungs);
  if (p.breath === null) p.breath = max;
  if (under !== p.underwater) { p.underwater = under; events.push({ type: "underwater", underwater: under }); }
  if (under) {
    p.breath = Math.max(0, p.breath - dt);
    p.diveTime += dt;
    if (p.diveTime >= B.secondsPerPoint) {
      p.diveTime -= B.secondsPerPoint;
      if (p.lungs < 100) events.push({ type: "skill", skill: "lungs", amount: 1 });
    }
    if (p.breath === 0) {
      p.drownTimer += dt;
      while (p.drownTimer >= B.drownTick) {
        p.drownTimer -= B.drownTick;
        events.push({ type: "damage", amount: B.drownDamage, cause: "drowning" });
      }
    }
  } else {
    p.drownTimer = 0;
    if (p.breath < max) p.breath = Math.min(max, p.breath + dt * B.regenFactor);
  }
}

// Tampons réutilisés à chaque pas (pas d'allocation) : le résolveur de collisions ne doit pas les conserver.
const FROM = { x: 0, y: 0, z: 0 };
const TO = { x: 0, y: 0, z: 0 };
function setXYZ(o, x, y, z) { o.x = x; o.y = y; o.z = z; return o; }
let crouchCapsule = null;
/** Capsule transmise à la physique : debout, ou accroupie (hauteur `crouchHeight`). */
function capsuleOf(p) {
  const c = CONFIG.capsule;
  if (!p.crouching) return c;
  if (!crouchCapsule || crouchCapsule.radius !== c.radius || crouchCapsule.height !== c.crouchHeight) {
    crouchCapsule = { ...c, height: c.crouchHeight };
  }
  return crouchCapsule;
}

// --- Escalade (Issue #304) ---
const LEDGE = {};            // résultat de findLedge, réutilisé
const CLIMB_POS = { x: 0, y: 0, z: 0 };

/** Fin d'escalade (réussie ou lâchée) : événement `climbEnd` avec le rebord visé. */
function endClimb(p, events, completed) {
  const c = p.climb;
  p.climb = null;
  events.push({ type: "climbEnd", completed, height: c.height, x: p.x, y: p.y, z: p.z, heading: c.heading });
}

/**
 * Pas d'escalade : le personnage suit la trajectoire de climb.js (approche du mur, montée, passage par-dessus le bord),
 * sans gravité ni collision. Accroupi (touche de descente) avant le passage du bord : on lâche prise et on tombe.
 */
function climbStep(p, intent, dt, env, events) {
  const C = CONFIG, K = C.climb, c = p.climb;
  p.crouching = false; p.aiming = false; p.jumpBuffer = 0; p.coyote = 0;
  p.vx = 0; p.vz = 0; p.vy = 0;
  p.heading = turnToward(p.heading, c.heading, C.turnRate * 2 * dt);
  // L'endurance récupère comme à l'arrêt
  const S = C.stamina;
  p.staminaDelay = Math.max(0, p.staminaDelay - dt);
  if (p.staminaDelay === 0) p.stamina = Math.min(S.max, p.stamina + S.regen * dt);
  if (p.exhausted && p.stamina >= S.recover) p.exhausted = false;

  if (intent.crouch && c.u < K.cancelBefore) {
    p.onGround = false;
    p.state = "fall";
    endClimb(p, events, false);
    return;
  }
  stepClimb(c, dt, CLIMB_POS);
  p.x = CLIMB_POS.x; p.y = CLIMB_POS.y; p.z = CLIMB_POS.z;
  if (c.u >= 1) {
    p.onGround = true;
    p.state = "idle";
    endClimb(p, events, true);
    if (K.strengthGain > 0) events.push({ type: "skill", skill: "strength", amount: K.strengthGain });
  } else {
    p.onGround = false;
    p.state = "climb";
  }
}

/** Hauteur du sol sous (x, z) : terrain, ou dessus d'un bloc (toit, muret) sur lequel on se tient si `env.supportAt` en donne un. */
function floorAt(env, groundAt, x, z, y) {
  let g = groundAt(x, z);
  if (env.supportAt) { const s = env.supportAt(x, z, y); if (s > g) g = s; }
  return g;
}

const TWO_PI = Math.PI * 2;
function wrapAngle(a) { a %= TWO_PI; if (a > Math.PI) a -= TWO_PI; else if (a < -Math.PI) a += TWO_PI; return a; }
export function turnToward(current, target, maxStep) {
  const d = wrapAngle(target - current);
  if (Math.abs(d) <= maxStep) return wrapAngle(target);
  return wrapAngle(current + Math.sign(d) * maxStep);
}

const COVER_V = { vx: 0, vz: 0, along: 0, slide: 0 }; // tampon réutilisé (cover.js)

/**
 * Avance le joueur d'un pas dt.
 * @param p      état (createPlayer)
 * @param intent { dx, dz (direction MONDE, norme <= 1), sprint, crouch, aim, faceHeading?,
 *                 cover? : { nx, nz, ax, az, low } abri en cours (normale du mur, ancre, abri bas), voir cover.js }
 * @param env    { groundAt(x,z)=>y, resolve(from,to,capsule)=>{x,y,z} (collision, optionnel),
 *                 waterAt(x,z)=>niveau de l'eau ou null (optionnel),
 *                 boxesNear(x,z,r)=>boîtes AABB proches (escalade, optionnel),
 *                 supportAt(x,z,y)=>dessus d'un bloc sur lequel se tenir, ou -Infinity (optionnel) }
 * @returns tableau d'événements : {type:"jump"} | {type:"land", speed} | {type:"damage", amount, cause}
 *          | {type:"skill", skill:"endurance"|"lungs", amount} | {type:"splash", speed} | {type:"swim", swimming}
 *          | {type:"underwater", underwater} | {type:"climb", height, x, y, z, heading, toX, toY, toZ, buildingId}
 *          | {type:"climbEnd", completed, height, x, y, z, heading}
 */
export function stepPlayer(p, intent, dt, env = {}) {
  const C = CONFIG;
  // `env.events` (facultatif) : tableau réutilisé par l'appelant, vidé ici ; sinon un tableau neuf.
  const events = env.events ? (env.events.length = 0, env.events) : [];
  if (!(dt > 0)) return events;
  const groundAt = env.groundAt || (() => 0);
  const wasGround = p.onGround;
  const W = C.water;
  const waterAt = env.waterAt || (() => null);
  const level = waterAt(p.x, p.z);
  const depth = level === null ? 0 : level - groundAt(p.x, p.z);
  // Nage : assez profond, avec hystérésis, et seulement si les pieds sont déjà à la surface (pas en plein saut)
  const swimming = level !== null && p.y <= level + 0.05 && (p.swimming ? depth > W.swimDepth - 0.3 : depth > W.swimDepth);
  if (swimming !== p.swimming) {
    if (swimming && p.vy < 0) events.push({ type: "splash", speed: -p.vy }); // plongeon : pas de dégâts de chute
    p.swimming = swimming;
    events.push({ type: "swim", swimming });
  }
  if (swimming) {
    if (p.climb) endClimb(p, events, false); // tombé à l'eau en s'agrippant
    swimStep(p, intent, dt, env, level, events);
    return events;
  }
  breathStep(p, dt, false, events);
  if (p.climb) { climbStep(p, intent, dt, env, events); return events; }

  const mag = Math.min(1, Math.hypot(intent.dx, intent.dz));
  const has = mag > 0.01;
  const ndx = has ? intent.dx / Math.hypot(intent.dx, intent.dz) : 0;
  const ndz = has ? intent.dz / Math.hypot(intent.dx, intent.dz) : 0;

  // À l'abri (au sol seulement) : posture imposée par la hauteur du mur, allure et cap de l'abri, ni saut ni sprint
  const cv = intent.cover && p.onGround ? intent.cover : null;
  p.covering = cv !== null;
  p.crouching = (!!intent.crouch || (cv !== null && cv.low)) && p.onGround;
  p.aiming = !!intent.aim;
  if (cv) p.jumpBuffer = 0;

  // --- Allure ---
  let gait;
  if (cv) gait = "cover";
  else if (p.crouching) gait = "crouch";
  else if (p.aiming) gait = "aim";
  else if (intent.sprint && has && !p.exhausted && p.onGround) gait = "sprint";
  else if (mag < C.walkThreshold) gait = "walk";
  else gait = "run";
  let top = cv ? C.cover.speed : C.speed[gait];
  if (depth > W.wadeDepth) top *= W.wadeFactor; // à gué

  // --- Vitesse horizontale (on tend vers la vitesse voulue) ---
  if (p.onGround || has) {
    let wx = ndx * top;
    let wz = ndz * top;
    let moving = has;
    if (cv) {
      // Glisse le long du mur ; le reste de l'intention est perdu, un léger rappel garde la ligne d'abri
      coverVelocity(p, cv, intent.dx, intent.dz, C.cover, COVER_V);
      wx = COVER_V.vx * (top / C.cover.speed); wz = COVER_V.vz * (top / C.cover.speed);
      moving = true;
    }
    const rate = p.onGround ? (moving ? C.accel.ground : C.accel.groundStop) : C.accel.air;
    const ax = wx - p.vx;
    const az = wz - p.vz;
    const d = Math.hypot(ax, az);
    const maxD = rate * dt;
    if (d <= maxD) { p.vx = wx; p.vz = wz; }
    else { p.vx += (ax / d) * maxD; p.vz += (az / d) * maxD; }
  }

  // --- Orientation ---
  let target = p.heading;
  if (p.aiming && typeof intent.faceHeading === "number") target = intent.faceHeading;
  else if (cv) target = coverHeading(cv); // dos au mur
  else if (has) target = Math.atan2(intent.dx, intent.dz);
  p.heading = turnToward(p.heading, target, C.turnRate * dt);

  // --- Saut (avec tampon et temps de grâce) ---
  p.coyote = p.onGround ? C.coyoteTime : Math.max(0, p.coyote - dt);
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

  // --- Escalade : saut face à un rebord à portée de main = on s'agrippe et on se hisse (à la place du saut) ---
  if (p.jumpBuffer > 0 && p.coyote > 0 && !p.crouching && env.boxesNear && C.climb.enabled) {
    const fx = has ? ndx : Math.sin(p.heading), fz = has ? ndz : Math.cos(p.heading);
    const K = C.climb;
    const boxes = env.boxesNear(p.x + fx * K.reach, p.z + fz * K.reach, K.queryRadius);
    const ledge = findLedge(boxes, p, fx, fz, C.capsule.radius, K, LEDGE);
    if (ledge) {
      p.climb = startClimb(p, ledge, K);
      p.vx = 0; p.vz = 0; p.vy = 0;
      p.onGround = false; p.coyote = 0; p.jumpBuffer = 0;
      p.state = "climb";
      events.push({ type: "climb", height: ledge.height, x: p.x, y: p.y, z: p.z, heading: ledge.heading,
        toX: ledge.x1, toY: ledge.y1, toZ: ledge.z1, buildingId: ledge.id });
      return events;
    }
  }
  if (p.jumpBuffer > 0 && p.coyote > 0 && !p.crouching) {
    p.vy = C.jumpSpeed;
    p.onGround = false;
    p.coyote = 0;
    p.jumpBuffer = 0;
    events.push({ type: "jump" });
  }

  // --- Intégration ---
  p.vy = Math.max(p.vy - C.gravity * dt, -C.terminalVelocity);
  let nx = p.x + p.vx * dt;
  let nz = p.z + p.vz * dt;
  let ny = p.y + p.vy * dt;

  if (env.resolve) {
    const wantY = ny;
    const r = env.resolve(setXYZ(FROM, p.x, p.y, p.z), setXYZ(TO, nx, ny, nz), capsuleOf(p));
    if (r) { nx = r.x; ny = r.y; nz = r.z; }
    if (p.vy > 0 && ny < wantY - 1e-6) p.vy = 0; // tête contre un plafond : on cesse de monter
  }

  // Marche trop haute : on bloque le déplacement horizontal
  let gy = floorAt(env, groundAt, nx, nz, p.y);
  if (p.onGround && gy - p.y > C.stepHeight) {
    nx = p.x; nz = p.z; p.vx = 0; p.vz = 0;
    gy = floorAt(env, groundAt, nx, nz, p.y);
  }

  // --- Sol ---
  const falling = p.vy <= 0;
  if (falling && (ny <= gy || (wasGround && ny - gy <= C.snapDistance))) {
    if (!wasGround) {
      const impact = -p.vy;
      events.push({ type: "land", speed: impact });
      if (impact > C.fall.safeSpeed) {
        events.push({ type: "damage", amount: (impact - C.fall.safeSpeed) * C.fall.damagePerMs, cause: "fall" });
      }
    }
    ny = gy;
    p.vy = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }
  p.x = nx; p.y = ny; p.z = nz;

  // --- Endurance (barre de sprint) ---
  const S = C.stamina;
  const sprinting = gait === "sprint";
  if (sprinting) {
    p.stamina -= S.drain * (1 - Math.min(100, p.endurance) / 100) * dt;
    p.staminaDelay = S.regenDelay;
    if (p.stamina <= 0) { p.stamina = 0; p.exhausted = true; }
  } else if (!(intent.sprint && has)) {
    // Pas de récupération tant que la touche de sprint reste enfoncée (sinon on repart en sprint par à-coups)
    p.staminaDelay = Math.max(0, p.staminaDelay - dt);
    if (p.staminaDelay === 0) p.stamina = Math.min(S.max, p.stamina + S.regen * dt);
    if (p.exhausted && p.stamina >= S.recover) p.exhausted = false;
  }

  // --- Compétence d'endurance : distance courue ---
  const speed = Math.hypot(p.vx, p.vz);
  if (p.onGround && speed > C.speed.run * 0.8) {
    p.runDistance += speed * dt;
    if (p.runDistance >= C.enduranceMetersPerPoint) {
      const n = Math.floor(p.runDistance / C.enduranceMetersPerPoint);
      p.runDistance -= n * C.enduranceMetersPerPoint;
      for (let k = 0; k < Math.min(n, 4); k++) events.push({ type: "skill", skill: "endurance", amount: 1 }); // n > 1 : saut de temps
    }
  }

  // --- Compétence de discrétion : distance parcourue accroupi, au sol ---
  if (p.crouching && p.onGround && speed > 0.3) {
    p.sneakDistance += speed * dt;
    if (p.sneakDistance >= C.stealthMetersPerPoint) {
      const n = Math.floor(p.sneakDistance / C.stealthMetersPerPoint);
      p.sneakDistance -= n * C.stealthMetersPerPoint;
      for (let k = 0; k < Math.min(n, 4); k++) events.push({ type: "skill", skill: "stealth", amount: 1 });
    }
  }

  // --- Étiquette d'état (lue par Paco pour les animations) ---
  if (!p.onGround) p.state = p.vy > 0 ? "jump" : "fall";
  else if (p.crouching) p.state = speed > 0.3 ? "crouchwalk" : "crouch";
  else if (speed < 0.3) p.state = "idle";
  else p.state = sprinting ? "sprint" : gait === "walk" || gait === "cover" ? "walk" : "run";

  return events;
}

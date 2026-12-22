import { REGLAGES } from "../conduite/reglages.js";
// Paramètres des véhicules (données pures, aucune logique).
// Unités : mètres, secondes, radians. Accélérations en m/s².
// Les valeurs sont des réglages de départ, à ajuster en jouant.

export const VEHICLES = {
  // Petite citadine : stable, pardonne les erreurs.
  city_hatch: {
    name: "City Hatch", type: "car",
    seats: 4,
    size: { w: 1.7, h: 1.45, l: 3.9 }, wheelbase: 2.5, mass: 1100,
    maxSpeed: 48, accel: 4.8, reverseAccel: 3.5, maxReverse: 9,
    brake: 9, handbrakeBrake: 5, engineBrake: 1.5, drag: 0.0006, rolling: 0.15,
    grip: 1.15, handbrakeGripFactor: 0.35,
    maxSteerAngle: 0.6, steerSpeedRef: 22, steerRate: 3.5,
    yawResponse: 8, maxYawRate: 2.2, driftYawBoost: 0.4, slideDrag: 0.6,
    gears: 5, idleRpm: 900, redlineRpm: 6500,
    torque: [[0, 1], [0.25, 1], [0.6, 0.85], [0.9, 0.45], [1, 0]],
    tires: 4, engineHealth: 1000, bodyHealth: 1000,
    impactThreshold: 4, fragility: 2.2, burnTime: 6,
  },
  // Coupé sportif : plus rapide, plus nerveux, plus sensible au frein à main.
  sport_coupe: {
    name: "Sport Coupe", type: "car",
    seats: 2,
    size: { w: 1.9, h: 1.25, l: 4.4 }, wheelbase: 2.7, mass: 1450,
    maxSpeed: 72, accel: 8.5, reverseAccel: 4, maxReverse: 9,
    brake: 11, handbrakeBrake: 6, engineBrake: 1.2, drag: 0.0005, rolling: 0.12,
    grip: 1.35, handbrakeGripFactor: 0.3,
    maxSteerAngle: 0.55, steerSpeedRef: 30, steerRate: 4,
    yawResponse: 9, maxYawRate: 2.6, driftYawBoost: 0.5, slideDrag: 0.5,
    gears: 6, idleRpm: 1000, redlineRpm: 8000,
    torque: [[0, 1], [0.3, 1], [0.7, 0.8], [0.92, 0.4], [1, 0]],
    tires: 4, engineHealth: 1000, bodyHealth: 1000,
    impactThreshold: 4.5, fragility: 2.0, burnTime: 6,
  },
  // Moto : légère, très vive, se couche dans les virages.
  street_bike: {
    name: "Street Bike", type: "moto",
    seats: 2,
    size: { w: 0.8, h: 1.2, l: 2.1 }, wheelbase: 1.4, mass: 220,
    maxSpeed: 62, accel: 9, reverseAccel: 1.5, maxReverse: 2,
    brake: 8.5, handbrakeBrake: 5, engineBrake: 1.8, drag: 0.0005, rolling: 0.1,
    grip: 1.2, handbrakeGripFactor: 0.5,
    maxSteerAngle: 0.5, steerSpeedRef: 18, steerRate: 5,
    yawResponse: 10, maxYawRate: 2.4, driftYawBoost: 0.3, slideDrag: 0.8,
    gears: 6, idleRpm: 1100, redlineRpm: 11000,
    torque: [[0, 1], [0.3, 1], [0.7, 0.85], [0.92, 0.45], [1, 0]],
    ejectSpeed: 8, tires: 2, engineHealth: 600, bodyHealth: 600,
    impactThreshold: 2.5, fragility: 4.5, burnTime: 4,
  },
  // SUV : lourd, haut, bon grip mais freine moins bien.
  suv: {
    name: "SUV", type: "car",
    seats: 5,
    size: { w: 2.0, h: 1.8, l: 4.8 }, wheelbase: 2.9, mass: 2100,
    maxSpeed: 55, accel: 4.2, reverseAccel: 3, maxReverse: 8,
    brake: 8, handbrakeBrake: 4.5, engineBrake: 1.6, drag: 0.0007, rolling: 0.18,
    grip: 1.05, handbrakeGripFactor: 0.4,
    maxSteerAngle: 0.55, steerSpeedRef: 20, steerRate: 3,
    yawResponse: 6, maxYawRate: 1.8, driftYawBoost: 0.3, slideDrag: 0.7,
    gears: 6, idleRpm: 800, redlineRpm: 6000,
    torque: [[0, 1], [0.3, 1], [0.65, 0.8], [0.92, 0.4], [1, 0]],
    tires: 4, engineHealth: 1200, bodyHealth: 1400,
    impactThreshold: 5, fragility: 1.4, burnTime: 7,
  },
  // Camion : très lourd, lent à lancer et à arrêter, grand rayon de braquage.
  truck: {
    name: "Truck", type: "car",
    seats: 2,
    size: { w: 2.5, h: 3.2, l: 8.0 }, wheelbase: 4.8, mass: 7500,
    maxSpeed: 28, accel: 2.2, reverseAccel: 2, maxReverse: 6,
    brake: 6, handbrakeBrake: 3.5, engineBrake: 1.8, drag: 0.001, rolling: 0.25,
    grip: 0.9, handbrakeGripFactor: 0.5,
    maxSteerAngle: 0.45, steerSpeedRef: 14, steerRate: 2,
    yawResponse: 4, maxYawRate: 1.0, driftYawBoost: 0.15, slideDrag: 0.9,
    gears: 8, idleRpm: 600, redlineRpm: 2800,
    torque: [[0, 1], [0.4, 1], [0.7, 0.75], [0.93, 0.35], [1, 0]],
    tires: 6, engineHealth: 1500, bodyHealth: 2500, explosionRadius: 12,
    impactThreshold: 6, fragility: 0.8, burnTime: 9,
  },
  // Vélo : lent, léger, aucune dérive notable ; le moteur ne prend pas feu.
  bicycle: {
    name: "Bicycle", type: "moto",
    seats: 1, drivingSkill: false, /* pédaler = endurance, pas conduite (MECANIQUES §1) */ 
    size: { w: 0.6, h: 1.1, l: 1.7 }, wheelbase: 1.1, mass: 15,
    maxSpeed: 11, accel: 2.4, reverseAccel: 0.5, maxReverse: 1,
    brake: 5, handbrakeBrake: 3, engineBrake: 1.2, drag: 0.004, rolling: 0.15,
    grip: 0.9, handbrakeGripFactor: 0.6,
    maxSteerAngle: 0.6, steerSpeedRef: 8, steerRate: 6,
    yawResponse: 10, maxYawRate: 2.0, driftYawBoost: 0.1, slideDrag: 1.0,
    gears: 1, idleRpm: 0, redlineRpm: 0,
    torque: [[0, 1], [0.5, 0.9], [1, 0]],
    ejectSpeed: 3, tires: 2, engineHealth: 100000, bodyHealth: 150,
    impactThreshold: 1.5, fragility: 6, burnTime: 1000000,
  },
  // Taxi : citadine plus longue, conduite stable (flotte du trafic de Gaia).
  taxi: {
    name: "Taxi", type: "car", seats: 4,
    size: { w: 1.8, h: 1.5, l: 4.4 }, wheelbase: 2.7, mass: 1300,
    maxSpeed: 46, accel: 4.6, reverseAccel: 3.5, maxReverse: 9,
    brake: 9, handbrakeBrake: 5, engineBrake: 1.5, drag: 0.0006, rolling: 0.15,
    grip: 1.1, handbrakeGripFactor: 0.35,
    maxSteerAngle: 0.58, steerSpeedRef: 22, steerRate: 3.2,
    yawResponse: 7.5, maxYawRate: 2.1, driftYawBoost: 0.4, slideDrag: 0.6,
    gears: 5, idleRpm: 850, redlineRpm: 6200,
    torque: [[0, 1], [0.25, 1], [0.6, 0.85], [0.9, 0.45], [1, 0]],
    tires: 4, engineHealth: 1000, bodyHealth: 1100,
    impactThreshold: 4.5, fragility: 2.0, burnTime: 6,
  },
  // Voiture de police : berline rapide et solide (Jules : sirène via setSiren).
  police_cruiser: {
    name: "Police Cruiser", type: "car", seats: 4,
    size: { w: 1.9, h: 1.45, l: 4.9 }, wheelbase: 2.9, mass: 1700,
    maxSpeed: 64, accel: 7.0, reverseAccel: 4, maxReverse: 9,
    brake: 10.5, handbrakeBrake: 6, engineBrake: 1.3, drag: 0.0005, rolling: 0.13,
    grip: 1.3, handbrakeGripFactor: 0.32,
    maxSteerAngle: 0.55, steerSpeedRef: 28, steerRate: 4,
    yawResponse: 8.5, maxYawRate: 2.4, driftYawBoost: 0.45, slideDrag: 0.5,
    gears: 6, idleRpm: 900, redlineRpm: 7000,
    torque: [[0, 1], [0.3, 1], [0.7, 0.82], [0.92, 0.4], [1, 0]],
    tires: 4, engineHealth: 1200, bodyHealth: 1300,
    impactThreshold: 5, fragility: 1.6, burnTime: 6,
  },
  // Fourgon : lourd et haut, entre le SUV et le camion.
  van: {
    name: "Van", type: "car", seats: 3,
    size: { w: 2.0, h: 2.4, l: 5.4 }, wheelbase: 3.4, mass: 2600,
    maxSpeed: 44, accel: 3.6, reverseAccel: 3, maxReverse: 8,
    brake: 8, handbrakeBrake: 4.5, engineBrake: 1.6, drag: 0.0008, rolling: 0.2,
    grip: 1.0, handbrakeGripFactor: 0.4,
    maxSteerAngle: 0.52, steerSpeedRef: 18, steerRate: 2.8,
    yawResponse: 5.5, maxYawRate: 1.6, driftYawBoost: 0.25, slideDrag: 0.75,
    gears: 6, idleRpm: 800, redlineRpm: 5500,
    torque: [[0, 1], [0.35, 1], [0.7, 0.78], [0.92, 0.38], [1, 0]],
    tires: 4, engineHealth: 1100, bodyHealth: 1500,
    impactThreshold: 5.5, fragility: 1.2, burnTime: 7,
  },
  // Bus : très long, très lent à braquer et à arrêter, 10 places.
  bus: {
    name: "Bus", type: "car", seats: 10,
    size: { w: 2.55, h: 3.2, l: 11.5 }, wheelbase: 6.0, mass: 12000,
    maxSpeed: 24, accel: 1.8, reverseAccel: 1.5, maxReverse: 5,
    brake: 5.5, handbrakeBrake: 3, engineBrake: 1.8, drag: 0.0012, rolling: 0.28,
    grip: 0.85, handbrakeGripFactor: 0.55,
    maxSteerAngle: 0.42, steerSpeedRef: 12, steerRate: 1.8,
    yawResponse: 3.5, maxYawRate: 0.8, driftYawBoost: 0.1, slideDrag: 1.0,
    gears: 8, idleRpm: 600, redlineRpm: 2600,
    torque: [[0, 1], [0.4, 1], [0.7, 0.72], [0.93, 0.3], [1, 0]],
    tires: 6, engineHealth: 1800, bodyHealth: 3500, explosionRadius: 14,
    impactThreshold: 7, fragility: 0.6, burnTime: 10,
  },
  // Fourgon blindé (Issue #181, cible « armored_truck » pour la police de Jules) : lourd, très solide, lent.
  // Ajouté À LA FIN du catalogue : des tests prennent « les premiers types » ; ne pas insérer avant.
  // Valeurs de la conception de Dante (aucune source fiable : voir claude/dante.md), à ajuster.
  armored_truck: {
    name: "Armored Truck", type: "car", seats: 3,
    size: { w: 2.4, h: 2.9, l: 6.4 }, wheelbase: 3.9, mass: 9000,
    maxSpeed: 30, accel: 2.6, reverseAccel: 2, maxReverse: 6,
    brake: 6.5, handbrakeBrake: 3.5, engineBrake: 1.8, drag: 0.001, rolling: 0.25,
    grip: 0.95, handbrakeGripFactor: 0.5,
    maxSteerAngle: 0.46, steerSpeedRef: 14, steerRate: 2.2,
    yawResponse: 4, maxYawRate: 1.1, driftYawBoost: 0.15, slideDrag: 0.9,
    gears: 6, idleRpm: 650, redlineRpm: 3200,
    torque: [[0, 1], [0.4, 1], [0.7, 0.75], [0.93, 0.35], [1, 0]],
    tires: 6, engineHealth: 2500, bodyHealth: 6000, explosionRadius: 10,
    impactThreshold: 9, fragility: 0.35, burnTime: 12,
  },
};

// Forme unique des `params` (Issue #317) : mêmes clés, dans le même ordre, pour TOUS les types. Des formes différentes font
// désoptimiser V8 dans les boucles chaudes qui lisent `v.params` (physique, trafic, conduite). Toute nouvelle clé s'ajoute ICI,
// avec sa valeur par défaut : une clé absente de ce modèle fait échouer test/run.mjs.
const SHAPE = {
  name: "", type: "car", seats: 1, drivingSkill: true,
  size: null, wheelbase: 0, mass: 0,
  maxSpeed: 0, accel: 0, reverseAccel: 0, maxReverse: 0,
  brake: 0, handbrakeBrake: 0, engineBrake: 0, drag: 0, rolling: 0,
  grip: 0, handbrakeGripFactor: 0,
  maxSteerAngle: 0, steerSpeedRef: 0, steerRate: 0,
  yawResponse: 0, maxYawRate: 0, driftYawBoost: 0, slideDrag: 0,
  gears: 1, idleRpm: 0, redlineRpm: 0,
  torque: null,
  ejectSpeed: 0, // 0 = le conducteur n'est pas éjecté par un choc
  tires: 4, engineHealth: 0, bodyHealth: 0,
  explosionRadius: null, // null = rayon par défaut (damage.js)
  impactThreshold: 0, fragility: 0, burnTime: 0,
};
export const PARAM_KEYS = Object.freeze(Object.keys(SHAPE));
for (const key of Object.keys(VEHICLES)) VEHICLES[key] = { ...SHAPE, ...VEHICLES[key] };

// Réglages de conduite (Liam, `conduite/reglages.js`, #569) : uniquement ces paramètres, et une valeur doit rester entre 0,25 et 4 fois l'origine.
export const TUNABLE_KEYS = Object.freeze([
  "maxSpeed", "accel", "reverseAccel", "maxReverse", "brake", "handbrakeBrake", "engineBrake", "drag", "rolling",
  "grip", "handbrakeGripFactor", "maxSteerAngle", "steerSpeedRef", "steerRate", "yawResponse", "maxYawRate", "driftYawBoost", "slideDrag",
]);

/** Problèmes d'un jeu de réglages (liste de textes vide = tout est valide). Pure : ne modifie rien. */
export function checkReglages(vehicles, reglages) {
  const problems = [];
  for (const [type, set] of Object.entries(reglages || {})) {
    if (!vehicles[type]) { problems.push(`type inconnu « ${type} »`); continue; }
    if (!set || typeof set !== "object") { problems.push(`${type} : un objet { paramètre: valeur } est attendu`); continue; }
    for (const [k, v] of Object.entries(set)) {
      const base = vehicles[type][k];
      if (!TUNABLE_KEYS.includes(k)) problems.push(`${type}.${k} : paramètre non réglable`);
      else if (!Number.isFinite(v)) problems.push(`${type}.${k} : « ${v} » n'est pas un nombre`);
      else if (base > 0 && !(v / base >= 0.25 && v / base <= 4)) problems.push(`${type}.${k} : ${v} hors de 0,25 à 4 fois l'origine (${base})`);
      else if (!(base > 0) && !(v >= 0 && v <= 1)) problems.push(`${type}.${k} : ${v} hors de 0 à 1 (origine ${base})`);
    }
  }
  return problems;
}

/** Applique les réglages VALIDES (les autres sont ignorés) ; rend la liste des problèmes. La forme (clés, ordre) des params ne change pas. */
export function applyReglages(vehicles, reglages) {
  const problems = checkReglages(vehicles, reglages);
  for (const [type, set] of Object.entries(reglages || {})) {
    if (!vehicles[type] || !set || typeof set !== "object") continue;
    for (const [k, v] of Object.entries(set)) {
      const base = vehicles[type][k];
      const ok = TUNABLE_KEYS.includes(k) && Number.isFinite(v) && (base > 0 ? v / base >= 0.25 && v / base <= 4 : v >= 0 && v <= 1);
      if (ok) vehicles[type][k] = v;
    }
  }
  return problems;
}
for (const p of applyReglages(VEHICLES, REGLAGES)) console.warn("[vehicles] réglage de conduite ignoré :", p);

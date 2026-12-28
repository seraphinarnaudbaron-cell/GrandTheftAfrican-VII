// Animations procédurales : fonctions PURES (aucune dépendance à Three.js), testables dans Node.
//
// Convention d'angles (« positif = vers l'avant » partout, le rig convertit en rotations Three.js) :
//   hipL/hipR   : cuisse vers l'avant ;   kneeL/kneeR : flexion du genou (le tibia part vers l'arrière)
//   shoulderL/R : bras vers l'avant ;     elbowL/R    : flexion du coude (l'avant-bras monte)
//   torsoPitch  : buste penché en avant ; torsoTwist  : torsion autour de Y
//   headPitch   : tête vers le bas ;      rootPitch   : corps entier (nage = +, allongé sur le dos = −)
//   rootRoll    : inclinaison latérale ;  bob : décalage vertical additionnel du bassin (m)

import { CONFIG } from "./config.js";

const IDLE_STATES = new Set(["sit", "phone", "smoke", "tablet", "eat", "drink", "photo"]);
export const STATES = ["idle", "walk", "run", "sprint", "crouch", "crouchwalk", "jump", "fall", "swim", "swimidle", "vehicle", "dead", "sit", "phone", "dive", "diveidle", "ride", "pillion", "cycle", "smoke", "tablet", "eat", "drink", "photo"];

const PI = Math.PI;
const rad = (d) => (d * PI) / 180;

export function neutralPose() {
  return {
    hipL: 0, hipR: 0, kneeL: 0, kneeR: 0,
    shoulderL: 0, shoulderR: 0, elbowL: rad(8), elbowR: rad(8),
    torsoPitch: 0, torsoTwist: 0, headPitch: 0, adductR: 0, twistR: 0,
    rootPitch: 0, rootRoll: 0, bob: 0,
  };
}

// Hauteur de la semelle sous la hanche pour un angle de cuisse a et une flexion de genou b.
export function legReach(a, b) {
  const { thigh, shin, foot } = CONFIG.body;
  // + hauteur de cheville : la semelle est sous le pivot de la cheville, et reste horizontale
  return thigh * Math.cos(a) + shin * Math.cos(a - b) + foot;
}

// Hauteur du bassin qui pose le pied le plus bas au sol (pour les poses debout / accroupies).
export function groundedHipY(pose) {
  return Math.max(legReach(pose.hipL, pose.kneeL), legReach(pose.hipR, pose.kneeR));
}


// Jambes à pied planté (#310) : le pied d'appui avance vers l'arrière, par rapport au corps, exactement à la vitesse du corps
// (course linéaire de +A à −A pendant la fraction f du cycle), donc il ne glisse pas sur le sol ; le pied en l'air revient par une
// courbe d'Hermite dont les vitesses aux deux bouts valent celle de l'appui (pas de patinage à la pose). La distance d'un cycle
// complet vaut 2A/f : c'est ce qu'attend advancePhase (CONFIG.gait.strideWalk, strideRun, strideSprint = A/f de chaque état). Cinématique inverse à deux
// segments dans le plan sagittal ; le rig pose lui-même le bassin à la hauteur du pied le plus bas (groundedHipY).
const PLANT = {
  walk: { A: 0.34, f: 0.62, lift: 0.07, dNom: 0.82 },
  run: { A: 0.42, f: 0.38, lift: 0.16, dNom: 0.76 },
};
PLANT.sprint = { A: 0.48, f: 0.34, lift: 0.2, dNom: 0.74 };
const hermite = (s, x0, x1, m) => (2 * s ** 3 - 3 * s * s + 1) * x0 + (s ** 3 - 2 * s * s + s) * m + (-2 * s ** 3 + 3 * s * s) * x1 + (s ** 3 - s * s) * m;
function footTrack(u, g) {
  if (u < g.f) return { x: g.A - 2 * g.A * (u / g.f), lift: 0, stance: true };
  const s = (u - g.f) / (1 - g.f), m = (-2 * g.A / g.f) * (1 - g.f);
  return { x: hermite(s, -g.A, g.A, m), lift: g.lift * Math.sin(PI * s) ** 2, stance: false };
}
function legIK(x, dy) {
  const T = CONFIG.body.thigh, S = CONFIG.body.shin, Lmax = (T + S) * 0.995;
  const r = Math.min(Math.hypot(x, dy), Lmax);
  const th = Math.atan2(x, dy);
  const hip = th + Math.acos(Math.min(1, Math.max(-1, (T * T + r * r - S * S) / (2 * T * r))));
  const knee = PI - Math.acos(Math.min(1, Math.max(-1, (T * T + S * S - r * r) / (2 * T * S))));
  return { hip, knee };
}
function plantedLegs(pose, phase, g) {
  const u0 = (((phase - PI / 2) / (2 * PI)) % 1 + 1) % 1;
  const L = footTrack(u0, g), R = footTrack((u0 + 0.5) % 1, g);
  const Lmax = (CONFIG.body.thigh + CONFIG.body.shin) * 0.995;
  let d = g.dNom;
  for (const f of [L, R]) if (f.stance) d = Math.min(d, Math.sqrt(Math.max(0, Lmax * Lmax - f.x * f.x)));
  const a = legIK(L.x, d - L.lift), b = legIK(R.x, d - R.lift);
  pose.hipL = a.hip; pose.kneeL = a.knee; pose.hipR = b.hip; pose.kneeR = b.knee;
  pose.bob = 0;   // le bassin suit déjà la hauteur des jambes (groundedHipY)
}

// Cycle de marche / course. phase en radians (un tour = deux pas).
function gait(pose, phase, { hipAmp, kneeAmp, armAmp, lean, bob, elbow }) {
  const s = Math.sin(phase), s2 = Math.sin(phase + PI);
  pose.hipL = hipAmp * s;
  pose.hipR = hipAmp * s2;
  // Le genou plie surtout quand la jambe revient vers l'avant (phase montante de la cuisse)
  pose.kneeL = kneeAmp * Math.max(0, Math.cos(phase)) + rad(4);
  pose.kneeR = kneeAmp * Math.max(0, Math.cos(phase + PI)) + rad(4);
  // Bras en opposition aux jambes
  pose.shoulderL = armAmp * s2;
  pose.shoulderR = armAmp * s;
  pose.elbowL = elbow + rad(10) * Math.max(0, -s2);
  pose.elbowR = elbow + rad(10) * Math.max(0, -s);
  pose.torsoPitch = lean;
  pose.torsoTwist = rad(6) * s * (hipAmp > rad(30) ? 1.5 : 1);
  pose.bob = bob * Math.abs(Math.cos(phase)) - bob * 0.5;
}

// États où l'on tient l'arme en position de combat (debout, au sol). Ailleurs (nage, véhicule, mort, activités
// au repos…) les bras gardent leur pose : l'arme est simplement masquée par character.js.
export const ARMED_STATES = new Set(["idle", "walk", "run", "sprint", "crouch", "crouchwalk", "jump", "fall"]);
// États où la visée à deux mains n'a pas de sens (nage, plongée, mort, assis en voiture)
const NO_AIM = new Set(["dead", "swim", "swimidle", "dive", "diveidle", "vehicle"]);
// Sur une moto, seules les armes d'une main (pistolets, mitraillettes : `driveBy` chez Iris) se pointent, d'une main,
// l'autre restant au guidon. Hors visée, l'arme est rangée (masquée) pour ne pas flotter près du guidon.
export const RIDE_STATES = new Set(["ride", "pillion"]);
export const ONE_HANDED_SLOTS = new Set(["pistol", "smg"]);
const TWO_HANDED_SLOTS = new Set(["rifle", "sniper", "shotgun", "heavy"]);

// Arme en main : bras « position basse » hors visée, tenue à deux mains pour les armes longues, rechargement.
/** Visée à deux mains (angles) : crosse à l'épaule sans traverser la tête (#537). Exporté pour les tests et le réglage. */
export const AIM_2H = { shoulderR: rad(21), elbowR: rad(118), adductR: rad(45), torsoTwist: -rad(32), shoulderL: rad(85), elbowL: rad(35) };

// opts : { weapon: slot|null, reload: bool }. La visée à deux mains (opts.aiming) est appliquée ensuite.
function applyWeapon(p, state, phase, opts) {
  const slot = opts.weapon;
  if (!slot || !ARMED_STATES.has(state)) return;
  if (opts.reload) {
    // Rechargement : l'arme revient devant la taille, la main gauche va chercher le chargeur
    const k = Math.sin(phase * 3);
    p.shoulderR = rad(34); p.elbowR = rad(88);
    p.shoulderL = rad(30) + rad(16) * k; p.elbowL = rad(104) + rad(12) * k;
    p.headPitch = rad(16); p.torsoPitch += rad(4);
    return;
  }
  if (opts.aiming) return;
  if (slot === "melee" || slot === "knife" || slot === "bat") { p.shoulderR = rad(26); p.elbowR = rad(58); return; }
  if (slot === "thrown") { p.shoulderR = rad(20); p.elbowR = rad(70); return; }
  if (TWO_HANDED_SLOTS.has(slot)) { // position basse à deux mains : buste tourné, crosse près de l'épaule (la main gauche
    // est amenée sur le garde-main par character.js : voir ik.js)
    p.shoulderR = rad(44); p.elbowR = rad(108); p.adductR = rad(36); p.torsoTwist = -rad(34);
    p.shoulderL = rad(52); p.elbowL = rad(68);
    return;
  }
  p.shoulderR = rad(30); p.elbowR = rad(68); // pistolet, mitraillette : une main, le long de la hanche
}

// Inclinaison voulue du canon (rad, angle depuis la verticale basse, 90° = horizontal vers l'avant) selon l'usage,
// ou null pour une arme qu'on laisse suivre l'avant-bras (mêlée, grenade). character.js incline l'arme dans la
// main pour l'obtenir : la crosse à l'épaule plie l'avant-bras vers le haut, le canon doit rester à l'horizontale.
export function weaponPitchTarget(slot, aiming, reload) {
  if (!slot || slot === "melee" || slot === "knife" || slot === "bat" || slot === "thrown") return null;
  if (reload) return rad(55);                    // canon vers le bas-avant pendant le rechargement
  if (aiming) return slot === "heavy" ? rad(94) : rad(90); // à l'horizontale (lance-roquettes : à peine relevé)
  return TWO_HANDED_SLOTS.has(slot) ? rad(72) : rad(80);   // position basse : canon incliné vers le sol
}

// ---------------------------------------------------------------- actions ponctuelles (bras droit)
// name : "swing" (batte : coup de haut en bas), "stab" (couteau : estoc), "throw" (grenade : lancer par-dessus l'épaule).
// u : avancement 0..1. Renvoie des angles qui REMPLACENT ceux du bras droit et du buste (torsoTwist / torsoPitch
// s'ajoutent), ou null si le nom est inconnu. Le point de lâcher du lancer est à u = RELEASE.throw.
export const ACTIONS = ["swing", "stab", "throw"];
export const RELEASE = { throw: 0.5 };
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const seg = (u, a, b) => Math.min(1, Math.max(0, (u - a) / (b - a)));

export function actionPose(name, u) {
  u = Math.min(1, Math.max(0, u));
  switch (name) {
    case "swing": { // armement (0–0,3) : bras levé derrière la tête ; frappe (0,3–0,62) ; retour
      const w = ease(seg(u, 0, 0.3)), s = ease(seg(u, 0.3, 0.62)), r = ease(seg(u, 0.62, 1));
      return {
        shoulderR: lerp(lerp(rad(26), rad(165), w), rad(10), s) * (1 - r) + rad(26) * r,
        elbowR: lerp(lerp(rad(58), rad(120), w), rad(15), s) * (1 - r) + rad(58) * r,
        torsoTwist: lerp(lerp(0, rad(22), w), -rad(26), s) * (1 - r),
        torsoPitch: lerp(0, rad(12), s) * (1 - r),
      };
    }
    case "stab": { // retrait (0–0,25) puis estoc vers l'avant (0,25–0,5), retour
      const w = ease(seg(u, 0, 0.25)), s = ease(seg(u, 0.25, 0.5)), r = ease(seg(u, 0.5, 1));
      return {
        shoulderR: (lerp(lerp(rad(26), rad(40), w), rad(78), s)) * (1 - r) + rad(26) * r,
        elbowR: (lerp(lerp(rad(58), rad(120), w), rad(12), s)) * (1 - r) + rad(58) * r,
        torsoTwist: lerp(lerp(0, rad(14), w), -rad(16), s) * (1 - r),
        torsoPitch: lerp(0, rad(8), s) * (1 - r),
      };
    }
    case "throw": { // bras en arrière (0–0,38), lancer (0,38–0,62, lâcher à 0,5), retour
      const w = ease(seg(u, 0, 0.38)), s = ease(seg(u, 0.38, 0.62)), r = ease(seg(u, 0.62, 1));
      return {
        shoulderR: (lerp(lerp(rad(20), -rad(35), w), rad(125), s)) * (1 - r) + rad(20) * r,
        elbowR: (lerp(lerp(rad(70), rad(105), w), rad(10), s)) * (1 - r) + rad(70) * r,
        torsoTwist: lerp(lerp(0, rad(24), w), -rad(22), s) * (1 - r),
        torsoPitch: lerp(0, rad(10), s) * (1 - r),
      };
    }
    default: return null;
  }
}

/**
 * Pose cible pour un état.
 * @param {string} state   un élément de STATES
 * @param {number} phase   phase du cycle (rad), voir advancePhase
 * @param {{aiming?:boolean}} [opts]
 */
export function poseFor(state, phase = 0, opts = {}) {
  const p = neutralPose();
  switch (state) {
    case "walk":
      gait(p, phase, { hipAmp: rad(28), kneeAmp: rad(40), armAmp: rad(24), lean: rad(3), bob: 0.025, elbow: rad(14) });
      plantedLegs(p, phase, PLANT.walk);
      break;
    case "run":
      gait(p, phase, { hipAmp: rad(48), kneeAmp: rad(85), armAmp: rad(55), lean: rad(12), bob: 0.05, elbow: rad(80) });
      plantedLegs(p, phase, PLANT.run);
      break;
    case "sprint":
      gait(p, phase, { hipAmp: rad(58), kneeAmp: rad(100), armAmp: rad(68), lean: rad(20), bob: 0.06, elbow: rad(90) });
      plantedLegs(p, phase, PLANT.sprint);
      break;
    case "crouch":
      p.hipL = p.hipR = rad(62); p.kneeL = p.kneeR = rad(118);
      p.torsoPitch = rad(28); p.headPitch = -rad(18);
      p.shoulderL = p.shoulderR = rad(20); p.elbowL = p.elbowR = rad(40);
      break;
    case "crouchwalk":
      p.hipL = rad(62) + rad(16) * Math.sin(phase); p.hipR = rad(62) + rad(16) * Math.sin(phase + PI);
      p.kneeL = rad(118) - rad(12) * Math.sin(phase); p.kneeR = rad(118) - rad(12) * Math.sin(phase + PI);
      p.torsoPitch = rad(30); p.headPitch = -rad(20);
      p.shoulderL = rad(20) + rad(14) * Math.sin(phase + PI); p.shoulderR = rad(20) + rad(14) * Math.sin(phase);
      p.elbowL = p.elbowR = rad(40);
      break;
    case "jump": // montée : jambes repliées, bras levés
      p.hipL = rad(40); p.hipR = rad(20); p.kneeL = rad(70); p.kneeR = rad(40);
      p.shoulderL = p.shoulderR = rad(70); p.elbowL = p.elbowR = rad(20);
      p.torsoPitch = rad(4);
      break;
    case "fall": // chute : jambes tendues, bras écartés vers l'avant
      p.hipL = rad(12); p.hipR = -rad(8); p.kneeL = rad(18); p.kneeR = rad(10);
      p.shoulderL = p.shoulderR = rad(50); p.elbowL = p.elbowR = rad(10);
      p.torsoPitch = -rad(2);
      break;
    case "swim": { // crawl : corps à plat, battements de jambes, bras alternés
      const s = Math.sin(phase), c = Math.cos(phase);
      p.rootPitch = rad(78);
      p.hipL = rad(14) * s; p.hipR = rad(14) * -s;
      p.kneeL = rad(14) + rad(10) * Math.max(0, s); p.kneeR = rad(14) + rad(10) * Math.max(0, -s);
      p.shoulderL = rad(150) * -c; p.shoulderR = rad(150) * c; // grand cercle des bras
      p.elbowL = rad(10) + rad(35) * Math.max(0, c); p.elbowR = rad(10) + rad(35) * Math.max(0, -c);
      p.headPitch = -rad(55); p.torsoTwist = rad(10) * c;
      break;
    }
    case "dive": { // plongée en déplacement (tête sous l'eau) : brasse lente, corps plus à plat que le crawl
      const s = Math.sin(phase);
      p.rootPitch = rad(88);
      p.hipL = rad(10) * s; p.hipR = -rad(10) * s;
      p.kneeL = rad(18) + rad(22) * Math.max(0, s); p.kneeR = rad(18) + rad(22) * Math.max(0, -s);
      p.shoulderL = rad(95) + rad(55) * Math.sin(phase + 0.6); p.shoulderR = rad(95) + rad(55) * Math.sin(phase + 0.6 + Math.PI);
      p.elbowL = rad(25) + rad(45) * Math.max(0, Math.cos(phase)); p.elbowR = rad(25) + rad(45) * Math.max(0, -Math.cos(phase));
      p.headPitch = -rad(35);
      break;
    }
    case "diveidle": { // sur place sous l'eau : flottement lent, corps légèrement incliné
      const s = Math.sin(phase);
      p.rootPitch = rad(55);
      p.hipL = rad(14) * s; p.hipR = -rad(14) * s; p.kneeL = rad(32); p.kneeR = rad(28);
      p.shoulderL = rad(50) + rad(20) * s; p.shoulderR = rad(50) - rad(20) * s;
      p.elbowL = p.elbowR = rad(35);
      p.headPitch = -rad(20);
      break;
    }
    case "swimidle": { // sur place : debout dans l'eau, légers mouvements
      const s = Math.sin(phase);
      p.rootPitch = rad(8);
      p.hipL = rad(20) * s; p.hipR = -rad(20) * s; p.kneeL = rad(30); p.kneeR = rad(30);
      p.shoulderL = rad(40) + rad(25) * s; p.shoulderR = rad(40) - rad(25) * s;
      p.elbowL = p.elbowR = rad(30);
      break;
    }
    case "vehicle": // assis (le modèle est normalement caché par `player:visible`)
      p.hipL = p.hipR = rad(85); p.kneeL = p.kneeR = rad(90);
      p.shoulderL = p.shoulderR = rad(35); p.elbowL = p.elbowR = rad(55);
      break;
    case "sit": { // assis sur un banc : cuisses à l'horizontale, mains sur les genoux, respiration lente
      const b = Math.sin(phase);
      p.hipL = p.hipR = rad(90); p.kneeL = p.kneeR = rad(90);
      p.shoulderL = p.shoulderR = rad(28); p.elbowL = p.elbowR = rad(62);
      p.torsoPitch = rad(2) + rad(1) * b; p.headPitch = -rad(1) * b;
      break;
    }
    case "phone": { // debout, une main au téléphone près de l'oreille (poignet à ~1,3 cm de la cible, voir recherche numérique)
      const b = Math.sin(phase);
      p.shoulderR = rad(112); p.elbowR = rad(135); p.twistR = rad(29);
      p.shoulderL = rad(3); p.elbowL = rad(12);
      p.headPitch = rad(4); p.torsoPitch = rad(1.5) * b; p.torsoTwist = rad(3) * b;
      break;
    }
    case "ride": // pilote de moto : buste penché, bras tendus au guidon, cuisses en avant
      p.hipL = p.hipR = rad(62); p.kneeL = p.kneeR = rad(100);
      p.torsoPitch = rad(28); p.headPitch = -rad(18);
      p.shoulderL = p.shoulderR = rad(62); p.elbowL = p.elbowR = rad(28);
      break;
    case "pillion": // passager de moto : plus droit, mains sur le pilote
      p.hipL = p.hipR = rad(60); p.kneeL = p.kneeR = rad(95);
      p.torsoPitch = rad(12); p.headPitch = -rad(5);
      p.shoulderL = p.shoulderR = rad(22); p.elbowL = p.elbowR = rad(48);
      break;
    case "cycle": { // vélo : pédalage (la phase suit la vitesse), buste penché
      const s = Math.sin(phase);
      p.hipL = rad(45) + rad(30) * s; p.hipR = rad(45) - rad(30) * s;
      p.kneeL = rad(70) + rad(35) * s; p.kneeR = rad(70) - rad(35) * s;
      p.torsoPitch = rad(35); p.headPitch = -rad(25);
      p.shoulderL = p.shoulderR = rad(55); p.elbowL = p.elbowR = rad(25);
      p.torsoTwist = rad(2.5) * s;
      break;
    }
    // --- Activités au repos (debout) ; la phase fait revenir la main à la bouche, etc.
    case "smoke": { // cigarette : main droite à la bouche par moments, coude gauche soutenu par l'autre bras
      const u = Math.max(0, Math.sin(phase * 0.55));
      // main basse (u = 0) → poignet à la bouche (u = 1) : l'épaule se lève et tourne autour de l'axe du bras
      p.shoulderR = rad(24) + rad(85) * u; p.elbowR = rad(75) + rad(54) * u; p.twistR = rad(52) * u; p.adductR = rad(3) * u;
      p.shoulderL = rad(16); p.elbowL = rad(100);
      p.headPitch = rad(4) - rad(8) * u; p.torsoPitch = rad(2);
      break;
    }
    case "tablet": // tablette : les deux avant-bras devant le buste, tête penchée vers l'écran
      p.shoulderL = rad(34); p.shoulderR = rad(38); p.elbowL = p.elbowR = rad(98);
      p.headPitch = rad(24); p.torsoPitch = rad(5) + rad(1) * Math.sin(phase);
      break;
    case "eat": { // repas : la main va et vient vers la bouche, l'autre tient la nourriture
      const u = Math.max(0, Math.sin(phase * 1.3));
      p.shoulderR = rad(20) + rad(83) * u; p.elbowR = rad(62) + rad(70) * u; p.twistR = rad(57) * u;
      p.shoulderL = rad(30); p.elbowL = rad(92);
      p.headPitch = rad(8) + rad(6) * u; p.torsoPitch = rad(4);
      break;
    }
    case "drink": { // boisson : la main monte, la tête se renverse un peu
      const u = Math.max(0, Math.sin(phase * 0.7));
      p.shoulderR = rad(26) + rad(86) * u; p.elbowR = rad(70) + rad(53) * u; p.twistR = rad(46) * u; p.adductR = rad(3) * u;
      p.shoulderL = rad(6); p.elbowL = rad(14);
      p.headPitch = -rad(14) * u; p.torsoPitch = -rad(2) * u;
      break;
    }
    case "photo": // photographier : téléphone à deux mains devant le visage, léger balancement
      p.shoulderL = rad(76) + rad(3) * Math.sin(phase); p.shoulderR = rad(92) + rad(3) * Math.sin(phase + 1);
      p.elbowL = rad(84); p.elbowR = rad(80); p.twistR = rad(23); p.adductR = rad(11);
      p.headPitch = -rad(2); p.torsoTwist = rad(3) * Math.sin(phase * 0.6);
      break;
    case "dead": // allongé sur le dos
      p.rootPitch = -rad(90);
      p.hipL = rad(6); p.hipR = rad(14); p.kneeL = rad(8); p.kneeR = rad(24);
      p.shoulderL = -rad(12); p.shoulderR = rad(6); p.elbowL = rad(3); p.elbowR = rad(6);
      p.headPitch = rad(10);
      break;
    default: { // idle : respiration lente, léger balancement
      const b = Math.sin(phase);
      p.torsoPitch = rad(1.2) * b; p.shoulderL = p.shoulderR = rad(2) * b;
      p.headPitch = -rad(1) * b;
    }
  }
  applyWeapon(p, state, phase, opts);
  if (opts.aiming && RIDE_STATES.has(state)) {
    // Tir en conduite : bras droit tendu vers l'avant ; sans arme d'une main, la visée n'a pas de sens sur une moto
    if (ONE_HANDED_SLOTS.has(opts.weapon)) { p.shoulderR = rad(88); p.elbowR = rad(10); p.torsoTwist = -rad(6); }
  } else if (opts.aiming && !NO_AIM.has(state) && state !== "cycle") {
    // Visée à deux mains : bras tendus devant, épaule droite légèrement avancée
    p.shoulderL = rad(82); p.shoulderR = rad(88);
    p.elbowL = rad(22); p.elbowR = rad(8);
    p.torsoTwist = -rad(8);
    if (TWO_HANDED_SLOTS.has(opts.weapon) && ARMED_STATES.has(state)) { // posture de tir : buste tourné de 40°, crosse à l'épaule
      // (valeurs : recherche numérique, voir AIM_2H : crosse à ~10 cm de l'épaule et sous le visage, garde-main sous la main gauche)
      const a = AIM_2H;
      p.shoulderR = a.shoulderR; p.elbowR = a.elbowR; p.adductR = a.adductR; p.torsoTwist = a.torsoTwist;
      p.shoulderL = a.shoulderL; p.elbowL = a.elbowL; p.headPitch = rad(2);
    }
  }
  return p;
}

// Hauteur du bassin au-dessus de la position du personnage (= ses pieds, repère de Cleo).
// Debout / accroupi : le pied le plus bas touche le sol. Nage : Cleo place les pieds 1 m sous la surface,
// donc le bassin affleure l'eau (~0,95 m). Mort : le corps repose sur le sol (épaisseur ~0,18 m).
export function rootHeight(state, pose) {
  if (state === "swim" || state === "swimidle" || state === "dive" || state === "diveidle") return 0.95;
  if (state === "dead") return 0.18;
  // Sur un véhicule : le bassin est à la hauteur de la selle ; les pieds reposent sur les repose-pieds / pédales.
  if (state === "ride") return 0.85;
  if (state === "pillion") return 0.88;
  if (state === "cycle") return 0.98;
  return groundedHipY(pose) + pose.bob;
}

// Avance la phase de cycle selon la vitesse réelle (m/s) : le pas colle à la vitesse au sol, pas de glissade.
export function advancePhase(phase, state, speed, dt) {
  let rate; // rad/s
  switch (state) {
    case "walk": rate = (speed / CONFIG.gait.strideWalk) * 2 * PI * 0.5; break;
    case "crouchwalk": rate = (speed / CONFIG.gait.strideCrouch) * 2 * PI * 0.5; break;
    case "run": rate = (speed / CONFIG.gait.strideRun) * 2 * PI * 0.5; break;
    case "sprint": rate = (speed / CONFIG.gait.strideSprint) * 2 * PI * 0.5; break;
    case "swim": rate = 4.2 + speed * 0.8; break;
    case "dive": rate = 2.6 + speed * 0.6; break;
    case "diveidle": rate = 1.4; break;
    case "cycle": rate = Math.min(9, speed * 1.8); break;
    case "swimidle": rate = 2.0; break;
    case "idle": case "crouch": case "sit": case "phone": rate = 1.6; break;
    case "smoke": rate = 0.9; break;
    case "tablet": rate = 1.0; break;
    case "eat": rate = 2.0; break;
    case "drink": rate = 1.1; break;
    case "photo": rate = 1.4; break;
    default: rate = 0;
  }
  return (phase + rate * dt) % (2 * PI * 8);
}

// Choisit un état de locomotion depuis une vitesse (piétons et PNJ qui n'ont pas d'état explicite).
export function stateFromSpeed(speed, crouching = false) {
  const s = CONFIG.speeds;
  if (speed < s.walk) return crouching ? "crouch" : "idle";
  if (crouching) return "crouchwalk";
  if (speed < s.run) return "walk";
  if (speed < s.sprint) return "run";
  return "sprint";
}

// Correspondance état de piéton (Hugo) → état d'animation.
// idleKind (Hugo) : "sit" → assis, "phone" → téléphone, "smoke" → cigarette, "tablet" → tablette, "eat" → repas,
// "drink" → boisson, "photo" → photographier ; "chat", "watch", "rest" et inconnu → idle.
export function stateFromPed(pedState, speed = 0, idleKind = null) {
  switch (pedState) {
    case "walk": return speed > 0.2 ? "walk" : "idle";
    case "flee": return "run";
    case "dead": return "dead";
    case "idle": return IDLE_STATES.has(idleKind) ? idleKind : "idle";
    case "wait": default: return "idle";
  }
}

// Lissage exponentiel d'une pose vers une pose cible (indépendant du framerate).
export function blendPose(cur, target, dt, rate = CONFIG.blendRate) {
  const k = 1 - Math.exp(-rate * dt);
  for (const key of Object.keys(target)) cur[key] += (target[key] - cur[key]) * k;
  return cur;
}

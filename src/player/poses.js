// Poses du joueur à pied (Issue #304, J2) : fonctions PURES au format abstrait du squelette de Paco (src/characters/anim.js).
//
// Convention (identique à celle de Paco, « positif = vers l'avant », radians) :
//   hipL/hipR : cuisse vers l'avant ; kneeL/kneeR : flexion du genou ; shoulderL/R : bras vers l'avant (π = bras tendus en
//   l'air) ; elbowL/R : flexion du coude ; torsoPitch : buste penché en avant ; headPitch : tête vers le bas ;
//   rootPitch / rootRoll : inclinaison du corps entier ; bob : décalage vertical du bassin (m) ;
//   torsoTwist, adductR, twistR : torsion du buste, écart et rotation du bras droit (armes).
//
// Ces poses ne dépendent ni de Three.js ni du squelette : le rig de Paco (boîtes) ou son squelette MakeHuman (via les os de
// l'import de Zinedine) les lisent de la même façon. Paco les adopte dans `poseFor("climb", …)` ; en attendant, le module
// joueur expose `game.player.climb` ({ progress, height, heading }) et l'état `climb` (événement player:state).

const rad = (d) => (d * Math.PI) / 180;
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const seg = (u, a, b) => smooth((u - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;

/** Clés d'une pose : les mêmes que `neutralPose()` de Paco (un test le vérifie). */
export const POSE_KEYS = [
  "hipL", "hipR", "kneeL", "kneeR", "shoulderL", "shoulderR", "elbowL", "elbowR",
  "torsoPitch", "torsoTwist", "headPitch", "adductR", "twistR", "rootPitch", "rootRoll", "bob",
];

function neutral(out) {
  out.hipL = 0; out.hipR = 0; out.kneeL = 0; out.kneeR = 0;
  out.shoulderL = 0; out.shoulderR = 0; out.elbowL = rad(8); out.elbowR = rad(8);
  out.torsoPitch = 0; out.torsoTwist = 0; out.headPitch = 0; out.adductR = 0; out.twistR = 0;
  out.rootPitch = 0; out.rootRoll = 0; out.bob = 0;
  return out;
}

/**
 * Pose d'escalade à la progression `u` (0..1, game.player.climb.progress) pour un rebord à `height` mètres.
 *   0   – 0,15 : saisie : les bras montent vers le rebord, le buste se plaque contre le mur ;
 *   0,15 – 0,70 : traction : un bras puis l'autre tirent, les genoux montent à tour de rôle (plus de cycles si c'est haut) ;
 *   0,70 – 1    : rétablissement : buste en avant, mains qui poussent sur le dessus, un genou monte, puis on se redresse.
 * @param {number} u progression
 * @param {number} [height=2] hauteur du rebord (m)
 * @param {object} [out] pose réutilisée (sinon un objet neuf)
 */
export function climbPose(u, height = 2, out = {}) {
  const p = neutral(out);
  u = clamp01(u);
  const reach = seg(u, 0, 0.15);                  // bras vers le haut
  const pull = seg(u, 0.15, 0.7);                 // traction le long du mur
  const mantle = seg(u, 0.7, 0.88);               // passage par-dessus le bord
  const stand = seg(u, 0.88, 1);                  // redressement final
  const cycles = Math.max(1, Math.round(height / 1.1));
  const phase = pull * cycles * 2 * Math.PI;
  const s = Math.sin(phase), c = Math.cos(phase);
  const hang = reach * (1 - mantle);              // 1 : pleinement agrippé au mur

  // Bras : vers le haut à la saisie, alternés pendant la traction, appui vers le bas ensuite
  const armUp = rad(165), armPush = rad(-25);
  p.shoulderL = mix(0, armUp - rad(22) * Math.max(0, s), reach);
  p.shoulderR = mix(0, armUp - rad(22) * Math.max(0, -s), reach);
  p.elbowL = mix(rad(8), rad(20) + rad(70) * Math.max(0, s), hang);
  p.elbowR = mix(rad(8), rad(20) + rad(70) * Math.max(0, -s), hang);
  p.shoulderL = mix(p.shoulderL, armPush, mantle);
  p.shoulderR = mix(p.shoulderR, armPush, mantle);
  p.elbowL = mix(p.elbowL, rad(35), mantle);
  p.elbowR = mix(p.elbowR, rad(35), mantle);

  // Jambes : les genoux montent à tour de rôle contre le mur, puis un genou passe sur le dessus
  const kneeLift = (x) => Math.max(0, x);
  p.hipL = rad(18) * hang + rad(62) * kneeLift(c) * hang;
  p.hipR = rad(18) * hang + rad(62) * kneeLift(-c) * hang;
  p.kneeL = rad(25) * hang + rad(80) * kneeLift(c) * hang;
  p.kneeR = rad(25) * hang + rad(80) * kneeLift(-c) * hang;
  p.hipR = mix(p.hipR, rad(78), mantle * (1 - stand));
  p.kneeR = mix(p.kneeR, rad(95), mantle * (1 - stand));
  p.hipL = mix(p.hipL, rad(8), mantle * (1 - stand));
  p.kneeL = mix(p.kneeL, rad(20), mantle * (1 - stand));

  // Buste : plaqué au mur (légère inclinaison en arrière), penché en avant pour le rétablissement, puis droit
  p.torsoPitch = mix(mix(0, -rad(6), hang), rad(48), mantle * (1 - stand));
  p.torsoTwist = rad(7) * s * pull * (1 - mantle);
  p.headPitch = mix(-rad(30) * hang, rad(12), mantle * (1 - stand));
  p.rootPitch = -rad(4) * hang;
  p.bob = 0.04 * Math.abs(c) * pull * (1 - mantle);

  // Retour exact à la pose neutre à u = 1 (pas de saut quand le contrôleur passe à « idle »)
  if (stand > 0) {
    for (const k of ["shoulderL", "shoulderR", "elbowL", "elbowR", "hipL", "hipR", "kneeL", "kneeR", "torsoPitch", "headPitch"]) {
      p[k] = mix(p[k], k.startsWith("elbow") ? rad(8) : 0, stand);
    }
  }
  return p;
}

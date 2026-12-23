// Repos debout (Noa, d5-art) : respiration, report du poids d'une jambe sur l'autre, regard et buste qui bougent un peu ; chevilles sous le bassin.
// Même phase que « idle » dans anim.js (1,6 rad/s, bouclée à 16*PI) : toutes les fréquences sont des multiples de 1/8, donc aucun saut au bouclage.
// `graine` (nombre par PNJ) décale les mouvements pour que les passants ne bougent pas à l'unisson. NON BRANCHÉ au jeu.
export function poseRepos(phase, graine = 0) {
  const s = (k, d = 0) => Math.sin(phase * k / 8 + d + graine * (1 + k * 0.37));
  const souffle = s(8);                        // environ 4 s par respiration
  const poids = Math.tanh(2 * s(1)) / Math.tanh(2);   // -1..1 : reste un moment sur une jambe, puis change (environ 31 s par aller-retour)
  const kneeL = 0.02 + 0.09 * Math.max(0, poids), kneeR = 0.02 + 0.09 * Math.max(0, -poids);   // la jambe libre fléchit
  return {
    hipL: kneeL / 2, hipR: kneeR / 2, kneeL, kneeR,          // cuisse = genou/2 (segments égaux) : cheville à l'aplomb de la hanche
    shoulderL: 0.025 * souffle + 0.02 * s(3), shoulderR: 0.025 * souffle - 0.02 * s(3),
    elbowL: 0.16 + 0.02 * souffle, elbowR: 0.16 + 0.02 * souffle,
    torsoPitch: 0.012 * souffle, torsoTwist: 0.05 * s(2) * s(3), headPitch: 0.04 * s(3, 1) - 0.01 * souffle,
    bob: 0,
  };
}

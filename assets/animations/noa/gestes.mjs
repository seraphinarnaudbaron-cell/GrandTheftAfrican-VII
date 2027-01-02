// Gestes de PNJ (Noa, d5-art). « sit » et « phone » existent déjà dans src/characters/anim.js (Paco) : seul le SALUT manquait.
// Angles en radians, mêmes noms que la pose d'anim.js ; adductR < 0 = bras écarté, twistR = rotation du bras sur son axe. NON BRANCHÉ au jeu.
const rad = (d) => d * Math.PI / 180;
export const DUREE_SALUT = 2.4;   // secondes : montée 0,4 s, trois battements, descente 0,4 s
/** Bras droit et tête seulement. t en secondes depuis le début ; `actif` passe à false à la fin. */
export function poseSalut(t) {
  const u = Math.max(0, Math.min(1, t / 0.4, (DUREE_SALUT - t) / 0.4));
  const k = u * u * (3 - 2 * u);
  const battement = Math.sin(2 * Math.PI * (t - 0.4) * (3 / 1.6));
  return { actif: t < DUREE_SALUT, poids: k, shoulderR: rad(95) * k, elbowR: rad(8) + rad(87) * k, adductR: -rad(22) * k,
    twistR: rad(28) * battement * k, headPitch: -rad(3) * k };
}

// Cycle de marche à pied d'appui planté (Noa, d5-art). Fonctions pures, sans Three.js. Mêmes conventions que src/characters/anim.js de Paco :
// angles en radians, « positif = vers l'avant », genou positif = plié ; phase en radians, un tour = deux pas. NON BRANCHÉ au jeu.
// Principe : en appui, la cheville recule linéairement par rapport au bassin (donc reste immobile au sol) ; les angles sortent d'une cinématique inverse.
export const MARCHE = { demiPas: 0.38, appui: 0.6, porteeMax: 0.855, hauteurMax: 0.83, leve: 0.1, cuisse: 0.43, tibia: 0.43 };
export const LONGUEUR_CYCLE = 2 * MARCHE.demiPas / MARCHE.appui;                 // mètres parcourus par cycle
export const avancerPhase = (phase, vitesse, dt) => (phase + (vitesse / LONGUEUR_CYCLE) * 2 * Math.PI * dt) % (2 * Math.PI);

function cheville(u) {   // u dans [0,1[ : position avant/arrière de la cheville sous le bassin
  const { demiPas: A, appui: d } = MARCHE;
  if (u < d) return { z: A - 2 * A * (u / d), appui: true, t: u / d };
  const t = (u - d) / (1 - d);
  return { z: -A + 2 * A * (0.5 - 0.5 * Math.cos(Math.PI * t)), appui: false, t };
}
function angles(z, h) {
  const { cuisse: a, tibia: b } = MARCHE;
  const d = Math.min(a + b, Math.hypot(z, h));
  const genou = Math.acos(Math.max(-1, Math.min(1, (d * d - a * a - b * b) / (2 * a * b))));
  return { hanche: Math.atan2(z, h) + genou / 2, genou };
}
/** Angles des jambes à la phase donnée. `bob` vaut 0 : la hauteur du bassin découle des angles (groundedHipY). */
export function jambesMarche(phase) {
  const u = ((phase / (2 * Math.PI) - 0.25) % 1 + 1) % 1;   // pied gauche le plus en avant à phase = PI/2, comme hipL = sin(phase) dans anim.js (bras en opposition)
  const g = cheville(u), d = cheville((u + 0.5) % 1);
  // Hauteur commune du bassin : les deux pieds en appui doivent toucher le sol en même temps.
  let h = MARCHE.hauteurMax;
  for (const p of [g, d]) if (p.appui) h = Math.min(h, Math.sqrt(MARCHE.porteeMax ** 2 - p.z ** 2));
  const L = angles(g.z, h - (g.appui ? 0 : MARCHE.leve * Math.sin(Math.PI * g.t)));
  const R = angles(d.z, h - (d.appui ? 0 : MARCHE.leve * Math.sin(Math.PI * d.t)));
  return { hipL: L.hanche, kneeL: L.genou, hipR: R.hanche, kneeR: R.genou, bob: 0 };
}

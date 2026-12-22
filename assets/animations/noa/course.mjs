// Cycle de course à pied d'appui planté avec phase de vol (Noa, d5-art). Mêmes conventions que marche.mjs. NON BRANCHÉ au jeu.
export const COURSE = { demiPas: 0.45, appui: 0.3, porteeMax: 0.855, hauteurMax: 0.8, leve: 0.25, vol: 0.06, cuisse: 0.43, tibia: 0.43 };
export const LONGUEUR_CYCLE = 2 * COURSE.demiPas / COURSE.appui;   // 3 m
export const avancerPhase = (phase, vitesse, dt) => (phase + (vitesse / LONGUEUR_CYCLE) * 2 * Math.PI * dt) % (2 * Math.PI);

function cheville(u) {
  const { demiPas: A, appui: d } = COURSE;
  if (u < d) return { z: A - 2 * A * (u / d), appui: true, t: u / d };
  const t = (u - d) / (1 - d);
  return { z: -A * Math.cos(Math.PI * t), appui: false, t };
}
function angles(z, h) {
  const { cuisse: a, tibia: b } = COURSE;
  const d = Math.min(a + b, Math.hypot(z, h));
  const genou = Math.acos(Math.max(-1, Math.min(1, (d * d - a * a - b * b) / (2 * a * b))));
  return { hanche: Math.atan2(z, h) + genou / 2, genou };
}
export function jambesCourse(phase) {
  const u = ((phase / (2 * Math.PI) - 0.25) % 1 + 1) % 1;   // même calage que marche.mjs (bras en opposition)
  const g = cheville(u), d = cheville((u + 0.5) % 1);
  let h = COURSE.hauteurMax;
  for (const p of [g, d]) if (p.appui) h = Math.min(h, Math.sqrt(COURSE.porteeMax ** 2 - p.z ** 2));
  const jambe = (p) => angles(p.z, h - (p.appui ? 0 : COURSE.leve * Math.sin(Math.PI * p.t)));
  const L = jambe(g), R = jambe(d);
  const demi = u % 0.5;   // vol : entre la fin d'un appui et le début du suivant
  const bob = demi > COURSE.appui ? COURSE.vol * Math.sin(Math.PI * (demi - COURSE.appui) / (0.5 - COURSE.appui)) : 0;
  return { hipL: L.hanche, kneeL: L.genou, hipR: R.hanche, kneeR: R.genou, bob, appuiG: g.appui, appuiD: d.appui };
}

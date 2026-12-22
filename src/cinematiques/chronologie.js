// Di : chronologie PURE d'une cinématique (aucun DOM, aucun Three.js ; testée sous Node).
// Un script : { id, plans: [{ duree, de:{pos,vise,fov}, a?:{pos,vise,fov} }], sousTitres: [{ t, duree, qui, texte }] }
// `pos` et `vise` sont [droite, haut, devant] en mètres, relatifs au joueur au début de la scène. Sans `a`, le plan est fixe ; avec `a`, c'est un travelling.
export const duree = (s) => s.plans.reduce((n, p) => n + p.duree, 0);
const adoucir = (k) => k * k * (3 - 2 * k);
const mel = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** Plan et caméra à l'instant t (secondes). Après la fin : dernière pose. */
export function pose(script, t) {
  let debut = 0, i = 0;
  while (i < script.plans.length - 1 && t >= debut + script.plans[i].duree) { debut += script.plans[i].duree; i++; }
  const p = script.plans[i]; const b = p.a || p.de;
  const k = adoucir(Math.min(1, Math.max(0, (t - debut) / p.duree)));
  const fa = p.de.fov ?? 55; const fb = b.fov ?? fa;
  return { plan: i, pos: mel(p.de.pos, b.pos, k), vise: mel(p.de.vise, b.vise, k), fov: fa + (fb - fa) * k };
}

/** Passe un point local [droite, haut, devant] dans le monde. Convention du jeu : devant = (sin h, 0, cos h). */
export function versMonde(local, origine, cap) {
  const [d, h, f] = local; const s = Math.sin(cap), c = Math.cos(cap);
  return [origine.x - c * d + s * f, origine.y + h, origine.z + s * d + c * f];
}

// Lieux d’arrivée des personnages (Anna, #448). Fonction pure, pas encore appelée par le jeu : point d’appel `characterHome` à valider par Cleo.
// Choisit des points d'arrivée devant des bâtiments résidentiels, éloignés les uns des autres. Déterministe. `opts.libre(x, z)` permet d’exclure eau et pentes.
function dedans(x, z, pts) {
  let d = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) d = !d;
  }
  return d;
}
/** Point devant la plus longue façade, hors de tout bâtiment ; null si aucun côté n'est libre. */
export function devant(b, tous, { marge = 1.4, libre = null, degagement = 0 } = {}) {
  const cotes = b.pts.map((a, i) => [a, b.pts[(i + 1) % b.pts.length]])
    .map(([a, c]) => ({ a, c, l: Math.hypot(c[0] - a[0], c[1] - a[1]) }))
    .filter((e) => e.l > 1).sort((p, q) => q.l - p.l);
  for (const { a, c, l } of cotes) {
    for (const s of [1, -1]) {
      const nx = (s * (c[1] - a[1])) / l, nz = (-s * (c[0] - a[0])) / l;
      const x = (a[0] + c[0]) / 2 + nx * marge, z = (a[1] + c[1]) / 2 + nz * marge;
      if (tous.some((o) => dedans(x, z, o.pts))) continue;
      if (libre && !libre(x, z)) continue;
      let bouche = false; // un bâtiment dans les `degagement` mètres devant le personnage
      for (let d = 1; d <= degagement && !bouche; d++) bouche = tous.some((o) => dedans(x + nx * d, z + nz * d, o.pts));
      if (bouche) continue;
      return { x, z, heading: Math.atan2(nx, nz) };
    }
  }
  return null;
}
/**
 * `ids` : personnages à placer ; `depart` : point du joueur. Chacun va le plus loin possible des points déjà pris, dans `rayonMax`.
 * Le premier résultat est gardé pour la même liste de bâtiments (même ids, rayon, dégagement).
 * Distances et rayon sont mesurés sur le point d'arrivée. L'appelant doit fournir `libre(x, z)` pour exclure eau et pentes.
 */
const dejaChoisis = new WeakMap(); // par carte : les lieux ne bougent pas si le « départ » bouge ensuite
export function choisirLieux(batiments, ids, depart, { rayonMax = 1500, degagement = 20, ...opts } = {}) {
  const cle = `${ids.join()}|${rayonMax}|${degagement}`;
  const cache = dejaChoisis.get(batiments) ?? new Map();
  if (cache.has(cle)) return cache.get(cle);
  const loin = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const chercher = (vue) => batiments.filter((b) => b.usage === "Résidentiel" && b.pts?.length >= 3)
    .map((b) => devant(b, batiments, { ...opts, degagement: vue }))
    .filter((p) => p && loin(p, depart) <= rayonMax);
  let points = chercher(degagement);
  if (points.length < ids.length) points = chercher(0); // quartier trop dense : on accepte une vue bouchée
  const pris = [depart], res = {};
  for (const id of ids) {
    let meilleur = null, max = 0;
    for (const p of points) {
      const e = Math.min(...pris.map((q) => loin(p, q)));
      if (e > max) { max = e; meilleur = p; }
    }
    res[id] = meilleur;
    if (meilleur) pris.push(meilleur);
  }
  dejaChoisis.set(batiments, cache.set(cle, res));
  return res;
}

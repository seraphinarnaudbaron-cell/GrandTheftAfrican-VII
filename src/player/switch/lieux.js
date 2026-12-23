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
export function devant(b, tous, { marge = 1.4, libre = null } = {}) {
  const cotes = b.pts.map((a, i) => [a, b.pts[(i + 1) % b.pts.length]])
    .map(([a, c]) => ({ a, c, l: Math.hypot(c[0] - a[0], c[1] - a[1]) }))
    .filter((e) => e.l > 1).sort((p, q) => q.l - p.l);
  for (const { a, c, l } of cotes) {
    for (const s of [1, -1]) {
      const nx = (s * (c[1] - a[1])) / l, nz = (-s * (c[0] - a[0])) / l;
      const x = (a[0] + c[0]) / 2 + nx * marge, z = (a[1] + c[1]) / 2 + nz * marge;
      if (tous.some((o) => dedans(x, z, o.pts))) continue;
      if (libre && !libre(x, z)) continue;
      return { x, z, heading: Math.atan2(nx, nz) };
    }
  }
  return null;
}
/** `ids` : personnages à placer ; `depart` : point du joueur. Chacun va le plus loin possible des points déjà pris, dans `rayonMax`. */
export function choisirLieux(batiments, ids, depart, { rayonMax = 1500, ...opts } = {}) {
  const pool = batiments.filter((b) => b.usage === "Résidentiel" && b.pts?.length >= 3)
    .filter((b) => Math.hypot(b.pts[0][0] - depart.x, b.pts[0][1] - depart.z) <= rayonMax);
  const pris = [depart], res = {};
  for (const id of ids) {
    const ecart = (b) => Math.min(...pris.map((p) => Math.hypot(b.pts[0][0] - p.x, b.pts[0][1] - p.z)));
    res[id] = null;
    for (const b of [...pool].sort((p, q) => ecart(q) - ecart(p))) {
      const pt = devant(b, batiments, opts);
      if (pt) { res[id] = pt; pris.push(pt); break; }
    }
  }
  return res;
}

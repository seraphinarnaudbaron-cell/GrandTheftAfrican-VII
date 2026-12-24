// Wa : écrit objets.json. Une rangée par bâtiment du secteur, parallèle à la route la plus proche, entre les deux. Lancer : node generer.mjs
import { writeFileSync } from 'node:fs';
import { routes, bati, E6, proche, motifPiece, demiVoie } from './geometrie.mjs';
const STYLES = [['wa_cloture_bois', 'wa_portail_bois'], ['wa_muret_pierre', 'wa_portail_metal'], ['wa_haie', 'wa_portail_bois'], ['wa_grillage', 'wa_portail_metal'], ['wa_cloture_lisses', 'wa_portail_bois']];
const objets = [], pris = [];
// Culs-de-sac : extrémités de voie qui ne touchent aucune autre voie. Un portail doit tomber en face (relecture d5, #592).
const impasses = routes.flatMap((r) => [r.pts[0], r.pts[r.pts.length - 1]].filter((e) => !routes.some((o) => o !== r && o.pts.slice(1).some((b, i) => proche(e[0], e[1], o.pts[i], b).d < 1))));
const centre = (p) => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
const maisons = bati.map((b) => centre(b.pts)).filter(([x, z]) => x >= E6.x0 && x < E6.x1 && z >= E6.z0 && z < E6.z1);
for (const [n, [x, z]] of maisons.entries()) {
  let best = null;
  for (const r of routes) for (let i = 1; i < r.pts.length; i++) { const p = proche(x, z, r.pts[i - 1], r.pts[i]); if (!best || p.d < best.d) best = { ...p, r, a: r.pts[i - 1], b: r.pts[i] }; }
  if (!best || best.d > 45) continue;
  const len = Math.hypot(best.b[0] - best.a[0], best.b[1] - best.a[1]) || 1, ux = (best.b[0] - best.a[0]) / len, uz = (best.b[1] - best.a[1]) / len;
  const vx = (x - best.x) / (best.d || 1), vz = (z - best.z) / (best.d || 1);   // de la route vers la maison
  const recul = demiVoie(best.r) + 1.6; let ox = best.x + vx * recul, oz = best.z + vz * recul; const rot = Math.atan2(-uz, ux);
  const [mur, portail] = STYLES[n % STYLES.length];
  for (const [ex, ez] of impasses) {
    const t = (ex - ox) * ux + (ez - oz) * uz, perp = (ex - ox) * -uz + (ez - oz) * ux;
    if (Math.abs(t) <= 6 && Math.abs(perp) <= 8) { ox += ux * t; oz += uz * t; break; }
  }
  const rangee = [[portail, 0], ...[-4, -3, -2, -1, 1, 2, 3, 4].map((k) => [mur, Math.sign(k) * (1.6 + (Math.abs(k) - 0.5) * 2)])];
  if (mur === 'wa_muret_pierre') rangee.push(['wa_pilier_pierre', -9.9], ['wa_pilier_pierre', 9.9]);
  for (const [modele, t] of rangee) {
    const o = { type: 'cloture', modele, x: +(ox + ux * t).toFixed(2), z: +(oz + uz * t).toFixed(2), rot: +rot.toFixed(4) };
    if (motifPiece(o) || pris.some((p) => Math.hypot(p.x - o.x, p.z - o.z) < 1.7 && !(p.n === n))) continue;
    objets.push(o); pris.push({ x: o.x, z: o.z, n });
  }
}
writeFileSync(new URL('./objets.json', import.meta.url), '[\n' + objets.map((o) => JSON.stringify(o)).join(',\n') + '\n]\n');
const c = {}; for (const o of objets) c[o.modele] = (c[o.modele] || 0) + 1;
console.log(maisons.length, 'bâtiments ;', objets.length, 'pièces', c);

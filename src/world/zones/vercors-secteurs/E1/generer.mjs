// Nino : écrit objets.json. HABILLAGE PLAUSIBLE autour des bâtiments et chemins réels : ce n'est PAS un relevé (aucune photo de rue dans E1). node generer.mjs
import { writeFileSync } from 'node:fs';
import { bati, routes, arbres, dansE1, proche, demiVoie, motif, DEMI } from './geometrie.mjs';
import { mulberry32 } from '../../../../art/vehicles/rng.js';
const rng = mulberry32(0xe1), objets = [];
const rayon = (m) => Math.hypot(...DEMI[m]);
const libre = (o, serie) => !motif(o) && !arbres.some((a) => Math.hypot(a.x - o.x, a.z - o.z) < 1.2 + DEMI[o.modele][1])
  && !objets.some((q) => !(serie && q.serie === serie) && Math.hypot(q.x - o.x, q.z - o.z) < 0.8 * (rayon(q.modele) + rayon(o.modele)));
const poser = (type, modele, x, z, rot, serie) => {
  const o = { type, modele, x: +x.toFixed(2), z: +z.toFixed(2), rot: +rot.toFixed(4), serie };
  if (!libre(o, serie)) return false; objets.push(o); return true;
};
const centre = (p) => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
const maisons = bati.map((b) => ({ b, c: centre(b.pts) })).filter(({ c }) => dansE1(...c));
/** Côtés du bâtiment (du plus long au plus court) avec leur normale sortante. */
const cotes = ({ b, c }) => b.pts.map((a, i) => {
  const q = b.pts[(i + 1) % b.pts.length], len = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, ux = (q[0] - a[0]) / len, uz = (q[1] - a[1]) / len;
  const mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2; let nx = -uz, nz = ux; if ((mx - c[0]) * nx + (mz - c[1]) * nz < 0) { nx = -nx; nz = -nz; }
  return { mx, mz, ux, uz, nx, nz, len, rot: Math.atan2(-uz, ux) };
}).filter((s) => s.len > 2.5).sort((p, q) => q.len - p.len);
/** Essaie chaque côté, puis plusieurs décalages le long du mur, jusqu'à trouver une place libre. */
const contre = (m, type, modele, recul, depart = 0) => {
  const l = cotes(m);
  for (let k = 0; k < l.length; k++) { const s = l[(k + depart) % l.length];
    for (const d of [0, 0.3, -0.3, 0.15, -0.15]) if (poser(type, modele, s.mx + s.nx * (DEMI[modele][1] + recul) + s.ux * s.len * d, s.mz + s.nz * (DEMI[modele][1] + recul) + s.uz * s.len * d, s.rot)) return true;
  }
  return false;
};
for (const [n, m] of maisons.entries()) {
  contre(m, 'objet', 'e1_tas_bois', 0.15, 0);
  contre(m, 'mobilier', 'e1_bacs', 0.2, 1);
  contre(m, 'mobilier', 'e1_bouteilles_gaz', 0.08, 2);
  contre(m, 'jardin', 'e1_potager', 2 + rng() * 3, 3);
  if (n % 3 === 0) { contre(m, 'ferme', 'e1_remorque', 2.5, 1); contre(m, 'ferme', 'e1_abreuvoir', 3, 2); for (let i = 0; i < 3; i++) contre(m, 'ferme', 'e1_botte_foin', 3.5 + i * 0.3, 0); }
  // Boîte aux lettres au bord de la voie la plus proche, du côté de la maison ; puis une clôture ou une haie le long de cette voie.
  let best = null;
  for (const r of routes) for (let i = 1; i < r.pts.length; i++) { const p = proche(...m.c, r.pts[i - 1], r.pts[i]); if (!best || p.d < best.d) best = { ...p, r, a: r.pts[i - 1], b: r.pts[i] }; }
  if (!best || best.d > 45) continue;
  const len = Math.hypot(best.b[0] - best.a[0], best.b[1] - best.a[1]) || 1, ux = (best.b[0] - best.a[0]) / len, uz = (best.b[1] - best.a[1]) / len;
  const vx = (m.c[0] - best.x) / (best.d || 1), vz = (m.c[1] - best.z) / (best.d || 1), recul = demiVoie(best.r) + 0.9, rot = Math.atan2(-uz, ux);
  poser('mobilier', 'e1_boite_lettres', best.x + vx * recul + ux * 2.2, best.z + vz * recul + uz * 2.2, rot);
  const style = ['wa_cloture_bois', 'wa_muret_pierre', 'wa_haie'][n % 3];
  for (const k of [-5, -4, -3, -2, -1, 0, 3, 4, 5, 6]) poser('cloture', style, best.x + vx * (recul + 0.3) + ux * k * 2, best.z + vz * (recul + 0.3) + uz * k * 2, rot, `s${n}`);
}
// Lisses de pré le long des chemins empierrés, loin des maisons, par tronçons (les prés restent ouverts entre deux).
for (const [j, r] of routes.entries()) {
  if (r.nature !== 'Route empierrée' && r.nature !== 'Chemin') continue;
  for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 2) continue;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, cote = j % 2 ? 1 : -1, recul = demiVoie(r) + 0.9;
    for (let t = 1; t + 1 <= len; t += 2) {
      const x = a[0] + ux * t - uz * cote * recul, z = a[1] + uz * t + ux * cote * recul;
      if (Math.floor((i * 7 + t) / 16) % 3 === 0 && !maisons.some((m) => Math.hypot(m.c[0] - x, m.c[1] - z) < 30)) poser('cloture', 'wa_cloture_lisses', x, z, Math.atan2(-uz, ux), `r${j}`);
    }
  }
}
writeFileSync(new URL('./objets.json', import.meta.url), '[\n' + objets.map(({ serie, ...o }) => JSON.stringify(o)).join(',\n') + '\n]\n');
const c = {}; for (const o of objets) c[o.modele] = (c[o.modele] || 0) + 1;
console.log(maisons.length, 'bâtiments ;', objets.length, 'pièces', c);

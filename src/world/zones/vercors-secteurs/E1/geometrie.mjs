// Nino : contrôles 2D du secteur E1 (route, bâtiment, eau, emprise) sur les données IGN du jeu.
import { readFileSync } from 'node:fs';
import { DEMI_LARGEUR } from '../../../terrain/vercors-sentiers/foret.js';
const lire = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const donnee = (n) => lire(`../../../terrain/data/villard-5m.${n}.json`);
export const routes = donnee('routes'), bati = donnee('bati'), eau = donnee('hydro');
export const E1 = { x0: 400, x1: 800, z0: -1200, z1: -800 };
export const dansE1 = (x, z) => x >= E1.x0 && x < E1.x1 && z >= E1.z0 && z < E1.z1;
/** Arbres déjà posés par les calques automatiques (Ed, Em) : on ne pose rien à leur pied. */
export const arbres = ['ed/arbres', 'em/vegetation'].flatMap((n) => { const d = lire(`../../../../../assets/vercors-reference/${n}.json`); return (Array.isArray(d) ? d : d.objets || []).filter((o) => dansE1(o.x, o.z)); });
export function proche(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return { x: a[0] + t * dx, z: a[1] + t * dz, d: Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) };
}
export const dans = (x, z, p) => p.reduce((c, a, i) => { const b = p[(i + 1) % p.length]; return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !c : c; }, false);
const distLigne = (x, z, pts) => Math.min(...pts.slice(1).map((b, i) => proche(x, z, pts[i], b).d));
export const demiVoie = (r) => Math.max((r.largeur || 0) / 2, DEMI_LARGEUR[r.nature] ?? 2);
/** Demi-longueur et demi-profondeur de chaque pièce (m). */
export const DEMI = { e1_tas_bois: [1.05, 0.35], e1_boite_lettres: [0.2, 0.15], e1_bacs: [0.68, 0.35], e1_potager: [1.6, 1], e1_botte_foin: [0.6, 0.6], e1_abreuvoir: [0.8, 0.3], e1_remorque: [2.45, 1], e1_bouteilles_gaz: [0.35, 0.16], wa_cloture_lisses: [1, 0.1], wa_cloture_bois: [1, 0.1], wa_muret_pierre: [1, 0.2], wa_haie: [1, 0.35] };
/** null si l'emprise de la pièce (centre, bouts et coins) est libre, sinon le motif. */
export function motif(o) {
  const [l, p] = DEMI[o.modele], c = Math.cos(o.rot), s = Math.sin(o.rot);
  if (!dansE1(o.x, o.z)) return 'hors secteur';
  for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, 0, 1]) {
    const x = o.x + c * l * u + s * p * v, z = o.z - s * l * u + c * p * v;
    if (routes.some((r) => distLigne(x, z, r.pts) < demiVoie(r) + 0.3)) return 'route';
    if (bati.some((b) => dans(x, z, b.pts))) return 'bâtiment';
    if (eau.some((e) => distLigne(x, z, e.pts) < 3)) return 'eau';
  }
  return null;
}

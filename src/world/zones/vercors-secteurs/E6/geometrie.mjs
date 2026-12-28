// Wa : contrôles 2D (route, bâtiment, eau, secteur) sur les données IGN du jeu, utilisés par le générateur et le test.
import { readFileSync } from 'node:fs';
import { DEMI_LARGEUR } from '../../../terrain/vercors-sentiers/foret.js';
const lire = (n) => JSON.parse(readFileSync(new URL(`../../../terrain/data/villard-5m.${n}.json`, import.meta.url), 'utf8'));
export const routes = lire('routes'), bati = lire('bati'), eau = lire('hydro');
// Murets et clôtures RÉELS (OSM), déjà dessinés par le module `details` d'Er : pas de doublon.
const ref = (n) => JSON.parse(readFileSync(new URL(`../../../../../assets/vercors-reference/el/${n}.json`, import.meta.url), 'utf8')).objets;
export const lignesReelles = [...ref('muret'), ...ref('cloture')].filter((o) => o.points?.length > 1).map((o) => o.points);
export const E6 = { x0: 400, x1: 800, z0: 800, z1: 1200 };
export function proche(x, z, a, b) {   // point du segment ab le plus proche
  const dx = b[0] - a[0], dz = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return { x: a[0] + t * dx, z: a[1] + t * dz, d: Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) };
}
const dans = (x, z, p) => p.reduce((c, a, i) => { const b = p[(i + 1) % p.length]; return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !c : c; }, false);
const distLigne = (x, z, pts) => Math.min(...pts.slice(1).map((b, i) => proche(x, z, pts[i], b).d));
/** Demi-largeur d'une voie : la plus grande entre la donnée IGN et la largeur dessinée par vercors-sentiers. */
export const demiVoie = (r) => Math.max((r.largeur || 0) / 2, DEMI_LARGEUR[r.nature] ?? 2);
/** null si le point est libre, sinon le motif. */
export function motif(x, z) {
  if (!(x >= E6.x0 && x < E6.x1 && z >= E6.z0 && z < E6.z1)) return 'hors secteur';
  if (routes.some((r) => distLigne(x, z, r.pts) < demiVoie(r) + 0.5)) return 'route';
  if (bati.some((b) => dans(x, z, b.pts) || distLigne(x, z, [...b.pts, b.pts[0]]) < 0.4)) return 'bâtiment';
  if (eau.some((c) => distLigne(x, z, c.pts) < 3)) return 'eau';
  if (lignesReelles.some((pts) => distLigne(x, z, pts) < 1.5)) return 'tracé réel';
  return null;
}
export const DEMI = { wa_portail_bois: 1.6, wa_portail_metal: 1.6, wa_pilier_pierre: 0.3 };
/** Contrôle toute la longueur d'une pièce (5 points). */
export function motifPiece(o) {
  const d = DEMI[o.modele] ?? 1, c = Math.cos(o.rot), s = Math.sin(o.rot);
  for (const k of [-1, -0.5, 0, 0.5, 1]) { const m = motif(o.x + c * d * k, o.z - s * d * k); if (m) return m; }
  return null;
}

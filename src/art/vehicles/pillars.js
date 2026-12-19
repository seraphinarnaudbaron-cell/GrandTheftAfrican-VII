// Montants de toit : rubans plats posés 14 mm devant le vitrage de l'habitacle, à la couleur de la carrosserie (sombres si le toit est sombre).
// MÉTHODE (après trois essais mesurés qui échouaient : formule de la super-ellipse = écarts de 3 à 18 cm ; lancer de rayon par hauteur =
// ruban enfoncé de 22 à 40 cm sur vitrage incliné ; « position la plus extérieure » = flottement de 8 à 20 cm) : chaque ruban est posé sur les
// SOMMETS RÉELS du maillage du vitrage (anneaux 10, 11, 0, 1, 2 pour le flanc droit ; 8, 7, 6, 5, 4 pour le gauche), interpolés entre deux
// sections. Ses segments suivent ainsi exactement les arêtes des facettes : aucune flèche de corde, décalage constant de 14 mm selon la normale.
// Fonction pure et déterministe ; vérifiée à part par lancer de rayons dans test/run.mjs.
import * as THREE from '../../render/three.js';

export const CABIN_STEPS = 10, CABIN_RING = 12;   // doivent être ceux du `loft` de l'habitacle dans car.js
export const PILLAR_OFFSET = 0.02;                // m devant le vitrage, selon la normale (8 mm laissait des points à -4..-10 mm dans la vitre sur les facettes inclinées)
export const PILLAR_ROWS = 5;                     // sommets par ruban (4 segments, 8 triangles)
const SIDE = { 1: [10, 11, 0, 1, 2], '-1': [8, 7, 6, 5, 4] };   // indices d'anneau du bas du flanc vers le haut (anneau de 12 : 30 degrés chacun)

/**
 * @param C      `shape.cabin` (pillars? positions u dans [0, 1] le long de l'habitacle, pillarW? demi-largeur en m, pillarOffset? décollement en m)
 * @param glass  THREE.BufferGeometry du vitrage (celui qui sera ajouté au véhicule), construit avec CABIN_STEPS et CABIN_RING
 */
export function buildPillars(C, roofDark, glass, offset = C.pillarOffset ?? PILLAR_OFFSET) {
  const pillars = C.pillars || [0.14, 0.5, 0.86], pw = C.pillarW ?? 0.05, col = roofDark ? [0.16, 0.16, 0.18] : [1, 1, 1];
  const P = glass.attributes.position, N = glass.attributes.normal, z0 = P.getZ(0), z1 = P.getZ(CABIN_STEPS * CABIN_RING), span = z1 - z0;
  const pos = [], nor = [], colr = [];
  // point et normale du sommet d'anneau k à l'abscisse z, interpolés entre les deux sections voisines
  const at = (k, z) => {
    const s = Math.min(CABIN_STEPS - 1e-9, Math.max(0, ((z - z0) / span) * CABIN_STEPS)), i = Math.floor(s), f = s - i, a = i * CABIN_RING + k, b = (i + 1) * CABIN_RING + k;
    const lerp = (g) => new THREE.Vector3(g.getX(a) + (g.getX(b) - g.getX(a)) * f, g.getY(a) + (g.getY(b) - g.getY(a)) * f, g.getZ(a) + (g.getZ(b) - g.getZ(a)) * f);
    return { p: lerp(P), n: lerp(N).normalize() };
  };
  for (const u of pillars) {
    const zc = z0 + span * u;
    for (const sx of [1, -1]) {
      const rows = SIDE[sx].map((k) => {
        const a = at(k, zc - pw), b = at(k, zc + pw);
        return { a: a.p.addScaledVector(a.n, offset), b: b.p.addScaledVector(b.n, offset), n: a.n.clone().add(b.n).normalize() };
      });
      for (let k = 0; k + 1 < rows.length; k++) {
        const r0 = rows[k], r1 = rows[k + 1], nn = r0.n.clone().add(r1.n).normalize();
        for (const tri of [[r0.a, r0.b, r1.b], [r0.a, r1.b, r1.a]]) {
          const e1 = tri[1].clone().sub(tri[0]), e2 = tri[2].clone().sub(tri[0]), cr = e1.cross(e2);
          const ordered = cr.dot(nn) >= 0 ? tri : [tri[0], tri[2], tri[1]];   // face visible = vers l'extérieur
          for (const v of ordered) { pos.push(v.x, v.y, v.z); nor.push(nn.x, nn.y, nn.z); colr.push(...col); }
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  return g;
}

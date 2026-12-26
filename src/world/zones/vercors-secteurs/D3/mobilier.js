// Mobilier de rue de D3 (Mia) : calcul pur du placement, sans Three.js. Chaque objet est posé SUR une dalle de trottoir
// (trottoirs/geometrie.js), donc ni sur une chaussée ni dans un bâtiment. Modèles : créations du studio (assets/decor/, Forma).
import { construireTrottoirs, dansPoly, demiLargeur, echantillonner, REGLAGES } from './trottoirs/geometrie.js';

// `bord` : distance au bord de chaussée (m) ; `ecart` : distance mini entre deux objets du même modèle ; `max` : plafond (budget) ;
// `mur` : distance mini à un bâtiment (m) ; `large` : largeur de chaussée mini.
export const MOBILIER = {
  banc_public:       { bord: 1.1, ecart: 40, max: 30, mur: 0.7, large: 0 },
  borne_incendie:    { bord: 0.35, ecart: 90, max: 10, mur: 0.5, large: 0 },
  boite_aux_lettres: { bord: 1.15, ecart: 110, max: 6, mur: 0.5, large: 0 },
  parcmetre:         { bord: 0.3, ecart: 25, max: 24, mur: 0.4, large: 6 },
};
export const MODELES = [...Object.keys(MOBILIER), 'poubelle_rue'];

const hasard = (x, z, k) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.7) * 43758.5453; return s - Math.floor(s); };
const distSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz; const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0; return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
export const ecartMur = (x, z, batiments) => { let m = Infinity; for (const b of batiments) { if (dansPoly(x, z, b.pts)) return -1; for (let i = 0; i < b.pts.length; i++) m = Math.min(m, distSeg(x, z, b.pts[i], b.pts[(i + 1) % b.pts.length])); } return m; };

/** @param {{routes, batiments, evites?: Array<{x,z}>, zone?}} p @returns {Array<{modele, x, z, rot}>} déterministe ; `rot` : avant (+Z) vers la chaussée. */
export function placerMobilier({ routes, batiments = [], evites = [], zone }) {
  const t = construireTrottoirs({ routes, batiments, hauteur: () => 0, zone });
  const surTrottoir = (x, z) => t.bandes.some((q) => dansPoly(x, z, q));
  const candidats = (bord) => {
    const out = [];
    for (const r of routes) {
      if (r.pont || r.urbain === 0) continue;
      for (const p of echantillonner(r.pts, 4)) for (const cote of [1, -1]) {
        const d = demiLargeur(r) + REGLAGES.jeu + bord, x = p.x - p.tz * d * cote, z = p.z + p.tx * d * cote;
        if (surTrottoir(x, z)) out.push({ x, z, rot: Math.atan2(p.x - x, p.z - z), tx: p.tx, tz: p.tz, large: demiLargeur(r) * 2 });
      }
    }
    return out;
  };
  const poses = [];
  const libre = (c, mur) => ecartMur(c.x, c.z, batiments) >= mur && [...poses, ...evites].every((o) => Math.hypot(o.x - c.x, o.z - c.z) >= 1.6);
  const ajouter = (modele, c) => poses.push({ modele, x: +c.x.toFixed(2), z: +c.z.toFixed(2), rot: +c.rot.toFixed(3) });
  let k = 0;
  for (const [modele, m] of Object.entries(MOBILIER)) {
    k++; let n = 0; const miens = [];
    for (const c of candidats(m.bord).sort((a, b) => hasard(a.x, a.z, k) - hasard(b.x, b.z, k))) {
      if (n >= m.max) break;
      if (c.large < m.large || !libre(c, m.mur) || miens.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < m.ecart)) continue;
      ajouter(modele, c); miens.push(c); n++;
      // une poubelle à côté de chaque banc, le long du trottoir
      if (modele === 'banc_public') for (const s of [1.8, -1.8]) { const q = { x: c.x + c.tx * s, z: c.z + c.tz * s, rot: c.rot }; if (surTrottoir(q.x, q.z) && libre(q, 0.5)) { ajouter('poubelle_rue', q); break; } }
    }
  }
  return poses;
}

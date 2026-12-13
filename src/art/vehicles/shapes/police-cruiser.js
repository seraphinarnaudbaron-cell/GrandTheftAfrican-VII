// Voiture de police : berline blanche (peinture « white » d'Urus) à capot, coffre et toit sombres, barre lumineuse.
// Dante : 1,9 x 1,45 x 4,9 m, empattement 2,9 m. Pas de feux de recul (budget de 9 maillages : `rev` est facultatif).
import { SEDAN } from './sedan.js';
import { SIREN } from '../palette.js';
const { rev, ...lamps } = SEDAN.lamps;   // eslint-disable-line no-unused-vars
export const POLICE_CRUISER = {
  ...SEDAN,
  wheelbase: 0.592,
  lamps,
  livery: {
    paint: 'white', roofDark: true,
    // Capot et coffre sombres (dessus seulement), flancs blancs : multiplie la peinture par sommet.
    tint: (y01, t) => (y01 > 0.55 && (t < 0.22 || t > 0.74) ? [0.14, 0.14, 0.15] : [1, 1, 1]),
  },
  topAttach: 0.035,
  roofItem: { w: 0.46, h: 0.03, d: 0.06, t: 0.46, color: 0x3a3a3a },
  siren: { colors: [SIREN.red, SIREN.blue] },        // moitié gauche rouge, moitié droite bleue : jetons d'Urus (`VEHICLE_PARTS.siren`)
};

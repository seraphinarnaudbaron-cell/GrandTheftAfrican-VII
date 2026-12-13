// Taxi : berline jaune (peinture « yellow » d'Urus) avec enseigne de toit sombre. Dante : 1,8 x 1,5 x 4,4 m, empattement 2,7 m.
import { SEDAN } from './sedan.js';
export const TAXI = {
  ...SEDAN,
  livery: { paint: 'yellow', roofDark: false, brand: { ids: ['taxis-port'], wl: 0.14, hh: 0.14, t: 0.5 } },
  topAttach: 0.05,                                   // part de h réservée aux accessoires de toit (l'enseigne)
  roofItem: { w: 0.28, h: 0.045, d: 0.1, t: 0.46, color: 0x3a3a3a },   // enseigne : couleur par sommet sombre sur la peinture
};

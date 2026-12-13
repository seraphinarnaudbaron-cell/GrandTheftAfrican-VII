// Fourgon blindé `armored_truck` (Issue #233 de Dante) : caisse haute, carrée et fermée, cabine avancée à petites vitres, jumelage de pneus
// à l'arrière (6 pneus en tout avec seulement 4 groupes de roues nommés : le pneu intérieur du jumelage est ajouté au maillage de la roue arrière
// et tourne avec elle). Dante : 2,4 x 2,9 x 6,4 m, empattement 3,9 m (0,609). Livrée : argent d'Urus, soubassement sombre, logo de « Banque des Hauteurs ».
export const ARMORED_TRUCK = {
  wheelR: 0.14, wheelW: 0.09, wheelbase: 0.609, bottom: 0.7,
  twinRear: true,                                    // jumelage des roues arrière (voir makeWheel)
  bodyN: 6, bodyTaper: 0.03, bodyEnd: 0.92,
  livery: {
    paint: 'silver', roofDark: false,
    brand: { ids: ['banque-hauteurs'], wl: 0.2, hh: 0.14, t: 0.3 },
    tint: (y01) => (y01 < 0.16 ? [0.4, 0.42, 0.45] : [1, 1, 1]),   // soubassement blindé plus sombre
  },
  body: {
    top: [[0, 0.93], [0.03, 0.97], [0.62, 0.97], [0.68, 0.68], [0.8, 0.64], [0.97, 0.54], [1, 0.46]],
    width: [[0, 1.0], [0.62, 1.0], [0.66, 0.93], [0.95, 0.93], [1, 0.86]],
  },
  cabin: {       // petites vitres blindées : bandeau étroit et bas
    t0: 0.69, t1: 0.9, base: 0.6, hwBase: 0.36, hwTop: 0.31, taper: 0.1,
    roof: [[0.69, 0.64], [0.73, 0.76], [0.8, 0.8], [0.9, 0.64]],
    cap: { t0: 0.73, t1: 0.86 },
    pillars: [],
  },
  lamps: {
    head: { t: 0.485, y: 0.27, x: 0.34, rx: 0.1, ry: 0.035, rz: 0.02 },
    tail: { t: -0.495, y: 0.22, x: 0.41, rx: 0.04, ry: 0.06, rz: 0.015 },
    rev:  { t: -0.497, y: 0.32, x: 0.33, rx: 0.04, ry: 0.03, rz: 0.015 },
  },
  bumpers: { width: 0.98, h: 0.04, d: 0.03, y: 0.11 },
  grille: { width: 0.5, h: 0.05, y: 0.3 },
  mirrors: { x: 0.475, rx: 0.02, ry: 0.05, rz: 0.03, y: 0.66 },
};

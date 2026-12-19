// Coupé sportif `sport_coupe` : bas, capot long et plongeant, habitacle reculé, pavillon fuyant, grandes roues larges.
// Proportions de la boîte `size {w,h,l}` de Dante ; empattement 2,7 / 4,4 = 0,614 (donnée de `vehicles.js`).
export const SPORT_COUPE = {
  wheelR: 0.235, wheelW: 0.16, wheelbase: 0.614, bottom: 0.35,
  bodyEnd: 0.85, bodyPow: 3, bodyTaper: 0.05,   // nez et cul carrés : pare-chocs et lampes se posent sur la caisse (#300)
  body: {
    top: [[0, 0.52], [0.07, 0.60], [0.22, 0.62], [0.45, 0.60], [0.7, 0.55], [0.9, 0.46], [1, 0.36]],
    width: [[0, 0.90], [0.1, 1.0], [0.25, 1.0], [0.75, 1.0], [0.92, 0.97], [1, 0.88]],
  },
  cabin: { pillarW: 0.03, pillarOffset: 0.014,   // réglages d'origine : sur ce toit bombé, 0,05 / 0,02 faisaient flotter les montants à 67 mm du verre (limite 60)
    t0: 0.24, t1: 0.66, base: 0.56, hwBase: 0.44, hwTop: 0.33, taper: 0.14,
    roof: [[0.24, 0.62], [0.36, 0.93], [0.46, 1.0], [0.56, 0.92], [0.66, 0.60]],
    cap: { t0: 0.32, t1: 0.56 },
  },
  lamps: {
    head: { t: 0.47, y: 0.33, x: 0.36, rx: 0.13, ry: 0.04, rz: 0.03 },
    tail: { t: -0.47, y: 0.53, x: 0.36, rx: 0.14, ry: 0.05, rz: 0.03 },
    rev:  { t: -0.475, y: 0.40, x: 0.16, rx: 0.05, ry: 0.025, rz: 0.02 },
  },
  bumpers: { width: 0.96, h: 0.08, d: 0.06, y: 0.14 },
  grille: { width: 0.5, h: 0.05, y: 0.29 },
  mirrors: { x: 0.455, rx: 0.04, ry: 0.028, rz: 0.035, y: 0.62 },
};

// SUV `suv` : haut et carré, grande garde au sol, habitacle long à pavillon plat, roues hautes.
// Proportions de la boîte `size {w,h,l}` de Dante ; empattement 2,9 / 4,8 = 0,604 (donnée de `vehicles.js`).
export const SUV = {
  wheelR: 0.19, wheelW: 0.12, wheelbase: 0.604, bottom: 0.65,
  bodyEnd: 0.85, bodyPow: 3, bodyTaper: 0.05,   // nez et cul carrés : pare-chocs et lampes se posent sur la caisse (#300)
  body: {
    top: [[0, 0.60], [0.05, 0.64], [0.2, 0.66], [0.7, 0.66], [0.88, 0.62], [1, 0.50]],
    width: [[0, 0.92], [0.06, 0.99], [0.2, 1.0], [0.85, 1.0], [0.95, 0.97], [1, 0.90]],
  },
  cabin: {
    t0: 0.06, t1: 0.80, base: 0.62, hwBase: 0.46, hwTop: 0.40, taper: 0.10,
    roof: [[0.06, 0.66], [0.14, 0.96], [0.3, 1.0], [0.6, 1.0], [0.72, 0.95], [0.8, 0.66]],
    cap: { t0: 0.14, t1: 0.7 },
  },
  lamps: {
    head: { t: 0.47, y: 0.46, x: 0.36, rx: 0.11, ry: 0.04, rz: 0.03 },
    tail: { t: -0.47, y: 0.58, x: 0.38, rx: 0.07, ry: 0.07, rz: 0.03 },
    rev:  { t: -0.475, y: 0.44, x: 0.2, rx: 0.045, ry: 0.025, rz: 0.02 },
  },
  bumpers: { width: 0.96, h: 0.08, d: 0.06, y: 0.2 },
  grille: { width: 0.4, h: 0.07, y: 0.45 },
  mirrors: { x: 0.46, rx: 0.04, ry: 0.03, rz: 0.035, y: 0.66 },
};

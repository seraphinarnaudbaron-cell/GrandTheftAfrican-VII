// Base de berline à coffre (taxi, voiture de police) : habitacle plus court que la citadine, coffre bas à l'arrière.
// Proportions de la boîte `size {w,h,l}` de Dante. Les formes `taxi` et `police_cruiser` la surchargent.
export const SEDAN = {
  wheelR: 0.225, wheelW: 0.135, wheelbase: 0.614, bottom: 0.45,
  bodyEnd: 0.85, bodyPow: 3, bodyTaper: 0.05,   // nez et cul carrés : pare-chocs et lampes se posent sur la caisse (#300)
  body: {
    top: [[0, 0.50], [0.08, 0.58], [0.22, 0.60], [0.5, 0.60], [0.78, 0.58], [0.92, 0.52], [1, 0.42]],
    width: [[0, 0.90], [0.08, 0.98], [0.2, 1.0], [0.8, 1.0], [0.93, 0.96], [1, 0.85]],
  },
  cabin: {
    t0: 0.22, t1: 0.72, base: 0.56, hwBase: 0.455, hwTop: 0.37, taper: 0.12,
    roof: [[0.22, 0.62], [0.31, 0.96], [0.5, 1.0], [0.62, 0.97], [0.72, 0.62]],
    cap: { t0: 0.3, t1: 0.62 },
  },
  lamps: {
    head: { t: 0.47, y: 0.42, x: 0.34, rx: 0.12, ry: 0.045, rz: 0.03 },
    tail: { t: -0.47, y: 0.52, x: 0.36, rx: 0.13, ry: 0.055, rz: 0.03 },
    rev:  { t: -0.475, y: 0.38, x: 0.16, rx: 0.05, ry: 0.025, rz: 0.02 },
  },
  bumpers: { width: 0.94, h: 0.09, d: 0.07, y: 0.17 },
  grille: { width: 0.34, h: 0.07, y: 0.38 },
  mirrors: { x: 0.455, rx: 0.04, ry: 0.03, rz: 0.035, y: 0.60 },
};

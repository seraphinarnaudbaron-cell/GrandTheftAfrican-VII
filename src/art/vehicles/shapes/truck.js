// Camion `truck` : grande caisse arrière blanche, cabine avancée (couleur d'accent de la graine). Dante : 2,5 x 3,2 x 8,0 m,
// empattement 4,8 m (0,600). Quatre roues seulement (le contrat de Boris n'en connaît que quatre).
export const TRUCK = {
  wheelR: 0.155, wheelW: 0.1, wheelbase: 0.600, bottom: 0.75,
  bodyN: 5, bodyTaper: 0.04, bodyEnd: 0.9,
  livery: { paint: 'white', roofDark: false, accent: true,
    tint: (y01, t, a) => (t > 0.62 ? a : (y01 < 0.12 ? [0.45, 0.46, 0.5] : [0.93, 0.93, 0.95])) },
  body: {
    top: [[0, 0.92], [0.03, 0.97], [0.6, 0.97], [0.64, 0.58], [0.8, 0.56], [0.97, 0.5], [1, 0.42]],
    width: [[0, 1.0], [0.62, 1.0], [0.66, 0.9], [0.95, 0.9], [1, 0.84]],
  },
  cabin: {
    t0: 0.64, t1: 0.93, base: 0.52, hwBase: 0.43, hwTop: 0.38, taper: 0.1,
    roof: [[0.64, 0.56], [0.68, 0.78], [0.76, 0.82], [0.86, 0.8], [0.93, 0.56]],
    pillars: [],   // cabine en petit dôme : des montants y flottent de plusieurs cm (mesuré, voir pillars.js) pour peu d'intérêt visuel
    cap: { t0: 0.69, t1: 0.86 },
  },
  lamps: {
    head: { t: 0.485, y: 0.27, x: 0.34, rx: 0.1, ry: 0.035, rz: 0.02 },
    tail: { t: -0.495, y: 0.2, x: 0.41, rx: 0.04, ry: 0.06, rz: 0.015 },
    rev:  { t: -0.497, y: 0.3, x: 0.33, rx: 0.04, ry: 0.03, rz: 0.015 },
  },
  bumpers: { width: 0.98, h: 0.04, d: 0.03, y: 0.11 },
  grille: { width: 0.5, h: 0.05, y: 0.3 },
  mirrors: { x: 0.475, rx: 0.02, ry: 0.05, rz: 0.03, y: 0.66 },
};

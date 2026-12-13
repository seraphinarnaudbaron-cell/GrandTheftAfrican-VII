// Fourgon `van` : caisse haute et carrée, cabine avancée à pare-brise raide. Dante : 2,0 x 2,4 x 5,4 m, empattement 3,4 m (0,630).
// Livrée : base blanche, cabine et bas de caisse à la couleur d'accent de la graine (peinture d'Urus), par couleur de sommet.
export const VAN = {
  wheelR: 0.14, wheelW: 0.115, wheelbase: 0.630, bottom: 0.7,
  bodyN: 5, bodyTaper: 0.05, bodyEnd: 0.88,
  livery: { paint: 'white', roofDark: false, accent: true,
    brand: { categories: ['commerce', 'transport'], wl: 0.26, hh: 0.3, t: 0.28 },
    tint: (y01, t, a) => (t > 0.6 || y01 < 0.2 ? a : [1, 1, 1]) },
  body: {
    top: [[0, 0.90], [0.04, 0.96], [0.5, 0.97], [0.6, 0.96], [0.66, 0.60], [0.85, 0.58], [0.95, 0.52], [1, 0.44]],
    width: [[0, 0.94], [0.05, 1.0], [0.8, 1.0], [0.95, 0.96], [1, 0.88]],
  },
  cabin: {
    t0: 0.6, t1: 0.86, base: 0.6, hwBase: 0.46, hwTop: 0.4, taper: 0.1,
    roof: [[0.6, 0.62], [0.66, 0.95], [0.72, 0.97], [0.8, 0.95], [0.86, 0.62]],
    pillars: [],   // cabine en petit dôme : des montants y flottent de plusieurs cm (mesuré, voir pillars.js) pour peu d'intérêt visuel
    cap: { t0: 0.66, t1: 0.8 },
  },
  lamps: {
    head: { t: 0.47, y: 0.30, x: 0.34, rx: 0.1, ry: 0.035, rz: 0.03 },
    tail: { t: -0.49, y: 0.40, x: 0.4, rx: 0.04, ry: 0.07, rz: 0.02 },
    rev:  { t: -0.495, y: 0.28, x: 0.32, rx: 0.04, ry: 0.03, rz: 0.02 },
  },
  bumpers: { width: 0.96, h: 0.05, d: 0.04, y: 0.13 },
  grille: { width: 0.4, h: 0.05, y: 0.28 },
  mirrors: { x: 0.475, rx: 0.025, ry: 0.04, rz: 0.03, y: 0.7 },
};

// Autobus `bus` : bas de caisse peint, bandeau de vitres sur toute la longueur, toit blanc. Dante : 2,55 x 3,2 x 11,5 m,
// empattement 6,0 m (0,522). Quatre roues seulement (contrat de Boris). Couleur d'accent de la graine sur le bas de caisse.
export const BUS = {
  wheelR: 0.145, wheelW: 0.1, wheelbase: 0.522, bottom: 0.8,
  bodyN: 4, bodyTaper: 0.03, bodyEnd: 0.92,
  // Verre « sombre mais lisible » (capture du chef : le verre des bus était noir et opaque). Le jeton d'Urus (0x1c2733, métal 0,55) donne une luminance
  // effective d'environ 0,01 ; on l'éclaircit de 20 % vers un bleu clair et on baisse le métal (sans carte d'environnement il ne fait qu'assombrir).
  glass: { lighten: 0.2, metalness: 0.2, roughness: 0.3 },
  livery: { paint: 'white', roofDark: false, accent: true, tint: (y01, t, a) => a,
    brand: { categories: ['transport', 'service', 'commerce'], wl: 0.2, hh: 0.2, t: 0.5 } },
  body: {
    top: [[0, 0.5], [0.03, 0.52], [0.97, 0.52], [1, 0.46]],
    width: [[0, 0.97], [0.04, 1.0], [0.96, 1.0], [1, 0.95]],
  },
  cabin: {
    t0: 0.01, t1: 0.99, base: 0.42, hwBase: 0.49, hwTop: 0.47, taper: 0.03, end: 0.94,
    roof: [[0.01, 0.9], [0.05, 0.97], [0.95, 0.97], [0.99, 0.9]],
    cap: { t0: 0.04, t1: 0.96, end: 0.9 },
    pillars: [0.05, 0.22, 0.39, 0.56, 0.73, 0.9], pillarW: 0.06,   // montants entre les fenêtres
  },
  lamps: {
    head: { t: 0.495, y: 0.2, x: 0.38, rx: 0.07, ry: 0.035, rz: 0.015 },
    tail: { t: -0.497, y: 0.28, x: 0.42, rx: 0.03, ry: 0.07, rz: 0.012 },
    rev:  { t: -0.498, y: 0.2, x: 0.3, rx: 0.03, ry: 0.025, rz: 0.012 },
  },
  bumpers: { width: 0.98, h: 0.035, d: 0.02, y: 0.1 },
  grille: { width: 0.3, h: 0.04, y: 0.2 },
  mirrors: { x: 0.48, rx: 0.015, ry: 0.05, rz: 0.03, y: 0.62 },
};

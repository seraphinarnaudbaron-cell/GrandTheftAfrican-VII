// Forme de la citadine `city_hatch`. Tout est exprimé en proportions de la boîte `size {w,h,l}` fournie par
// `src/vehicles/data/vehicles.js` (Dante) : aucune dimension absolue ici. t va de 0 (arrière) à 1 (avant).
// Ce sont des choix de dessin (stylisés), pas des mesures.
export const CITY_HATCH = {
  wheelR: 0.225,        // rayon de roue, part de h
  wheelW: 0.14,         // largeur de pneu, part de w
  wheelbase: 0.64,      // empattement, part de l (écrasé par `spec.wheelbase` si fourni)
  bottom: 0.45,         // garde au sol, part du rayon de roue
  bodyEnd: 0.85, bodyPow: 3, bodyTaper: 0.05,   // nez et cul carrés : pare-chocs et lampes se posent sur la caisse (#300)
  body: {
    top: [[0, 0.50], [0.06, 0.56], [0.2, 0.60], [0.5, 0.60], [0.8, 0.58], [0.92, 0.52], [1, 0.42]],  // dessus de caisse, part de h
    width: [[0, 0.88], [0.08, 0.97], [0.2, 1.0], [0.8, 1.0], [0.93, 0.96], [1, 0.84]],               // demi-largeur, part de w/2
  },
  cabin: {
    t0: 0.14, t1: 0.76, base: 0.55, hwBase: 0.455, hwTop: 0.37, taper: 0.12,
    roof: [[0.14, 0.60], [0.30, 0.97], [0.5, 1.0], [0.62, 0.98], [0.76, 0.60]],                      // pavillon, part de h
    cap: { t0: 0.26, t1: 0.62 },                                                                      // tôle de toit (peinte ou sombre)
  },
  lamps: {
    head: { t: 0.47, y: 0.42, x: 0.34, rx: 0.12, ry: 0.045, rz: 0.03 },
    tail: { t: -0.47, y: 0.50, x: 0.36, rx: 0.13, ry: 0.055, rz: 0.03 },
    rev:  { t: -0.475, y: 0.36, x: 0.16, rx: 0.05, ry: 0.025, rz: 0.02 },
  },
  bumpers: { width: 0.94, h: 0.09, d: 0.07, y: 0.17 },
  grille: { width: 0.34, h: 0.07, y: 0.38 },
  mirrors: { x: 0.455, rx: 0.04, ry: 0.03, rz: 0.035, y: 0.60 },
};

// Abords des positions R23 à R29 (dispatch D2 du 2026-12-28, #786) : clôtures, murets, garde-corps et portails.
// Placés à la main, repère du jeu (x Est, z Sud), d'après les caps lus dans les captures du propriétaire
// (claude/reports/d2/references/index-captures.md, branche claude/d2-reprise) et les axes de villard-5m.routes.json.
// Les captures ne servent que de référence : aucune texture ni image reprise. Positions à quelques mètres près.
// Les hangars et maisons visibles sont déjà des emprises de villard-5m.bati.json : aucune grange n'est ajoutée ici.

export const LIGNES = [
  // R23 (B3) : muret de parpaings en angle, grillage léger sur piquets
  { pos: "R23", type: "parpaing", pts: [[-412.5, -251.5], [-408.5, -255.5], [-393, -261], [-393.5, -252], [-398, -241], [-402.5, -231]] },
  // R26 (B3) : cases à matériaux du dépôt, murs de béton brut
  { pos: "R26", type: "beton", pts: [[-493.7, -130], [-493, -113.5]] },
  { pos: "R26", type: "beton", pts: [[-494.5, -112.5], [-506.5, -121.5], [-505, -129]] },
  { pos: "R26", type: "beton", pts: [[-493.3, -122], [-500, -121.5]] },
  // R25 (B3) : cases à gravier
  { pos: "R25", type: "beton", pts: [[-510, -92], [-507, -66]] },
  { pos: "R25", type: "beton", pts: [[-510, -92], [-503, -90.5]] },
  { pos: "R25", type: "beton", pts: [[-508.5, -79], [-502.3, -77.7]] },
  { pos: "R25", type: "beton", pts: [[-507.5, -66], [-505.5, -65.6]] },
  // R27 (D6) : grillage à panneaux côté collège, haies taillées côté maison
  { pos: "R27", type: "grillage", pts: [[232, 1003], [247, 1013.5], [257, 1019], [268, 1023.5]] },
  { pos: "R27", type: "haie", pts: [[236, 1016], [248.5, 1024.3]] },
  { pos: "R27", type: "haie", pts: [[257, 1028.8], [267.5, 1033.6]] },
  // R28 (D6) : mur blanc à couvertine, haie derrière
  { pos: "R28", type: "mur_blanc", pts: [[269, 1034.5], [282.5, 1041.5], [290, 1049], [298, 1058]] },
  { pos: "R28", type: "haie", pts: [[268.3, 1035.8], [281.6, 1042.8], [289, 1050], [297, 1059]] },
  // R29 (D6) : grillage le long de la rue de Tintaine, gabion et grillage de l'autre côté de l'accès
  { pos: "R29", type: "grillage", pts: [[290.5, 1037.5], [313.5, 1017.5], [315, 1014], [311.5, 1008.5]] },
  { pos: "R29", type: "gabion", pts: [[325, 1006.5], [337, 996]] },
  { pos: "R29", type: "grillage", pts: [[325, 1006.5], [337, 996], [345, 989]] },
];

// Portails entre deux piliers a et b. `ouvert` : vantail coulissé le long de `vers` (il ne barre pas la voie).
export const PORTAILS = [
  { pos: "R27", a: [250.3, 1025.6], b: [255.3, 1027.9], couleur: "vert", ouvert: false },
  { pos: "R29", a: [313.7, 1005.7], b: [319.3, 1000.6], couleur: "gris", ouvert: true, vers: [310, 1001.5] },
];

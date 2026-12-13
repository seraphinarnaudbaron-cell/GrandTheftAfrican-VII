// Styles de quartier et types de bâtiments du kit.
//
// ⚠ PALETTES PROVISOIRES : en attendant les jetons de style d'Urus (`src/style/`, Issue #117), les couleurs
// ci-dessous sont des valeurs de travail de Walter, pas la palette officielle. Quand `src/style/` existe,
// ces tableaux seront remplacés par une lecture des jetons (même forme : listes de couleurs [r,g,b] 0..1).
// Unités : mètres, Y vers le haut, un étage = 3,5 m (convention de `claude/fidel.md`).

export const FLOOR_HEIGHT = 3.5;

export function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
const H = (list) => list.map(hex);

export const STYLE_IDS = ["downtown", "residential", "industrial", "seaside"];

/** `district` d'Elsa (`getBlocks()`) -> style du kit. Valeurs inconnues : `residential`. */
export function styleOfDistrict(district) {
  return { downtown: "downtown", residential: "residential", industrial: "industrial", seaside: "seaside", harbor: "industrial", beach: "seaside" }[district] ?? "residential";
}

export const STYLES = {
  downtown: {
    label: "Centre-ville",
    kinds: [["tower", 3], ["office", 6], ["mixed", 4]],
    materials: [
      { name: "glass", weight: 3, colors: H(["#7e9bb5", "#6f8aa6", "#8fa8bd", "#5f7f95"]) },
      { name: "concrete", weight: 3, colors: H(["#b9b7b0", "#a8a6a0", "#c8c4ba"]) },
      { name: "stone", weight: 2, colors: H(["#cdbf9f", "#bfae8a", "#d6cdb4"]) },
      { name: "brick-dark", weight: 1, colors: H(["#8a5a48", "#7a4f40"]) },
      { name: "steel-teal", weight: 1, colors: H(["#5f7f7c", "#6b8b86"]) },
    ],
    trim: H(["#d8d5cc", "#8d8a84", "#b8b2a4"]),
    roofColors: H(["#5d5f62", "#6a6c6e"]),
    glass: hex("#4d6f8e"), glassVariation: 0.06, litFraction: [0.25, 0.6], wear: [0.15, 0.5],
    roofTypes: [["flat", 1]],
    elements: { awning: 0.6, sign: 0.7, antenna: 0.5, tank: 0.2, parapet: 0.8, shutter: 0 },
  },
  residential: {
    label: "Résidentiel",
    kinds: [["house", 10], ["apartment", 3], ["row", 2]],
    materials: [
      { name: "stucco", weight: 5, colors: H(["#ecd9b8", "#d9b7a6", "#bfd1c6", "#e6e1d4", "#cdb9d4", "#f1c9ae"]) },
      { name: "brick", weight: 2, colors: H(["#a8604a", "#9a5642", "#b46f55"]) },
      { name: "wood", weight: 2, colors: H(["#b08f68", "#8c6b4a", "#a58058"]) },
      { name: "whitewash", weight: 1, colors: H(["#f1efe8", "#e8e4da"]) },
    ],
    trim: H(["#f3efe6", "#6b5a4a", "#d9d2c3"]),
    roofColors: H(["#a5503a", "#4a4d55", "#6e4a38", "#7a5a48"]),
    glass: hex("#5d7f9e"), glassVariation: 0.08, litFraction: [0.2, 0.5], wear: [0.1, 0.45],
    roofTypes: [["gable", 5], ["hip", 3], ["shed", 1], ["flat", 1]],
    elements: { awning: 0.2, sign: 0, antenna: 0.3, tank: 0.1, parapet: 0.5, shutter: 0.55 },
  },
  industrial: {
    label: "Industriel",
    kinds: [["warehouse", 6], ["factory", 3]],
    materials: [
      { name: "corrugated", weight: 4, colors: H(["#8d9296", "#767c81", "#a0a5a8"]) },
      { name: "rust-red", weight: 2, colors: H(["#8e4b3a", "#7c4132"]) },
      { name: "concrete-dark", weight: 3, colors: H(["#8c8a85", "#757370"]) },
      { name: "blue-steel", weight: 1, colors: H(["#5a7186", "#4d6479"]) },
    ],
    trim: H(["#5a5d60", "#3d4043", "#b0a48a"]),
    roofColors: H(["#7b8084", "#5e6f63", "#6d6a66"]),
    glass: hex("#546066"), glassVariation: 0.05, litFraction: [0.1, 0.35], wear: [0.4, 0.85],
    roofTypes: [["shed", 4], ["flat", 4], ["gable", 2]],
    elements: { awning: 0, sign: 0.2, antenna: 0.2, tank: 0.5, parapet: 0.3, shutter: 0 },
  },
  seaside: {
    label: "Bord de mer",
    kinds: [["villa", 4], ["hotel", 3], ["shack", 2]],
    materials: [
      { name: "whitewash", weight: 4, colors: H(["#f2efe6", "#e9e4d6"]) },
      { name: "pastel-aqua", weight: 2, colors: H(["#a9d4d0", "#8fc3c6"]) },
      { name: "coral", weight: 2, colors: H(["#e7a58f", "#efb9a0"]) },
      { name: "sand", weight: 2, colors: H(["#e3d2a8", "#d9c493"]) },
      { name: "sky-blue", weight: 1, colors: H(["#9dbfdc", "#86aecf"]) },
    ],
    trim: H(["#ffffff", "#2f6f8f", "#d9ecee"]),
    roofColors: H(["#c0643f", "#ece8dd", "#4f8a8b"]),
    glass: hex("#4f7f95"), glassVariation: 0.07, litFraction: [0.2, 0.55], wear: [0.1, 0.4],
    roofTypes: [["hip", 3], ["flat", 4], ["shed", 1]],
    elements: { awning: 0.8, sign: 0.3, antenna: 0.1, tank: 0.05, parapet: 0.7, shutter: 0.45 },
  },
};

/**
 * Types de bâtiments. `foot` : plages d'emprise [w0,w1,d0,d1] ; `floors` : [min,max] ;
 * `roofs` : types de toit permis (filtre ceux du style) ; `bay` : largeur d'une travée (m) ; `winRatio` : part de la travée occupée par la fenêtre ;
 * `group` : travées regroupées par fenêtre (bandeaux, moins de triangles) ; `winFloors` : 'all' | 'top' ; `ground` : 'shop' | 'door' | 'loading' ;
 * `balcony` : probabilité par bâtiment ; `chimney`, `porch`, `stack` : probabilités.
 */
export const KINDS = {
  tower:     { roofs: ["flat"], style: "downtown", foot: [28, 42, 28, 42], floors: [16, 40], bay: [3, 3.8], winRatio: [0.78, 0.95], winH: 2.4, sill: 0.6, cornice: 0.5, pilaster: 0.35, winFloors: "all", group: 3, ground: "shop", balcony: 0, acDensity: 0.004, materials: ["glass", "concrete", "steel-teal", "stone"] },
  office:    { roofs: ["flat"], style: "downtown", foot: [20, 34, 20, 30], floors: [5, 14], bay: [3.2, 4.5], winRatio: [0.6, 0.85], winH: 1.9, sill: 0.8, cornice: 0.4, pilaster: 0.5, winFloors: "all", group: 2, ground: "shop", balcony: 0, acDensity: 0.004 },
  mixed:     { roofs: ["flat"], style: "downtown", foot: [18, 30, 16, 26], floors: [4, 8], bay: [3.5, 4.5], winRatio: [0.45, 0.6], winH: 1.6, sill: 0.9, cornice: 0.6, pilaster: 0, winFloors: "all", ground: "shop", balcony: 0.4, acDensity: 0.005 },
  house:     { roofs: ["gable","hip","shed"], style: "residential", foot: [9, 14, 8, 12], floors: [1, 2], bay: [3, 4.2], winRatio: [0.3, 0.42], winH: 1.3, sill: 0.9, cornice: 0, pilaster: 0, winFloors: "all", ground: "door", balcony: 0.1, chimney: 0.6, porch: 0.5, acDensity: 0.003 },
  apartment: { roofs: ["flat","shed"], style: "residential", foot: [16, 24, 14, 20], floors: [3, 5], bay: [3.4, 4.2], winRatio: [0.4, 0.5], winH: 1.4, sill: 0.9, cornice: 0.25, pilaster: 0, winFloors: "all", ground: "door", balcony: 0.6, acDensity: 0.005 },
  row:       { roofs: ["flat","shed","gable"], style: "residential", foot: [6, 8, 12, 16], floors: [2, 3], bay: [2.6, 3.2], winRatio: [0.35, 0.45], winH: 1.4, sill: 0.9, cornice: 0.3, pilaster: 0, winFloors: "all", ground: "door", balcony: 0.3, porch: 0.3, acDensity: 0.003 },
  warehouse: { roofs: ["shed","flat","gable"], style: "industrial", foot: [22, 40, 14, 24], floors: [2, 3], bay: [5, 7], winRatio: [0.5, 0.7], winH: 1.2, sill: 0, cornice: 0, pilaster: 0.3, winFloors: "top", ground: "loading", balcony: 0, acDensity: 0.002, vents: 0.6 },
  factory:   { roofs: ["shed","flat"], style: "industrial", foot: [24, 36, 20, 30], floors: [3, 4], bay: [4.5, 6], winRatio: [0.45, 0.65], winH: 1.5, sill: 0.4, cornice: 0.3, pilaster: 0.5, winFloors: "all", ground: "loading", balcony: 0, acDensity: 0.003, vents: 0.5, stack: 0.7 },
  villa:     { roofs: ["hip","flat"], style: "seaside", foot: [12, 18, 10, 15], floors: [2, 3], bay: [3.4, 4.4], winRatio: [0.4, 0.5], winH: 1.5, sill: 0.8, cornice: 0.2, pilaster: 0, winFloors: "all", ground: "door", balcony: 0.7, porch: 0.6, acDensity: 0.003 },
  hotel:     { roofs: ["flat","hip"], style: "seaside", foot: [20, 32, 14, 22], floors: [4, 7], bay: [3.2, 3.8], winRatio: [0.55, 0.7], winH: 1.6, sill: 0.8, cornice: 0.3, pilaster: 0.2, winFloors: "all", ground: "shop", balcony: 0.95, acDensity: 0.004 },
  shack:     { roofs: ["shed"], style: "seaside", foot: [5, 8, 5, 7], floors: [1, 1], bay: [2.5, 3], winRatio: [0.3, 0.4], winH: 1.1, sill: 0.9, cornice: 0, pilaster: 0, winFloors: "all", ground: "door", balcony: 0, porch: 0.5, acDensity: 0 },
};

/** Style par défaut d'un type de bâtiment (types de Fidel inclus : tower, office, house, apartment). */
export function styleOfKind(kind) { return KINDS[kind]?.style ?? "residential"; }

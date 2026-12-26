// Jetons de style de GTA-wish (Urus, D5). Données pures : couleurs en 0xRRGGBB, longueurs en mètres.
// Source de vérité du style : les autres modules LISENT ces valeurs (via `src/style/index.js`), ils ne recopient pas de couleurs.
// Règles (claude/art/DIRECTION-ARTISTIQUE.md) : pas de noir ni de blanc purs, décor désaturé et de valeur moyenne,
// sujets (véhicules, passants) plus saturés ou plus clairs que le sol, palette limitée par quartier.
// Ce sont des PROPOSITIONS de goût : le propriétaire du projet tranche, et rien ici n'a été vu sur un vrai GPU.

// ── Sol, route, mobilier ────────────────────────────────────────────────────────────────────────
// L'asphalte est de valeur moyenne-sombre (pas noir) pour que les véhicules s'en détachent en niveaux de gris.
export const GROUND = {
  asphalt: 0x3b3e43,
  asphaltWet: 0x2c3036,
  sidewalk: 0xa4a7a8,
  curb: 0x8a8d90,
  roadMarking: 0xe6e2cf, // blanc cassé, jamais 0xffffff
  roadMarkingYellow: 0xe0b83a,
  grass: 0x6f9a52,
  dirt: 0x9c8466,
  sand: 0xd6c59a,
  water: 0x3f7f9c,
};

// ── Sol varié (#236, #296) : jetons des rampes de `ground-colors.js` ─────────────────────────────────
// Le sol hors ville était d'une seule teinte : on lui donne des rampes (vert vif -> herbe -> paille, terre nue, sable mouillé ->
// sec, désert à plaques) que `groundColorLinear` parcourt avec un bruit à plusieurs échelles. Chaque couleur de cette table doit rester
// de valeur moyenne (luminance 0,05..0,62 : le sable et le désert sont les plus clairs), sans noir ni blanc purs, et ne dépasse pas 0,62 de saturation, hors fonds d'eau (test de `run.mjs`).
// Les valeurs qui existaient en littéral dans `src/world/terrain/mesh.js` (désert, fond marin, lac, base militaire, ville) sont reprises
// telles quelles : sans variation, le rendu serait identique à l'ancien. Propositions de goût, non vues sur un vrai GPU.
export const GROUND_TONES = {
  grass: { lush: 0x5a8a45, base: GROUND.grass, meadow: 0x86a25a, dry: 0xa39a5e, straw: 0xb7a86f },
  earth: { dark: 0x76644a, base: 0x927b5e, light: 0xa89476 },
  rock: { base: 0x7a736b, high: 0x9a948c },
  sand: { base: GROUND.sand, pale: 0xdccca2, damp: 0xb9a97f, wet: 0x9d8f6e, wrack: 0x8a7b5c },
  desert: { crest: 0xdcb87c, hollow: 0xb98f55, hardpan: 0xa58d68, pale: 0xdcc796 },
  water: { lakebed: 0x3f5a48, seabedShallow: 0xcfc294, seabedDeep: 0x1d4a66 },
  military: 0x7a7d6e,
  // Sol sous la ville : le centre est du béton gris, le résidentiel une pelouse (vive, moyenne, sèche).
  urban: { downtown: 0x85857f, lawnLush: 0x6c8d56, lawn: 0x7b8a66, lawnDry: 0x93966c },
};

// Sol du plateau du Vercors (Villard-de-Lans, 940..1 290 m) : prairie de montagne, forêt d'épicéas et de sapins, hêtraie en bas, calcaire clair.
// Pas dans GROUND_TONES : ces teintes ne servent qu'à `vercorsGroundColor` (ground-vercors.js), la carte de Baie-Nova garde les siennes.
// Prairie plus fraîche que l'ancienne (le jaune-olive 0xa39a5e donnait une herbe de plaine brûlée) ; forêt bleu-vert sombre, pas de l'herbe assombrie.
export const VERCORS_TONES = {
  meadow: { lush: 0x5d8c3f, base: 0x739a4a, fresh: 0x86a455, dry: 0x9ea75e, straw: 0xb0a96f },
  conifer: { dark: 0x2f4b2d, base: 0x3b5a35, light: 0x4a6a3c },
  beech: 0x587a3a,
  rock: { shade: 0x7e786e, limestone: 0x9a9488, scree: 0xa8a398 },
  earth: 0x8a7456,
  water: 0x12303f,
};

// Murs et toits des 2 007 bâtiments BD TOPO du Vercors (Villard-de-Lans), pour `vercorsBuildingColors` (vercors-buildings.js).
// Les familles de matériaux reprennent les teintes centrales du module de Gaspard (`src/art/buildings/vercors/codes.js`, COULEUR_MUR / COULEUR_TOIT) :
// un code connu reste reconnaissable (sauf la terre cuite, désaturée à 0,62 comme tous les décors), on ajoute des variantes autour. Les poids des familles sont un CHOIX DE STYLE (non mesuré sur le terrain),
// pas une statistique de la commune. Murs en valeur moyenne-claire (pas de blanc pur), toits plus sombres que les murs.
export const VERCORS_BUILDINGS = {
  walls: {
    render: [0xe3d9c6, 0xdcd3c3, 0xd8c8a8, 0xe0d2b6, 0xcdbf9f, 0xd4b99a, 0xe6ddd0, 0xc9a98a, 0xcfd2c4, 0xd9cdb0], // crépi : blanc cassé, beige, sable, ocre clair, rosé, vert pâle
    stone: [0xcbbfa8, 0xbdb099, 0xb4ab9a, 0xc7baa0],
    wood: [0x8c6a47, 0x7a5a3c, 0x9a7a55, 0x6f5740], // chalet : bois clair à vieux bois
    brick: [0xb0604a, 0xa65a44, 0xb8705a],
    concrete: [0xc4c2bb, 0xb9b8b1, 0xcfcdc6],
    industrial: [0xa9adb0, 0xb7babb, 0x9ea3a0],
    barn: [0xb89b72, 0xa88a62, 0xc2a67e], // agricole : bois et pierre sèche
  },
  roofs: {
    // Calage sur les photos Street View du propriétaire (images/1-google.png et 4-google.png, médiane de 13 x 13 px sur des toits) :
    // tuile brune #5c473b / #684e45 (teinte 15..22°, saturation 0,34..0,36), ardoise #75756d / #54524e (gris neutre chaud, teinte 40..60°, saturation 0,07).
    // Les photos mêlent matériau et éclairage : on en tire la TEINTE et la SATURATION, pas la valeur. Deux photos seulement : à confirmer sur les huit autres.
    tile: [0x9c6248, 0x8e5c46, 0xa56c52, 0x965f4a], // terre cuite : plus claire et plus orangée que la tuile brune, saturation ~0,5 (Gaspard : 0xa5522f, 0,72)
    tileBrown: [0x7a5c4f, 0x6c5043, 0x846452, 0x72584b], // tuile vieillie, brun désaturé comme sur les photos
    slate: [0x54524e, 0x625f5a, 0x75756d, 0x494846], // ardoise : gris neutre chaud (l'ancien 0x4d5159 était bleuté)
    zinc: [0x929aa0, 0x868e94, 0xa1a8ad],
    concrete: [0x9c9b96, 0x8f8e89],
    steel: [0x6f7a73, 0x7a7e80, 0x5f6b66], // bac acier gris-vert
  },
  // Volets (photos du propriétaire : brun surtout, bleu, rouge). Brun répété = plus fréquent.
  shutters: [0x6c4332, 0x5a3a2c, 0x7a4e38, 0x3f5670, 0x8a3b30],
  // Toit sans code de matériau (55 % des bâtiments) : famille tirée au sort selon ces poids (somme 100).
  unknownRoofWeights: { tileBrown: 38, slate: 34, zinc: 12, steel: 10, tile: 6 }, // d'après les photos : gris ardoise et brun dominent (estimé à l'œil)
};

// Chaussée mouillée (#512, étape 1) : lue par `wetRoad` (wet-road.js). Reflet de ciel plus faible que la référence Strada (0,31 + 0,36 F) pour que
// les véhicules restent détachés de la chaussée. Valeurs de départ, à juger à l'écran : aucune capture faite.
export const WET_ROAD = {
  dryRoughness: 0.92, // celle de `roadMat` aujourd'hui : à sec, rien ne change
  wetRoughness: 0.38,
  puddleRoughness: 0.08,
  maxPuddleCoverage: 0.3, // part de la chaussée en flaques sous pluie établie
  skyMix: { base: 0.03, fresnel: 0.3 },
  puddleMix: { base: 0.22, fresnel: 0.33 },
  maxSkyMix: 0.6,
};

// ── Quartiers : 60 % murs, 30 % secondaire, 10 % accent (règle indicative) ──────────────────────
export const DISTRICTS = ["downtown", "residential", "industrial", "seaside"];

export const DISTRICT_PALETTES = {
  // Centre-ville : neutres froids, vitrage sombre, un accent chaud. Les deux derniers murs sont chauds (terre cuite rosée,
  // grès) : demande de Walter (#215), le centre n'avait aucun mur chaud. Ils sont clairs à dessein (luminance ≥ 0,33) :
  // plus sombres, ils se confondraient avec les accents chauds (luminance ≈ 0,185) et casseraient le contraste testé.
  downtown: {
    walls: [0xb8bfc7, 0x9aa4af, 0xc9c3b6, 0x8d98a3, 0xd2cdc2, 0xa9b3b0, 0xc4907c, 0xd0aa84],
    secondary: [0x5f7183, 0x6c7a86, 0x7a8590],
    accent: [0xa16c2c, 0x398197, 0xc6543c],
    roofs: [0x6b6f75, 0x7a7d82, 0x5d6168],
    glass: 0x4f6b82,
    trim: [0xd8d5cc, 0x8d8a84, 0xb8b2a4], // garnitures : corniches, encadrements, soubassements
  },
  // Résidentiel : tons chauds et pastel, toits de tuile ou d'ardoise, volets colorés.
  residential: {
    walls: [0xd8c8a8, 0xc9a98a, 0xb9c4a6, 0xd4b5a0, 0xcfd2c4, 0xe0d2b6],
    secondary: [0xa89a82, 0x9a8f7a, 0xb0a48c],
    accent: [0x3f6f8f, 0x8f3f3f, 0x4f7f55, 0xb2852a],
    roofs: [0xa4533f, 0x6d6a72, 0x8a5b45],
    glass: 0x6a8296,
    trim: [0xf0ece2, 0x6b5a4a, 0xd9d2c3], // garnitures : corniches, encadrements, soubassements
  },
  // Industriel : gris sales, tôle, jaune de sécurité en accent.
  industrial: {
    walls: [0x9a9a92, 0x8c8f8a, 0xa39a86, 0x7e8691, 0xa8a69a],
    secondary: [0x5f6a73, 0x6d6f6a, 0x74706a],
    accent: [0xf5d050, 0xac4934, 0x376e88], // jaune de sécurité clair : plus clair que tous les murs
    roofs: [0x6a6f72, 0x7d7a72, 0x585d60],
    glass: 0x516772,
    trim: [0x5a5d60, 0x3d4043, 0xb0a48a], // garnitures : corniches, encadrements, soubassements
  },
  // Bord de mer : clairs sablés, bleus et corail.
  seaside: {
    walls: [0xe6dccb, 0xc7e0e2, 0xe8c8b0, 0xb8d4c8, 0xeadcc4],
    secondary: [0x9bbac4, 0xc9b79a, 0xa4c2b4],
    accent: [0x2fa6a6, 0xe29647, 0xd9604f],
    roofs: [0x4f86a8, 0xc96f5a, 0x7ea0a8],
    glass: 0x5d8ea6,
    trim: [0xf2f0e8, 0x2f6f8f, 0xd9ecee], // garnitures : corniches, encadrements, soubassements
  },
};

// Détails colorés par quartier (demande de Walter) : volets, auvents/stores, portes. Plus saturés que les murs, ils donnent
// à chaque quartier une signature visible de loin, pas seulement par la forme. Chacun est testé contre TOUS les murs du quartier.
export const DISTRICT_DETAILS = {
  downtown: { shutters: [0x3a4d63, 0x5a3a3a], awnings: [0x8a5a22, 0x2f6f84, 0xb8432c, 0x2f5a46], doors: [0x2f3d4f, 0x6b2f2f] },
  residential: { shutters: [0x3f6f8f, 0x4f7f55, 0x8f3f3f, 0x2f5a6e], awnings: [0x8f6a1f, 0x8f3f3f, 0x3f6f8f], doors: [0x6b3a2a, 0x3a5a45, 0x8f3f3f] },
  industrial: { shutters: [0x4a5560, 0x5a4a3a], awnings: [0x9a3a28, 0x2f6580], doors: [0xf5d050, 0x9a3a28, 0x2f6580] },
  seaside: { shutters: [0x2f6f8f, 0x2fa6a6, 0xd9604f], awnings: [0xc77a2a, 0x2a8f8f, 0xc24f3f, 0x2f6f8f], doors: [0x2f6f8f, 0xd9604f] },
};
export const MIN_DETAIL_CONTRAST = 1.6; // contre tous les murs du quartier

// Contraste minimal (WCAG) d'un accent avec chaque mur de son quartier (lisible aussi en niveaux de gris),
// et de la vitre avec chaque mur (la vitre est plus sombre que les murs clairs). Testés.
export const MIN_ACCENT_CONTRAST = 1.5;
export const MIN_GLASS_WALL_CONTRAST = 1.6;

// ── Moments de la journée ──────────────────────────────────────────────────────────────────────
// Lumière chaude et ombres froides au soleil bas ; la nuit : tons froids et accents chauds (fenêtres, lampadaires).
// `light` = teinte de la lumière directe, `shadow` = teinte des ombres, `accentsOn` = fenêtres/enseignes allumées.
export const MOMENTS = ["dawn", "day", "dusk", "night"];

export const TIME_OF_DAY = {
  dawn: { light: 0xffc89a, shadow: 0x6a78a6, accentsOn: true },
  day: { light: 0xfff2dc, shadow: 0x7d8fb0, accentsOn: false },
  dusk: { light: 0xffb070, shadow: 0x5a5f8c, accentsOn: true },
  night: { light: 0x8fa6d8, shadow: 0x1c2236, accentsOn: true },
};

// Accents chauds de nuit (couleur d'émission, à fournir aux matériaux émissifs par leur propriétaire).
export const NIGHT_ACCENTS = {
  window: 0xffc66b,
  streetLamp: 0xffd89a,
  headlight: 0xfff0c8,
  taillight: 0xd62f2f,
  neon: [0xff4d6d, 0x4de1ff, 0xffe14d, 0x7dff7d],
};

// Bornes horaires (heures de jeu, 0..24). Cohérentes avec Fidel (lumières allumées vers 18-20 h, éteintes vers 5-7 h).
export const MOMENT_HOURS = { dawn: [5, 7.5], day: [7.5, 17.5], dusk: [17.5, 20] }; // le reste = nuit

// ── Véhicules ──────────────────────────────────────────────────────────────────────────────────
// Peintures de carrosserie civiles : toutes ressortent de l'asphalte (contraste testé), aucune n'est noire.
export const VEHICLE_PAINTS = [
  { name: "white", color: 0xe8e6df, weight: 5 },
  { name: "silver", color: 0xb4b8bd, weight: 5 },
  { name: "red", color: 0xd24a3a, weight: 3 },
  { name: "sky", color: 0x4a8fd0, weight: 3 },
  { name: "steel", color: 0x5b7fa6, weight: 3 },
  { name: "green", color: 0x4aa86a, weight: 2 },
  { name: "sand", color: 0xc9b48a, weight: 2 },
  { name: "yellow", color: 0xe5b92e, weight: 1 },
  { name: "orange", color: 0xe07a2f, weight: 1 },
  { name: "teal", color: 0x3fb0a8, weight: 1 },
  { name: "purple", color: 0x9a62c8, weight: 1 },
  { name: "brick", color: 0xb85246, weight: 2 },
];

// Contraste minimal (WCAG) exigé entre une peinture civile et l'asphalte.
export const MIN_VEHICLE_CONTRAST = 2.0;

// Pièces d'un véhicule autres que la peinture (Xavier, Boris). `rims` : couleur des branches et du disque de fond (plus sombre).
// `lampOff` : lampes éteintes ; le rendu de Boris les change à chaque image. Rien n'est pur noir : la gomme est 0x2a2a2e.
export const VEHICLE_PARTS = {
  glass: { color: 0x1c2733, roughness: 0.12, metalness: 0.55 },
  tire: { color: 0x2a2a2e, roughness: 0.92, metalness: 0 },
  trim: { color: 0x26292e, roughness: 0.8, metalness: 0 },
  rims: [
    { name: "silver", color: 0xb8bcc2, dish: 0x30343a },
    { name: "graphite", color: 0x5a5f66, dish: 0x1f2226 },
    { name: "bronze", color: 0x9a7a4e, dish: 0x2a2520 },
  ],
  lampOff: { head: 0x3a3a34, tail: 0x3a0d0d, rev: 0x30302c },
  // Gyrophare de police_cruiser (demande de Xavier) : rouge et bleu allumés, et le même module éteint.
  siren: { red: 0xe0453a, blue: 0x3f6fe0, off: 0x30343a },
  // Teinte de saleté (poussière, boue) mélangée à la peinture d'un véhicule usé ; 0x8c7861 = [0.55, 0.47, 0.38] de Xavier.
  dirt: 0x8c7861,
};
// Contraste minimal entre la vitre et n'importe quelle peinture civile, et entre branche et disque d'une jante.
// 2,5 jusqu'au 2026-12-15 ; abaissé à 2,0 (= MIN_VEHICLE_CONTRAST, test) pour la demande #288 de d5 (verre « noir opaque » des bus) : la base la plus claire
// de la même teinte passe de 0x283748 à 0x32465c. Mesuré dans le jeu (`src/style/tools/glass-bus.py`, rendu logiciel) : verre de bus +7 / 255 de jour, +5 au
// crépuscule, +3 la nuit par rapport à 0x283748 ; gain modeste, le verre reste très sombre (voir claude/urus.md et le rapport §16).
export const MIN_GLASS_CONTRAST = 2.0;
export const MIN_RIM_CONTRAST = 2.0;

// ── Personnages ────────────────────────────────────────────────────────────────────────────────
// Même clés que `colors` de Paco : { skin, shirt, pants, shoes, hair }.
export const PED = {
  skin: [0xf1c9a5, 0xe0ac82, 0xc68863, 0xa56a45, 0x7a4a2e, 0x5a3825],
  hair: [0x1c1814, 0x2a1b12, 0x4a3020, 0x7a5232, 0xb08a4a, 0x8c8c8c],
  tops: [0xd24a3a, 0x3fa066, 0xe5b92e, 0x8e5bb8, 0xe07a2f, 0x2fa6a6, 0xe8e6df, 0x5b7fa6, 0xd96f9a, 0xc9b48a],
  bottoms: [0x2b2f3a, 0x3a4a63, 0x5a4a3a, 0x4b4f55, 0x2f3d34, 0x6b6f8a],
  shoes: [0x2a2a2e, 0x6b4a32, 0xd8d4c8, 0x3f3f46],
  hats: [0x4a6a80, 0xb85246, 0x4b4f55, 0xe5b92e],
};
// Contraste minimal (WCAG) entre le haut et le bas d'une tenue : silhouette lisible.
export const MIN_OUTFIT_CONTRAST = 2.0;

// ── Matériaux : presets de données (aucun objet Three.js ici) ──────────────────────────────────
// Les propriétaires créent leurs matériaux à partir de ces valeurs (roughness/metalness 0..1).
// ATTENTION métallicité : le jeu n'a pas d'envMap, et Three calcule diffuse = couleur × (1 − metalness)
// (vérifié dans `src/render/vendor/three.module.min.js`). Une métallicité haute ASSOMBRIT donc la surface sans lui
// donner de reflet (seul le soleil laisse un point brillant). On reste bas ; `chrome` n'est utilisable qu'avec un envMap.
export const MAX_METALNESS_WITHOUT_ENVMAP = 0.3;
export const MATERIALS = {
  asphalt: { color: GROUND.asphalt, roughness: 0.95, metalness: 0 },
  concrete: { color: 0xb0b0ab, roughness: 0.9, metalness: 0 },
  plaster: { color: 0xd8c8a8, roughness: 0.85, metalness: 0 },
  roofTile: { color: 0xa4533f, roughness: 0.8, metalness: 0 },
  glass: { color: 0x4f6b82, roughness: 0.15, metalness: 0.1, opacity: 0.85 },
  carPaint: { color: 0xb4b8bd, roughness: 0.35, metalness: 0.2 },
  carGlass: { color: 0x2f4150, roughness: 0.1, metalness: 0.2, opacity: 0.8 },
  rubber: { color: 0x2a2a2e, roughness: 0.9, metalness: 0 },
  chrome: { color: 0xc8ccd0, roughness: 0.2, metalness: 0.9, needsEnvMap: true }, // sans envMap : presque noir
  skin: { color: 0xe0ac82, roughness: 0.7, metalness: 0 },
  cloth: { color: 0x5b7fa6, roughness: 0.9, metalness: 0 },
};

// ── Échelle (mètres) ───────────────────────────────────────────────────────────────────────────
// floorHeight : un étage de Fidel (claude/fidel.md) ; pedestrianHeight : taille de référence de Paco (CONFIG.refHeight).
// doorHeight et doorWidth sont des choix de D5 (non mesurés), à confirmer avec Walter.
export const SCALE = {
  floorHeight: 3.5,
  pedestrianHeight: 1.84,
  doorHeight: 2.1,
  doorWidth: 1.0,
};

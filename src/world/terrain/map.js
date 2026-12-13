// Format de la carte (données pures, gelées). Tout est en mètres, axe Y vers le haut.
// Le monde est un carré centré sur l'origine : x et z dans [-half, +half].
//
// Disposition (vue de dessus, +x à droite, +z vers le bas de l'écran) :
//   - Ouest  : la mer (la côte est à x ≈ coast.x, avec des ondulations), puis la plage.
//   - Centre : la ville (grille de rues tous les 100 m). Zones en distance « carrée » (alignées sur la grille) :
//     centre-ville si max(|dx|,|dz|) < city.core, résidentiel jusqu'à city.edge. Le sol reste plat sur un disque de city.radius.
//   - Autour de la grille : un périphérique en octogone (ring), relié à la grille par des rues.
//   - Est    : campagne vallonnée, une autoroute vers l'est, un lac au sud-est de la ville.
//   - Au nord : une base militaire close (Camp Aiguebelle), reliée au périphérique ; zone interdite (4 étoiles pour la police).
//   - Un émissaire du lac jusqu'à la mer, avec un pont sur la route côtière.
//   - Sud-est : un désert de dunes, un village (Rivebois) relié à l'autoroute par une route de campagne.
//   - Nord-est : une montagne. Deux routes de campagne (nord, sud) relient le périphérique à la route côtière.

export const MAP = Object.freeze({
  name: "Baie-Nova", // nom fictif, rien de GTA V
  seed: 1337,
  size: 2400,
  half: 1200,
  seaLevel: 0,
  city: Object.freeze({ x: 0, z: 0, core: 250, edge: 440, radius: 620, height: 4 }),
  coast: Object.freeze({ x: -760, amp: 70, beachWidth: 55 }),
  mountain: Object.freeze({ x: 820, z: -780, radius: 480, height: 230 }),
  grid: Object.freeze({ spacing: 100, half: 400 }),
  // Périphérique : octogone de demi-côté `half`, coins coupés à partir de `corner` (tout reste dans le disque plat de la ville).
  ring: Object.freeze({ half: 480, corner: 370 }),
  // Village : petite grille de rues (3×3 nœuds, `spacing` m) sur un plateau plat de demi-côté `half`, raccordé au terrain sur `blend` m.
  town: Object.freeze({ name: "Rivebois", x: 1000, z: 650, half: 130, blend: 70, spacing: 90 }),
  // Désert : disque flou de rayon `radius` (dunes), fondu jusqu'à `radius`, plein jusqu'à 55 % du rayon.
  desert: Object.freeze({ x: 600, z: 1000, radius: 420 }),
  // Ruisseau : source dans la campagne à l'est, se jette dans le lac. `radius` : demi-largeur du lit + berges (m).
  river: Object.freeze({
    radius: 8, bank: 0.6, depth: 1.8, blend: 25,
    path: Object.freeze([{ x: 900, z: 245 }, { x: 850, z: 325 }, { x: 795, z: 385 }, { x: 745, z: 425 }, { x: 711, z: 450 }]),
  }),
  // Base militaire : plateau rectangulaire clos de demi-côtés halfX × halfZ (zone interdite), raccordé au terrain sur `blend` m.
  // Le portail est au milieu du côté sud (le plus proche de la ville), relié au périphérique nord par une route de campagne.
  base: Object.freeze({ name: "Camp Aiguebelle", x: 200, z: -940, halfX: 150, halfZ: 120, blend: 60 }),
  // Émissaire : sort du lac vers le sud-ouest, contourne le désert et la ville, traverse la route côtière (pont) et se jette
  // dans la mer à l'ordonnée `mouthZ` (l'embouchure est calculée d'après la côte). Même profil de lit que le ruisseau.
  outflow: Object.freeze({
    radius: 8, bank: 0.6, depth: 1.8, blend: 32, mouthZ: 1060, maxDrop: 0.08, // blend 32 : parois de gorge adoucies ; au-delà de ~45 m d'influence, la rivière déformerait le nœud de la côtière à z = 900
    // Tracé calculé par test/plan-river.mjs (plus court chemin à niveau d'eau décroissant, qui suit les creux et évite ville, désert et routes),
    // puis ramené de 30 m vers le nord (z 980 -> 950) pour que le pont tombe au milieu d'un tronçon de la route côtière.
    path: Object.freeze([{ x: 569, z: 591 }, { x: 320, z: 660 }, { x: 200, z: 860 }, { x: 40, z: 950 }, { x: -640, z: 950 }, { x: -720, z: 1060 }]),
  }),
  // Lac : cuvette de rayon `radius` (m) au niveau de l'eau naturel du centre, berge `bank` m au-dessus, fond `depth` m en dessous.
  lake: Object.freeze({ x: 640, z: 520, radius: 120, bank: 1.5, depth: 6 }),
  chunkSize: 200,
  cellSize: 5,
});

/**
 * Zones. `traffic` et `pedestrians` : densité cible relative (0..1) pour Gaia/Hugo/Opale.
 * `drivable` : un véhicule terrestre peut y rouler. `ambience` : indice pour l'audio de Leo.
 */
export const ZONES = Object.freeze({
  military:    { id: "military",     label: "Base militaire",  drivable: true,  traffic: 0.0,  pedestrians: 0.0,  ambience: "military" },
  desert:      { id: "desert",       label: "Désert",          drivable: true,  traffic: 0.03, pedestrians: 0.01, ambience: "desert" },
  river:       { id: "river",        label: "Rivière",         drivable: false, traffic: 0.0,  pedestrians: 0.02, ambience: "river" },
  lake:        { id: "lake",         label: "Lac",             drivable: false, traffic: 0.0,  pedestrians: 0.05, ambience: "lake" },
  sea:         { id: "sea",         label: "Mer",             drivable: false, traffic: 0.0,  pedestrians: 0.0,  ambience: "sea" },
  beach:       { id: "beach",       label: "Plage",           drivable: true,  traffic: 0.1,  pedestrians: 0.5,  ambience: "beach" },
  downtown:    { id: "downtown",    label: "Centre-ville",    drivable: true,  traffic: 1.0,  pedestrians: 1.0,  ambience: "city" },
  residential: { id: "residential", label: "Résidentiel",     drivable: true,  traffic: 0.55, pedestrians: 0.5,  ambience: "suburb" },
  countryside: { id: "countryside", label: "Campagne",        drivable: true,  traffic: 0.15, pedestrians: 0.08, ambience: "country" },
  hills:       { id: "hills",       label: "Collines",        drivable: true,  traffic: 0.05, pedestrians: 0.03, ambience: "country" },
  mountain:    { id: "mountain",    label: "Montagne",        drivable: true,  traffic: 0.0,  pedestrians: 0.0,  ambience: "mountain" },
});

/** Types de routes. `flatten` : le terrain est aplani sous la route (hors ville, déjà plate). */
export const ROAD_TYPES = Object.freeze({
  avenue:   { id: "avenue",   width: 14, lanes: 4, speed: 17, flatten: false },
  street:   { id: "street",   width: 10, lanes: 2, speed: 12, flatten: false },
  highway:  { id: "highway",  width: 16, lanes: 4, speed: 30, flatten: true },
  coastal:  { id: "coastal",  width: 10, lanes: 2, speed: 20, flatten: true },
  country:  { id: "country",  width: 8,  lanes: 2, speed: 18, flatten: true },
});

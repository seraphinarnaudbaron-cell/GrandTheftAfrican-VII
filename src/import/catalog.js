// Catalogue des modèles externes (glTF/GLB) : par type de véhicule (clé de src/vehicles/data/vehicles.js), UNE entrée
// ou une LISTE de variantes (choisie selon `spec.seed` ou la couleur). Un type absent, ou un fichier introuvable ou
// invalide, garde le modèle procédural de D5 : le jeu démarre toujours.
//
//   file        chemin relatif à src/import/files/ (un sous-dossier par pack, licence d'origine à côté)
//   yaw         rotation (radians) autour de Y pour que l'avant regarde +Z (le contrat de Boris) ; à vérifier avec capture.mjs : si la voiture apparaît de FACE derrière la caméra de poursuite, mettre Math.PI
//   length      longueur voulue en mètres ; sinon `size.l` des données de Dante
//   paint       expressions (sur le nom du MATÉRIAU) de la carrosserie à repeindre ; une expression qui ne correspond à rien (« ^nopaint$ ») garde la peinture d'origine
//   wheelRadius, wheelbase   rayon (m) et empattement (part de la longueur) des pivots de roue de remplacement
//   envIntensity intensité des reflets du ciel (HDRI) sur les matériaux PBR du modèle (0,8 par défaut ; 0 = aucun)
//   lod         distance (m) au-delà de laquelle on affiche la maquette D5 simple (25 par défaut ; 0 = pas de LOD)
//   credit      crédit d'auteur affiché dans CREDITS.md
//   lazy        true = chargé à la demande (pas au démarrage) ; voir index.js
//
// Les modèles de ce catalogue sont préparés par `tools/prepare.mjs` (allègement, textures WebP 1024 px).
// Carte d'environnement (HDR) à charger, relative à `src/import/files/` ; `null` = aucune livrée dans `main` (fichier lourd, décision 0014)
// => aucune requête, pas de 404 dans la console (#229). Mettre "env/sky.hdr" quand le fichier sera ajouté. Changement du chef, 2026-12-09.
export const ENVIRONMENT_FILE = "env/sky.hdr";   // livré avec 7572991 (1,4 Mo) ; remettre null pour ne plus le demander

export const VEHICLE_MODELS = {
  // `city_hatch` (voitures de ville : Jetta, voitures du pack de trafic, Pirozhok, puis le pack vinish.dev ajouté plus bas). Il y avait ici un second bloc `city_hatch`
  // (Opel GT, ajouté provisoirement par le chef le 2026-12-09) : en JavaScript la dernière clé gagne, il n'a jamais été pris en compte ; l'Opel GT reste dans `sport_coupe`.
  city_hatch: [
    // Berline : habitacle retiré par prepare.mjs (DROP), ~42 000 triangles ; LOD court (18 m) car c'est la voiture de trafic la plus courante.
    { file: "vehicules/volkswagen-jetta-gli-2025/jetta.glb", yaw: Math.PI, length: 4.75, lod: 18, paint: ["^nopaint$"], credit: "Volkswagen Jetta GLI 2025 (Sketchfab, licence Sketchfab Standard)" },

    { file: "vehicules/traffic-ai-lowpoly/cubara.glb", yaw: 0, lod: 0, paint: ["^nopaint$"], credit: "Traffic AI Vehicles (Low Poly), 00amza (Sketchfab), CC-BY 4.0" },
    { file: "vehicules/traffic-ai-lowpoly/liga.glb", yaw: 0, lod: 0, paint: ["^nopaint$"], credit: "Traffic AI Vehicles (Low Poly), 00amza (Sketchfab), CC-BY 4.0" },
    // Petite voiture scannée puis retopologisée : 4 851 triangles, texture cuite (pas de repeinte).
    { file: "vehicules/pirozhok-scan-retopo/pirozhok.glb", yaw: -Math.PI / 2, length: 4.0, lod: 0, paint: ["^nopaint$"], credit: "Pirozhok Scan Retopo (Sketchfab), CC-BY 4.0" },
  ],
  sport_coupe: [
    { file: "vehicules/opel-gt/opel_gt.glb", yaw: 0, length: 4.1, paint: ["^bodyMAT$"], credit: "Opel GT Retopo, systmh (Sketchfab), CC-BY-NC-SA 4.0" },
    { file: "vehicules/bentley-continental-supersports/bentley_supersports.glb", yaw: 0, paint: ["^body$"], credit: "2010 Bentley Continental Supersports, OUTPISTON (Sketchfab), CC-BY-NC-SA 4.0" },
    { file: "vehicules/bentley-continental-gt-platinum/bentley_platinum.glb", yaw: 0, paint: ["^body(_2)?$"], credit: "2011 Bentley Continental GT Platinum Motorsports, OUTPISTON (Sketchfab), CC-BY-NC-SA 4.0" },
    // Lotus Elise (plateau tournant retiré par DROP) et Mustang (tournée de 24,8° dans son fichier : yaw mesuré par ACP).
    { file: "vehicules/lotus-elise/lotus_elise.glb", yaw: Math.PI, paint: ["^CAR\\.carros$"], credit: "Lotus Elise, Stéphane Agullo (Sketchfab), CC-BY 4.0" },
    { file: "vehicules/mustang-288/mustang.glb", yaw: -0.4335, paint: ["^nopaint$"], credit: "Mustang, matisosanimation (Sketchfab), CC-BY 4.0" },
  ],
  bus: [
    { file: "vehicules/traffic-ai-lowpoly/citybus.glb", yaw: 0, lod: 0, paint: ["^nopaint$"], credit: "Traffic AI Vehicles (Low Poly), 00amza (Sketchfab), CC-BY 4.0" },
    { file: "vehicules/traffic-ai-lowpoly/bus.glb", yaw: 0, lod: 0, paint: ["^nopaint$"], credit: "Traffic AI Vehicles (Low Poly), 00amza (Sketchfab), CC-BY 4.0" },
  ],
  van: [
    { file: "vehicules/traffic-ai-lowpoly/post_van_low.glb", yaw: 0, lod: 0, paint: ["^nopaint$"], credit: "Traffic AI Vehicles (Low Poly), 00amza (Sketchfab), CC-BY 4.0" },
    { file: "vehicules/traffic-ai-lowpoly/ambulance.glb", yaw: 0, lod: 0, paint: ["^nopaint$"], credit: "Traffic AI Vehicles (Low Poly), 00amza (Sketchfab), CC-BY 4.0" },
  ],
  truck: [
    { file: "vehicules/traffic-ai-lowpoly/garbagetruck.glb", yaw: 0, lod: 0, paint: ["^nopaint$"], credit: "Traffic AI Vehicles (Low Poly), 00amza (Sketchfab), CC-BY 4.0" },
    { file: "vehicules/traffic-ai-lowpoly/rdservtruck.glb", yaw: 0, lod: 0, paint: ["^nopaint$"], credit: "Traffic AI Vehicles (Low Poly), 00amza (Sketchfab), CC-BY 4.0" },
  ],
  police_cruiser: [
    { file: "vehicules/traffic-ai-lowpoly/policesedan.glb", yaw: 0, lod: 0, paint: ["^nopaint$"], credit: "Traffic AI Vehicles (Low Poly), 00amza (Sketchfab), CC-BY 4.0" },

    { file: "vehicules/bentley-continental-gt-patrol/bentley_patrol.glb", yaw: 0, paint: ["^nopaint$"], credit: "2013 Bentley Continental GT V8 Patrol, Ddiaz Design (Sketchfab), CC-BY-NC-SA 4.0" },
  ],
  armored_truck: [
    // Blindé : intérieur retiré (DROP), 65 759 → 29 964 triangles, couleurs unies sans texture ; longueur sur l'axe X du modèle, avant du côté −X (feux avant mesurés) donc yaw +π/2.
    { file: "vehicules/sisu-gtp-4x4/sisu.glb", yaw: Math.PI / 2, paint: ["^GreenBase$"], credit: "SISU GTP 4x4 Armored Vehicle, tamminen (Sketchfab), CC-BY 4.0" },
  ],
};

// --- 40 véhicules du pack vinish.dev (apportés par Mistral Vibe, branche mistral/m1 ; activés par le chef le 2026-12-17 sur décision du propriétaire) ---
// Dossier vehicules/vinish-vehicules/ ; licence CC BY 4.0 d'après le site vinish.dev (les auteurs d'origine ne sont pas précisés : voir license.txt et CREDITS.md).
// `lazy: true` : chargés À LA DEMANDE (au premier véhicule de ce type tiré par `spec.seed`), jamais au démarrage : 3 à 8 Mo et 50 000 à 200 000 triangles chacun
// (non allégés : mesuré avec src/import/test/init.mjs) ; plafond `game.zinedine.lazyMax` modèles chargés pour borner la mémoire (NON mesurée).
// Orientation : avant du côté +Z (yaw 0) pour tous, déduit de la position des roues avant/arrière (31 modèles) ou du volant (9, moins sûr) : à confirmer à l'écran.
// La Ferrari 458 (vehicules/ferrari-458/) n'est PAS activée : son GLB est compressé Draco et le jeu n'a pas de DRACOLoader.
const VIN = "vehicules/vinish-vehicules/", VIN_CREDIT = "vinish.dev (pack de modèles libres), CC BY 4.0";
const vin = (nom, extra = {}) => ({ file: `${VIN}${nom}.glb`, yaw: 0, lazy: true, credit: VIN_CREDIT, ...extra });
const AJOUT_VINISH = {
  sport_coupe: ["hypercar", "mid-engine-supercar", "track-day-coupe", "muscle-coupe", "widebody-drift-coupe", "classic-v8-fastback"].map((n) => vin(n)),
  city_hatch: ["executive-sedan", "rally-hatchback", "electric-fastback", "vintage-roadster", "woodie-wagon"].map((n) => vin(n)),
  suv: ["luxury-suv", "rugged-suv"].map((n) => vin(n)),
  taxi: ["vintage-taxi", "vintage-limousine"].map((n) => vin(n)),
  van: ["panel-van", "high-roof-van", "motorhome", "retro-camper", "ambulance"].map((n) => vin(n)),
  bus: ["city-bus", "double-decker-bus", "school-bus", "touring-coach"].map((n) => vin(n, { lod: 0 })),
  truck: ["box-truck", "garbage-truck", "tanker-truck", "recovery-truck", "crane-truck", "day-cab-tractor", "container-semi", "fire-engine", "ladder-truck", "crew-cab-pickup"].map((n) => vin(n)),
  street_bike: ["sport-motorcycle", "chopper", "cafe-racer", "vintage-motorcycle", "scooter"].map((n) => vin(n)),
  police_cruiser: [vin("police-car")],
};
for (const [type, liste] of Object.entries(AJOUT_VINISH)) VEHICLE_MODELS[type] = [].concat(VEHICLE_MODELS[type] || [], liste);
// --- Fin des véhicules vinish.dev ---

// --- SUV, 4x4 et pick-up de montagne du compte sa (#574) : originaux, matériau `paint`, chargés à la demande. Le jeu n'a pas de type « pickup » : tous en `suv`.
// Les variantes neige et boue sont `horsTirage` : jamais tirées au hasard, seulement demandées par `spec.model` (ex. « suv-alpin-neige »).
{
  const noms = ["suv-alpin", "suv-compact", "suv-long", "4x4-court", "4x4-expedition", "4x4-refuge", "pickup-simple", "pickup-double", "pickup-ferme", "pickup-forestier"];
  const sa = (n, extra) => ({ file: `../../../assets/vehicules/sa/${n}.glb`, yaw: 0, lazy: true, horsPlafond: true, credit: "original GTA-wish (compte sa)", ...extra });
  VEHICLE_MODELS.suv = [].concat(VEHICLE_MODELS.suv || [], noms.map((n) => sa(n)), noms.flatMap((n) => [sa(`${n}-neige`, { horsTirage: true }), sa(`${n}-boue`, { horsTirage: true })]));
}

// Identifiant STABLE par modèle (demande de Dante, #487 : `/spawn <modèle>`, sauvegarde) : nom du fichier sans extension (`jetta`, `opel_gt`, `executive-sedan`) ;
// si deux fichiers de dossiers différents portent le même nom (`ambulance`), les deux sont préfixés par leur dossier. Unique dans tout le catalogue (test dans init.mjs).
{
  const base = (e) => e.file.replace(/^.*\//, "").replace(/\.glb$/i, ""), dossier = (e) => e.file.split("/").slice(-2, -1)[0] || "";
  const tous = [].concat(...Object.values(VEHICLE_MODELS)).filter((e) => e && e.file), n = {};
  for (const e of tous) n[base(e)] = (n[base(e)] || 0) + 1;
  for (const e of tous) if (!e.id) e.id = n[base(e)] > 1 ? `${dossier(e)}-${base(e)}` : base(e);
}

// Versions allégées de modèles vinish.dev par les comptes se (#586) et ta (#591) : même `id`, mêmes roues et dimensions (comparées avec mon adaptateur), moins de triangles. CC BY 4.0, MODIFIÉ : voir leur CREDITS/README.
{
  const leger = { motorhome: "se/motorhome-leger", "double-decker-bus": "se/double-decker-bus-leger", "school-bus": "se/school-bus-leger", "retro-camper": "se/retro-camper-leger",
    "vinish-vehicules-ambulance": "ta/ambulance_leger", ambulance: "ta/ambulance_leger" };
  for (const e of [].concat(...Object.values(VEHICLE_MODELS)))
    if (e && leger[e.id] && /vinish-vehicules\//.test(e.file)) { e.file = `../../../assets/vehicules/${leger[e.id]}.glb`; e.credit = `${e.credit} — version allégée (modifiée)`; }
}

// Versions compressées (meshopt + quantification, outil du compte ar) : mêmes roues, triangles et dimensions, ~3 fois plus légères. Les trois dernières partent des versions allégées ta / se.
// Dossier à part : le registre des licences vérifie la taille des originaux, qui restent en place.
for (const e of [].concat(...Object.values(VEHICLE_MODELS)))
  if (e && ["container-semi", "crane-truck", "ladder-truck", "fire-engine", "touring-coach"].includes(e.id)) { e.file = `vehicules/vinish-compresse/${e.id}.glb`; if (!/modifié/.test(e.credit)) e.credit = `${e.credit} — compressé (modifié)`; }

// Catalogue des assets NON véhicules propres à `src/import/` (QA et exemples ; les catalogues des autres comptes se branchent par
// `game.zinedine.assets.addCatalogue(kind, entries)`). Format de assets/README.md ; `chemin` = relatif à src/import/files/.
export const ASSET_CATALOG = {
  decor: [
    { id: "banc-parc", chemin: "decor/bench/bench.glb", nom: "Banc de parc à lattes", type: "mobilier", famille: "mobilier_rue",
      taille_m: { l: 3.0, h: 1.16, p: 0.92 }, origine: "pieds", avant: "+z", fragilite: "fixe", poids_kg_estime: 90, instancier: false,   // 2 500 triangles : trop pour `instancier` (300 max, Boris) ; exemplaire unique
     
      etat: "pret", credit: "Bench, YouniqueIdeaStudio (Sketchfab), CC-BY 4.0 ; 96 000 → 2 500 triangles (prepare.mjs)" },
  ],
  batiment: [],
  personnage: [],
};

// Sous-catalogues de PNJ lus EN PLUS des pointeurs `{ "catalogue": "..." }` du catalogue principal (assets/personnages/catalogue.json, qui n'en
// contenait aucun : 25 PNJ de six comptes n'étaient donc jamais chargés). Chemins relatifs à assets/personnages/. À compléter à chaque nouveau lot,
// ou plus simplement ajouter la ligne pointeur au catalogue principal. Lus seulement si le catalogue principal n'est pas vide (version publiée :
// catalogue vide, donc aucune requête et aucun 404, #286).
export const SOUS_CATALOGUES = {
  personnage: ["ya/catalogue.json", "pnj/cleo2/catalogue.json", "pnj/nael/catalogue.json", "pnj/solal/catalogue.json", "pnj/tao/catalogue.json", "pnj/yuna/catalogue.json", "pnj/zia/catalogue.json", "ra/catalogue.json", "ki/catalogue.json", "ri/catalogue.json", "ka/catalogue.json", "mae/catalogue.json"],   // ra : 8 PNJ (#557), fichiers sur claude/ra : requête 404 tolérée tant que la branche n'est pas fusionnée
};


// Échelles (#521, demande du propriétaire) : sans `length`, un modèle prend la longueur de son TYPE (camion = 8 m, qu'il soit pick-up ou semi).
// Longueurs propres, en mètres, d'après des cotes réelles approximatives. La boîte de collision reste celle du type (vehicles.js), pas celle du modèle.
{
  const LONGUEURS = {
    "crew-cab-pickup": 5.9, "box-truck": 7.2, "day-cab-tractor": 6.5, "crane-truck": 7.2, "ladder-truck": 9, "container-semi": 13.6,
    bus: 10, "school-bus": 10, motorhome: 6.2, "retro-camper": 4.7, lotus_elise: 3.8, "4x4-court": 4.1, "suv-compact": 4.3, "4x4-refuge": 4.5,
  };
  for (const e of [].concat(...Object.values(VEHICLE_MODELS))) {
    if (!e) continue;
    const base = String(e.id).replace(/-(neige|boue)$/, "");
    if (LONGUEURS[base]) e.length = LONGUEURS[base];
    if (e.id === "container-semi") e.horsTirage = true;   // 13,6 m pour une boîte de collision de 8 m : jamais tiré au hasard, seulement par `spec.model`
  }
}

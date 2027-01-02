// Manifeste des modules du jeu : UNE ligne par module.
//
// Règle : chaque agent ajoute sa propre ligne dans sa branche (exception à la règle
// « je n'écris que dans mon dossier », limitée à CETTE ligne). Le chef relit en
// revue. `src/main.js` reste réservé au chef.
//
//   name  : nom d'enregistrement dans le noyau (`game.<name>`)
//   path  : module ES, relatif à ce fichier, exportant init(game) (+ update, etc.)
//   opts  : options de game.register (deps, pausable, priority…) ; voir claude/ada.md
//
// L'ordre ci-dessous est celui des enregistrements ; les `deps` font foi pour l'initialisation.
// Un module qui échoue à se charger est ignoré et signalé en console : il ne fait pas tomber les autres.
export const MODULES = [
  { name: "render",      path: "./render/index.js",              opts: { pausable: false } },
  { name: "physics",     path: "./physics/index.js",             opts: {} },
  { name: "vehicles",    path: "./vehicles/index.js",            opts: { deps: ["physics"] } },
  { name: "terrain",     path: "./world/terrain/index.js",       opts: { deps: ["render"] } },
  { name: "city",        path: "./world/city/index.js",          opts: { deps: ["render", "terrain"] } },
  { name: "traffic",     path: "./ai/traffic/index.js",          opts: { deps: ["vehicles", "terrain"] } },
  { name: "pedestrians", path: "./ai/pedestrians/index.js",      opts: { deps: ["terrain"] } },
  { name: "pedRoutines", path: "./ai/pedestrians/routines/index.js",  opts: { deps: ["pedestrians", "terrain"] } },
  { name: "player",      path: "./player/index.js",              opts: { deps: ["render", "vehicles", "terrain"] } },
  { name: "tools",       path: "./tools/index.js",               opts: { pausable: false } },
  { name: "ui",          path: "./ui/index.js",                  opts: { deps: ["player", "economy", "combat"], pausable: false } },
  { name: "police",      path: "./ai/police/index.js",           opts: { deps: ["vehicles", "pedestrians", "player"] } },
  { name: "missions",    path: "./missions/index.js",            opts: { deps: ["player"] } },
  { name: "missions-outils", path: "./missions/outils/index.js",   opts: { deps: ["missions"] } },
  { name: "missionsContenu", path: "./missions/contenu/index.js", opts: { deps: ["missions", "city"] } },   // Ava, #419 (rebranchees a la demande du proprietaire)
  { name: "economy",     path: "./economy/index.js",             opts: {} },
  { name: "boutiques",   path: "./economie/boutiques/index.js",  opts: { deps: ["economy"], pausable: false } },
  { name: "combat",      path: "./combat/index.js",              opts: { deps: ["player", "vehicles", "pedestrians"] } },
  { name: "environment", path: "./environment/index.js",        opts: { deps: ["render"] } },
  { name: "audio",       path: "./audio/index.js",               opts: { deps: ["vehicles", "terrain", "player"], pausable: false } },
  { name: "characters",  path: "./characters/index.js",          opts: { deps: ["render", "player"] } },
  { name: "reseau",      path: "./reseau/index.js",              opts: { deps: ["player", "characters"], pausable: false } },
  { name: "savegame",    path: "./save/index.js",                opts: {} },
  { name: "solNu",       path: "./world/zones/vercors-secteurs/A2/sol/index.js", opts: { deps: ["terrain", "render"] } },
  { name: "vercors-a2",  path: "./world/zones/vercors-secteurs/A2/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "herbeNu",    path: "./world/zones/vercors-secteurs/A2/herbe/index.js", opts: { deps: ["terrain", "render"] } },
  { name: "garde-robe",  path: "./player/garde-robe/index.js", opts: { deps: ["characters"] } },
  { name: "menu",        path: "./menu/index.js",                opts: { pausable: false } },
  { name: "assets",      path: "./assets/index.js",          opts: { pausable: false } },
  { name: "zinedine",    path: "./import/index.js",            opts: { deps: ["render"] } },
  { name: "zones",       path: "./world/zones/index.js",         opts: { deps: ["render", "terrain"] } },
  { name: "hameau-b2",   path: "./world/zones/vercors-secteurs/B2/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "tu-f4",       path: "../assets/batiments/tu/module.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-batiments", path: "./art/buildings/vercors/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-reperes",   path: "./art/buildings/vercors-reperes.js",  opts: { deps: ["render", "terrain", "vercors-batiments"] } },   // chef : bâtiments repères d'après les photos du propriétaire
  { name: "vercors-facades",  path: "./art/vercors-facades/ev/chargeur.js", opts: { deps: ["vercors-batiments"] } },
  { name: "vercors-mairie",    path: "./art/vercors-facades/go/mairie.js", opts: { deps: ["vercors-batiments"] } },
  { name: "vercors-vitrines",  path: "./art/buildings/vercors-shops.js",  opts: { deps: ["render", "terrain"] } },   // Walter : vitrines et balcons (#516)
  { name: "vercors-devantures-ha", path: "./art/vercors-facades/ha/index.js", opts: { deps: ["render", "terrain"] } },   // Ha : couleurs des devantures du bourg
  { name: "vercors-enseignes-he", path: "./art/vercors-facades/he/index.js", opts: { deps: ["render", "terrain", "vercors-vitrines"] } }, // He : enseignes réelles validées
  { name: "vercors-public", path: "./world/zones/vercors-public/index.js", opts: { deps: ["render", "terrain", "vercors-batiments"] } },
  { name: "lieux",       path: "./world/lieux/index.js",        opts: { deps: ["terrain", "player"] } },
  { name: "survol",      path: "./tools/survol.js",             opts: { deps: ["render", "terrain", "player", "lieux"] } },
  { name: "accessoires", path: "../assets/vehicules/su/module.js", opts: { deps: ["vehicles", "render"] } },
  { name: "accessoires-tenus", path: "../assets/accessoires/ao/index.js", opts: { deps: ["render"] } },
  { name: "vercors-a1",  path: "./world/zones/vercors-secteurs/A1/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-b6",  path: "./world/zones/vercors-secteurs/B6/index.js", opts: { deps: ["render", "terrain"] } }, // Ro : végétation et mobilier du secteur B6
  { name: "vercors-sentiers", path: "./world/terrain/vercors-sentiers/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-centre", path: "./world/zones/vercors-centre/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-e6-clotures", path: "./world/zones/vercors-secteurs/E6/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-d3", path: "./world/zones/vercors-secteurs/D3/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-d5", path: "./world/zones/vercors-secteurs/D5/index.js", opts: { deps: ["render", "terrain"] } }, // Lili : mobilier urbain
  { name: "vercors-circulation", path: "./ai/traffic/vercors/index.js", opts: { deps: ["traffic", "terrain"] } }, // Inès : vitesses réelles (zone 30 du Spar)
  { name: "trottoirs", path: "./world/zones/vercors-secteurs/D3/trottoirs/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-d4d",  path: "./world/zones/vercors-secteurs/D4d/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "chalets-c5",  path: "./world/zones/vercors-secteurs/C5/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "jardins-e4",  path: "./world/zones/vercors-secteurs/E4/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-f1",  path: "./world/zones/vercors-secteurs/F1/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-infra", path: "./world/zones/vercors-infra/index.js", opts: { deps: ["render", "terrain", "vehicles"] } }, // Po #445 : parking P1 + gare routière
  { name: "vercors-eau", path: "./world/terrain/vercors-eau/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-c1", path: "./world/zones/vercors-secteurs/C1/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-c4d", path: "./world/zones/vercors-secteurs/C4d/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "projectiles", path: "./combat/projectiles/index.js", opts: { deps: ["combat"] } },
  { name: "garage",      path: "./vehicles/garage/index.js",     opts: { deps: ["vehicles"] } },
  { name: "streaming",   path: "./streaming/index.js",           opts: { deps: ["terrain"], pausable: false } },
  { name: "eclairage",   path: "./art/eclairage/index.js",       opts: { deps: ["render", "terrain"] } },
  { name: "secteur-a3",  path: "./world/zones/vercors-secteurs/A3/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "commerces-c2", path: "./world/zones/vercors-secteurs/C2/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "skills",      path: "./skills/index.js",              opts: { deps: ["player"] } },
  { name: "signalisation", path: "./world/signalisation/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-d2",   path: "./world/zones/vercors-secteurs/D2/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "villard-objets", path: "./world/zones/vercors-secteurs/villard.js", opts: { deps: ["render", "terrain"] } }, // chef : objets des rues de Villard
  { name: "villard-points", path: "./world/zones/vercors-points/index.js", opts: { deps: ["render", "terrain"] } }, // chef : détails des vérificateurs de Villard
  { name: "navigation",  path: "./ai/navigation/index.js",       opts: { deps: ["render", "terrain"] } },
  { name: "cinematiques", path: "./cinematiques/index.js",       opts: { deps: ["render", "player"] } },
  { name: "cameras-jeu", path: "./render/cameras-jeu/index.js",  opts: { deps: ["render"], pausable: false } },
  { name: "details",     path: "./world/details/index.js",       opts: { deps: ["render", "terrain"] } },   // Er : calques réels du Vercors
  { name: "heists",      path: "./heists/index.js",              opts: { deps: ["missions"] } },
  { name: "vehicule-collisions", path: "./physics/vehicule-collisions/index.js", opts: { deps: ["render", "vehicles"] } },
  { name: "vercors-eglise", path: "./art/vercors-facades/gi/index.js", opts: { deps: ["render", "terrain"] } },   // Gi : église Saint-Bonnet
  { name: "combat-effets", path: "./combat/effets/index.js",     opts: { deps: ["render", "combat"] } }, // Eli (#618)
  { name: "combat-pnj",  path: "./ai/combat-pnj/index.js",       opts: { deps: ["combat", "pedestrians", "terrain"] } }, // Luc (#421)
  { name: "activites",   path: "./activites/index.js",           opts: { deps: ["player", "vehicles", "terrain"] } }, // (#618)
];

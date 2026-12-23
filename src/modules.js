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
  { name: "player",      path: "./player/index.js",              opts: { deps: ["render", "vehicles", "terrain"] } },
  { name: "tools",       path: "./tools/index.js",               opts: { pausable: false } },
  { name: "ui",          path: "./ui/index.js",                  opts: { deps: ["player", "economy", "combat"], pausable: false } },
  { name: "police",      path: "./ai/police/index.js",           opts: { deps: ["vehicles", "pedestrians", "player"] } },
  { name: "missions",    path: "./missions/index.js",            opts: { deps: ["player"] } },
  { name: "missionsContenu", path: "./missions/contenu/index.js", opts: { deps: ["missions", "city"] } },   // Ava, #419
  { name: "missions-outils", path: "./missions/outils/index.js",   opts: { deps: ["missions"] } },
  { name: "economy",     path: "./economy/index.js",             opts: {} },
  { name: "boutiques",   path: "./economie/boutiques/index.js",  opts: { deps: ["economy"], pausable: false } },
  { name: "combat",      path: "./combat/index.js",              opts: { deps: ["player", "vehicles", "pedestrians"] } },
  { name: "environment", path: "./environment/index.js",        opts: { deps: ["render"] } },
  { name: "audio",       path: "./audio/index.js",               opts: { deps: ["vehicles", "terrain", "player"], pausable: false } },
  { name: "characters",  path: "./characters/index.js",          opts: { deps: ["render", "player"] } },
  { name: "savegame",    path: "./save/index.js",                opts: {} },
  { name: "solNu",       path: "./world/zones/vercors-secteurs/A2/sol/index.js", opts: { deps: ["terrain", "render"] } },
  { name: "garde-robe",  path: "./player/garde-robe/index.js", opts: { deps: ["characters"] } },
  { name: "menu",        path: "./menu/index.js",                opts: { pausable: false } },
  { name: "assets",      path: "./assets/index.js",          opts: { pausable: false } },
  { name: "zinedine",    path: "./import/index.js",            opts: { deps: ["render"] } },
  { name: "zones",       path: "./world/zones/index.js",         opts: { deps: ["render", "terrain"] } },
  { name: "hameau-b2",   path: "./world/zones/vercors-secteurs/B2/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-batiments", path: "./art/buildings/vercors/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "lieux",       path: "./world/lieux/index.js",        opts: { deps: ["terrain", "player"] } },
  { name: "survol",      path: "./tools/survol.js",             opts: { deps: ["render", "terrain", "player", "lieux"] } },
  { name: "accessoires", path: "../assets/vehicules/su/module.js", opts: { deps: ["vehicles", "render"] } },
  { name: "vercors-sentiers", path: "./world/terrain/vercors-sentiers/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "vercors-e6-clotures", path: "./world/zones/vercors-secteurs/E6/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "trottoirs", path: "./world/zones/trottoirs/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "chalets-c5",  path: "./world/zones/vercors-secteurs/C5/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "projectiles", path: "./combat/projectiles/index.js", opts: { deps: ["combat"] } },
  { name: "streaming",   path: "./streaming/index.js",           opts: { deps: ["terrain"], pausable: false } },
  { name: "signalisation", path: "./world/signalisation/index.js", opts: { deps: ["render", "terrain"] } },
  { name: "navigation",  path: "./ai/navigation/index.js",       opts: { deps: ["render", "terrain"] } },
  { name: "cinematiques", path: "./cinematiques/index.js",       opts: { deps: ["render", "player"] } },
  { name: "cameras-jeu", path: "./render/cameras-jeu/index.js",  opts: { deps: ["render"], pausable: false } },
];

// Génère emplacements-pietons.json : coordonnées réelles (repère du jeu, mètres) où des personnages peuvent être placés.
// Source : le jeu lui-même (graine par défaut). Usage : node src/ai/pedestrians/emplacements/genere-emplacements.mjs
import { writeFileSync } from "node:fs";
import { createGame } from "../../../core/index.js";
import * as terrain from "../../../world/terrain/index.js";
import * as city from "../../../world/city/index.js";

const r = (v) => Math.round(v * 10) / 10; // arrondi au décimètre
const game = createGame();
game.state.set("hour", 12);
await city.init(game, {});

const props = city.getProps();
const out = {
  genere: "node src/ai/pedestrians/emplacements/genere-emplacements.mjs",
  graine_ville: city.DEFAULT_SEED,
  repere: "x, z en mètres (repère du jeu) ; heading en radians (même convention que game.city.getProps())",
  bancs: props.filter((p) => p.type === "bench").map((p) => ({ id: p.id, x: r(p.x), z: r(p.z), heading: Math.round(p.heading * 100) / 100 })),
  passages_pietons: terrain.getCrosswalks().map((c) => ({ id: c.id, x: r(c.x), z: r(c.z), a: { x: r(c.a.x), z: r(c.a.z) }, b: { x: r(c.b.x), z: r(c.b.z) }, largeur: r(c.width), signal: !!c.signal })),
  parcs: city.getParks().map((p) => ({ id: p.id, cx: r(p.cx), cz: r(p.cz), largeur: r(p.w), profondeur: r(p.d) })),
  points_d_interet: city.getPOIs().map((p) => ({ id: p.id, kind: p.kind, name: p.name, x: r(p.x), z: r(p.z), heading: Math.round(p.heading * 100) / 100 })),
};
const fichier = new URL("./emplacements-pietons.json", import.meta.url);
writeFileSync(fichier, JSON.stringify(out) + "\n");
console.log(`bancs ${out.bancs.length}, passages ${out.passages_pietons.length}, parcs ${out.parcs.length}, points d'intérêt ${out.points_d_interet.length}`);

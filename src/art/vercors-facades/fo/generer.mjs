// Génère facades.json du secteur est-nord (agent Fo). Usage : node src/art/vercors-facades/fo/generer.mjs
// Matériau : code BD TOPO quand il est renseigné. Teintes : toujours un choix plausible (palette d'après images/*-google.png :
// crépis blancs et beiges, tuiles brunes, ardoises grises, un peu de bois). Aucune teinte n'est mesurée bâtiment par bâtiment.
import { readFileSync, writeFileSync } from "node:fs";
import { dominant } from "../../buildings/vercors/codes.js";
import { hash } from "../../buildings/vercors/roofs.js";

const lire = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const bati = lire("../../../world/terrain/data/villard-5m.bati.json");

export const MURS = {
  crepi: ["#eee9dd", "#e8dfcb", "#e2d3b5", "#d9d2c4", "#e6d0ae", "#d6c4a8", "#cfc8bb"],
  pierre: ["#b9ae9a", "#a89e8c", "#c3b8a2"],
  beton: ["#c4c2bb", "#b6b4ad"],
  bois: ["#8c6a47", "#7a5a3c", "#9c7450"],
};
export const TOITS = { 1: ["#7a4334", "#8b4a38", "#6b4a3a"], 2: ["#4d5159", "#43474f"], 3: ["#929aa0", "#7f878e"], 4: ["#9c9b96"] };
const TOITS_INCONNUS = ["#6b4a3a", "#5a4038", "#55575e", "#7b4535"];
const NOM_MUR = { 1: "pierre", 2: "meulière", 3: "béton", 4: "briques", 5: "aggloméré", 6: "bois" };
const NOM_TOIT = { 1: "tuiles", 2: "ardoises", 3: "zinc-aluminium", 4: "béton" };
const MATERIAU = { 1: "pierre", 2: "pierre", 3: "beton", 4: "crepi", 5: "crepi", 6: "bois" };

export function habiller(b) {
  const m = dominant(b.murs), t = dominant(b.toit), [x, z] = b.pts[0];
  const materiau = MATERIAU[m] ?? (b.usage === "Annexe" && hash(x, z) < 0.5 ? "bois" : "crepi");
  const prendre = (l, v) => l[Math.floor(v * l.length) % l.length];
  const sm = NOM_MUR[m] ? `murs BD TOPO ${b.murs} (${NOM_MUR[m]})` : "murs : choix plausible";
  const st = NOM_TOIT[t] ? `toit BD TOPO ${b.toit} (${NOM_TOIT[t]})` : "toit : choix plausible";
  return { mur: prendre(MURS[materiau], hash(x + 3, z)), toit: prendre(TOITS[t] ?? TOITS_INCONNUS, hash(z + 5, x)), materiau, source: `${sm} ; ${st} ; teintes : choix plausible` };
}

export const generer = () => Object.fromEntries(lire("./secteur.json").batiments.map((i) => [i, habiller(bati[i])]));

if (process.argv[1]?.endsWith("generer.mjs")) {
  const out = generer();
  writeFileSync(new URL("./facades.json", import.meta.url), JSON.stringify({ batiments: out }).replace(/},"/g, '},\n"') + "\n");
  console.log(Object.keys(out).length, "bâtiments écrits");
}

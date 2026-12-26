// Génère facades.json du secteur d'Ev. Aucune photo : le matériau vient du code BD TOPO quand il existe, la teinte est un choix plausible.
import { readFileSync, writeFileSync } from "node:fs";
import { dominant } from "../../buildings/vercors/codes.js";
import { hash } from "../../buildings/vercors/roofs.js";
const lis = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const bati = lis("../../../world/terrain/data/villard-5m.bati.json");
const MURS = { pierre: ["#b9ae9a", "#a89e8c", "#c6bba4"], crepi: ["#e8dfcb", "#dccbb0", "#d9d2c4", "#e6d3b8", "#cfc8bb"], beton: ["#c4c2bb", "#b6b4ad"], bois: ["#8c6a47", "#7a5a3c", "#9c7a52"], bardage: ["#a9adb0", "#9aa0a4"] };
const TOITS = { 1: ["#8a4a34", "#99502f"], 2: ["#4d5159", "#43474f"], 3: ["#929aa0", "#7f878e"], 4: ["#9c9b96"], 0: ["#6b4a3a", "#55575e", "#7b4535"] };
const prendre = (l, t) => l[Math.floor(t * l.length)];
const out = {};
for (const i of lis("./secteur.json").batiments) {
  const b = bati[i], m = dominant(b.murs), t = dominant(b.toit), [x, z] = b.pts[0];
  const materiau = m === 1 || m === 2 ? "pierre" : m === 3 ? "beton" : m === 6 ? "bois" : m === 4 || m === 5 ? "crepi"
    : b.usage === "Industriel" ? "bardage" : b.usage === "Annexe" && hash(x, z) < 0.5 ? "bois" : "crepi";
  const connu = [m && m !== 9 && "murs", TOITS[t] && t && "toit"].filter(Boolean);
  out[i] = { mur: prendre(MURS[materiau], hash(x + 3, z)), toit: prendre(TOITS[t] ?? TOITS[0], hash(z + 5, x)), materiau,
    source: connu.length ? `BD TOPO (matériau : ${connu.join(", ")}) ; teinte : choix plausible` : "choix plausible" };
}
writeFileSync(new URL("./facades.json", import.meta.url), JSON.stringify({ batiments: out }, null, 0).replace(/},"/g, '},\n"') + "\n");
console.log(Object.keys(out).length);

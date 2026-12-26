// Génère facades.json (secteur centre-nord). Lancer : node src/art/vercors-facades/fe/generer.mjs
// Matériau : code BD TOPO `murs` / `toit` quand il existe (voir ../../buildings/vercors/codes.js).
// Teintes (et matériau quand le code manque) : choix plausibles d'après images/*-google.png, pas des relevés.
import fs from "node:fs";
const lire = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
const data = lire("../../../world/terrain/data/villard-5m.bati.json");
const bati = Array.isArray(data) ? data : data.batiments;
const secteur = lire("./secteur.json").batiments;

const MURS = {
  crepi: ["#e8e2d5", "#ded3bd", "#d9c7a3", "#d0bb9a", "#e3d8c8", "#c9c3b8"],
  pierre: ["#b9ae9a", "#a89f8f", "#c4b9a4"],
  bois: ["#85705c", "#73604f", "#93806c"],
  bardage: ["#9b9284", "#857a6c"],
};
const TOITS = { 1: ["#8a4a34", "#7a4535", "#6b4a3a"], 2: ["#4d5159", "#5a5d63"], 3: ["#8f979d", "#7d858c"], 4: ["#9c9b96"] };
const TOITS_INCONNUS = ["#55575e", "#6b4a3a", "#7a4535", "#4d5159"];
// Tirage stable : même numéro de bâtiment, même résultat.
const tirer = (liste, i, sel) => { let x = Math.imul(i + 1, 2654435761) ^ sel; x = Math.imul(x ^ (x >>> 15), 2246822519); return liste[((x ^ (x >>> 13)) >>> 0) % liste.length]; };
const chiffre = (c) => (/^\d{1,2}$/.test(String(c ?? "").trim()) ? Number(String(c).trim()[0]) : 0);

const batiments = {};
for (const i of secteur) {
  const b = bati[i];
  if (!b) throw new Error(`bâtiment ${i} introuvable`);
  const m = chiffre(b.murs), t = chiffre(b.toit);
  let materiau = "crepi", connu = [3, 4, 5].includes(m);
  if (m === 1 || m === 2) { materiau = "pierre"; connu = true; }
  else if (m === 6) { materiau = "bois"; connu = true; }
  else if (!m && b.usage === "Annexe") materiau = tirer(["bois", "bardage", "crepi"], i, 11);
  batiments[i] = {
    mur: tirer(MURS[materiau], i, 23),
    toit: tirer(TOITS[t] ?? TOITS_INCONNUS, i, 37),
    materiau,
    source: `${connu ? "BD TOPO (matériau des murs)" : "choix plausible (matériau)"} ; ${TOITS[t] ? "BD TOPO (matériau du toit)" : "choix plausible (toit)"} ; teintes : choix plausibles`,
  };
}
fs.writeFileSync(new URL("./facades.json", import.meta.url), JSON.stringify({ batiments }) + "\n");
const compte = {};
for (const v of Object.values(batiments)) compte[v.materiau] = (compte[v.materiau] || 0) + 1;
console.log(Object.keys(batiments).length, "bâtiments", compte);

// Génère facades.json du secteur de Fi (centre-sud). Même méthode et mêmes palettes qu'Ev (../ev/generer.mjs, claude/ev) pour que les secteurs se raccordent :
// matériau d'après le code BD TOPO quand il existe, teinte « choix plausible ». Seuls les bâtiments proches des photos 4 et 5 sont ajustés à l'œil.
import { readFileSync, writeFileSync } from "node:fs";
import { dominant } from "../../buildings/vercors/codes.js";
import { hash } from "../../buildings/vercors/roofs.js";
const lis = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const bati = lis("../../../world/terrain/data/villard-5m.bati.json");
const MURS = { pierre: ["#b9ae9a", "#a89e8c", "#c6bba4"], crepi: ["#e8dfcb", "#dccbb0", "#d9d2c4", "#e6d3b8", "#cfc8bb"], beton: ["#c4c2bb", "#b6b4ad"], bois: ["#8c6a47", "#7a5a3c", "#9c7a52"], bardage: ["#a9adb0", "#9aa0a4"] };
const TOITS = { 1: ["#8a4a34", "#99502f"], 2: ["#4d5159", "#43474f"], 3: ["#929aa0", "#7f878e"], 4: ["#9c9b96"], 0: ["#6b4a3a", "#55575e", "#7b4535"] };
const prendre = (l, t) => l[Math.floor(t * l.length)];
// Photos du propriétaire (images/4-google.png, 5-google.png). La liste des numéros proches vient de Hi (écarts 10 et 11) ; la correspondance bâtiment/photo n'est PAS confirmée.
const P4 = { mur: "#e9e6de", toit: "#4d5159", materiau: "crepi", source: "photo 4 (crépi blanc, ardoise) ; correspondance du bâtiment non confirmée, teinte approchée" };
const P5 = { mur: "#e4e1d8", toit: "#54403a", materiau: "crepi", source: "photo 5 (crépi clair, toit brun sombre) ; correspondance du bâtiment non confirmée, teinte approchée" };
const PHOTOS = { 681: P4, 683: P4, 685: P4, 1095: P5, 1096: P5 };
// Captures GPS du propriétaire (images/travail_indien/, 2026-12-26) : teintes relevées à l'œil ; bâtiment identifié par la position, le tracé des rues et l'allure.
const vu = (mur, toit, quoi) => ({ mur, toit, materiau: "crepi", source: `photo GPS du propriétaire (${quoi}) ; teinte relevée à l'œil` });
Object.assign(PHOTOS, {
  667: vu("#d6cba9", "#565759", "chemin de la Bessia, maison beige à toit d'ardoise"),
  669: vu("#e4e1d8", "#5c5e63", "chemin de la Bessia, maison claire derrière un mur blanc"),
  670: vu("#d8d2c0", "#34363b", "rue de Tintaine, maison à toit presque noir"),
  743: vu("#e9e7e0", "#595d64", "av. du Général de Gaulle, immeuble blanc Groupama / restaurant"),
  1167: vu("#e6e3da", "#6e574a", "rue du Professeur Debré, long bâtiment blanc à toit brun"),
  1168: vu("#e6e3da", "#6e574a", "rue du Professeur Debré, long bâtiment blanc à toit brun"),
  1172: vu("#dcd6c4", "#46484d", "rue du Professeur Debré, maison crème à toit sombre"),
});
// Photos vérifiées en projetant le bâtiment sur la capture (position, cap et inclinaison lus dans la barre d'adresse, relief IGN). Toit null : invisible, teinte générée gardée.
for (const [i, n, mur, toit, quoi] of [
  [738, 19, "#d8c6a0", null, "mur beige"],
  [740, 10, "#ded5c2", "#6b4a3c", "volets bruns, tuile brune"],
  [742, 10, "#e6e0d2", "#6b4a3c", "volets bruns, tuile brune"],
  [990, 221, "#ece9e2", "#5c5e63", "maison blanche, ardoise"],
  [1084, 211, "#3f3a36", "#958d82", "bardage sombre, toit gris"],
  [1095, 210, "#c9b893", "#4f4642", "mur beige, toit brun sombre"],
  [1098, 213, "#d4ccbe", "#5a4038", "crépi clair et balcons en bois"],
  [1099, 221, "#ece8e0", "#9a4a36", "mur blanc, tuile rouge"],
  [1136, 219, "#d6d4ce", null, "immeuble gris clair à toit plat"],
  [1246, 117, "#3c3f43", null, "grand bâtiment anthracite"],
  [1248, 118, "#e4dfd6", "#5a4740", "maison blanche, toit brun"],
  [1249, 119, "#d9d4cc", "#55514f", "crépi clair et bois"],
  [1250, 120, "#d8c9ac", "#5b524d", "crépi crème et bois rouge"],
  [1678, 119, "#e8e3da", "#3f4043", "maison blanche, toit sombre"],
  [1681, 119, "#cfc3ae", "#55514f", "crépi crème et bois"],
  [1854, 200, "#dad6ce", null, "mur blanc cassé"],
]) PHOTOS[i] = { mur, ...(toit && { toit }), source: `capture ${n} du propriétaire (${quoi}), bâtiment vérifié par projection ; teinte relevée à l'œil${toit ? "" : " ; toit non visible : choix plausible"}` };
const out = {};
for (const i of lis("./secteur.json").batiments) {
  const b = bati[i], m = dominant(b.murs), t = dominant(b.toit), [x, z] = b.pts[0];
  const materiau = m === 1 || m === 2 ? "pierre" : m === 3 ? "beton" : m === 6 ? "bois" : m === 4 || m === 5 ? "crepi"
    : b.usage === "Industriel" ? "bardage" : b.usage === "Annexe" && hash(x, z) < 0.5 ? "bois" : "crepi";
  const connu = [m && m !== 9 && "murs", TOITS[t] && t && "toit"].filter(Boolean);
  out[i] = { mur: prendre(MURS[materiau], hash(x + 3, z)), toit: prendre(TOITS[t] ?? TOITS[0], hash(z + 5, x)), materiau,
    source: connu.length ? `BD TOPO (matériau : ${connu.join(", ")}) ; teinte : choix plausible` : "choix plausible" };
  Object.assign(out[i], PHOTOS[i]); // ce qui est vu sur photo remplace la teinte générée
}
writeFileSync(new URL("./facades.json", import.meta.url), JSON.stringify({ batiments: out }, null, 0).replace(/},"/g, '},\n"') + "\n");
console.log(Object.keys(out).length);

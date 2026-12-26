// Fa : écrit facades.json du secteur ouest-sud. Lancer : node src/art/vercors-facades/fa/genere.mjs
// Couleurs : celles de src/style/vercors-buildings.js (Urus). Teintes et finitions sont des choix plausibles, pas des relevés.
import { readFileSync, writeFileSync } from "node:fs";
import { vercorsBuildingColors } from "../../../style/vercors-buildings.js";

const lire = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const bati = lire("../../../world/terrain/data/villard-5m.bati.json");
const { batiments } = lire("./secteur.json");
const EGLISE = new Set([491, 503]); // usage « Religieux » : bâtiments de Gi
const MATERIAU = { render: "crepi", stone: "pierre", wood: "bois", concrete: "beton", brick: "crepi", barn: "bois", industrial: "bardage" };
const hex = (n) => "#" + n.toString(16).padStart(6, "0");
const connu = (c) => (c && !/^0+$/.test(c) ? c : null);

// Relevé sur images/9-google.png et 10-google.png (Street View, juin 2025, fournies par le propriétaire), à l’œil. Les bois de 308 et 439 sont éclaircis : le rendu du jeu les assombrit fortement.
// Le lien entre bâtiment photographié et numéro est déduit du plan : probable, pas certain.
const PHOTO = {
  308: ["#9a6a52", "#83868d", "bois", "photo 9 (bois à l'étage ; socle clair non rendu)"],
  311: ["#d8d4c8", "#65676c", "crepi", "photo 9"],
  439: ["#6e676a", "#484848", "bois", "photo 10"],
  441: ["#a39a86", "#6b665c", "crepi", "photo 10"],
};

const out = {};
for (const i of batiments) {
  if (EGLISE.has(i)) continue;
  if (PHOTO[i]) {
    const [mur, toit, materiau, vue] = PHOTO[i];
    out[i] = { mur, toit, materiau, source: `${vue}, identification probable` };
    continue;
  }
  const b = bati[i];
  const { wall, roof, family } = vercorsBuildingColors(b);
  const codes = [connu(b.murs) && `murs ${b.murs}`, connu(b.toit) && `toit ${b.toit}`].filter(Boolean).join(", ");
  out[i] = {
    mur: hex(wall), toit: hex(roof), materiau: MATERIAU[family],
    source: codes ? `choix plausible, guidé par BD TOPO (${codes})` : "choix plausible (d'après l'usage)",
  };
}
writeFileSync(new URL("./facades.json", import.meta.url), JSON.stringify({ batiments: out }, null, 1) + "\n");

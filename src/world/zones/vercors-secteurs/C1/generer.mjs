// Secteur C1 (Soren) : génère objets.json. DÉCOR PLAUSIBLE, PAS RELEVÉ : aucune photo de ce secteur n'est disponible (claude/vercors-details.md).
// Seuls les tracés des cours d'eau sont réels (BD TOPO, IGN) ; rochers calcaires, buissons et souches sont tirés au sort (graine fixe) sur leurs berges.
// Ni arbres ni haies : ils viennent des calques automatiques. Usage : node src/world/zones/vercors-secteurs/C1/generer.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { loadVercorsData, createVercorsTerrain } from "../../../terrain/vercors.js";
import { creerControleTerrain, emprise, contient } from "../loader/secteurs.js";

const PAS = 6; // m entre deux tirages le long d'un cours d'eau
const t = createVercorsTerrain(await loadVercorsData());
const cours = JSON.parse(readFileSync(new URL("../../../terrain/vercors-eau/data/villard-5m.eau.json", import.meta.url))).cours;
const C1 = emprise("C1"), refuse = creerControleTerrain(t, { margeRoute: 1.5 });
let graine = 0xC1;
const alea = () => ((graine = (graine * 48271) % 2147483647) / 2147483647);
const objets = [];
for (const c of cours) {
  let reste = 0;
  for (let i = 1; i < c.pts.length; i++) {
    const [ax, az] = c.pts[i - 1], [bx, bz] = c.pts[i], l = Math.hypot(bx - ax, bz - az);
    for (; reste < l; reste += PAS) {
      const u = reste / l, cote = alea() < 0.5 ? -1 : 1, d = Math.max(c.larg, 2.2) / 2 + 1 + alea() * 2.5, k = alea();
      const o = {
        type: "decor", modele: k < 0.55 ? "bush_green" : k < 0.92 ? "rock_limestone" : "stump",
        x: +(ax + (bx - ax) * u - ((bz - az) / l) * d * cote).toFixed(2), z: +(az + (bz - az) * u + ((bx - ax) / l) * d * cote).toFixed(2),
        rot: +(alea() * Math.PI * 2).toFixed(2), echelle: +(k < 0.55 ? 1.1 + alea() * 1.1 : 0.35 + alea() * 0.45).toFixed(2), // buissons : le modèle est petit ; rochers et souches discrets
      };
      if (contient(C1, o.x, o.z) && !refuse(o)) objets.push(o);
    }
    reste -= l;
  }
}
writeFileSync(new URL("objets.json", import.meta.url), "[\n" + objets.map((o) => " " + JSON.stringify(o)).join(",\n") + "\n]\n");
console.log(objets.length, "objets");

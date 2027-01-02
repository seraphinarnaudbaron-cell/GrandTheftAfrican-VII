// Secteur B5 (Te) : écrit objets.json, les véhicules garés près des bâtiments réels (BD TOPO). Déterministe.
// `node src/world/zones/vercors-secteurs/B5/generer.mjs`. Ce n'est PAS un relevé : positions plausibles.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { terrainVercors } from "../A1/generer.mjs";
import { creerControleTerrain } from "../loader/controle.js";

export const ZONE = { x0: -800, x1: -400, z0: 400, z1: 800 };
const MODELES = ["city_hatch", "suv", "van", "city_hatch", "suv"];
const dedans = (x, z) => x >= ZONE.x0 && x < ZONE.x1 && z >= ZONE.z0 && z < ZONE.z1;
const rond = (v) => Math.round(v * 100) / 100;

export async function generer(terrain) {
  const t = terrain ?? await terrainVercors();
  const refuse = creerControleTerrain(t, { margeRoute: 0.6 });
  const veg = JSON.parse(readFileSync(new URL("../../../../../assets/vercors-reference/em/vegetation.json", import.meta.url)))
    .filter((o) => dedans(o.x, o.z));
  const objets = [];
  for (const b of t.real.batiments) {
    const cx = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, cz = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
    if (!dedans(cx, cz) || objets.length >= 30) continue;
    // Plus long côté du bâtiment : la voiture se gare parallèlement, à 2,6 m de la façade.
    let cote = null;
    b.pts.forEach((p, i) => {
      const q = b.pts[(i + 1) % b.pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (!cote || l > cote.l) cote = { p, q, l };
    });
    if (cote.l < 5) continue;
    const tx = (cote.q[0] - cote.p[0]) / cote.l, tz = (cote.q[1] - cote.p[1]) / cote.l;
    const mx = (cote.p[0] + cote.q[0]) / 2, mz = (cote.p[1] + cote.q[1]) / 2;
    for (const sens of [1, -1]) {
      const x = rond(mx - tz * 2.6 * sens), z = rond(mz + tx * 2.6 * sens);
      const coins = [];
      for (const l of [-2.5, 0, 2.5]) for (const w of [-1.1, 0, 1.1]) coins.push({ x: x + tx * l - tz * w, z: z + tz * l + tx * w });
      const h = coins.map((c) => t.getHeightAt(c.x, c.z));
      if (Math.max(...h) - Math.min(...h) > 0.45) continue;
      if (coins.some((c) => !dedans(c.x, c.z) || refuse(c, "B5") || veg.some((v) => Math.hypot(v.x - c.x, v.z - c.z) < 1))) continue;
      if (objets.some((o) => Math.hypot(o.x - x, o.z - z) < 8)) continue;
      objets.push({ type: "vehicule", modele: MODELES[objets.length % MODELES.length], x, z, rot: rond(Math.atan2(tx, tz)), echelle: 1 });
      break;
    }
  }
  return objets;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const o = await generer();
  writeFileSync(new URL("./objets.json", import.meta.url), "[\n" + o.map((v) => "  " + JSON.stringify(v)).join(",\n") + "\n]\n");
  console.log(o.length, "véhicules");
}

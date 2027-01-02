// Secteur D2 (compte ty) : écrit objets.json, le mobilier de rue, à partir des routes et bâtiments réels (BD TOPO). Déterministe.
// `node src/world/zones/vercors-secteurs/D2/generer.mjs`
// Ce n'est PAS un relevé : les positions sont plausibles, pas observées sur des photos (claude/vercors-details.md).
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { terrainVercors } from "../A1/generer.mjs";
import { creerControleTerrain } from "../loader/controle.js";
import { demiLargeur, echantillonner, ecartRoute, REGLAGES } from "../D3/trottoirs/geometrie.js";
import { VU } from "./releve.mjs";
import { planSignalisation, SECTEUR_D2 } from "../../../signalisation/plan.js";

export const ZONE = { x0: 0, x1: 400, z0: -800, z1: -400 };
const GOUDRON = new Set(["Route à 1 chaussée", "Route à 2 chaussées"]);

const VOITURES = ["city_hatch", "suv", "city_hatch", "sport_coupe", "van"];

export async function generer(terrain) {
  const t = terrain ?? await terrainVercors();
  const refuse = creerControleTerrain(t, { margeRoute: 0.15 });
  const plan = planSignalisation(t.getRoadGraph(), SECTEUR_D2, t.real.batiments);
  const veg = JSON.parse(readFileSync(new URL("../../../../../assets/vercors-reference/em/vegetation.json", import.meta.url)))
    .filter((o) => o.x >= ZONE.x0 - 2 && o.x <= ZONE.x1 + 2 && o.z >= ZONE.z0 - 2 && o.z <= ZONE.z1 + 2);
  const proche = (liste, x, z, d) => liste.some((p) => Math.hypot(p.x - x, p.z - z) < d);
  const rond = (v) => Math.round(v * 100) / 100;
  const objets = [];
  const poser = (modele, x, z, rot, ecart) => {
    x = rond(x); z = rond(z);
    if (x < ZONE.x0 + 1 || x > ZONE.x1 - 1 || z < ZONE.z0 + 1 || z > ZONE.z1 - 1) return false;
    const o = { type: "mobilier", modele, x, z, rot: rond(rot), echelle: 1 };
    if (refuse(o, "D2") || t.checkPlacement(x, z, 0.2) || proche(objets, x, z, ecart) || proche(veg, x, z, 0.8) || proche(plan.panneaux, x, z, 1.2)) return false;
    objets.push(o); return true;
  };
  const bati = t.real.batiments.map((b) => ({ x: b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, z: b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length }));
  const rues = t.real.routes.filter((r) => GOUDRON.has(r.nature) && !r.pont && r.urbain !== 0);

  // Bornes de part et d'autre des passages piétons de la signalisation.
  for (const p of plan.passages) {
    const wx = p.uz, wz = -p.ux, d = p.largeur / 2 + 0.35;
    for (const c of [1, -1]) for (const l of [2, -2]) poser("borne", p.x + wx * d * c + p.ux * l, p.z + wz * d * c + p.uz * l, 0, 0.8);
  }
  // Le long des rues bâties : poubelles et bancs (un repère tous les 26 m, côtés alternés) en retrait du trottoir.
  let lampes = 0, bancs = 0;
  for (const r of rues) {
    let parcouru = 13, precedent = null;
    for (const p of echantillonner(r.pts, 2)) {
      if (precedent) parcouru += Math.hypot(p.x - precedent.x, p.z - precedent.z);
      precedent = p;
      if (parcouru < 26 || !proche(bati, p.x, p.z, 30)) continue;
      const cote = lampes % 2 ? 1 : -1, nx = -p.tz * cote, nz = p.tx * cote, demi = demiLargeur(r);
      const versRue = Math.atan2(-nx, -nz);
      const a = (d, long) => [p.x + nx * d + p.tx * long, p.z + nz * d + p.tz * long];
      if (ecartRoute(...a(demi + 0.35, 0), rues) < 0.15) continue;
      // Les lampadaires viennent de src/art/eclairage/ : ici, seulement le rythme des poubelles et des bancs.
      parcouru = 0; lampes++;
      const fond = demi + REGLAGES.jeu + REGLAGES.largeur + 0.35;
      if (lampes % 3 === 0) poser("poubelle_ville", ...a(fond, 1.5), versRue, 1.2);
      if (lampes % 4 === 1 && poser("banc_bois", ...a(fond, -4), versRue, 1.5)) bancs++;
    }
  }
  // Voitures garées le long des rues, au-delà du trottoir et seulement près d'un bâtiment (20 au plus).
  const controle = creerControleTerrain(t, { margeRoute: 0.3 });
  let voitures = 0, essai = 0;
  for (const r of rues) {
    for (const p of echantillonner(r.pts, 9)) {
      if (voitures >= 20 || !proche(bati, p.x, p.z, 22)) continue;
      const cote = essai++ % 2 ? 1 : -1, nx = -p.tz * cote, nz = p.tx * cote, d = demiLargeur(r) + REGLAGES.jeu + REGLAGES.largeur + 1.25;
      const x = rond(p.x + nx * d), z = rond(p.z + nz * d), modele = VOITURES[voitures % VOITURES.length];
      // Emprise au sol (4,8 x 2 m) : libre de route, bâtiment et eau, presque plate, sans objet, arbre ni panneau.
      const coins = [];
      for (const l of [-2.4, 0, 2.4]) for (const w of [-1, 0, 1]) coins.push({ x: x + p.tx * l + nx * w, z: z + p.tz * l + nz * w });
      const h = coins.map((c) => t.getHeightAt(c.x, c.z));
      if (Math.max(...h) - Math.min(...h) > 0.45) continue;
      if (coins.some((c) => c.x < ZONE.x0 || c.x >= ZONE.x1 || c.z < ZONE.z0 || c.z >= ZONE.z1 || controle(c, "D2") || proche(veg, c.x, c.z, 1) || proche(plan.panneaux, c.x, c.z, 1.2) || proche(objets, c.x, c.z, 1))) continue;
      if (objets.some((o) => o.type === "vehicule" && Math.hypot(o.x - x, o.z - z) < 8)) continue;
      objets.push({ type: "vehicule", modele, x, z, rot: rond(Math.atan2(p.tx * cote, p.tz * cote)), echelle: 1 });
      voitures++;
    }
  }
  // Là où des photos existent, on ne garde que ce qu'elles montrent (reels.json).
  return objets.filter((o) => !VU.some((c) => Math.hypot(o.x - c.x, o.z - c.z) < c.r + (o.type === "vehicule" ? 3 : 0)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const objets = await generer();
  writeFileSync(new URL("objets.json", import.meta.url), "[\n" + objets.map((o) => "  " + JSON.stringify(o)).join(",\n") + "\n]\n");
  const n = {}; for (const o of objets) n[o.modele] = (n[o.modele] || 0) + 1;
  console.log(objets.length, "objets", n);
}

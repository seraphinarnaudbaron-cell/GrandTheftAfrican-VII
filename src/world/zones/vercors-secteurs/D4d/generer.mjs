// Si : génère et contrôle objets.json du secteur D4d (x, z de 200 à 400). Déterministe. Lancer : node .../D4d/generer.mjs
import { writeFileSync } from "node:fs";
import { loadVercorsData, createVercorsTerrain } from "../../../terrain/vercors.js";
import { PROPS } from "../../../../art/props/index.js";

const data = await loadVercorsData(), t = createVercorsTerrain(data);
let g = 4004;
const rnd = () => (g = (g * 48271) % 2147483647) / 2147483647;
// rayon au sol de chaque modèle (le plus grand des 3 variantes), mesuré sur la géométrie
const rayon = {};
for (const m of ["tree_broadleaf", "tree_conifer", "bush_green", "bush_olive", "rock_granite"]) {
  rayon[m] = 0;
  for (let v = 0; v < 3; v++) { const geo = PROPS[m](v).geometry; geo.computeBoundingBox(); const b = geo.boundingBox; rayon[m] = Math.max(rayon[m], -b.min.x, b.max.x, -b.min.z, b.max.z); }
}
const seg = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - k * dx, z - az - k * dz); };
const ligne = (x, z, p) => { let d = Infinity; for (let i = 0; i + 1 < p.length; i++) d = Math.min(d, seg(x, z, p[i], p[i + 1])); return d; };
const dedans = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const bati = (x, z) => Math.min(Infinity, ...data.bati.map((b) => dedans(x, z, b.pts) ? -1 : ligne(x, z, [...b.pts, b.pts[0]])));
const objets = [];
function poser(type, modele, x, z, echelle, serre = 0.8) {
  const r = rayon[modele] * echelle;
  if (x < 200 + r || x > 400 - r || z < 200 + r || z > 400 - r) return false;
  if (data.routes.some((q) => ligne(x, z, q.pts) < (q.largeur || 2) / 2 + r + 0.5)) return false;
  if (data.hydro.some((h) => h.pts.length > 1 && ligne(x, z, h.pts) < r + 2)) return false;
  if (bati(x, z) < r + 0.8) return false;
  if (objets.some((o) => Math.hypot(o.x - x, o.z - z) < (r + rayon[o.modele] * o.echelle) * serre)) return false;
  objets.push({ type, modele, x: +x.toFixed(1), z: +z.toFixed(1), rot: +(rnd() * 6.28).toFixed(2), echelle: +echelle.toFixed(2) });
  return true;
}
const pt = () => [200 + rnd() * 200, 200 + rnd() * 200];
// 1. haies et buissons de jardin autour des bâtiments du secteur
for (let i = 0, n = 0; i < 6000 && n < 10; i++) { const [x, z] = pt(), d = bati(x, z); if (d > 2 && d < 7 && poser("buisson", rnd() < 0.5 ? "bush_green" : "bush_olive", x, z, 0.7 + rnd() * 0.3)) n++; }
// 2. forêt là où la BD TOPO l'indique
for (let i = 0, n = 0; i < 8000 && n < 70; i++) { const [x, z] = pt(); if (t.real.occupation(x, z).forest > 0.5 && poser("arbre", rnd() < 0.75 ? "tree_conifer" : "tree_broadleaf", x, z, 0.8 + rnd() * 0.4)) n++; }
// 3. arbres isolés dans les prés
for (let i = 0, n = 0; i < 4000 && n < 40; i++) { const [x, z] = pt(); if (bati(x, z) > 8 && poser("arbre", "tree_broadleaf", x, z, 0.8 + rnd() * 0.3)) n++; }
// 4. rochers près du cours d'eau
for (let i = 0, n = 0; i < 6000 && n < 15; i++) { const [x, z] = pt(); if (data.hydro.some((h) => ligne(x, z, h.pts) < 8) && poser("rocher", "rock_granite", x, z, 0.5 + rnd() * 0.5)) n++; }
// 5. haies le long des routes carrossables, par tronçons de 12 m avec des trouées de 8 m
let haies = 0;
for (const q of data.routes.filter((r) => r.largeur > 0)) {
  let s = 0;
  for (let i = 0; i + 1 < q.pts.length; i++) {
    const [ax, az] = q.pts[i], [bx, bz] = q.pts[i + 1], l = Math.hypot(bx - ax, bz - az);
    for (let d = 0; d < l; d += 1.5, s += 1.5) {
      if (s % 20 >= 12) continue;
      const e = q.largeur / 2 + rayon.bush_green * 1.35 + 0.8, x = ax + ((bx - ax) * d) / l, z = az + ((bz - az) * d) / l;
      for (const c of [-1, 1]) if (haies < 100 && poser("buisson", "bush_green", x - (c * e * (bz - az)) / l, z + (c * e * (bx - ax)) / l, 1.35, 0.55)) haies++;
    }
  }
}
console.log("haies", haies);
// 6. rue du Professeur Debré (photos 151527 et 151536) : muret de pierre côté amont, clôture en bois côté aval
const rue = [[353, 231.2], [375.9, 254.7], [393.8, 271.5], [408.8, 287.6]];
for (const [modele, cote, de, a] of [["wall_stone", 1, 368, 399], ["fence_wood", -1, 384, 399]]) {
  for (let i = 0; i + 1 < rue.length; i++) {
    const [ax, az] = rue[i], [bx, bz] = rue[i + 1], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
    const g2 = PROPS[modele](0).geometry; g2.computeBoundingBox(); const bb = g2.boundingBox, enX = bb.max.x - bb.min.x > bb.max.z - bb.min.z, pas = enX ? bb.max.x - bb.min.x : bb.max.z - bb.min.z;
    for (let d = pas / 2; d < l; d += pas) {
      const x = ax + ux * d + uz * 3.4 * cote, z = az + uz * d - ux * 3.4 * cote;
      if (x < de || x > a) continue;
      objets.push({ type: "cloture", modele, x: +x.toFixed(1), z: +z.toFixed(1), rot: +(enX ? Math.atan2(-uz, ux) : Math.atan2(ux, uz)).toFixed(3), echelle: 1 });
    }
  }
}
writeFileSync(new URL("objets.json", import.meta.url), "[\n" + objets.map((o) => JSON.stringify(o)).join(",\n") + "\n]\n");
console.log("rayons", rayon, "objets", objets.length);

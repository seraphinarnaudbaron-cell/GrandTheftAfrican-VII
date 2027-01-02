// Secteur F5 (compte sa) : écrit objets.json (véhicules garés près des maisons). Déterministe.
// Positions plausibles d'après les données réelles (routes, bâtiments), PAS un relevé.
// `node src/world/zones/vercors-secteurs/F5/generer.mjs`
import { readFile } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { loadVercorsData, createVercorsTerrain } from "../../../terrain/vercors.js";
import { creerControleTerrain } from "../loader/controle.js";
import { largeurChaussee } from "../../../terrain/vercors-profil.js";

const Z = { x0: 800, x1: 1200, z0: 400, z1: 800 };
const avant = globalThis.fetch;
globalThis.fetch = async (u) => new Response(await readFile(new URL(u)));
const t = createVercorsTerrain(await loadVercorsData(), {});
globalThis.fetch = avant;
const refuse = creerControleTerrain(t, { margeRoute: 0.6 });
let graine = 5005; const alea = () => (graine = (graine * 48271) % 2147483647) / 2147483647;
const dans = (x, z) => x > Z.x0 + 2 && x < Z.x1 - 2 && z > Z.z0 + 2 && z < Z.z1 - 2;
const rond = (v) => Math.round(v * 100) / 100;
// Largeur réellement dessinée (vercors-mesh.js), plus large que `largeur` des données sur certaines routes.
const dessinee = (r) => r.largeurJeu ?? largeurChaussee(r);
const surChaussee = (px, pz) => t.real.routes.some((r) => r.pts.some((b, i) => { if (!i) return false;
  const [ax, az] = r.pts[i - 1], dx = b[0] - ax, dz = b[1] - az, f = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - f * dx, pz - az - f * dz) < dessinee(r) / 2 + 0.3; }));
const libre = (x, z, rot, l, L) => [[0, 0], [l, L], [-l, L], [l, -L], [-l, -L], [l, 0], [-l, 0]].every(([a, b]) => {
  const px = x + a * Math.cos(rot) + b * Math.sin(rot), pz = z - a * Math.sin(rot) + b * Math.cos(rot);
  return !refuse({ x: px, z: pz }, "F5") && !surChaussee(px, pz);
});
const segments = [];
for (const r of t.real.routes) for (let i = 0; i + 1 < r.pts.length; i++) {
  const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
  if (dans(ax, az) && dans(bx, bz)) segments.push({ ax, az, bx, bz, w: dessinee(r) });
}
const objets = [];
const maisons = t.real.batiments.map((b) => [b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length]).filter(([x, z]) => dans(x, z));
function poser(type, modele, n, min, max, emprise, ecart, ok, echelle) {
  for (let essai = 0, fait = 0; fait < n && essai < 30000; essai++) {
    const s = segments[Math.floor(alea() * segments.length)], f = alea(), l = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1, cote = alea() < 0.5 ? -1 : 1;
    const d = (s.w / 2 + min + alea() * (max - min)) * cote;
    const x = s.ax + (s.bx - s.ax) * f - (s.bz - s.az) / l * d, z = s.az + (s.bz - s.az) * f + (s.bx - s.ax) / l * d;
    const rot = Math.atan2(s.bx - s.ax, s.bz - s.az) + (alea() < 0.5 ? Math.PI : 0);
    const pente = Math.hypot(t.getHeightAt(x + 2, z) - t.getHeightAt(x - 2, z), t.getHeightAt(x, z + 2) - t.getHeightAt(x, z - 2)) / 4;
    if (!dans(x, z) || !ok(x, z, pente) || !libre(x, z, rot, ...emprise) || objets.some((o) => Math.hypot(o.x - x, o.z - z) < ecart)) continue;
    objets.push({ type, modele: typeof modele === "function" ? modele(fait) : modele, x: rond(x), z: rond(z), rot: rond(rot), echelle: rond(echelle()) }); fait++;
  }
}
const parc = ["gare_suv", "gare_utilitaire", "gare_4x4", "gare_suv", "gare_utilitaire", "gare_break", "gare_pickup"];
poser("vehicule_gare", (i) => parc[i % parc.length], 18, 1.4, 4, [1.1, 2.7], 7, (x, z, p) => p < 0.15 && maisons.some(([mx, mz]) => Math.hypot(mx - x, mz - z) < 30), () => 1);
const empietent = objets.filter((o) => !libre(o.x, o.z, o.rot, 1.1, 2.7)).length;
writeFileSync(new URL("objets.json", import.meta.url), "[\n" + objets.map((o) => "  " + JSON.stringify(o)).join(",\n") + "\n]\n");
console.log("maisons", maisons.length, "segments", segments.length, "véhicules", objets.filter((o) => o.type === "vehicule_gare").length, "qui empiètent", empietent);

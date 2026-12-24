// Secteur A1 (compte ao) : écrit objets.json à partir des données réelles (relief, forêt, chemins). Déterministe.
// `node src/world/zones/vercors-secteurs/A1/generer.mjs`
// Ce n'est PAS un relevé : les positions des rochers, souches, etc. sont plausibles, pas observées. Aucun arbre vivant
// n'est posé ici (il viendra des calques LiDAR / BD TOPO, claude/vercors-details.md).
import { readFile } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadVercorsData, createVercorsTerrain } from "../../../terrain/vercors.js";
import { creerControleTerrain } from "../loader/controle.js";

export const ZONE = { x0: -1200, x1: -800, z0: -1200, z1: -800 };
/** Nombres visés : rester sous 25 000 triangles (budget « sauvage » de Boris). */
export const QUOTAS = { rock_limestone: 170, bush_green: 60, bush_olive: 50, stump: 80, arbre_mort: 50, tronc_couche: 45 };

export async function terrainVercors() {
  const avant = globalThis.fetch;
  globalThis.fetch = async (u) => new Response(await readFile(new URL(u)));
  try { return createVercorsTerrain(await loadVercorsData(), {}); } finally { globalThis.fetch = avant; }
}

export async function generer(terrain) {
  const t = terrain ?? await terrainVercors();
  const refuse = creerControleTerrain(t, { margeRoute: 1.5 });
  let graine = 271828;
  const alea = () => (graine = (graine * 48271) % 2147483647) / 2147483647;
  const rond = (v, k = 10) => Math.round(v * k) / k;
  const pente = (x, z) => {
    const gx = (t.getHeightAt(x + 3, z) - t.getHeightAt(x - 3, z)) / 6, gz = (t.getHeightAt(x, z + 3) - t.getHeightAt(x, z - 3)) / 6;
    return { gx, gz, p: Math.hypot(gx, gz) };
  };
  const foret = (x, z) => (t.real.occupation(x, z)?.forest ?? 0) >= 0.5;
  const objets = [];
  const poser = (type, modele, x, z, rot, echelle, ecart) => {
    x = rond(x); z = rond(z);
    if (x < ZONE.x0 + 1 || x > ZONE.x1 - 1 || z < ZONE.z0 + 1 || z > ZONE.z1 - 1) return false;
    const o = { type, modele, x, z, rot: rond(rot, 100), echelle: rond(echelle, 100) };
    if (refuse(o, "A1") || objets.some((p) => Math.abs(p.x - x) < ecart && Math.abs(p.z - z) < ecart)) return false;
    objets.push(o); return true;
  };
  const chemins = t.real.routes.filter((r) => r.pts.some(([x, z]) => x < ZONE.x1 && z < ZONE.z1 && x > ZONE.x0 && z > ZONE.z0));
  /** Point à côté d'un chemin du secteur, entre `min` et `max` m du bord : là où le joueur passe. */
  const bordure = (min, max) => {
    for (;;) {
      const r = chemins[Math.floor(alea() * chemins.length)], i = Math.floor(alea() * (r.pts.length - 1));
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], f = alea(), l = Math.hypot(bx - ax, bz - az) || 1;
      const x = ax + (bx - ax) * f, z = az + (bz - az) * f;
      if (x < ZONE.x0 || x > ZONE.x1 || z < ZONE.z0 || z > ZONE.z1) continue;
      const d = (Math.max(r.largeur || 0, 2) / 2 + min + alea() * (max - min)) * (alea() < 0.5 ? -1 : 1);
      return [x - (bz - az) / l * d, z + (bx - ax) / l * d];
    }
  };
  const partout = () => [ZONE.x0 + alea() * 400, ZONE.z0 + alea() * 400];
  // chaque famille : 60 % près des chemins, le reste partout ; `ok` garde le terrain qui convient
  const famille = (type, modele, ecart, ok, rot, echelle) => {
    let n = 0;
    for (let essai = 0; n < QUOTAS[modele] && essai < 40000; essai++) {
      const [x, z] = chemins.length && alea() < 0.6 ? bordure(1.5, 14) : partout(), s = pente(x, z);
      if (ok(x, z, s) && poser(type, modele, x, z, rot(s), echelle(), ecart)) n++;
    }
  };
  const hasard = () => alea() * Math.PI * 2;
  // éboulis : par paquets, sur les pentes fortes
  let rochers = 0;
  for (let essai = 0; rochers < QUOTAS.rock_limestone && essai < 4000; essai++) {
    const [x, z] = alea() < 0.6 ? bordure(3, 18) : partout();
    if (pente(x, z).p < 0.5) continue;
    for (let k = 2 + Math.floor(alea() * 4); k > 0 && rochers < QUOTAS.rock_limestone; k--)
      if (poser("rocher", "rock_limestone", x + (alea() - 0.5) * 9, z + (alea() - 0.5) * 9, hasard(), 0.4 + alea() * alea() * 1.6, 1.2)) rochers++;
  }
  famille("bois_mort", "tronc_couche", 4, (x, z) => foret(x, z), (s) => Math.atan2(-s.gx, -s.gz), () => 0.7 + alea() * 0.5);
  famille("bois_mort", "arbre_mort", 6, (x, z) => foret(x, z), hasard, () => 0.7 + alea() * 0.6);
  famille("souche", "stump", 3, (x, z, s) => foret(x, z) && s.p < 0.75, hasard, () => 0.8 + alea() * 0.9);
  famille("vegetation", "bush_green", 2, (x, z) => foret(x, z), hasard, () => 0.8 + alea() * 0.9);
  famille("vegetation", "bush_olive", 2, () => true, hasard, () => 0.7 + alea() * 0.8);
  return objets;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const o = await generer();
  writeFileSync(new URL("objets.json", import.meta.url), "[\n" + o.map((x) => JSON.stringify(x)).join(",\n") + "\n]\n");
  console.log(o.length, o.reduce((c, x) => ({ ...c, [x.modele]: (c[x.modele] || 0) + 1 }), {}));
}

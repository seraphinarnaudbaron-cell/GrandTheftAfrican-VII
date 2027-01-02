// Secteur F3 (compte romy) : écrit objets.json à partir des données réelles (bâtiments, routes, cours d'eau). Déterministe.
// `node src/world/zones/vercors-secteurs/F3/generer.mjs`
// Ce n'est PAS un relevé : clôtures, murets, haies et rochers sont plausibles, pas observés. Aucun arbre n'est posé ici
// (ils viennent des calques, claude/vercors-details.md).
import { readFile } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadVercorsData, createVercorsTerrain } from "../../../terrain/vercors.js";
import { creerControleTerrain } from "../loader/controle.js";

export const ZONE = { x0: 800, x1: 1200, z0: -400, z1: 0 };

export async function terrainVercors() {
  const avant = globalThis.fetch;
  globalThis.fetch = async (u) => new Response(await readFile(new URL(u)));
  try { return createVercorsTerrain(await loadVercorsData(), {}); } finally { globalThis.fetch = avant; }
}

export async function generer(terrain) {
  const t = terrain ?? await terrainVercors();
  const refuse = creerControleTerrain(t, { margeRoute: 1 });
  let graine = 314159;
  const alea = () => (graine = (graine * 48271) % 2147483647) / 2147483647;
  const rond = (v, k = 10) => Math.round(v * k) / k;
  const dans = (x, z) => x > ZONE.x0 + 1.5 && x < ZONE.x1 - 1.5 && z > ZONE.z0 + 1.5 && z < ZONE.z1 - 1.5;
  const objets = [];
  const libre = (x, z) => dans(x, z) && !refuse({ x, z }, "F3");
  /** Pose un objet ; `demi` = demi-longueur le long de `rot`, dont les deux bouts doivent aussi être libres. */
  const poser = (type, modele, x, z, rot, echelle, ecart, demi = 0) => {
    const ux = Math.cos(rot) * demi, uz = -Math.sin(rot) * demi;
    if (!libre(x, z) || (demi && (!libre(x + ux, z + uz) || !libre(x - ux, z - uz)))) return false;
    if (objets.some((p) => Math.hypot(p.x - x, p.z - z) < ecart)) return false;
    objets.push({ type, modele, x: rond(x), z: rond(z), rot: rond(rot, 100), echelle: rond(echelle, 100) }); return true;
  };
  // Jardins : autour de chaque bâtiment du secteur, un rectangle aligné sur son plus long mur ; un côté reste ouvert (accès).
  const centre = (pts) => pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
  const maisons = t.real.batiments.filter((b) => { const [x, z] = centre(b.pts); return x >= ZONE.x0 && x < ZONE.x1 && z >= ZONE.z0 && z < ZONE.z1; });
  maisons.forEach((b) => {
    const [cx, cz] = centre(b.pts);
    let ax = 1, az = 0, max = 0;
    b.pts.forEach((p, i) => { const q = b.pts[(i + 1) % b.pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > max) { max = l; ax = (q[0] - p[0]) / l; az = (q[1] - p[1]) / l; } });
    const u = b.pts.map(([x, z]) => (x - cx) * ax + (z - cz) * az), v = b.pts.map(([x, z]) => -(x - cx) * az + (z - cz) * ax);
    const hu = Math.max(...u.map(Math.abs)) + 5, hv = Math.max(...v.map(Math.abs)) + 5;
    const coin = (su, sv) => [cx + su * hu * ax - sv * hv * az, cz + su * hu * az + sv * hv * ax];
    const cotes = [[coin(-1, -1), coin(1, -1)], [coin(1, -1), coin(1, 1)], [coin(1, 1), coin(-1, 1)], [coin(-1, 1), coin(-1, -1)]];
    const ouvert = Math.floor(alea() * 4), style = alea();
    cotes.forEach(([p, q], k) => {
      if (k === ouvert) return;
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]), rot = Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
      const haie = k === (ouvert + 2) % 4;                                        // le fond du jardin : une haie
      const pas = haie ? 2.8 : style < 0.9 ? 2.85 : 2.4, modele = style < 0.9 ? "fence_wood" : "wall_stone";
      const haieModele = alea() < 0.5 ? "bush_green" : "bush_olive";
      for (let d = pas / 2; d <= l - pas / 2; d += pas) {
        const x = p[0] + (q[0] - p[0]) * d / l, z = p[1] + (q[1] - p[1]) * d / l;
        if (haie) poser("haie", haieModele, x, z, rot, 1.6 + alea() * 0.3, 2.2);
        else poser(modele === "wall_stone" ? "muret" : "cloture", modele, x, z, rot, 1, 2, pas / 2);
      }
    });
  });
  // Berges : buissons et pierres le long des cours d'eau du secteur, à 3 à 6 m de l'axe.
  for (const h of t.real.hydro) for (let i = 0; i + 1 < h.pts.length; i++) {
    const [ax, az] = h.pts[i], [bx, bz] = h.pts[i + 1], l = Math.hypot(bx - ax, bz - az);
    for (let d = 0; d < l; d += 14) {
      const cote = alea() < 0.5 ? -1 : 1, e = 3 + alea() * 3, x = ax + (bx - ax) * d / l - (bz - az) / l * e * cote, z = az + (bz - az) * d / l + (bx - ax) / l * e * cote;
      if (alea() < 0.2) poser("rocher", "rock_limestone", x, z, alea() * 6.28, 0.25 + alea() * 0.3, 2);
      else poser("berge", alea() < 0.5 ? "bush_green" : "bush_olive", x, z, alea() * 6.28, 0.9 + alea(), 1.5);
    }
  }
  return { objets, maisons: maisons.length, refus: refuse.stats.refus };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { objets, maisons, refus } = await generer();
  writeFileSync(fileURLToPath(new URL("./objets.json", import.meta.url)), "[\n" + objets.map((o) => JSON.stringify(o)).join(",\n") + "\n]\n");
  const c = {}; for (const o of objets) c[o.modele] = (c[o.modele] || 0) + 1;
  console.log("F3 :", objets.length, "objets,", maisons, "bâtiments,", JSON.stringify(c), "points refusés", JSON.stringify(refus));
}

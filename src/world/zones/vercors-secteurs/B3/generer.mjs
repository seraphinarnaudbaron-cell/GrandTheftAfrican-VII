// Décor du secteur B3 (compte vi) : écrit objets.json à partir des données réelles (routes, bâtiments, eau). Déterministe.
// `node src/world/zones/vercors-secteurs/B3/generer.mjs`
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const lire = (n) => JSON.parse(readFileSync(new URL(`../../../terrain/data/villard-5m.${n}.json`, import.meta.url)));
export const ZONE = { x0: -800, x1: -400, z0: -400, z1: 0 };

const distSeg = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};
const dedans = (x, z, p) => {
  let d = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d;
  return d;
};
const distPoly = (x, z, p) => (dedans(x, z, p) ? 0 : Math.min(...p.map((a, i) => distSeg(x, z, a, p[(i + 1) % p.length]))));
const distLigne = (x, z, p) => Math.min(Infinity, ...p.slice(1).map((b, i) => distSeg(x, z, p[i], b)));

export function donnees() {
  const proche = (e) => e.pts.some(([x, z]) => x > ZONE.x0 - 100 && x < ZONE.x1 + 100 && z > ZONE.z0 - 100 && z < ZONE.z1 + 100);
  return { routes: lire("routes").filter(proche), bati: lire("bati").filter(proche), eau: lire("hydro").filter(proche) };
}
const demiLargeur = (r) => (r.largeur > 0 ? r.largeur : 3) / 2;

/** Distances du point au bord de la route, au mur et à l'eau les plus proches. */
export function ecarts(x, z, d) {
  return {
    route: Math.min(Infinity, ...d.routes.map((r) => distLigne(x, z, r.pts) - demiLargeur(r))),
    bati: Math.min(Infinity, ...d.bati.map((b) => distPoly(x, z, b.pts))),
    eau: Math.min(Infinity, ...d.eau.map((e) => distLigne(x, z, e.pts))),
  };
}

export function generer() {
  const d = donnees(), objets = [];
  let graine = 1234567;
  const alea = () => (graine = (graine * 48271) % 2147483647) / 2147483647;
  const arrondi = (v) => Math.round(v * 10) / 10;
  // marge = dégagement minimal autour de l'objet (route, mur), en mètres
  const poser = (type, modele, x, z, marge, ecartMin, rot, echelle) => {
    x = arrondi(x); z = arrondi(z);
    if (x < ZONE.x0 + 3 || x > ZONE.x1 - 3 || z < ZONE.z0 + 3 || z > ZONE.z1 - 3) return false;
    const e = ecarts(x, z, d);
    if (e.route < marge || e.bati < marge || e.eau < 4) return false;
    if (objets.some((o) => Math.hypot(o.x - x, o.z - z) < ecartMin)) return false;
    objets.push({ type, modele, x, z, rot: arrondi(rot), echelle: arrondi(echelle) });
    return true;
  };
  // points réguliers le long des rues, des deux côtés
  const lelong = (pas, deport, fn) => {
    for (const r of d.routes.filter((r) => r.nature !== "Sentier")) {
      let reste = pas / 2;
      for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], l = Math.hypot(bx - ax, bz - az);
        if (!l) continue;
        for (; reste < l; reste += pas) {
          const x = ax + (bx - ax) * reste / l, z = az + (bz - az) * reste / l, nx = -(bz - az) / l, nz = (bx - ax) / l;
          for (const c of [1, -1]) fn(x + c * nx * (demiLargeur(r) + deport), z + c * nz * (demiLargeur(r) + deport), Math.atan2(-c * nx, -c * nz), r);
        }
        reste -= l;
      }
    }
  };
  // abribus d'abord (3 au plus, espacés), tournés vers la chaussée
  let abris = 0;
  lelong(70, 2.2, (x, z, rot) => { if (abris < 3 && poser("mobilier", "bus_shelter", x, z, 1.6, 90, rot, 1)) abris++; });
  lelong(16, 3.2, (x, z) => { if (alea() < 0.55) poser("arbre", alea() < 0.7 ? "tree_broadleaf" : "tree_conifer", x, z, 2.5, 8, alea() * 6.28, 0.8 + alea() * 0.3); });
  // massifs au pied des habitations
  for (const b of d.bati) {
    const cx = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, cz = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
    for (const [px, pz] of b.pts) {
      if (alea() > 0.35) continue;
      const l = Math.hypot(px - cx, pz - cz) || 1;
      poser("vegetation", alea() < 0.5 ? "bush_green" : "bush", px + (px - cx) / l * 1.8, pz + (pz - cz) / l * 1.8, 1.2, 3, alea() * 6.28, 0.7 + alea() * 0.4);
    }
  }
  return objets;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const o = generer();
  writeFileSync(new URL("objets.json", import.meta.url), "[\n" + o.map((x) => JSON.stringify(x)).join(",\n") + "\n]\n");
  console.log(o.length, o.reduce((c, x) => ({ ...c, [x.modele]: (c[x.modele] || 0) + 1 }), {}));
}

// Relevé de D2 sur les captures de rue du propriétaire (images/travail_indien/, référence visuelle seulement).
// Chaque point est lu à la main : pixel (u, v) du pied de l'objet, puis projeté au sol. Écrit reels.json.
// `node src/world/zones/vercors-secteurs/D2/releve.mjs`
// Hypothèses (non mesurées) : caméra à 2,5 m du sol plat, champ vertical 60° (affiché dans l'adresse), image utile de y=135 à y=928.
// Précision attendue : quelques mètres, moins bonne au loin.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const F = 687, CX = 958, CY = 532, HAUT = 2.5;
const P1 = [193.9, -413.1], P2 = [226.3, -464.1];   // positions des adresses, converties en Lambert 93
export const PHOTOS = {
  "152208": { p: P1, cap: 28.28, t: 90.31 }, "152214": { p: P1, cap: 328.26, t: 90.03 }, "152225": { p: P1, cap: 200.27, t: 88.81 },
  "152255": { p: P2, cap: 104.55, t: 85.86 }, "152306": { p: P2, cap: 230.36, t: 89.49 }, "152312": { p: P2, cap: 308.19, t: 83.64 },
};
export function auSol(photo, u, v) {
  const { p, cap, t } = PHOTOS[photo];
  const horizon = CY - F * Math.tan(((90 - t) * Math.PI) / 180);
  const z = (F * HAUT) / (v - horizon), x = (z * (u - CX)) / F, c = (cap * Math.PI) / 180;
  return [Math.round((p[0] + z * Math.sin(c) + x * Math.cos(c)) * 10) / 10, Math.round((p[1] - z * Math.cos(c) + x * Math.sin(c)) * 10) / 10];
}

// [type, photo, u, v] ; les doublons d'un même objet (autre photo) sont moyennés.
const POINTS = [
  ["lampadaire", "152214", 1420, 625], ["lampadaire", "152208", 506, 625],
  ["lampadaire", "152306", 1178, 600],
  ["lampadaire_2", "152225", 1480, 632],
  ["banc", "152214", 1280, 630], ["banc", "152208", 333, 655],
  ["pompe", "152214", 1158, 622], ["pompe", "152208", 135, 665],
  ["conteneur", "152214", 285, 768], ["dechets_verts", "152214", 690, 765],
  ["pilier_g", "152214", 760, 650], ["pilier_d", "152214", 1062, 630], ["porte", "152214", 482, 675],
  ["auto_1", "152225", 215, 900], ["auto_2", "152225", 600, 735],
  ["auto_rouge", "152306", 458, 590],
  ["panneau_interdit", "152306", 115, 632],
  ["poteau_direction", "152312", 933, 590], ["boites_lettres", "152312", 1185, 548], ["borne_incendie", "152312", 1868, 760],
  ["fleche_livraisons", "152255", 158, 585], ["poteau_portail", "152255", 272, 610],
  ["portail_g", "152255", 485, 548], ["portail_d", "152255", 870, 566], ["cloture_fin", "152255", 1600, 600],
];
// Murs : suites de points au pied du mur, d'une même photo.
const MURS = [
  { nom: "cimetiere_sud", photo: "152214", pts: [[120, 775], [700, 652]] },
  { nom: "cimetiere_est", photo: "152214", pts: [[1062, 630], [1420, 612], [1800, 592]] },
  { nom: "cimetiere_nord", photo: "152306", pts: [[1900, 700], [1650, 672], [1190, 603]] },
  { nom: "cimetiere_ouest", photo: "152312", pts: [[0, 592], [390, 580], [640, 512]] },
];

// Zones couvertes par les photos : le mobilier inventé et la signalisation déduite n'y sont pas posés.
export const VU = [{ x: 193.9, z: -413.1, r: 32 }, { x: 214, z: -448, r: 34 }];

export function relever() {
  const par = new Map();
  for (const [type, photo, u, v] of POINTS) { const e = par.get(type) ?? { type, vues: [] }; e.vues.push({ photo, xz: auSol(photo, u, v) }); par.set(type, e); }
  // Deux lampadaires distincts portent le même nom : le second point éloigné devient un objet séparé.
  const objets = [];
  for (const { type, vues } of par.values()) {
    const groupes = [];
    for (const v of vues) { const g = groupes.find((g) => Math.hypot(g[0].xz[0] - v.xz[0], g[0].xz[1] - v.xz[1]) < 6); if (g) g.push(v); else groupes.push([v]); }
    for (const g of groupes) objets.push({ type, x: Math.round((g.reduce((s, v) => s + v.xz[0], 0) / g.length) * 10) / 10, z: Math.round((g.reduce((s, v) => s + v.xz[1], 0) / g.length) * 10) / 10, photos: g.map((v) => v.photo) });
  }
  const murs = MURS.map((m) => ({ nom: m.nom, photo: m.photo, pts: m.pts.map(([u, v]) => auSol(m.photo, u, v)) }));
  return { objets, murs };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = relever();
  writeFileSync(new URL("reels.json", import.meta.url), JSON.stringify(r, null, 1) + "\n");
  for (const o of r.objets) console.log(o.type.padEnd(18), o.x, o.z, o.photos.join("+"));
  for (const m of r.murs) console.log(m.nom, JSON.stringify(m.pts));
}

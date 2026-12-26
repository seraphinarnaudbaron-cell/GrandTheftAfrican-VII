// Affiches sur les murs côté rue du centre de Villard (aristide). Textes INVENTÉS (aucune marque, aucun événement réel) : à remplacer par des affiches relevées sur photos.
// Un seul maillage et une seule texture (atlas 4 × 1 dessiné sur canvas) : 1 appel de dessin. Ne fait rien sans carte réelle (game.terrain.real).
import * as THREE from "../../../../render/three.js";
import { shopfronts } from "../../../../art/buildings/vercors-shops.js";

export const AFFICHES = [
  { fond: "#1d4e89", titre: "MARCHÉ DE NOËL", sous: "Place du village" },
  { fond: "#8c2f1b", titre: "BAL DES PISTES", sous: "Samedi soir" },
  { fond: "#2f6b3a", titre: "FÊTE DU LAIT", sous: "Producteurs du plateau" },
  { fond: "#4b2e5e", titre: "CINÉ EN PLEIN AIR", sous: "Entrée libre" },
];
export const LARGEUR = 0.8, HAUTEUR = 1.1, RAYON = 220, MAX = 24, ECART = 18;

const sd = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz, u = L ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L)) : 0; return Math.hypot(px - a[0] - u * dx, pz - a[1] - u * dz); };
export const dedans = (px, pz, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > pz) !== (P[j][1] > pz) && px < ((P[j][0] - P[i][0]) * (pz - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

/** Emplacements (purs, sans DOM) : un par bâtiment sans vitrine, sur un mur ≥ 4 m dont la rue est à moins de 8 m et que rien ne masque à 1,5 m ; les plus proches de la mairie d'abord. */
export function emplacements(batiments, routes) {
  const boutiques = new Set(shopfronts(batiments, { groundAt: () => 0, routes }).map((s) => s.b));
  const centre = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  const proches = batiments.map((b) => ({ b, c: centre(b.pts) })).filter((e) => Math.hypot(...e.c) < RAYON + 30);
  const out = [];
  for (const { b, c } of [...proches].sort((u, v) => Math.hypot(...u.c) - Math.hypot(...v.c))) {
    if (out.length >= MAX) break;
    if (boutiques.has(b) || b.h < 3 || Math.hypot(...c) > RAYON) continue;
    let best = null;
    b.pts.forEach((a, i) => {
      const q = b.pts[(i + 1) % b.pts.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 4) return;
      const mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2; let nx = -(q[1] - a[1]) / L, nz = (q[0] - a[0]) / L;
      if (dedans(mx + nx * 0.3, mz + nz * 0.3, b.pts)) { nx = -nx; nz = -nz; }
      const fx = mx + nx * 1.5, fz = mz + nz * 1.5;
      if (proches.some((e) => e.b !== b && dedans(fx, fz, e.b.pts))) return;
      let d = Infinity; for (const r of routes) for (let k = 1; k < r.pts.length; k++) d = Math.min(d, sd(mx + nx * 2, mz + nz * 2, r.pts[k - 1], r.pts[k]));
      if (d < 8 && (!best || d < best.d)) best = { x: mx + nx * 0.04, z: mz + nz * 0.04, nx, nz, d };
    });
    if (best && !out.some((o) => Math.hypot(o.x - best.x, o.z - best.z) < ECART)) out.push({ x: +best.x.toFixed(2), z: +best.z.toFixed(2), nx: +best.nx.toFixed(3), nz: +best.nz.toFixed(3), affiche: out.length % AFFICHES.length });
  }
  return out;
}

function atlas() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 352; const g = c.getContext("2d");
  AFFICHES.forEach((a, i) => {
    const x = i * 256; g.fillStyle = "#efe9dc"; g.fillRect(x, 0, 256, 352); g.fillStyle = a.fond; g.fillRect(x + 12, 12, 232, 328);
    g.fillStyle = "#ffffff"; g.textAlign = "center";
    a.titre.split(" ").forEach((mot, k) => { g.font = "bold 38px sans-serif"; g.fillText(mot, x + 128, 90 + k * 48, 212); });
    g.font = "24px sans-serif"; g.fillText(a.sous, x + 128, 310, 212);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

let mesh = null;
export function init(game) {
  const reel = game.terrain?.real; if (!reel?.batiments || mesh) return { nombre: 0 };
  const liste = emplacements(reel.batiments, reel.routes || []);
  const pos = [], uv = [], idx = [];
  liste.forEach((e, i) => {
    const tx = e.nz, tz = -e.nx, y = game.terrain.getHeightAt(e.x + e.nx * 0.3, e.z + e.nz * 0.3) + 1.0, w = LARGEUR / 2;
    pos.push(e.x - tx * w, y, e.z - tz * w, e.x + tx * w, y, e.z + tz * w, e.x + tx * w, y + HAUTEUR, e.z + tz * w, e.x - tx * w, y + HAUTEUR, e.z - tz * w);
    const u0 = e.affiche / 4, u1 = u0 + 0.25; uv.push(u0, 0, u1, 0, u1, 1, u0, 1);
    idx.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3);
  });
  if (!liste.length) return { nombre: 0 };
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: atlas() })); mesh.name = "affiches-centre"; game.render.addToScene(mesh);
  return { nombre: liste.length, liste };
}
export function dispose() { if (!mesh) return; mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.map.dispose(); mesh.material.dispose(); mesh = null; }

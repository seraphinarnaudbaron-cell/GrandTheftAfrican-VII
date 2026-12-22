// Maillage des routes et des bâtiments RÉELS du Vercors (BD TOPO, IGN ; Issue #334), pour le terrain de vercors.js.
// Routes : rubans posés sur le relief (chaque sommet suit la hauteur du sol ; un pont suit la droite entre ses deux extrémités).
// Bâtiments : volumes simples extrudés depuis l'emprise réelle et la hauteur BD TOPO, toit plat, couleur d'après l'usage et le matériau :
// c'est un REMPLAÇANT visible, en attendant que les modules de bâtiments (Fidel, Walter, Aristide) rendent ces emprises (voir `terrain.real.batiments`).

import * as THREE from "../../render/three.js";
import { largeurChaussee } from "./vercors-profil.js";

const C = (hex) => new THREE.Color(hex);
/** Largeur par défaut (m) et couleur par nature de tronçon BD TOPO (la largeur de chaussée de la BD l'emporte quand elle existe). */
export const ROUTE_STYLE = {
  "Route à 1 chaussée": { w: 6, c: C(0x3b3e43) }, "Route à 2 chaussées": { w: 12, c: C(0x3b3e43) }, "Type autoroutier": { w: 14, c: C(0x3b3e43) }, "Rond-point": { w: 6, c: C(0x3b3e43) },
  "Route empierrée": { w: 4, c: C(0x8a8576) }, Chemin: { w: 3, c: C(0x7d6f58) }, Sentier: { w: 1.2, c: C(0x8f8062) }, Escalier: { w: 1.5, c: C(0x8f8f88) },
};
const DEFAUT = { w: 5, c: C(0x3b3e43) };

/** Jonctions : extrémités (à 1 m près) partagées par au moins deux tronçons de `terrain.real.routes`, comptées une fois par terrain (les lots de routes sont construits séparément). */
const JONCTIONS = new WeakMap();
const cleJ = (x, z) => `${Math.round(x)}:${Math.round(z)}`;
function jonctions(t) {
  const liste = t.real?.routes; if (!liste) return new Map();
  let m = JONCTIONS.get(liste); if (m) return m;
  m = new Map();
  for (const r of liste) { if (r.pont) continue; for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) { const k = cleJ(p[0], p[1]); m.set(k, (m.get(k) ?? 0) + 1); } }
  JONCTIONS.set(liste, m); return m;
}

/** Rubans de routes : un seul maillage (couleurs de sommets) pour la liste `routes`. Un disque de la largeur du tronçon bouche les fentes et arrondit les angles à chaque jonction (#515). */
export function buildRealRoads(t, routes, material) {
  const pos = [], nor = [], col = [], idx = [], jn = jonctions(t);
  const disque = (x, z, hw, lift, c) => { // éventail de triangles tournés vers le haut, posé sur le relief
    const n = hw >= 1.5 ? 10 : 6, k0 = pos.length / 3, y0 = t.getHeightAt(x, z) + lift, n0 = t.getNormalAt(x, z);
    pos.push(x, y0, z); nor.push(n0.x, n0.y, n0.z); col.push(c.r, c.g, c.b);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, vx = x + Math.cos(a) * hw, vz = z + Math.sin(a) * hw, nm = t.getNormalAt(vx, vz);
      pos.push(vx, t.getHeightAt(vx, vz) + lift, vz); nor.push(nm.x, nm.y, nm.z); col.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < n; i++) idx.push(k0, k0 + 1 + ((i + 1) % n), k0 + 1 + i); // sens inverse de la rotation (x, z) : face visible vers +y
  };
  for (const r of routes) {
    const st = ROUTE_STYLE[r.nature] ?? DEFAUT, hw = (r.largeurJeu ?? largeurChaussee(r)) / 2, lift = r.nature === "Sentier" ? 0.07 : 0.05;
    // points rééchantillonnés tous les 5 m au plus
    const P = [];
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], k = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 5));
      for (let u = 0; u < k; u++) P.push([ax + ((bx - ax) * u) / k, az + ((bz - az) * u) / k]);
    }
    P.push(r.pts[r.pts.length - 1]);
    if (P.length < 2) continue;
    const yA = t.getHeightAt(P[0][0], P[0][1]), yB = t.getHeightAt(P[P.length - 1][0], P[P.length - 1][1]);
    const base = pos.length / 3;
    P.forEach(([x, z], i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, px = -(b[1] - a[1]) / l, pz = (b[0] - a[0]) / l;
      for (const s of [-1, 1]) {
        const vx = x + px * hw * s, vz = z + pz * hw * s, nm = t.getNormalAt(vx, vz);
        pos.push(vx, r.pont ? yA + (yB - yA) * (i / (P.length - 1)) + lift : t.getHeightAt(vx, vz) + lift, vz);
        nor.push(nm.x, nm.y, nm.z); col.push(st.c.r, st.c.g, st.c.b);
      }
    });
    for (let i = 0; i + 1 < P.length; i++) { const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
    if (!r.pont) for (const e of [P[0], P[P.length - 1]]) if ((jn.get(cleJ(e[0], e[1])) ?? 0) >= 2) disque(e[0], e[1], hw, lift, st.c);
  }
  return finish(pos, nor, col, idx, material, "terrain-vercors-routes");
}

const hash = (a, b) => { let h = Math.imul(Math.round(a * 10) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.round(b * 10) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const MUR = { "Résidentiel": 0xe6dccb, "Indifférencié": 0xdcd3c3, Annexe: 0xc9bfae, "Commercial et services": 0xcfd3d6, Agricole: 0xb89b72, Industriel: 0xa9adb0, Religieux: 0xe8e1d0 };
const roofColor = (toit) => /tuile/i.test(toit ?? "") ? 0x9a4e3a : /ardoise|zinc|métal|tôle|bac/i.test(toit ?? "") ? 0x6b7078 : /verre/i.test(toit ?? "") ? 0x7f9aa8 : 0x7a6a5f;

/** Bâtiments extrudés (toit plat) : un seul maillage pour la liste `bati`. Pied à la plus basse altitude de l'emprise, toit à la plus haute + hauteur. */
export function buildRealBuildings(t, bati, material) {
  const pos = [], nor = [], col = [], idx = [];
  const tri = (a, b, c, want) => { // oriente le triangle (indices) pour que sa face visible regarde du côté de `want` (vecteur)
    const ax = pos[b * 3] - pos[a * 3], ay = pos[b * 3 + 1] - pos[a * 3 + 1], az = pos[b * 3 + 2] - pos[a * 3 + 2];
    const bx = pos[c * 3] - pos[a * 3], by = pos[c * 3 + 1] - pos[a * 3 + 1], bz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    if (nx * want[0] + ny * want[1] + nz * want[2] >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  for (const b of bati) {
    const pts = b.pts, n = pts.length;
    let yMin = Infinity, yMax = -Infinity, area = 0;
    for (let i = 0; i < n; i++) {
      const [x, z] = pts[i], [x2, z2] = pts[(i + 1) % n], y = t.getHeightAt(x, z);
      yMin = Math.min(yMin, y); yMax = Math.max(yMax, y); area += x * z2 - x2 * z;
    }
    const top = yMax + (b.h > 0 ? Math.min(b.h, 60) : 6), bottom = yMin - 0.6, v = 0.94 + 0.12 * hash(pts[0][0], pts[0][1]);
    const wc = C(MUR[b.usage] ?? 0xdcd3c3), rc = C(roofColor(b.toit)), sgn = area >= 0 ? 1 : -1;
    for (let i = 0; i < n; i++) { // murs
      const [x, z] = pts[i], [x2, z2] = pts[(i + 1) % n], dx = x2 - x, dz = z2 - z, l = Math.hypot(dx, dz) || 1, ox = (sgn * dz) / l, oz = (-sgn * dx) / l, k = pos.length / 3;
      pos.push(x, bottom, z, x2, bottom, z2, x2, top, z2, x, top, z);
      for (let q = 0; q < 4; q++) { nor.push(ox, 0, oz); col.push(wc.r * v, wc.g * v, wc.b * v); }
      tri(k, k + 1, k + 2, [ox, 0, oz]); tri(k, k + 2, k + 3, [ox, 0, oz]);
    }
    const tr = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []), k0 = pos.length / 3; // toit
    for (const [x, z] of pts) { pos.push(x, top, z); nor.push(0, 1, 0); col.push(rc.r * v, rc.g * v, rc.b * v); }
    for (const f of tr) tri(k0 + f[0], k0 + f[1], k0 + f[2], [0, 1, 0]);
  }
  return finish(pos, nor, col, idx, material, "terrain-vercors-bati");
}

function finish(pos, nor, col, idx, material, name) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, material); m.name = name;
  return m;
}

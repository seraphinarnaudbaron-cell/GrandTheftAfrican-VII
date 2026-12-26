// Maillage des ponts et de l'eau de la carte Vercors (Soren). Un appel de dessin par matériau de pont (modèles de Wi, modeles.js), plus la dalle des ponts courbes et l'eau.
//  - ponts : dalle sous la chaussée, deux garde-corps, pile sous les longs tabliers (un seul maillage, `terrain-vercors-ponts`) ;
//  - cours d'eau : ruban d'eau pour les tracés PERMANENTS, ruban de berge (terre humide) pour tous (`terrain-vercors-rives`, `terrain-vercors-cours`) ;
//  - plans d'eau : surfaces plates (`terrain-vercors-plans`).
// Données : BD TOPO (IGN), « Source : IGN ». Les ruisseaux intermittents n'ont pas d'eau (la BD TOPO les dit à sec une partie de l'année) : seulement leur lit.

import * as THREE from "../../../render/three.js";
import { GROUND } from "../../../style/palettes.js";
import { createPonds } from "./plans.js";
import { buildModeles } from "./modeles.js";

const C = (hex) => new THREE.Color(hex);
const CONCRETE = C(0xb8b4aa), RAIL = C(0x9a968c), BANK = C(0x7a6d58), WET = C(0x5f564a);

function finish(pos, nor, col, idx, material, name) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  if (col) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, material); m.name = name;
  return m;
}

/**
 * Prisme incliné le long de (ax, az) -> (bx, bz) : dessus à la hauteur `y0` (début) et `y1` (fin), épaisseur `thick` vers le bas, largeur `w` centrée à `off` m
 * du tracé (côté gauche positif). Chaque face a sa normale calculée et tournée vers l'extérieur (ombrage plat, aucun sens à deviner).
 */
function prism(a, ax, az, y0, bx, bz, y1, w, thick, off, color) {
  const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
  const V = (e, side, top) => { // e = 0 début, 1 fin ; side = -1 | +1 ; top = dessus ou dessous
    const x = e ? bx : ax, z = e ? bz : az, y = e ? y1 : y0, o = off + side * w / 2;
    return [x + nx * o, y - (top ? 0 : thick), z + nz * o];
  };
  const c = [[0, -1, 1], [0, 1, 1], [1, 1, 1], [1, -1, 1], [0, -1, 0], [0, 1, 0], [1, 1, 0], [1, -1, 0]].map(([e, sd, tp]) => V(e, sd, tp));
  const ctr = [0, 1, 2].map((k) => c.reduce((m, q) => m + q[k], 0) / 8);
  for (const f of [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [3, 2, 6, 7], [0, 3, 7, 4], [1, 5, 6, 2]]) {
    const [p0, p1, p2] = [c[f[0]], c[f[1]], c[f[2]]];
    let n = [(p1[1] - p0[1]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[1] - p0[1]), (p1[2] - p0[2]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[2] - p0[2]), (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0])];
    const m = Math.hypot(...n) || 1; n = n.map((q) => q / m);
    const fc = [0, 1, 2].map((k) => (c[f[0]][k] + c[f[2]][k]) / 2), out = n[0] * (fc[0] - ctr[0]) + n[1] * (fc[1] - ctr[1]) + n[2] * (fc[2] - ctr[2]) >= 0;
    const k = a.pos.length / 3;
    for (const i of f) { a.pos.push(...c[i]); a.nor.push(...(out ? n : n.map((q) => -q))); a.col.push(color.r, color.g, color.b); }
    a.idx.push(...(out ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
  }
}

/** Ponts : dalle, garde-corps et pile, d'après `bridges` (voir ponts.js). Dalle et garde-corps suivent la pente du tablier. */
export function buildBridges(bridges, material) {
  const a = { pos: [], nor: [], col: [], idx: [] };
  for (const br of bridges) {
    if (!br.carrossable && br.width < 2) continue; // un sentier sur un caniveau : pas de dalle
    for (let s = 0; s + 1 < br.pts.length; s++) {
      const [ax, az] = br.pts[s], [bx, bz] = br.pts[s + 1];
      if (Math.hypot(bx - ax, bz - az) < 0.3) continue;
      const y0 = br.deckA + (br.deckB - br.deckA) * (br.cum[s] / br.length), y1 = br.deckA + (br.deckB - br.deckA) * (br.cum[s + 1] / br.length);
      // dalle : son dessus est 12 cm SOUS le tablier (le ruban de route d'Elsa suit l'indice du point et non l'abscisse : il s'écarte de la droite du tablier de quelques cm)
      prism(a, ax, az, y0 - 0.12, bx, bz, y1 - 0.12, br.width + 0.8, 0.5, 0, CONCRETE);
      for (const side of [-1, 1]) prism(a, ax, az, y0 + 0.85, bx, bz, y1 + 0.85, 0.3, 0.9, side * (br.width / 2 + 0.2), RAIL);
    }
    if (br.groundLow < br.deckY - 2.5) { // long vide sous le tablier : une pile au milieu
      let k = 0; while (k + 1 < br.pts.length - 1 && br.cum[k + 1] < br.length / 2) k++;
      const f = (br.length / 2 - br.cum[k]) / (br.cum[k + 1] - br.cum[k]), x = br.pts[k][0] + (br.pts[k + 1][0] - br.pts[k][0]) * f, z = br.pts[k][1] + (br.pts[k + 1][1] - br.pts[k][1]) * f;
      const dx = br.pts[k + 1][0] - br.pts[k][0], dz = br.pts[k + 1][1] - br.pts[k][1], l = Math.hypot(dx, dz) || 1;
      prism(a, x - (dx / l) * 0.45, z - (dz / l) * 0.45, br.deckY - 0.62, x + (dx / l) * 0.45, z + (dz / l) * 0.45, br.deckY - 0.62, br.width * 0.8, br.deckY - 0.62 - br.groundLow, 0, CONCRETE);
    }
  }
  return a.pos.length ? finish(a.pos, a.nor, a.col, a.idx, material, "terrain-vercors-ponts") : null;
}

/** Points d'un tracé rééchantillonnés tous les `step` m. */
function resample(pts, step) {
  const P = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], k = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let u = 0; u < k; u++) P.push([ax + ((bx - ax) * u) / k, az + ((bz - az) * u) / k]);
  }
  P.push(pts[pts.length - 1]);
  return P;
}

/** Ruban le long d'un tracé : `yAt(i, x, z, side)` donne la hauteur de chaque sommet ; renvoie rien, remplit `a`. */
function ribbon(a, P, hw, yAt, color) {
  const base = a.pos.length / 3;
  P.forEach(([x, z], i) => {
    const p = P[Math.max(0, i - 1)], q = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l;
    for (const s of [-1, 1]) { const vx = x + nx * hw * s, vz = z + nz * hw * s; a.pos.push(vx, yAt(i, vx, vz, s), vz); a.nor.push(0, 1, 0); if (color) a.col.push(color.r, color.g, color.b); }
  });
  for (let i = 0; i + 1 < P.length; i++) { // triangles tournés vers le haut (le sens dépend du côté où va le tracé)
    const k = base + i * 2, y = (u, v, w) => (a.pos[v * 3 + 2] - a.pos[u * 3 + 2]) * (a.pos[w * 3] - a.pos[u * 3]) - (a.pos[v * 3] - a.pos[u * 3]) * (a.pos[w * 3 + 2] - a.pos[u * 3 + 2]);
    for (const [u, v, w] of [[k, k + 1, k + 2], [k + 1, k + 3, k + 2]]) { if (y(u, v, w) >= 0) a.idx.push(u, v, w); else a.idx.push(u, w, v); }
  }
}

/**
 * Cours d'eau : `{ water, banks }` (deux maillages ou null). Niveau de l'eau = sol nu au fil du tracé, lissé sur ±3 échantillons (12 m), +12 cm ;
 * les bords suivent le sol si celui-ci monte (on ne voit pas l'eau « flotter » sur la berge), plafonnés à +40 cm.
 */
export function buildStreams(cours, bareHeight, materials, underBridge = () => false) {
  const w = { pos: [], nor: [], col: null, idx: [] }, b = { pos: [], nor: [], col: [], idx: [] };
  for (const c of cours) {
    const P = resample(c.pts, 4);
    if (P.length < 2) continue;
    const g = P.map(([x, z]) => bareHeight(x, z)), level = g.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(g.length - 1, i + 3); j++) { s += g[j]; n++; } return Math.min(s / n, g[i] + 0.4) + 0.02; });
    // berge : bande de terre humide, un peu plus large que l'eau, posée sur le sol
    const bankHW = Math.max(c.larg, 1.6) / 2 + 1.3;
    ribbon(b, P, bankHW, (i, x, z) => bareHeight(x, z) + 0.06 - (underBridge(x, z) ? 0.8 : 0), null);
    for (let i = 0; i < P.length * 2; i++) { const col = c.perm ? WET : BANK; b.col.push(col.r, col.g, col.b); }
    if (c.perm) {
      const hw = Math.max(c.larg, 2.2) / 2; // largeur lue dans la BD (classe de largeur), au moins 2,2 m pour rester visible
      ribbon(w, P, hw, (i, x, z) => Math.min(Math.max(level[i] + 0.1, bareHeight(x, z) + 0.05), level[i] + 0.5) - (underBridge(x, z) ? 0.8 : 0), null);
    }
  }
  return {
    banks: b.pos.length ? finish(b.pos, b.nor, b.col, b.idx, materials.bank, "terrain-vercors-rives") : null,
    water: w.pos.length ? finish(w.pos, w.nor, null, w.idx, materials.water, "terrain-vercors-cours") : null,
  };
}

/** Plans d'eau (mares, retenues, lacs) : surface plate au niveau médian du sol nu dans l'anneau (le RGE ALTI aplatit déjà l'eau). */
export function buildPonds(plans, bareHeight, material) {
  const a = { pos: [], nor: [], idx: [] };
  for (const { rings, level } of createPonds(plans, bareHeight).list) {
    const [ring, ...holes] = rings;
    const tri = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), holes.map((h) => h.map(([x, z]) => new THREE.Vector2(x, z)))), base = a.pos.length / 3;
    for (const [x, z] of [...ring, ...holes.flat()]) { a.pos.push(x, level, z); a.nor.push(0, 1, 0); }
    for (const f of tri) { // face visible vers le haut
      const [i, j, k] = f, ax = a.pos[(base + j) * 3] - a.pos[(base + i) * 3], az = a.pos[(base + j) * 3 + 2] - a.pos[(base + i) * 3 + 2], bx = a.pos[(base + k) * 3] - a.pos[(base + i) * 3], bz = a.pos[(base + k) * 3 + 2] - a.pos[(base + i) * 3 + 2];
      if (az * bx - ax * bz >= 0) a.idx.push(base + i, base + j, base + k); else a.idx.push(base + i, base + k, base + j);
    }
  }
  return a.pos.length ? finish(a.pos, a.nor, null, a.idx, material, "terrain-vercors-plans") : null;
}

/**
 * Groupe `terrain-vercors-eau` : ponts, cours d'eau, plans d'eau, de la carte Vercors.
 * @param {{ getHeightAt:(x:number,z:number)=>number }} bare  sol nu
 * @param {{ cours:Array, plans:Array }} eau  `eau.json`
 * @param {Array} bridges  `createBridges(...).bridges`
 * @param {(x:number,z:number)=>boolean} [underBridge]  vrai sous la chaussée d'un pont, marge comprise (`createBridges(...).nearBridge`)
 */
export function buildEauMeshes(bare, eau, bridges, underBridge) {
  const group = new THREE.Group(); group.name = "terrain-vercors-eau";
  const mats = {
    bridge: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95, metalness: 0 }),
    bank: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 0 }),
    water: new THREE.MeshStandardMaterial({ color: GROUND.water, roughness: 0.22, metalness: 0, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  mats.bank.polygonOffset = true; mats.bank.polygonOffsetFactor = -1; mats.bank.polygonOffsetUnits = -1;
  const s = buildStreams(eau?.cours ?? [], bare.getHeightAt, mats, underBridge);
  const wi = buildModeles(bridges ?? []); // modèles de Wi sur les tracés droits ; la dalle ci-dessus pour les courbes
  group.userData.ponts = { types: wi.types, courbes: wi.courbes.length };
  for (const m of [...wi.meshes, buildBridges(wi.courbes, mats.bridge), s.banks, s.water, buildPonds(eau?.plans ?? [], bare.getHeightAt, mats.water)]) if (m) group.add(m);
  group.userData.dispose = () => { group.traverse((o) => { o.geometry?.dispose?.(); if (o.isInstancedMesh) { o.material.dispose(); o.dispose(); } }); Object.values(mats).forEach((m) => m.dispose()); };
  return group;
}

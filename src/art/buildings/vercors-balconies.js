// Balcons des bâtiments du Vercors (#516, part de Walter). Street View montre des balcons filants, souvent en bois, sur les grands bâtiments de Villard-de-Lans.
// Aucune géométrie de Gaspard n'est touchée : des boîtes sont posées contre ses murs. Alignement sur les façades (`vercors-facade.js`) : rangées à
// `sol le plus bas + k × hauteur d'étage`, colonnes de 4 m comptées depuis le début du périmètre.
// Pur : `balconiesFor(b, ctx)`. Three.js : `createVercorsBalconies` (UN InstancedMesh statique). Aucun import de `world/city/`.
import * as THREE from "../../render/three.js";
import { mulberry32, hashSeed, pick } from "./rng.js";
import { facadeSpec } from "./vercors-facade.js";
import { inPolygon, roadSegments, isShop, drain } from "./vercors-shops.js";

export const MIN_HEIGHT = 7;       // m à l'égout : au moins un étage sous le toit
export const MIN_EDGE = 8;         // m : pas de balcon sur un petit mur
export const MAX_PER_BUILDING = 2; // façades équipées
export const DEPTH = 0.95;
const USAGES = new Set(["Résidentiel", "Indifférencié", "Commercial et services"]);
const WOODS = [[0.23, 0.11, 0.05], [0.36, 0.18, 0.08], [0.14, 0.08, 0.05]];
const PAINTS = [[0.72, 0.72, 0.7], [0.12, 0.24, 0.17], [0.3, 0.07, 0.06]];
const SLAB = [0.55, 0.53, 0.5];
const signedArea = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; a += x1 * z2 - x2 * z1; } return a / 2; };

/**
 * Balcons d'un bâtiment : liste de boîtes { cx, cy, cz, sx, sy, sz, yaw, color } (sx le long du mur, sz vers l'extérieur), vide s'il n'en mérite pas.
 * ctx : { groundAt(x, z), segments (roadSegments), close (emprises voisines) }. Façades choisies : les plus proches d'une route, dégagées sur 2 m.
 * `style` : "filant" (une dalle et un garde-corps sur toute la façade) ou "travees" (un balcon par travée de 4 m, une travée sur deux).
 */
export function balconiesFor(b, { groundAt, segments = [], close = [] }) {
  const none = { style: null, boxes: [], floors: 0 };
  const pts = b?.pts, h = Math.min(Number(b?.h) || 0, 40);
  if (!pts || pts.length < 3 || !USAGES.has(b.usage) || h < MIN_HEIGHT) return none;
  const n = pts.length, sgn = signedArea(pts) >= 0 ? 1 : -1;
  const ys = pts.map(([x, z]) => groundAt(x, z)), yMin = Math.min(...ys), yMax = Math.max(...ys);
  const { floorH } = facadeSpec(b);
  const rng = mulberry32(hashSeed(Math.round(pts[0][0] * 10), Math.round(pts[0][1] * 10), "vercors-balcon"));
  if (rng() < 0.3) return none;                                                  // 3 bâtiments sur 10 restent nus
  const style = rng() < 0.65 ? "filant" : "travees", wood = rng() < 0.7, color = pick(rng, wood ? WOODS : PAINTS);
  const edges = []; let per = 0;
  for (let i = 0; i < n; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % n], len = Math.hypot(x2 - x1, z2 - z1), start = per; per += len;
    if (len < 4) continue;
    const tx = (x2 - x1) / len, tz = (z2 - z1) / len, nx = sgn * tz, nz = -sgn * tx, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    let road = 80;                                                              // distance à la route : seulement pour les arêtes qui peuvent mener une façade
    if (len >= MIN_EDGE) for (const [p, q] of segments) { const dx = q[0] - p[0], dz = q[1] - p[1], l = dx * dx + dz * dz, t = l ? Math.min(1, Math.max(0, ((mx - p[0]) * dx + (mz - p[1]) * dz) / l)) : 0, d = Math.hypot(mx - p[0] - t * dx, mz - p[1] - t * dz); if (d < road) road = d; }
    edges.push({ i, x1, z1, len, start, tx, tz, nx, nz, mx, mz, score: road - len * 0.5 });
  }
  edges.sort((p, q) => p.score - q.score || p.i - q.i);
  const free = (e) => ![-0.45, -0.2, 0, 0.2, 0.45].some((k) => { const x = e.mx + e.tx * e.len * k + e.nx * 2, z = e.mz + e.tz * e.len * k + e.nz * 2; return inPolygon(x, z, pts) || close.some((o) => inPolygon(x, z, o.pts)); });
  const boxes = []; let floors = 0;
  const first = isShop(b) ? 2 : 1;                                               // le rez-de-chaussée (et l'enseigne) des commerces reste libre
  // Une « façade » = une grande arête (≥ 8 m) et les arêtes alignées avec elle (même plan à 0,4 m près) : les longs murs de la BD TOPO sont souvent coupés en plusieurs arêtes.
  const samePlane = (a, c) => a.nx * c.nx + a.nz * c.nz > 0.995 && Math.abs((c.x1 - a.x1) * a.nx + (c.z1 - a.z1) * a.nz) < 0.4;
  const heads = [];
  for (const e of edges) if (e.len >= MIN_EDGE && heads.length < MAX_PER_BUILDING && !heads.some((h0) => samePlane(h0, e)) && free(e)) heads.push(e);
  for (const e of edges.filter((c) => heads.some((h0) => samePlane(h0, c)) && (heads.includes(c) || free(c)))) {
    const put = (u, y, d, sx, sy, sz, c) => boxes.push({ cx: e.x1 + e.tx * u + e.nx * d, cy: y, cz: e.z1 + e.tz * u + e.nz * d, sx, sy, sz, yaw: Math.atan2(e.nx, e.nz), color: c });
    const g = Math.max(...[0.1, 0.5, 0.9].map((k) => groundAt(e.x1 + e.tx * e.len * k + e.nx, e.z1 + e.tz * e.len * k + e.nz)));
    const balcony = (u, w, y) => {
      put(u, y - 0.07, DEPTH / 2, w, 0.14, DEPTH, SLAB);                         // dalle
      put(u, y + 0.5, DEPTH - 0.05, w, 0.7, 0.07, color);                        // garde-corps
      put(u, y + 1.0, DEPTH - 0.05, w + 0.06, 0.09, 0.13, color);                // main courante
    };
    for (let k = first; ; k++) {
      const y = yMin + k * floorH;
      if (y + 2.2 > yMax + h) break;                                             // il faut la hauteur d'une porte-fenêtre sous l'égout
      if (y < g + 2.4) continue;                                                 // terrain en pente : on ne colle pas un balcon au sol
      floors++;
      if (style === "filant") balcony(e.len / 2, e.len - 0.8, y);
      else for (let c = Math.ceil((e.start - 2) / 4); c * 4 + 2 <= e.start + e.len; c++) {
        const u = c * 4 + 2 - e.start;                                           // milieu de la travée de 4 m
        if (c % 2 === 0 && u >= 1.8 && u <= e.len - 1.8) balcony(u, 3.0, y);
      }
    }
  }
  return boxes.length ? { style, boxes, floors } : none;
}

/** Calcul des boîtes, étalable : générateur qui renvoie { all, equipped }. */
export function* balconySteps({ buildings, groundAt, routes = [] }) {
  const segments = roadSegments(routes);
  const bb = buildings.map((o) => { let a = Infinity, c = Infinity, d = -Infinity, e = -Infinity; for (const [x, z] of o.pts ?? []) { a = Math.min(a, x); c = Math.min(c, z); d = Math.max(d, x); e = Math.max(e, z); } return [a, c, d, e]; });
  const cell = 40, grid = new Map(), cells = ([a, c, d, e], f) => { for (let i = Math.floor((a - 3) / cell); i <= Math.floor((d + 3) / cell); i++) for (let j = Math.floor((c - 3) / cell); j <= Math.floor((e + 3) / cell); j++) f(i + "," + j); };
  buildings.forEach((o, k) => { if (o.pts?.length >= 3) cells(bb[k], (key) => { if (!grid.has(key)) grid.set(key, []); grid.get(key).push(o); }); });
  const all = []; let equipped = 0;
  for (let k = 0; k < buildings.length; k++) {
    const b = buildings[k];
    if (!USAGES.has(b.usage) || !(Number(b.h) >= MIN_HEIGHT)) continue;
    yield;                                                   // une étape par bâtiment candidat
    const close = new Set(); cells(bb[k], (key) => { for (const o of grid.get(key) ?? []) if (o !== b) close.add(o); });
    const r = balconiesFor(b, { groundAt, segments, close: [...close] });
    if (r.boxes.length) { equipped++; all.push(...r.boxes); }
  }
  return { all, equipped };
}

/** `{ buildings, groundAt, routes }` (ou `{ computed }`, résultat de `balconySteps`) → `{ group, stats(), dispose() }`. Statique. */
export function createVercorsBalconies({ buildings, groundAt, routes = [], computed }) {
  const { all, equipped } = computed ?? drain(balconySteps({ buildings, groundAt, routes }));
  const group = new THREE.Group(); group.name = "vercors-balcons";
  const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardMaterial({ roughness: 0.85 }), mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, all.length)), o = new THREE.Object3D(), col = new THREE.Color();
  all.forEach((e, i) => { o.position.set(e.cx, e.cy, e.cz); o.rotation.set(0, e.yaw, 0); o.scale.set(e.sx, e.sy, e.sz); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, col.setRGB(...e.color)); });
  mesh.count = all.length; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; group.add(mesh);
  return { group, stats: () => ({ batiments: equipped, boites: all.length, triangles: all.length * 12, drawCalls: 1 }), dispose() { geo.dispose(); mat.dispose(); mesh.dispose?.(); } };
}

// Vitrines et enseignes des bâtiments « Commercial et services » du Vercors (#516, part de Walter ; suite acceptée par D2).
// Module INDÉPENDANT : ne touche ni au maillage de Gaspard ni à ses fichiers ; il pose sa propre géométrie contre le mur qui donne sur la rue.
// Pur : `shopfrontFor(b, ctx)` (aucun Three.js). Three.js : `createVercorsShops` (3 maillages statiques = 3 appels de rendu : menuiseries, vitrages, enseignes).
// `init / dispose` : contrat de module du jeu (voir `integration/vercors-vitrines-modules.patch`). Aucun import de `world/city/`.
import { REPERES, reperesActifs } from "./vercors-reperes-ids.js";
import * as THREE from "../../render/three.js";
import { mulberry32, hashSeed, pick } from "./rng.js";
import { lightingFactor } from "./vercors-facade.js";
import { createVercorsBalconies, balconySteps } from "./vercors-balconies.js"; // chargés par le même module : une seule ligne dans src/modules.js

// Noms génériques inventés (aucune marque).
export const SHOP_NAMES = ["BOULANGERIE", "PHARMACIE", "TABAC PRESSE", "FROMAGERIE", "BOUCHERIE", "RESTAURANT", "CRÊPERIE", "LOCATION DE SKIS", "SOUVENIRS", "COIFFURE", "ÉPICERIE", "LE CAFÉ"];
const SIGN_COLORS = ["#7a2e22", "#1f4d3a", "#23395d", "#5a3d1e", "#6b2147", "#2f4f4f"];
const AWNINGS = [[0.48, 0.1, 0.08], [0.09, 0.27, 0.17], [0.1, 0.18, 0.36], [0.62, 0.42, 0.1], [0.3, 0.3, 0.32]];
const FRAME = [0.12, 0.1, 0.09], PLINTH = [0.3, 0.27, 0.24], GLASS = [0.16, 0.25, 0.33];
export const MIN_WALL = 4;          // arête plus courte : pas de vitrine
export const MAX_FRONT = 14;        // largeur maximale d'une devanture (m)
export const MAX_SLOPE = 1.5;       // dénivelé du trottoir au-delà duquel on ne pose rien (m)

export const isShop = (b) => b?.usage === "Commercial et services" && b.pts?.length >= 3;
const signedArea = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; a += x1 * z2 - x2 * z1; } return a / 2; };
export function inPolygon(x, z, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; }
const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0; return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
const boxes = new WeakMap();   // boîte englobante par emprise [x0, z0, x1, z1], calculée une fois
function bbox(p) {
  let r = boxes.get(p);
  if (!r) { r = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, z] of p) { r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], z); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], z); } boxes.set(p, r); }
  return r;
}
/** Segments des routes carrossables (ni sentier ni escalier). */
export function roadSegments(routes = []) {
  const out = [];
  for (const r of routes) { if (/sentier|escalier/i.test(r.nature ?? "")) continue; for (let i = 0; i + 1 < r.pts.length; i++) out.push([r.pts[i], r.pts[i + 1], (r.largeur ?? 4) / 2]); }
  return out;
}

/**
 * Devanture d'un commerce, ou null (pas un commerce, pas d'arête libre, trop bas, trop en pente).
 * ctx : { groundAt(x, z), segments (roadSegments), others (toutes les emprises, pour ne pas poser contre un voisin) }.
 * Renvoie { edge, roadDist, width, name, color, sign: { x, y, z, yaw, w, h } | null, solids: [...], glass: [...] } ; boîtes { cx, cy, cz, sx, sy, sz, yaw, color } :
 * sx le long du mur, sz vers l'extérieur, yaw autour de +Y (le +Z local regarde dehors).
 */
export function shopfrontFor(b, { groundAt, segments = [], others = [] }) {
  if (!isShop(b)) return null;
  const pts = b.pts, n = pts.length, sgn = signedArea(pts) >= 0 ? 1 : -1;
  const h = Number(b.h) || 6;
  if (h < 3) return null;
  // Voisins utiles seulement (boîte englobante à moins de 3 m) : sans ce filtre, 98 commerces × arêtes × 2 007 emprises ≈ 1,6 s au chargement.
  const [ax, az, bx, bz] = bbox(pts);
  const close = others.filter((o) => { if (o === b || !(o.pts?.length >= 3)) return false; const [x0, z0, x1, z1] = bbox(o.pts); return x0 <= bx + 3 && x1 >= ax - 3 && z0 <= bz + 3 && z1 >= az - 3; });
  let best = null;
  for (let i = 0; i < n; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % n], len = Math.hypot(x2 - x1, z2 - z1);
    if (len < MIN_WALL) continue;
    const tx = (x2 - x1) / len, tz = (z2 - z1) / len, nx = sgn * tz, nz = -sgn * tx, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    const width = Math.min(len - 0.6, MAX_FRONT);
    // Libre : trois points à 1,2 m devant la devanture ne sont dans aucune emprise.
    const probes = [-0.45, 0, 0.45].map((k) => [mx + tx * width * k + nx * 1.2, mz + tz * width * k + nz * 1.2]);
    if (probes.some(([x, z]) => inPolygon(x, z, pts) || close.some((o) => inPolygon(x, z, o.pts)))) continue;
    let roadDist = Infinity;
    for (const [p, q] of segments) { const d = segDist(mx + nx * 2, mz + nz * 2, p, q); if (d < roadDist) roadDist = d; }
    // Priorité à l'arête la plus proche d'une route ; à 3 m près, la plus longue.
    const score = Math.min(roadDist, 60) - Math.min(len, MAX_FRONT) * 0.25;
    if (!best || score < best.score) best = { i, score, roadDist, width, tx, tz, nx, nz, mx, mz };
  }
  if (!best) return null;
  const { tx, tz, nx, nz, mx, mz, width } = best;
  const g = [-0.5, -0.25, 0, 0.25, 0.5].map((k) => groundAt(mx + tx * width * k + nx * 0.3, mz + tz * width * k + nz * 0.3));
  const lo = Math.min(...g), hi = Math.max(...g);
  if (hi - lo > MAX_SLOPE) return null;
  const rng = mulberry32(hashSeed(Math.round(pts[0][0] * 10), Math.round(pts[0][1] * 10), "vercors-shop"));
  const yaw = Math.atan2(nx, nz), awning = pick(rng, AWNINGS), name = pick(rng, SHOP_NAMES), color = pick(rng, SIGN_COLORS);
  const solids = [], glass = [];
  // (u le long du mur depuis le milieu, y du centre, d distance du centre au mur)
  const at = (list, u, y, d, sx, sy, sz, c) => list.push({ cx: mx + tx * u + nx * d, cy: y, cz: mz + tz * u + nz * d, sx, sy, sz, yaw, color: c });
  const sill = hi + 0.35, head = hi + 2.55;
  at(solids, 0, (lo - 0.3 + sill) / 2, 0.08, width, sill - lo + 0.3, 0.16, PLINTH);
  const bays = Math.max(2, Math.round(width / 2.4)), bw = width / bays, door = Math.floor(rng() * bays);
  for (let k = 0; k < bays; k++) {
    const u = -width / 2 + bw * (k + 0.5);
    if (k === door) {
      const dw = Math.min(1.1, bw - 0.3), side = (bw - 0.14 - dw) / 2;
      at(glass, u, (hi + 0.02 + head) / 2, 0.14, dw, head - hi - 0.02, 0.06, GLASS);
      if (side > 0.1) for (const e of [-1, 1]) at(glass, u + e * (dw / 2 + side / 2), (sill + head) / 2, 0.06, side, head - sill, 0.06, GLASS);   // impostes : pas de trou de mur autour de la porte
      for (const e of [-1, 1]) at(solids, u + e * dw / 2, (hi + 0.02 + head) / 2, 0.13, 0.1, head - hi - 0.02, 0.1, FRAME);                       // montants de la porte
    }
    else at(glass, u, (sill + head) / 2, 0.06, bw - 0.18, head - sill, 0.06, GLASS);
  }
  for (let k = 0; k <= bays; k++) at(solids, -width / 2 + bw * k, (sill + head) / 2, 0.1, 0.14, head - sill, 0.12, FRAME);
  at(solids, 0, head + 0.07, 0.1, width + 0.14, 0.14, 0.14, FRAME);
  if (rng() < 0.7) at(solids, 0, head + 0.2, 0.55, width, 0.1, 1.0, awning);          // auvent
  // Enseigne : au-dessus de l'auvent, seulement si le mur est assez haut (égout ≥ 3,8 m au-dessus du sol haut).
  let sign = null;
  if (h >= 3.8) { const w = Math.min(width, 5.5), sh = 0.6, y = hi + 3.2; at(solids, 0, y, 0.07, w + 0.12, sh + 0.12, 0.08, FRAME); sign = { x: mx + nx * 0.125, y, z: mz + nz * 0.125, yaw, w, h: sh }; }
  return { edge: best.i, roadDist: best.roadDist, width, name, color, sign, solids, glass };
}

/** Toutes les devantures (liste d'emprises). */
export function* shopfrontsSteps(buildings, { groundAt, routes = [] }) {
  const segments = roadSegments(routes), out = [];
  for (const b of buildings) {
    if (!isShop(b)) continue;
    yield;                                                   // une étape par commerce
    const s = shopfrontFor(b, { groundAt, segments, others: buildings });
    if (!s) continue;
    // Pas deux fois le même nom à moins de 60 m : on avance dans la liste à partir du nom tiré (déterministe).
    const used = new Set(out.filter((f) => Math.hypot(f.b.pts[0][0] - b.pts[0][0], f.b.pts[0][1] - b.pts[0][1]) < 60).map((f) => f.name));
    const i0 = SHOP_NAMES.indexOf(s.name);
    for (let k = 0; k < SHOP_NAMES.length; k++) { const name = SHOP_NAMES[(i0 + k) % SHOP_NAMES.length]; if (!used.has(name)) { s.name = name; break; } }
    out.push({ b, ...s });
  }
  return out;
}
/** Version d'un trait (tests, outils). */
export function shopfronts(buildings, ctx) { return drain(shopfrontsSteps(buildings, ctx)); }
/** Épuise un générateur et renvoie sa valeur de retour. */
export function drain(gen) { let r = gen.next(); while (!r.done) r = gen.next(); return r.value; }

// Atlas des enseignes : une case par (nom, couleur). Sans `document` (Node), pas de texture.
function signAtlas(signs) {
  const keys = [...new Set(signs.map((s) => s.name + "|" + s.color))];
  if (typeof document === "undefined" || !keys.length) return { keys, texture: null, cols: 1, rows: 1 };
  const cols = 4, rows = Math.ceil(keys.length / cols), cw = 512, ch = 64;
  const cv = document.createElement("canvas"); cv.width = cols * cw; cv.height = rows * ch;
  const c = cv.getContext("2d"); c.textAlign = "center"; c.textBaseline = "middle";
  keys.forEach((k, i) => {
    const [name, color] = k.split("|"), x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
    c.fillStyle = color; c.fillRect(x, y, cw, ch); c.fillStyle = "#f4ead2"; c.font = "bold 40px sans-serif"; c.fillText(name, x + cw / 2, y + ch / 2 + 2, cw - 24);
  });
  const texture = new THREE.CanvasTexture(cv); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return { keys, texture, cols, rows };
}

/** `{ buildings, groundAt, routes }` → `{ group, fronts, setNight(k), stats(), dispose() }`. Statique : rien à appeler à chaque image. */
export function createVercorsShops({ buildings, groundAt, routes = [], fronts = shopfronts(buildings, { groundAt, routes }) }) {
  const group = new THREE.Group(); group.name = "vercors-vitrines";
  const geos = [], mats = [];
  const instanced = (name, boxes, mat) => {
    const geo = new THREE.BoxGeometry(1, 1, 1), mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, boxes.length)), o = new THREE.Object3D(), col = new THREE.Color();
    boxes.forEach((e, i) => { o.position.set(e.cx, e.cy, e.cz); o.rotation.set(0, e.yaw, 0); o.scale.set(e.sx, e.sy, e.sz); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, col.setRGB(...e.color)); });
    mesh.name = name; mesh.count = boxes.length; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; geos.push(geo); mats.push(mat); group.add(mesh);
    return mesh;
  };
  const solids = fronts.flatMap((f) => f.solids), glass = fronts.flatMap((f) => f.glass);
  instanced("vitrines-menuiseries", solids, new THREE.MeshStandardMaterial({ roughness: 0.85 }));
  const glassMat = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.3, emissive: 0xffd9a0, emissiveIntensity: 0 });
  instanced("vitrines-vitrages", glass, glassMat);
  const signs = fronts.filter((f) => f.sign), atlas = signAtlas(signs);
  const pos = [], uv = [], nor = [];
  for (const f of signs) {
    const s = f.sign, i = atlas.keys.indexOf(f.name + "|" + f.color), cx = i % atlas.cols, cy = Math.floor(i / atlas.cols);
    const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw), nx = Math.sin(s.yaw), nz = Math.cos(s.yaw);   // +X et +Z locaux tournés de yaw
    const u0 = cx / atlas.cols, u1 = (cx + 1) / atlas.cols, v1 = 1 - cy / atlas.rows, v0 = 1 - (cy + 1) / atlas.rows;
    const P = (a, b) => [s.x + rx * a * s.w / 2, s.y + b * s.h / 2, s.z + rz * a * s.w / 2];
    for (const [a, b, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, -1, u0, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { pos.push(...P(a, b)); uv.push(u, v); nor.push(nx, 0, nz); }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); sg.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  const signMat = new THREE.MeshStandardMaterial({ map: atlas.texture, color: atlas.texture ? 0xffffff : 0x6a4a32, emissive: 0xffffff, emissiveMap: atlas.texture, emissiveIntensity: 0, roughness: 0.8 });
  const signMesh = new THREE.Mesh(sg, signMat); signMesh.name = "vitrines-enseignes"; group.add(signMesh); geos.push(sg); mats.push(signMat);
  return {
    group, fronts,
    setNight(k) { const v = Math.min(1, Math.max(0, k)); glassMat.emissiveIntensity = 0.55 * v; signMat.emissiveIntensity = atlas.texture ? 0.7 * v : 0; },
    stats: () => ({ commerces: fronts.length, menuiseries: solids.length, vitrages: glass.length, enseignes: signs.length, drawCalls: 3, triangles: (solids.length + glass.length) * 12 + signs.length * 2 }),
    dispose() { for (const x of geos) x.dispose(); for (const x of mats) x.dispose(); atlas.texture?.dispose(); },
  };
}

// --- Contrat de module du jeu ---
export const BUDGET_MS = 4;    // budget de construction par image fluide
export const MAX_BUDGET_MS = 40; // plafond quand le jeu rame
/** Budget de l'image : un quart de l'intervalle depuis la précédente, borné. À 60 images/s : 4 ms ; à 5 images/s : 40 ms (sinon les balcons mettraient des minutes). */
export const frameBudget = (intervalMs) => Math.min(MAX_BUDGET_MS, Math.max(BUDGET_MS, (Number(intervalMs) || 0) / 4));
let last = 0;
let layer = null, balcons = null, job = null, unsub = [], hours = 12, overcast = 0;
const relight = () => layer?.setNight(lightingFactor(hours, overcast));

/** Construction étalée : devantures, puis balcons. Chaque `yield` rend la main à l'image suivante si le budget est épuisé. */
function* build(g, t, list) {
  const groundAt = (x, z) => t.getHeightAt(x, z), routes = t.real.routes ?? [];
  const fronts = yield* shopfrontsSteps(list, { groundAt, routes });
  layer = createVercorsShops({ buildings: list, groundAt, routes, fronts });
  g.render?.addToScene?.(layer.group, { castShadow: false, receiveShadow: true });
  relight();
  yield;
  const computed = yield* balconySteps({ buildings: list, groundAt, routes });
  balcons = createVercorsBalconies({ computed });
  g.render?.addToScene?.(balcons.group, { castShadow: false, receiveShadow: true });
}
export function init(g) {
  const t = g.terrain;
  // pas de vitrine ni de balcon génériques sur les bâtiments « repères » (vercors-reperes.js)
  const list = reperesActifs() ? t?.real?.batiments?.filter((_, i) => !REPERES[i]) : t?.real?.batiments;
  if (!list?.length) return; // carte procédurale : rien à faire
  job = build(g, t, list); last = 0;
  g.vercorsVitrines = { ready: () => !job && !!balcons, getStats: () => layer?.stats(), getGroup: () => layer?.group, getBalconies: () => balcons };
  if (g.on) {
    unsub.push(g.on("time:update", (d) => { if (typeof d?.hours === "number") { hours = d.hours; relight(); } }));
    unsub.push(g.on("weather:update", (d) => { if (typeof d?.overcast === "number") { overcast = d.overcast; relight(); } }));
  }
}
export function update() {
  if (!job) return;
  const t0 = performance.now(), budget = frameBudget(last ? t0 - last : 0);
  last = t0;
  do { if (job.next().done) { job = null; return; } } while (performance.now() - t0 < budget);
}
export function dispose() {
  job = null;
  for (const u of unsub) u?.(); unsub = [];
  layer?.group.parent?.remove(layer.group); layer?.dispose(); layer = null;
  balcons?.group.parent?.remove(balcons.group); balcons?.dispose(); balcons = null;
}
export default { init, update, dispose };

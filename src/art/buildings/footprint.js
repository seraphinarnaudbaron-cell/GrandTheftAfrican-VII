// Emprise réelle → bâtiment (#338 point 4, part de Walter) : murs à fenêtres alignées sur les étages réels, toits à deux pans pour les petits
// bâtiments presque rectangulaires, toit plat sinon. Pas de dépendance au générateur de la ville actuelle : l'entrée est une emprise de
// `terrain.real.batiments` { usage, nature, h, etages, murs, toit, pts:[[x, z], …] } (BD TOPO, IGN, Licence Ouverte 2.0) et une fonction de sol.
// Tout est déterministe (même emprise, même résultat). Les codes `murs` et `toit` sont des codes numériques dont je n'ai PAS pu confirmer le sens
// dans la documentation de l'IGN : ils ne servent que de CATÉGORIES (même code → même teinte), jamais de « tuile » ou « ardoise » supposés.
import * as THREE from "../../render/three.js";
import { PATTERN_IDS, WALL_PATTERNS, wallPatternTextures } from "./patterns.js";
import { urusBuildingPalette } from "./palette.js";
import { mulberry32, hashSeed, pickWeighted } from "./rng.js";

export const GABLE = { fill: 0.9, aspect: 1.15, maxHeight: 13, pitch: 30, eave: 0.25, maxRise: 4, maxCornerGap: 0.8 };   // seuils des toits à deux pans (nombre exact : voir le test ; sans la largeur minimale de 2,5 m on en comptait 860, surtout des appentis et abris)
const GABLE_USES = new Set(["Résidentiel", "Indifférencié", "Annexe"]);
const STYLE_OF_USE = { "Commercial et services": "downtown", Industriel: "industrial", Sportif: "industrial", Religieux: "downtown" };   // le reste : « residential »
export const TEX_W = 32;   // m couverts en largeur par la texture (8 cases de 4 m) : même grille que la ville de Fidel

const area2 = (p) => p.reduce((s, [x, z], i) => { const [x2, z2] = p[(i + 1) % p.length]; return s + x * z2 - x2 * z; }, 0);

/** Rectangle orienté d'aire minimale (chaque arête essayée comme axe) : { A, L, W, ux, uz, cx, cz } ; `L` le long de (ux, uz). */
export function orientedRect(pts) {
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, bz - az);
    if (l < 0.1) continue;
    const ux = (bx - ax) / l, uz = (bz - az) / l; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of pts) { const u = (x - ax) * ux + (z - az) * uz, v = -(x - ax) * uz + (z - az) * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0); if (best && A >= best.A) continue;
    const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    best = { A, L: u1 - u0, W: v1 - v0, ux, uz, cx: ax + mu * ux - mv * uz, cz: az + mu * uz + mv * ux };
  }
  return best;
}


/** Distance (m) d'un point à l'emprise : 0 dedans, sinon distance à l'arête la plus proche. */
export function distToPolygon(x, z, pts) {
  let inside = false, best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    const dx = xj - xi, dz = zj - zi, l2 = dx * dx + dz * dz, t = l2 > 0 ? Math.max(0, Math.min(1, ((x - xi) * dx + (z - zi) * dz) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - (xi + t * dx), z - (zi + t * dz)));
  }
  return inside ? 0 : best;
}
/** Coins du rectangle orienté. */
export function rectCorners(o) { const hl = o.L / 2, hw = o.W / 2, vx = -o.uz, vz = o.ux; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [o.cx + a * hl * o.ux + b * hw * vx, o.cz + a * hl * o.uz + b * hw * vz]); }

/** Faut-il un toit à deux pans ? (presque rectangulaire, allongé, au moins 2,5 m de large, bas, usage d'habitation ou de dépendance). */
export function isGableCandidate(fp) {
  if (!GABLE_USES.has(fp.usage) || !((fp.h > 0 ? fp.h : 6) <= GABLE.maxHeight) || fp.pts.length < 3) return false;
  const o = orientedRect(fp.pts); if (!o || o.A < 4) return false;
  const a = Math.abs(area2(fp.pts)) / 2, s = Math.min(o.L, o.W);
  if (!(a / o.A >= GABLE.fill && Math.max(o.L, o.W) / Math.max(s, 0.1) >= GABLE.aspect && s >= 2.5)) return false;
  // un coin coupé ou rentrant laisserait le toit déborder dans le vide : chaque coin du rectangle doit rester proche de l'emprise réelle
  return rectCorners(o).every(([x, z]) => distToPolygon(x, z, fp.pts) <= GABLE.maxCornerGap);
}

/** Données d'un bâtiment (sans Three.js) : étages, hauteur d'étage, motif de façade, couleurs de mur et de toit, type de toit. */
export function describeFootprint(fp, index = 0) {
  const seed = hashSeed(Math.round(fp.pts[0][0] * 10), Math.round(fp.pts[0][1] * 10), index);
  const rng = mulberry32(seed), style = STYLE_OF_USE[fp.usage] ?? "residential";
  const h = fp.h > 0 ? Math.min(fp.h, 60) : 6;
  const floors = Math.max(1, fp.etages > 0 ? Math.round(fp.etages) : Math.round(h / 3.2)), floorH = Math.min(4.2, Math.max(2.6, h / floors));
  const pattern = pickWeighted(rng, WALL_PATTERNS.map((p) => [p.id, p.styles[style] ?? 0])) ?? "punched";
  const pal = urusBuildingPalette(style, seed);
  const wall = pal?.wall ?? [0.86, 0.83, 0.78];
  // le code de toiture ne dit pas la matière (sens non confirmé) : il choisit seulement l'une des teintes de la palette, toujours la même pour un même code
  const roofs = [pal?.roof, pal?.secondary, pal?.accent].filter(Boolean).map((c) => c.map((v) => v * 0.8));
  const roof = roofs.length ? roofs[hashSeed(String(fp.toit ?? ""), style) % roofs.length] : [0.48, 0.42, 0.37];
  return { seed, style, h, floors, floorH, pattern, wall, roof, gable: isGableCandidate(fp) };
}

/**
 * Géométrie de tous les bâtiments d'une liste, en tableaux (pas de Three.js) : { walls: { [motif]: acc }, roofs: acc, stats }.
 * `groundAt(x, z)` : altitude du sol. Pied : plus basse altitude de l'emprise − 0,6 m ; toit : plus haute altitude + hauteur.
 */
export function buildFootprintArrays(list, groundAt) {
  const walls = {}, roofs = { pos: [], nor: [], col: [], idx: [] }; let gables = 0, flats = 0, skipped = 0;
  const acc = (id) => (walls[id] ??= { pos: [], nor: [], uv: [], col: [], idx: [] });
  const orient = (a, idx, pos, want) => { // oriente le triangle pour que sa face visible regarde du côté de `want`
    const [i, j, k] = a, ax = pos[j * 3] - pos[i * 3], ay = pos[j * 3 + 1] - pos[i * 3 + 1], az = pos[j * 3 + 2] - pos[i * 3 + 2], bx = pos[k * 3] - pos[i * 3], by = pos[k * 3 + 1] - pos[i * 3 + 1], bz = pos[k * 3 + 2] - pos[i * 3 + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    if (nx * want[0] + ny * want[1] + nz * want[2] >= 0) idx.push(i, j, k); else idx.push(i, k, j);
  };
  list.forEach((fp, n) => {
    const pts = fp.pts; if (!pts || pts.length < 3) { skipped++; return; }
    const d = describeFootprint(fp, n), sgn = area2(pts) >= 0 ? 1 : -1;
    let yMin = Infinity, yMax = -Infinity; for (const [x, z] of pts) { const y = groundAt(x, z); yMin = Math.min(yMin, y); yMax = Math.max(yMax, y); }
    const bottom = yMin - 0.6, top = yMax + d.h, W = acc(d.pattern), vScale = 1 / (8 * d.floorH);
    // texture : 8 rangées = 8 étages réels ; la rangée du bas commence au pied du mur
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i], [x2, z2] = pts[(i + 1) % pts.length], dx = x2 - x, dz = z2 - z, l = Math.hypot(dx, dz); if (l < 0.05) continue;
      const ox = (sgn * dz) / l, oz = (-sgn * dx) / l, k = W.pos.length / 3, u0 = s / TEX_W, u1 = (s + l) / TEX_W, v1 = (top - bottom) * vScale;
      W.pos.push(x, bottom, z, x2, bottom, z2, x2, top, z2, x, top, z);
      W.uv.push(u0, 0, u1, 0, u1, v1, u0, v1);
      for (let q = 0; q < 4; q++) { W.nor.push(ox, 0, oz); W.col.push(d.wall[0], d.wall[1], d.wall[2]); }
      orient([k, k + 1, k + 2], W.idx, W.pos, [ox, 0, oz]); orient([k, k + 2, k + 3], W.idx, W.pos, [ox, 0, oz]);
      s += l;
    }
    const R = roofs, k0 = R.pos.length / 3, rc = d.roof;
    if (d.gable) {
      const o = orientedRect(pts), along = o.L >= o.W, L = (along ? o.L : o.W) / 2 + GABLE.eave, S = (along ? o.W : o.L) / 2 + GABLE.eave;
      const ax = along ? o.ux : -o.uz, az = along ? o.uz : o.ux, bx = -az, bz = ax;               // a : le long du faîtage, b : en travers
      const rise = Math.min(GABLE.maxRise, (S * Math.tan((GABLE.pitch * Math.PI) / 180))), P = (a, b, y) => [o.cx + a * ax + b * bx, y, o.cz + a * az + b * bz];
      const v = [P(-L, -S, top), P(L, -S, top), P(L, 0, top + rise), P(-L, 0, top + rise), P(-L, S, top), P(L, S, top)];
      v.forEach(([x, y, z]) => { R.pos.push(x, y, z); R.col.push(rc[0], rc[1], rc[2]); R.nor.push(0, 1, 0); });
      orient([k0, k0 + 1, k0 + 2], R.idx, R.pos, [bx, 1, bz]); orient([k0, k0 + 2, k0 + 3], R.idx, R.pos, [bx, 1, bz]);
      orient([k0 + 3, k0 + 2, k0 + 5], R.idx, R.pos, [-bx, 1, -bz]); orient([k0 + 3, k0 + 5, k0 + 4], R.idx, R.pos, [-bx, 1, -bz]);
      // pignons : triangles de la couleur du mur, dans le plan des extrémités du faîtage
      const g = R.pos.length / 3; for (const [a] of [[-L], [L]]) { const base = g + (a < 0 ? 0 : 3); [[a, -S, top], [a, S, top], [a, 0, top + rise]].forEach(([aa, bb, y]) => { const [x, yy, z] = P(aa, bb, y); R.pos.push(x, yy, z); R.col.push(d.wall[0], d.wall[1], d.wall[2]); R.nor.push(ax * Math.sign(a), 0, az * Math.sign(a)); }); orient([base, base + 1, base + 2], R.idx, R.pos, [ax * Math.sign(a), 0, az * Math.sign(a)]); }
      gables++;
    } else {
      const tr = THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [x, z] of pts) { R.pos.push(x, top, z); R.col.push(rc[0], rc[1], rc[2]); R.nor.push(0, 1, 0); }
      for (const f of tr) orient([k0 + f[0], k0 + f[1], k0 + f[2]], R.idx, R.pos, [0, 1, 0]);
      flats++;
    }
  });
  return { walls, roofs, stats: { buildings: list.length - skipped, gables, flats, skipped } };
}

/** Groupe Three.js : un maillage de murs par motif de façade (texture de D5) + un maillage de toits (couleurs de sommets). */
export function createFootprintGroup(list, groundAt, { name = "footprint-buildings" } = {}) {
  const { walls, roofs, stats } = buildFootprintArrays(list, groundAt), group = new THREE.Group(); group.name = name;
  const geo = (a, withUv) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(a.pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(a.nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(a.col, 3));
    if (withUv) g.setAttribute("uv", new THREE.Float32BufferAttribute(a.uv, 2));
    g.setIndex(a.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(a.idx, 1) : new THREE.Uint16BufferAttribute(a.idx, 1)); g.computeBoundingSphere(); return g;
  };
  const disposables = [], wallMats = [];
  for (const id of PATTERN_IDS) {
    const a = walls[id]; if (!a || !a.idx.length) continue;
    const tex = wallPatternTextures(id), mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex.map, emissive: 0xffffff, emissiveMap: tex.emissive, emissiveIntensity: 0, roughness: 0.9 });
    const m = new THREE.Mesh(geo(a, true), mat); m.name = `${name}-murs-${id}`; m.castShadow = m.receiveShadow = true; group.add(m); wallMats.push(mat); disposables.push(m.geometry, mat, tex.map, tex.emissive);
  }
  const rm = new THREE.Mesh(geo(roofs, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); rm.name = `${name}-toits`; rm.castShadow = rm.receiveShadow = true; group.add(rm); disposables.push(rm.geometry, rm.material);
  // `setNight(k)` : k de 0 (jour) à 1 (nuit) = intensité des fenêtres allumées (texture d'émission de D5) ; à appeler avec le même facteur que le reste de la ville.
  return { group, stats, setNight(k) { for (const m of wallMats) m.emissiveIntensity = Math.min(1, Math.max(0, k)); }, dispose() { for (const o of disposables) o.dispose?.(); } };
}

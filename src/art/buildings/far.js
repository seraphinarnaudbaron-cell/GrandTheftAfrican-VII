// Version LOINTAINE d'un groupe de bâtiments (Issue #165) : volumes simplifiés, couleur moyenne de façade, UN seul maillage
// (un seul appel de rendu). Pur : entrée = bâtiments au format du kit / de Fidel, sortie = THREE.Mesh. Aucun FPS ici : seulement
// des comptes (maillages, triangles, octets de tampons), faits sous Node.
//
// Simplifications assumées : pas de fenêtres, pilastres, balcons ni éléments de toit ; les toits inclinés deviennent un plateau
// à mi-hauteur de la pente ; les murs prennent la couleur moyenne (mur + vitre pondérés par la surface vitrée estimée du type).

import * as THREE from "../../render/three.js";
import { KINDS, STYLES, FLOOR_HEIGHT } from "./styles.js";
import { urusBuildingPalette } from "./palette.js";
import { hashSeed } from "./rng.js";
import { createAcc, shade } from "./build.js";

const CELL_W = 4, CELL_H = FLOOR_HEIGHT; // une case de la texture lointaine = 4 m de large, un étage de haut
const WINDOW_SHARE = 0.25; // part de la case occupée par la « fenêtre » (carré central, 8 × 8 texels sur 16 × 16)
let farTex = null;

/**
 * Texture de données 16 × 16 partagée (aucun canevas : fonctionne aussi sous Node) : motif de fenêtres à faible contraste. Les mipmaps
 * la ramènent à sa moyenne de loin ; les couleurs de sommets sont corrigées pour que la moyenne reste la couleur moyenne de façade.
 */
export function farWindowTexture(contrast = 0.28) {
  if (farTex && farTex.userData.contrast === contrast) return farTex;
  const n = 16, data = new Uint8Array(n * n * 4);
  const mw = 1 - contrast, wallMul = (1 - WINDOW_SHARE * mw) / (1 - WINDOW_SHARE); // mur plus clair que 1 pour garder la moyenne
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const inside = x >= 4 && x < 12 && y >= 4 && y < 12, v = Math.round(255 * (inside ? mw / wallMul : 1));
    data.set([v, v, v, 255], (y * n + x) * 4);
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true; t.userData.contrast = contrast; t.userData.baseScale = 1 / wallMul;
  farTex = t;
  return t;
}

/** Triangle orienté vers l'extérieur avec couleur PAR SOMMET (`colorAt(y)`) et coordonnées de texture (`uvAt(p)`). */
function triV(acc, a, b, c, colorAt, inside, uvAt) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const gx = (a[0] + b[0] + c[0]) / 3 - inside[0], gy = (a[1] + b[1] + c[1]) / 3 - inside[1], gz = (a[2] + b[2] + c[2]) / 3 - inside[2];
  if (nx * gx + ny * gy + nz * gz < 0) { [b, c] = [c, b]; nx = -nx; ny = -ny; nz = -nz; }
  const l = Math.hypot(nx, ny, nz) || 1;
  for (const p of [a, b, c]) { const col = colorAt(p[1]), uv = uvAt ? uvAt(p) : [0.03, 0.03]; acc.pos.push(p[0], p[1], p[2]); acc.nor.push(nx / l, ny / l, nz / l); acc.col.push(col[0], col[1], col[2]); (acc.uv ??= []).push(uv[0], uv[1]); }
}
const quadV = (acc, p, colorAt, inside, uvAt) => { triV(acc, p[0], p[1], p[2], colorAt, inside, uvAt); triV(acc, p[0], p[2], p[3], colorAt, inside, uvAt); };

/** Part de la façade occupée par du verre, estimée d'après le type (largeur de fenêtre × hauteur / hauteur d'étage). */
export function glassFraction(b) {
  const k = KINDS[b.kind] ?? KINDS.house;
  const ratio = (k.winRatio[0] + k.winRatio[1]) / 2;
  const f = Math.min(0.9, ratio * (k.winH / FLOOR_HEIGHT));
  return k.winFloors === "top" ? f / Math.max(1, b.floors ?? 1) : f;
}

/** Couleur moyenne de façade [r,g,b] : mur et verre mélangés selon la surface vitrée. Verre = jeton d'Urus si présent. */
export function averageFacadeColor(b) {
  const styleId = b.style ?? KINDS[b.kind]?.style ?? "residential";
  const pal = b.palette ?? urusBuildingPalette(styleId, hashSeed(b.seed ?? 0, "palette"));
  const glass = (pal ? pal.glass : (STYLES[styleId] ?? STYLES.residential).glass).map((c) => c * 0.75);
  const f = glassFraction(b);
  return [0, 1, 2].map((i) => b.color[i] * (1 - f) + glass[i] * f);
}

/**
 * Fusionne `buildings` en un seul maillage lointain. `opts` : { name, dropBelow (m, ignore les bâtiments plus bas : maisons) }.
 * `opts.windowTexture: false` retire le motif de fenêtres (texture de données partagée, 0 triangle de plus), `opts.contrast` règle son contraste. Retour : THREE.Mesh (un maillage, un matériau) avec `userData.far = { buildings, dropped }`.
 */
export function buildFarMesh(buildings, opts = {}) {
  const acc = createAcc();
  const tex = opts.windowTexture === false ? null : farWindowTexture(opts.contrast);
  const kBase = tex ? tex.userData.baseScale : 1;
  let kept = 0, dropped = 0;
  for (const b of buildings) {
    if (opts.dropBelow && b.h < opts.dropBelow) { dropped++; continue; }
    kept++;
    const wall = averageFacadeColor(b).map((c) => Math.min(1, c * kBase)), last = b.tiers.length - 1;
    b.tiers.forEach((t, ti) => {
      const x0 = b.cx - t.w / 2, x1 = b.cx + t.w / 2, z0 = b.cz - t.d / 2, z1 = b.cz + t.d / 2;
      const top = ti === last && b.roof ? t.y1 + b.roof.h * 0.5 : t.y1; // toit incliné : plateau à mi-pente
      const c = [b.cx, (t.y0 + top) / 2, b.cz];
      // Dégradé vertical sur toute la hauteur du tier (les couleurs de sommets ne sont qu'aux 4 coins : pas de bande plus fine sans
      // triangles en plus). Centré sur 1 pour ne pas assombrir : un départ à 0,78 rendait le lointain 7 à 12 % plus sombre que le
      // détaillé (mesure Chromium, `test/colormatch.py`).
      const k0 = ti === 0 ? 0.9 : 0.96, k1 = ti === 0 ? 1.08 : 1.04, h = Math.max(1, top - t.y0);
      const grad = (side) => (y) => shade(wall, side * (k0 + (k1 - k0) * Math.min(1, (y - t.y0) / h)));
      const uvX = (p) => [p[0] / CELL_W, (p[1] - t.y0) / CELL_H], uvZ = (p) => [p[2] / CELL_W, (p[1] - t.y0) / CELL_H];
      quadV(acc, [[x0, t.y0, z1], [x1, t.y0, z1], [x1, top, z1], [x0, top, z1]], grad(1), c, uvX);
      quadV(acc, [[x1, t.y0, z0], [x0, t.y0, z0], [x0, top, z0], [x1, top, z0]], grad(0.94), c, uvX);
      quadV(acc, [[x1, t.y0, z1], [x1, t.y0, z0], [x1, top, z0], [x1, top, z1]], grad(0.97), c, uvZ);
      quadV(acc, [[x0, t.y0, z0], [x0, t.y0, z1], [x0, top, z1], [x0, top, z0]], grad(0.91), c, uvZ);
      if (ti === last || b.tiers[ti + 1].w < t.w || b.tiers[ti + 1].d < t.d) quadV(acc, [[x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]], () => b.roofColor, c);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(acc.pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(acc.nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(acc.col, 3));
  if (tex) g.setAttribute("uv", new THREE.Float32BufferAttribute(acc.uv, 2));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial(tex ? { vertexColors: true, map: tex } : { vertexColors: true }));
  mesh.name = opts.name ?? "art-far";
  mesh.userData.far = { buildings: kept, dropped };
  return mesh;
}

/** Coût mesurable sous Node d'un objet Three.js : maillages (≈ appels de rendu), triangles, sommets, octets de tampons. Pas de FPS. */
export function measureCost(obj) {
  let meshes = 0, triangles = 0, vertices = 0, bytes = 0, instances = 0;
  obj.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    const pos = o.geometry.getAttribute("position"), n = o.isInstancedMesh ? o.count : 1;
    const idx = o.geometry.index;
    triangles += (idx ? idx.count : pos.count) / 3 * n;
    vertices += pos.count;
    if (o.isInstancedMesh) instances += o.count;
    for (const a of Object.values(o.geometry.attributes)) bytes += a.array.byteLength;
    if (idx) bytes += idx.array.byteLength;
    if (o.instanceMatrix) bytes += o.instanceMatrix.array.byteLength;
    if (o.instanceColor) bytes += o.instanceColor.array.byteLength;
  });
  return { meshes, triangles, vertices, bytes, instances };
}

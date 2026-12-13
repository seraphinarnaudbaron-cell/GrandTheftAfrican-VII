// Construction des maillages Three.js d'un ou plusieurs bâtiments (format de `generate.js` / de Fidel + `details`).
// Sortie : un THREE.Group par appel, avec au plus 5 maillages fusionnés (couleurs de sommets, aucune texture) :
//   art-walls, art-roofs, art-trim (corniches, balcons, éléments de toit…), art-glass, art-lit (fenêtres allumées).
// Unités : mètres. Pas d'état de jeu : `group.userData.setNight(n)` règle seulement l'éclairage des fenêtres.

import * as THREE from "../../render/three.js";
import { STYLES } from "./styles.js";

export function createAcc() { return { pos: [], nor: [], col: [] }; }

/** Triangle orienté vers l'extérieur : `inside` est un point à l'intérieur du volume (le sens est corrigé au besoin). */
export function tri(acc, a, b, c, color, inside) {
  let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  let vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const gx = (a[0] + b[0] + c[0]) / 3 - inside[0], gy = (a[1] + b[1] + c[1]) / 3 - inside[1], gz = (a[2] + b[2] + c[2]) / 3 - inside[2];
  if (nx * gx + ny * gy + nz * gz < 0) { [b, c] = [c, b]; nx = -nx; ny = -ny; nz = -nz; }
  const l = Math.hypot(nx, ny, nz) || 1;
  for (const p of [a, b, c]) { acc.pos.push(p[0], p[1], p[2]); acc.nor.push(nx / l, ny / l, nz / l); acc.col.push(color[0], color[1], color[2]); }
}
export const quad = (acc, p, color, inside) => { tri(acc, p[0], p[1], p[2], color, inside); tri(acc, p[0], p[2], p[3], color, inside); };

function box(acc, b, color, skipBottom = true) {
  const { minX: x0, maxX: x1, minY: y0, maxY: y1, minZ: z0, maxZ: z1 } = b;
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  quad(acc, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], color, c);
  quad(acc, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], color, c);
  quad(acc, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], color, c);
  quad(acc, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], color, c);
  quad(acc, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], color, c);
  if (!skipBottom) quad(acc, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], color, c);
}

/** Face extérieure d'une boîte posée sur un mur (fenêtres : un seul quadrilatère). */
function outerFace(acc, b, color) {
  const { minX: x0, maxX: x1, minY: y0, maxY: y1, minZ: z0, maxZ: z1 } = b;
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  const q = { "+z": [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], "-z": [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
    "+x": [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], "-x": [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]] }[b.side ?? "+z"];
  // Le point « intérieur » est ramené derrière la face : le quad regarde toujours vers l'extérieur.
  const back = { "+z": [c[0], c[1], z0 - 1], "-z": [c[0], c[1], z1 + 1], "+x": [x0 - 1, c[1], c[2]], "-x": [x1 + 1, c[1], c[2]] }[b.side ?? "+z"];
  quad(acc, q, color, back);
}

function prism(acc, cx, y0, y1, cz, r, sides, color) {
  const pt = (a, y) => [cx + r * Math.cos(a), y, cz + r * Math.sin(a)];
  const inside = [cx, (y0 + y1) / 2, cz];
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
    quad(acc, [pt(a1, y0), pt(a0, y0), pt(a0, y1), pt(a1, y1)], color, inside);
    tri(acc, [cx, y1, cz], pt(a1, y1), pt(a0, y1), color, inside);
  }
}

export const shade = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];

/** Murs d'un tier : deux bandes par face (base salie par l'usure, haut plus clair) pour casser l'aplat. */
function tierWalls(acc, b, tier, isGround, color, wear) {
  const x0 = b.cx - tier.w / 2, x1 = b.cx + tier.w / 2, z0 = b.cz - tier.d / 2, z1 = b.cz + tier.d / 2;
  const c = [b.cx, (tier.y0 + tier.y1) / 2, b.cz];
  const bandH = isGround ? Math.min(1.4, (tier.y1 - tier.y0) * 0.4) : 0;
  const bands = bandH > 0 ? [[tier.y0, tier.y0 + bandH, 1 - 0.38 * wear], [tier.y0 + bandH, tier.y1, 1]] : [[tier.y0, tier.y1, 1]];
  for (const [ya, yb, k] of bands) {
    const col = shade(color, k);
    quad(acc, [[x0, ya, z1], [x1, ya, z1], [x1, yb, z1], [x0, yb, z1]], col, c);
    quad(acc, [[x1, ya, z0], [x0, ya, z0], [x0, yb, z0], [x1, yb, z0]], shade(col, 0.94), c);
    quad(acc, [[x1, ya, z1], [x1, ya, z0], [x1, yb, z0], [x1, yb, z1]], shade(col, 0.97), c);
    quad(acc, [[x0, ya, z0], [x0, ya, z1], [x0, yb, z1], [x0, yb, z0]], shade(col, 0.91), c);
  }
}

function flatTop(acc, b, tier, color) {
  const x0 = b.cx - tier.w / 2, x1 = b.cx + tier.w / 2, z0 = b.cz - tier.d / 2, z1 = b.cz + tier.d / 2, y = tier.y1;
  quad(acc, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], color, [b.cx, y - 1, b.cz]);
}

/** Toits inclinés : gable (deux pans), hip (quatre pans), shed (un pan). Les pignons du gable/shed prennent la couleur du mur. */
function slopedRoof(acc, b, tier, roof, roofColor, wallColor) {
  const x0 = b.cx - tier.w / 2, x1 = b.cx + tier.w / 2, z0 = b.cz - tier.d / 2, z1 = b.cz + tier.d / 2, y = tier.y1, h = roof.h;
  const inside = [b.cx, y + h * 0.3, b.cz];
  const alongX = roof.axis === "x";
  const m = (a, yy, bb) => (alongX ? [a, yy, bb] : [bb, yy, a]); // (a = long du faîtage, bb = en travers)
  const [a0, a1, c0, c1] = alongX ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
  const cm = (c0 + c1) / 2;
  if (roof.type === "gable") {
    quad(acc, [m(a0, y, c1), m(a1, y, c1), m(a1, y + h, cm), m(a0, y + h, cm)], roofColor, inside);
    quad(acc, [m(a1, y, c0), m(a0, y, c0), m(a0, y + h, cm), m(a1, y + h, cm)], roofColor, inside);
    tri(acc, m(a1, y, c1), m(a1, y, c0), m(a1, y + h, cm), wallColor, inside);
    tri(acc, m(a0, y, c0), m(a0, y, c1), m(a0, y + h, cm), wallColor, inside);
  } else if (roof.type === "hip") {
    const inset = Math.min((c1 - c0) / 2, (a1 - a0) / 2 - 0.01);
    const r0 = a0 + inset, r1 = a1 - inset;
    quad(acc, [m(a0, y, c1), m(a1, y, c1), m(r1, y + h, cm), m(r0, y + h, cm)], roofColor, inside);
    quad(acc, [m(a1, y, c0), m(a0, y, c0), m(r0, y + h, cm), m(r1, y + h, cm)], roofColor, inside);
    tri(acc, m(a1, y, c1), m(a1, y, c0), m(r1, y + h, cm), shade(roofColor, 0.92), inside);
    tri(acc, m(a0, y, c0), m(a0, y, c1), m(r0, y + h, cm), shade(roofColor, 0.92), inside);
  } else if (roof.type === "shed") { // pente de c0 (bas) vers c1 (haut)
    quad(acc, [m(a0, y, c0), m(a1, y, c0), m(a1, y + h, c1), m(a0, y + h, c1)], roofColor, inside);
    quad(acc, [m(a0, y, c1), m(a1, y, c1), m(a1, y + h, c1), m(a0, y + h, c1)], wallColor, inside);
    tri(acc, m(a1, y, c0), m(a1, y, c1), m(a1, y + h, c1), wallColor, inside);
    tri(acc, m(a0, y, c1), m(a0, y, c0), m(a0, y + h, c1), wallColor, inside);
  }
}

const WARM = [1, 0.82, 0.52], COOL = [0.74, 0.85, 1];
const TRIM_TYPES = new Set(["pilaster", "cornice", "plinth", "sill", "balcony", "rail", "awning", "porch", "door", "loadingdoor", "chimney", "parapet", "sign"]);

/** Fusionne `buildings` (tableau) en un Group. `opts.name` nomme le groupe. */
export function buildBuildingsMesh(buildings, opts = {}) {
  const walls = createAcc(), roofs = createAcc(), trim = createAcc(), glass = createAcc(), lit = createAcc();
  for (const b of buildings) {
    const style = STYLES[b.style] ?? STYLES.residential;
    const last = b.tiers.length - 1;
    b.tiers.forEach((tier, ti) => {
      tierWalls(walls, b, tier, ti === 0, b.color, b.wear ?? 0.3);
      if (ti === last && b.roof) slopedRoof(roofs, b, tier, b.roof, b.roofColor, b.color);
      else flatTop(roofs, b, tier, b.roofColor);
    });
    for (const d of b.details ?? []) {
      if (d.type === "window" || d.type === "shopfront") {
        const k = 0.94 + 0.12 * (((d.minX * 7.3 + d.minY * 3.1 + d.minZ * 5.7) % 1 + 1) % 1);
        outerFace(glass, d, shade(d.color, k));
      } else if (d.type === "shutter") {
        outerFace(trim, d, d.color);
      } else if (d.type === "windowlight") {
        outerFace(lit, d, d.color);
      } else if (TRIM_TYPES.has(d.type)) box(trim, d, d.color, d.type !== "balcony" && d.type !== "awning" && d.type !== "porch");
    }
    for (const it of b.rooftop ?? []) {
      const x0 = it.x - it.w / 2, x1 = it.x + it.w / 2, z0 = it.z - it.d / 2, z1 = it.z + it.d / 2;
      if (it.type === "tank") prism(trim, it.x, it.y + 0.8, it.y + it.h, it.z, it.w / 2 - 0.2, 8, [0.45, 0.32, 0.22]);
      else if (it.type === "stack") prism(trim, it.x, it.y, it.y + it.h, it.z, it.w / 2, 8, [0.5, 0.48, 0.46]);
      else box(trim, { minX: x0, maxX: x1, minY: it.y, maxY: it.y + it.h, minZ: z0, maxZ: z1 }, it.type === "antenna" ? [0.25, 0.26, 0.28] : it.type === "stairs" ? shade(b.color, 0.9) : [0.5, 0.52, 0.55]);
    }
    void style;
  }
  const group = new THREE.Group();
  group.name = opts.name ?? "art-buildings";
  const mk = (name, acc, material) => {
    if (!acc.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(acc.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(acc.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(acc.col, 3));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.name = name; group.add(mesh); return mesh;
  };
  mk("art-walls", walls, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mk("art-roofs", roofs, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mk("art-trim", trim, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mk("art-glass", glass, new THREE.MeshLambertMaterial({ vertexColors: true }));
  const litMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const litMesh = mk("art-lit", lit, litMat);
  if (litMesh) litMesh.visible = false;
  /** 0 = jour (fenêtres allumées invisibles), 1 = nuit (pleinement allumées). */
  group.userData.setNight = (n) => {
    const v = Math.min(1, Math.max(0, n));
    litMat.opacity = v;
    if (litMesh) litMesh.visible = v > 0.02;
  };
  return group;
}

function offsetOut(d, e) {
  const s = d.side ?? "+z";
  return { "+z": { maxZ: d.maxZ + e, minZ: d.minZ + e }, "-z": { maxZ: d.maxZ - e, minZ: d.minZ - e }, "+x": { maxX: d.maxX + e, minX: d.minX + e }, "-x": { maxX: d.maxX - e, minX: d.minX - e } }[s];
}

/** Nombre de triangles d'un Group produit par `buildBuildingsMesh` (mesure en nombres, pas en FPS). */
export function countTriangles(group) {
  let n = 0;
  group.traverse((o) => { if (o.isMesh) n += o.geometry.getAttribute("position").count / 3; });
  return n;
}

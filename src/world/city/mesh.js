// Construction des maillages Three.js de la ville.
// - Murs : un seul maillage fusionné, texture de fenêtres générée par canvas (aucun asset).
// - Toits : un second maillage fusionné (couleurs de sommets).
// - Mobilier : InstancedMesh (lampadaires, panneaux, bancs).
// Convention locale des props : l'avant (+z) pointe vers la route.

import * as THREE from "../../render/three.js";
import { wallPatternTextures } from "../../art/buildings/index.js";
import { FLOOR_HEIGHT, nightFactor, sprinklerSpots } from "./layout.js";

const CELLS = 8;                 // fenêtres par côté de la texture
const TILE_W = CELLS * 4;        // m couverts par la texture en largeur (4 m / fenêtre)
const TILE_H = CELLS * FLOOR_HEIGHT; // m couverts en hauteur (1 étage / rangée)

// ---- Accumulateur de triangles ---------------------------------------------

function createAcc() { return { pos: [], nor: [], uv: [], col: [] }; }

function tri(acc, a, b, c, ua, ub, uc, color) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  for (const [p, t] of [[a, ua], [b, ub], [c, uc]]) {
    acc.pos.push(p[0], p[1], p[2]); acc.nor.push(nx, ny, nz);
    acc.uv.push(t[0], t[1]); acc.col.push(color[0], color[1], color[2]);
  }
}

// Quad dans le sens anti-horaire vu de l'extérieur ; `flip` inverse le sens.
function quad(acc, p, uv, color, flip = false) {
  if (flip) { p = [p[0], p[3], p[2], p[1]]; uv = [uv[0], uv[3], uv[2], uv[1]]; }
  tri(acc, p[0], p[1], p[2], uv[0], uv[1], uv[2], color);
  tri(acc, p[0], p[2], p[3], uv[0], uv[2], uv[3], color);
}

const ZERO = [0, 0];

/** Quatre murs d'un tier avec UV en mètres (fenêtres alignées sur les étages). */
function boxWalls(acc, x0, x1, y0, y1, z0, z1, groundY, color, offU, offV) {
  const v0 = (y0 - groundY) / TILE_H + offV, v1 = (y1 - groundY) / TILE_H + offV;
  const U = (h) => h / TILE_W + offU;
  quad(acc, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[U(x0), v0], [U(x1), v0], [U(x1), v1], [U(x0), v1]], color);
  quad(acc, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [[U(x1), v0], [U(x0), v0], [U(x0), v1], [U(x1), v1]], color);
  quad(acc, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[U(z1), v0], [U(z0), v0], [U(z0), v1], [U(z1), v1]], color);
  quad(acc, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[U(z0), v0], [U(z1), v0], [U(z1), v1], [U(z0), v1]], color);
}

function flatRoof(acc, x0, x1, y, z0, z1, color) {
  quad(acc, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [ZERO, ZERO, ZERO, ZERO], color);
}

/** Toit à deux pans. `axis` = direction du faîtage. */
function gableRoof(acc, x0, x1, z0, z1, y1, rh, axis, roofColor, wallColor) {
  // On travaille dans un repère (a, b) où le faîtage court le long de a.
  const swap = axis === "z";
  const m = (a, y, b) => (swap ? [b, y, a] : [a, y, b]);
  const [a0, a1, b0, b1] = swap ? [z0, z1, x0, x1] : [x0, x1, z0, z1];
  const bm = (b0 + b1) / 2;
  const f = swap; // le changement de repère inverse le sens des faces
  const Z4 = [ZERO, ZERO, ZERO, ZERO];
  quad(acc, [m(a0, y1, b1), m(a1, y1, b1), m(a1, y1 + rh, bm), m(a0, y1 + rh, bm)], Z4, roofColor, f);
  quad(acc, [m(a1, y1, b0), m(a0, y1, b0), m(a0, y1 + rh, bm), m(a1, y1 + rh, bm)], Z4, roofColor, f);
  const t = (p, q, r, flip) => (flip ? tri(acc, p, r, q, ZERO, ZERO, ZERO, wallColor) : tri(acc, p, q, r, ZERO, ZERO, ZERO, wallColor));
  t(m(a1, y1, b1), m(a1, y1, b0), m(a1, y1 + rh, bm), f);
  t(m(a0, y1, b0), m(a0, y1, b1), m(a0, y1 + rh, bm), f);
}

/** Boîte pleine (5 faces visibles, sans UV) en couleurs de sommets. */
function solidBox(acc, x0, x1, y0, y1, z0, z1, color) {
  const Z4 = [ZERO, ZERO, ZERO, ZERO];
  quad(acc, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], Z4, color);
  quad(acc, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], Z4, color);
  quad(acc, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], Z4, color);
  quad(acc, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], Z4, color);
  quad(acc, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], Z4, color);
}

/** Prisme régulier (cylindre à `sides` pans) avec dessus. */
function prism(acc, cx, y0, y1, cz, r, sides, color) {
  const pt = (a, y) => [cx + r * Math.cos(a), y, cz + r * Math.sin(a)];
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
    quad(acc, [pt(a1, y0), pt(a0, y0), pt(a0, y1), pt(a1, y1)], [ZERO, ZERO, ZERO, ZERO], color);
    tri(acc, [cx, y1, cz], pt(a1, y1), pt(a0, y1), ZERO, ZERO, ZERO, color);
  }
}

const GREY = [0.5, 0.52, 0.55], DARK = [0.25, 0.26, 0.28];

/** Climatiseurs, citernes et antennes posés sur les toits plats. */
function rooftopMeshes(acc, buildings) {
  const beacons = [];
  for (const b of buildings) {
    for (const it of b.rooftop ?? []) {
      const x0 = it.x - it.w / 2, x1 = it.x + it.w / 2, z0 = it.z - it.d / 2, z1 = it.z + it.d / 2;
      if (it.type === "ac") solidBox(acc, x0, x1, it.y, it.y + it.h, z0, z1, GREY);
      else if (it.type === "hospital-sign") {
        const red = [0.85, 0.1, 0.1];
        solidBox(acc, it.x - 2, it.x + 2, it.y, it.y + 0.4, it.z - 0.6, it.z + 0.6, red);
        solidBox(acc, it.x - 0.6, it.x + 0.6, it.y, it.y + 0.4, it.z - 2, it.z + 2, red);
      } else if (it.type === "police-sign") {
        solidBox(acc, it.x - 1.5, it.x + 1.5, it.y, it.y + 0.8, it.z - 0.5, it.z + 0.5, [0.15, 0.25, 0.85]);
      } else if (it.type === "tank") {
        for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          solidBox(acc, it.x + lx * 0.9 - 0.1, it.x + lx * 0.9 + 0.1, it.y, it.y + 0.8, it.z + lz * 0.9 - 0.1, it.z + lz * 0.9 + 0.1, DARK);
        }
        prism(acc, it.x, it.y + 0.8, it.y + it.h, it.z, it.w / 2 - 0.2, 8, [0.45, 0.32, 0.22]);
      } else if (it.type === "antenna") {
        solidBox(acc, x0, x1, it.y, it.y + it.h, z0, z1, DARK);
        beacons.push({ x: it.x, y: it.y + it.h + 0.25, z: it.z });
      } else {
        solidBox(acc, x0, x1, it.y, it.y + it.h, z0, z1, it.color ?? GREY); // type inconnu (ex. kit de façades) : boîte unie
      }
    }
  }
  return beacons;
}

const LAWN = [0.3, 0.52, 0.25], PAVING = [0.62, 0.6, 0.57];

/** Pelouse / dallage des parcs et places, et fontaines. */
function parkGround(acc, parks) {
  const L = 0.06; // léger décalage pour éviter le z-fighting avec le sol
  for (const p of parks) {
    const x0 = p.cx - p.w / 2, x1 = p.cx + p.w / 2, z0 = p.cz - p.d / 2, z1 = p.cz + p.d / 2;
    flatRoof(acc, x0, x1, p.y + L, z0, z1, p.kind === "plaza" ? PAVING : LAWN);
    if (p.fountain) {
      const f = p.fountain;
      prism(acc, f.x, f.y + L, f.y + 0.7, f.z, f.r, 12, [0.6, 0.6, 0.62]);
      prism(acc, f.x, f.y + 0.7, f.y + 0.75, f.z, f.r - 0.4, 12, [0.25, 0.45, 0.7]);
      prism(acc, f.x, f.y + 0.75, f.y + 2.4, f.z, 0.35, 8, [0.6, 0.6, 0.62]);
    }
  }
}

/** Dalles au sol (allées, aires bétonnées, héliport du camp) : { minX..maxZ, y, color }. */
function groundPads(acc, pads) {
  for (const p of pads) flatRoof(acc, p.minX, p.maxX, p.y, p.minZ, p.maxZ, p.color);
}

function treeGeometry() {
  // Arbre « unité » d'environ 4 m de haut : tronc + deux touffes (mis à l'échelle par instance).
  return mergeParts([
    { geo: cyl(0.16, 1.8, 0, 0.9, 0), color: [0.38, 0.26, 0.16] },
    { geo: new THREE.IcosahedronGeometry(1.5, 0).translate(0, 2.7, 0), color: [0.2, 0.5, 0.2] },
    { geo: new THREE.IcosahedronGeometry(1.0, 0).translate(0.3, 3.7, 0.1), color: [0.28, 0.58, 0.24] },
  ]);
}

/** Halo chaud au sol sous un lampadaire (dégradé radial généré, aucun asset). */
function glowTexture() {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,214,140,0.9)");
  gr.addColorStop(0.5, "rgba(255,190,100,0.3)");
  gr.addColorStop(1, "rgba(255,170,80,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- Panneaux de noms de rues : atlas de textes (canvas) + lames à deux faces ----

const CELL_W = 512, CELL_H = 64, ATLAS_COLS = 2;
const BLADE_LEN = 1.8, BLADE_H = 0.26;

/**
 * Atlas de textes : une cellule 512×64 par libellé. Null sans canvas (Node).
 * `style` : { bg, fg, border } ; un libellé vide donne une cellule unie (fond seul).
 */
function labelAtlas(names, style) {
  if (typeof document === "undefined" || !names.length) return null;
  const rows = Math.ceil(names.length / ATLAS_COLS), W = CELL_W * ATLAS_COLS, H = CELL_H * rows;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.textAlign = "center"; g.textBaseline = "middle";
  const cells = new Map();
  names.forEach((name, i) => {
    const col = i % ATLAS_COLS, row = Math.floor(i / ATLAS_COLS), x = col * CELL_W, y = row * CELL_H;
    g.fillStyle = style.bg; g.fillRect(x, y, CELL_W, CELL_H);
    if (name) {
      if (style.border) { g.strokeStyle = style.fg; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, CELL_W - 8, CELL_H - 8); }
      let size = 40;
      g.font = `bold ${size}px sans-serif`;
      while (g.measureText(name).width > CELL_W - 36 && size > 16) { size -= 2; g.font = `bold ${size}px sans-serif`; }
      g.fillStyle = style.fg; g.fillText(name, x + CELL_W / 2, y + CELL_H / 2 + 2);
    }
    cells.set(name, [col / ATLAS_COLS, 1 - (row + 1) * CELL_H / H, (col + 1) / ATLAS_COLS, 1 - row * CELL_H / H]); // u0, v0, u1, v1
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, cells };
}

const streetAtlas = (names) => labelAtlas(names, { bg: "#0b6a3a", fg: "#ffffff", border: true });

/** Boîte dont la face avant (normale `nx, nz` du mur) porte le libellé `cell` ; les autres faces sont unies (`blank`). */
function labelBox(acc, d, cell, blank, color) {
  const { minX: x0, maxX: x1, minY: y0, maxY: y1, minZ: z0, maxZ: z1 } = d;
  const bu = (blank[0] + blank[2]) / 2, bv = (blank[1] + blank[3]) / 2, B = [[bu, bv], [bu, bv], [bu, bv], [bu, bv]];
  const [u0, v0, u1, v1] = cell, T = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const front = (n) => (n ? T : B);
  quad(acc, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], front(d.nz > 0), color);
  quad(acc, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], front(d.nz < 0), color);
  quad(acc, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], front(d.nx > 0), color);
  quad(acc, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], front(d.nx < 0), color);
  quad(acc, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], B, color);
}

// ---- Panneau de stop : octogone texturé (canvas) ----

const STOP_Y = 2.3, STOP_R = 0.33;

function stopTexture() {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#808080"; g.fillRect(0, 0, 128, 128); // fond gris = dos du panneau
  const octagon = (r) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g[i ? "lineTo" : "moveTo"](64 + r * Math.cos(a), 64 - r * Math.sin(a)); } g.closePath(); };
  g.fillStyle = "#b81616"; octagon(64); g.fill();
  g.strokeStyle = "#ffffff"; g.lineWidth = 5; octagon(56); g.stroke();
  g.fillStyle = "#ffffff"; g.font = "bold 33px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("STOP", 64, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Octogone à plat (face avant +z, dos gris), centré à la hauteur du panneau. */
function stopPlateGeometry() {
  const acc = createAcc(), W = [1, 1, 1];
  const ctr = [0, STOP_Y, 0.05], back = [0, STOP_Y, 0.04];
  const ring = (z) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + i * Math.PI / 4; return { p: [STOP_R * Math.cos(a), STOP_Y + STOP_R * Math.sin(a), z], uv: [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)] }; });
  const f = ring(0.05), r = ring(0.04), G = [0.02, 0.02];
  for (let i = 0; i < 8; i++) {
    const a = f[i], b = f[(i + 1) % 8];
    tri(acc, ctr, a.p, b.p, [0.5, 0.5], a.uv, b.uv, W);
    const c = r[i], d = r[(i + 1) % 8];
    tri(acc, back, d.p, c.p, G, G, G, W);
  }
  return accToGeometry(acc);
}

/**
 * Deux lames par panneau d'angle (une par rue), à deux faces, parallèles à la rue qu'elles nomment,
 * lisibles depuis la rue transversale. `v` = rue qui court selon z (x constant), `h` = selon x.
 */
function addStreetBlades(acc, props, atlas) {
  const WHITE = [1, 1, 1];
  const face = (pts, [u0, v0, u1, v1], flip) => {
    const U = flip ? [u1, u0] : [u0, u1]; // u d'un bord à l'autre ; inversé pour la face arrière
    quad(acc, pts, [[U[0], v0], [U[1], v0], [U[1], v1], [U[0], v1]], WHITE);
  };
  for (const p of props) {
    if (p.type !== "sign" || !p.names) continue;
    const [sx, sz] = p.corner;
    const hl = BLADE_LEN / 2;
    if (p.names.v && atlas.cells.has(p.names.v)) { // rue selon z : lame le long de z, normale ±x
      const uv = atlas.cells.get(p.names.v), zc = p.z + sz * 0.8, y0 = p.y + 3.3, y1 = y0 + BLADE_H;
      const xa = p.x + 0.04, xb = p.x - 0.04, z0 = zc - hl, z1 = zc + hl;
      face([[xa, y0, z1], [xa, y0, z0], [xa, y1, z0], [xa, y1, z1]], uv, false);   // face +x : lue de droite à gauche en z
      face([[xb, y0, z0], [xb, y0, z1], [xb, y1, z1], [xb, y1, z0]], uv, false);   // face -x
    }
    if (p.names.h && atlas.cells.has(p.names.h)) { // rue selon x : lame le long de x, normale ±z
      const uv = atlas.cells.get(p.names.h), xc = p.x + sx * 0.8, y0 = p.y + 3.0, y1 = y0 + BLADE_H;
      const za = p.z + 0.04, zb = p.z - 0.04, x0 = xc - hl, x1 = xc + hl;
      face([[x0, y0, za], [x1, y0, za], [x1, y1, za], [x0, y1, za]], uv, false);   // face +z
      face([[x1, y0, zb], [x0, y0, zb], [x0, y1, zb], [x1, y1, zb]], uv, false);   // face -z
    }
  }
}

/** Toit à quatre pans : le faîtage est raccourci de la moitié de la largeur à chaque bout (pyramide si carré). */
function hipRoof(acc, x0, x1, z0, z1, y1, rh, axis, roofColor) {
  const swap = axis === "z";
  const m = (a, y, b) => (swap ? [b, y, a] : [a, y, b]);
  const [a0, a1, b0, b1] = swap ? [z0, z1, x0, x1] : [x0, x1, z0, z1];
  const bm = (b0 + b1) / 2, inset = Math.min((b1 - b0) / 2, (a1 - a0) / 2 - 0.01);
  const r0 = a0 + inset, r1 = a1 - inset, f = swap, Z4 = [ZERO, ZERO, ZERO, ZERO];
  const end = [roofColor[0] * 0.92, roofColor[1] * 0.92, roofColor[2] * 0.92];
  const t = (p, q, r, col) => (f ? tri(acc, p, r, q, ZERO, ZERO, ZERO, col) : tri(acc, p, q, r, ZERO, ZERO, ZERO, col));
  quad(acc, [m(a0, y1, b1), m(a1, y1, b1), m(r1, y1 + rh, bm), m(r0, y1 + rh, bm)], Z4, roofColor, f);
  quad(acc, [m(a1, y1, b0), m(a0, y1, b0), m(r0, y1 + rh, bm), m(r1, y1 + rh, bm)], Z4, roofColor, f);
  t(m(a1, y1, b1), m(a1, y1, b0), m(r1, y1 + rh, bm), end);
  t(m(a0, y1, b0), m(a0, y1, b1), m(r0, y1 + rh, bm), end);
}

/** Toit à un pan : bas côté b0 (z ou x minimal), haut côté b1 ; pignons et mur haut en couleur de mur. */
function shedRoof(acc, x0, x1, z0, z1, y1, rh, axis, roofColor, wallColor) {
  const swap = axis === "z";
  const m = (a, y, b) => (swap ? [b, y, a] : [a, y, b]);
  const [a0, a1, b0, b1] = swap ? [z0, z1, x0, x1] : [x0, x1, z0, z1];
  const f = swap, Z4 = [ZERO, ZERO, ZERO, ZERO];
  const t = (p, q, r) => (f ? tri(acc, p, r, q, ZERO, ZERO, ZERO, wallColor) : tri(acc, p, q, r, ZERO, ZERO, ZERO, wallColor));
  quad(acc, [m(a1, y1, b0), m(a0, y1, b0), m(a0, y1 + rh, b1), m(a1, y1 + rh, b1)], Z4, roofColor, f);   // pente
  quad(acc, [m(a0, y1, b1), m(a1, y1, b1), m(a1, y1 + rh, b1), m(a0, y1 + rh, b1)], Z4, wallColor, f);   // mur haut
  t(m(a1, y1, b1), m(a1, y1, b0), m(a1, y1 + rh, b1));
  t(m(a0, y1, b0), m(a0, y1, b1), m(a0, y1 + rh, b1));
}

/** Toit incliné selon `roof.type` : gable (défaut), hip, shed. */
function slopedRoof(acc, x0, x1, z0, z1, y1, roof, roofColor, wallColor) {
  if (roof.type === "hip") hipRoof(acc, x0, x1, z0, z1, y1, roof.h, roof.axis, roofColor);
  else if (roof.type === "shed") shedRoof(acc, x0, x1, z0, z1, y1, roof.h, roof.axis, roofColor, wallColor);
  else gableRoof(acc, x0, x1, z0, z1, y1, roof.h, roof.axis, roofColor, wallColor);
}

/** Jet d'un arroseur : 5 arcs fins (rubans en parabole) autour de l'axe, tournant avec l'instance. */
function sprayGeometry() {
  const acc = createAcc(), W = [1, 1, 1], N = 8, ARMS = 5;
  for (let k = 0; k < ARMS; k++) {
    const a = (k / ARMS) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), px = -sa * 0.04, pz = ca * 0.04;
    const P = (i) => { const t = i / N, r = 0.2 + 3.3 * t; return [r * ca, 0.12 + 4.8 * t * (1 - t), r * sa]; }; // parabole : sommet ≈ 1,3 m à mi-portée (3,5 m)
    for (let i = 0; i < N; i++) {
      const p0 = P(i), p1 = P(i + 1);
      quad(acc, [[p0[0] - px, p0[1], p0[2] - pz], [p0[0] + px, p0[1], p0[2] + pz], [p1[0] + px, p1[1], p1[2] + pz], [p1[0] - px, p1[1], p1[2] - pz]], [ZERO, ZERO, ZERO, ZERO], W);
    }
  }
  return accToGeometry(acc);
}

function accToGeometry(acc) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(acc.pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(acc.nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(acc.uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(acc.col, 3));
  g.computeBoundingSphere();
  return g;
}

// ---- Texture de fenêtres (canvas) ------------------------------------------

const FACADE_STYLE_LIST = ["punched", "curtain", "ribbon", "narrow", "brick", "fins", "loft", "mosaic", "louvre"];
const D5_PATTERNS = ["brick", "fins", "loft", "mosaic", "louvre"]; // motifs de D5 (`wallPatternTextures`), créés seulement s'ils sont utilisés (`opts.patterns`)

/**
 * Textures de façade, une paire (jour, éclairage de nuit) par motif. Même grille que toujours : 8 × 8 cases, une rangée par
 * étage (3,5 m) et une colonne tous les 4 m, pour que les étages restent alignés.
 *  - punched : grandes fenêtres percées ;  curtain : mur-rideau (vitrage presque continu, meneaux fins) ;
 *  - ribbon : bandeaux de vitrage continus d'un étage ;  narrow : petites fenêtres hautes (bâti ancien).
 */
function facadeTextures(seed = 7, used = new Set()) {
  if (typeof document === "undefined") return null;
  const size = CELLS * 32;
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const tex = (canvas) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const out = {};
  for (const style of FACADE_STYLE_LIST) {
    if (D5_PATTERNS.includes(style)) { if (used.has(style)) out[style] = wallPatternTextures(style); continue; } // pixels purs de D5, même grille 8 × 8 cases de 32 px
    const make = () => { const c = document.createElement("canvas"); c.width = c.height = size; return c; };
    const day = make(), night = make(), d = day.getContext("2d"), n = night.getContext("2d");
    d.fillStyle = "#ffffff"; d.fillRect(0, 0, size, size);
    n.fillStyle = "#000000"; n.fillRect(0, 0, size, size);
    const glow = () => (rnd() < 0.7 ? "#ffd48a" : "#bcd8ff");
    const pane = (x, y, w, h, color, lit) => { d.fillStyle = color; d.fillRect(x, y, w, h); if (rnd() < lit) { n.fillStyle = glow(); n.fillRect(x, y, w, h); } };
    for (let j = 0; j < CELLS; j++) {
      if (style === "ribbon") {
        for (let k = 0; k < 4; k++) pane(k * 64 + 2, j * 32 + 8, 60, 16, "#8fb0cf", 0.4); // 4 tronçons continus par étage
        continue;
      }
      for (let i = 0; i < CELLS; i++) {
        if (style === "punched") pane(i * 32 + 6, j * 32 + 7, 20, 17, "#9bb6d2", 0.4);
        else if (style === "curtain") pane(i * 32 + 1, j * 32 + 5, 30, 21, "#7fa0bd", 0.45);
        else pane(i * 32 + 10, j * 32 + 5, 12, 21, "#6f8aa5", 0.4); // narrow
      }
    }
    out[style] = { map: tex(day), emissive: tex(night) };
  }
  return out;
}

// ---- Props instanciés ------------------------------------------------------

function mergeParts(parts) {
  const pos = [], nor = [], col = [];
  for (const { geo, color } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) col.push(color[0], color[1], color[2]);
    if (g !== geo) g.dispose();
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return out;
}

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r, h, x, y, z) => new THREE.CylinderGeometry(r, r, h, 8).translate(x, y, z);

const GEOS = {
  lampPole: () => mergeParts([
    { geo: cyl(0.08, 7, 0, 3.5, 0), color: [0.22, 0.24, 0.26] },
    { geo: box(0.12, 0.12, 1.6, 0, 7, 0.8), color: [0.22, 0.24, 0.26] },
  ]),
  lampHead: () => mergeParts([{ geo: box(0.35, 0.15, 0.7, 0, 6.9, 1.5), color: [1, 1, 1] }]),
  sign: () => mergeParts([
    { geo: cyl(0.04, 3.7, 0, 1.85, 0), color: [0.5, 0.5, 0.52] },
  ]),
  bench: () => mergeParts([
    { geo: box(1.6, 0.08, 0.45, 0, 0.45, 0), color: [0.45, 0.3, 0.18] },
    { geo: box(1.6, 0.4, 0.06, 0, 0.7, -0.2), color: [0.45, 0.3, 0.18] },
    { geo: box(0.08, 0.45, 0.4, -0.7, 0.22, 0), color: [0.2, 0.2, 0.22] },
    { geo: box(0.08, 0.45, 0.4, 0.7, 0.22, 0), color: [0.2, 0.2, 0.22] },
  ]),
};

function instanced(geo, material, list) {
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, list.length));
  const dummy = new THREE.Object3D();
  list.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.heading, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.count = list.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false; // les instances couvrent toute la ville
  return mesh;
}

// ---- Assemblage ------------------------------------------------------------

export function createCityMeshes(buildings, props, parks = [], grounds = []) {
  const wallsBy = Object.fromEntries(FACADE_STYLE_LIST.map((k) => [k, createAcc()])); // un maillage de murs par motif de façade
  const roofs = createAcc(), plainWalls = createAcc(); // plainWalls : hangars, bunkers... sans fenêtres
  for (const b of buildings) {
    const offU = (b.seed % CELLS) / CELLS, offV = (Math.floor(b.seed / CELLS) % CELLS) / CELLS;
    b.tiers.forEach((t, i) => {
      const x0 = b.cx - t.w / 2, x1 = b.cx + t.w / 2, z0 = b.cz - t.d / 2, z1 = b.cz + t.d / 2;
      boxWalls(b.plain ? plainWalls : (wallsBy[b.facade] ?? wallsBy.punched), x0, x1, t.y0, t.y1, z0, z1, b.y, b.color, offU, offV);
      const last = i === b.tiers.length - 1;
      if (last && b.roof) slopedRoof(roofs, x0, x1, z0, z1, t.y1, b.roof, b.roofColor, b.color);
      else flatRoof(roofs, x0, x1, t.y1, z0, z1, b.roofColor);
    });
  }

  const beaconPos = rooftopMeshes(roofs, buildings);
  // Détails de façade : enseignes avec nom de commerce (atlas), vitrines ouvertes éclairées la nuit.
  const shopLabels = [...new Set(buildings.flatMap((b) => (b.details ?? []).filter((d) => d.label).map((d) => d.label)))].sort();
  const shopAtlas = labelAtlas(["", ...shopLabels], { bg: "#ffffff", fg: "#141414", border: false });
  const blank = shopAtlas?.cells.get("");
  const neon = createAcc(), glass = createAcc();
  for (const b of buildings) {
    for (const d of b.details ?? []) {
      if (d.lit) {
        if (shopAtlas) labelBox(neon, d, shopAtlas.cells.get(d.label) ?? blank, blank, d.color);
        else solidBox(neon, d.minX, d.maxX, d.minY, d.maxY, d.minZ, d.maxZ, d.color);
      } else if (d.type === "shopfront" && d.open) solidBox(glass, d.minX, d.maxX, d.minY, d.maxY, d.minZ, d.maxZ, [1, 1, 1]);
      else solidBox(roofs, d.minX, d.maxX, d.minY, d.maxY, d.minZ, d.maxZ, d.color);
    }
  }
  const ground = createAcc();
  parkGround(ground, parks);
  groundPads(ground, grounds);

  const facadeTex = facadeTextures(7, new Set(buildings.map((b) => b.facade)));
  const wallMats = {}, wallMeshes = [];
  for (const style of FACADE_STYLE_LIST) {
    if (!wallsBy[style].pos.length && style !== "punched") continue; // pas de maillage vide (sauf `city-walls`, toujours là)
    wallMats[style] = new THREE.MeshLambertMaterial({
      vertexColors: true, map: facadeTex?.[style].map ?? null, emissive: 0xffffff, emissiveMap: facadeTex?.[style].emissive ?? null, emissiveIntensity: 0,
    });
    const m = new THREE.Mesh(accToGeometry(wallsBy[style]), wallMats[style]);
    m.name = style === "punched" ? "city-walls" : `city-walls-${style}`; // « city-walls » = motif percé, comme avant
    wallMeshes.push(m);
  }
  const roofMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const roofMesh = new THREE.Mesh(accToGeometry(roofs), roofMat);
  roofMesh.name = "city-roofs";
  const plainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const plainMesh = plainWalls.pos.length ? new THREE.Mesh(accToGeometry(plainWalls), plainMat) : null;
  if (plainMesh) plainMesh.name = "city-walls-plain";
  for (const m of [...wallMeshes, roofMesh, plainMesh]) { if (!m) continue; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }

  const groundMat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const groundMesh = new THREE.Mesh(accToGeometry(ground), groundMat);
  groundMesh.name = "city-parks"; groundMesh.receiveShadow = true; groundMesh.frustumCulled = false;

  const neonMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x777777, map: shopAtlas?.tex ?? null }); // enseignes : plus vives la nuit
  const neonMesh = new THREE.Mesh(accToGeometry(neon), neonMat);
  neonMesh.name = "city-neon"; neonMesh.frustumCulled = false;
  const glassMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x213448 }); // vitrines ouvertes : sombres le jour, chaudes la nuit
  const glassMesh = new THREE.Mesh(accToGeometry(glass), glassMat);
  glassMesh.name = "city-shopglass"; glassMesh.frustumCulled = false;

  // Panneaux de noms de rues (une seule géométrie fusionnée, atlas de textes).
  const names = [...new Set(props.filter((p) => p.type === "sign" && p.names).flatMap((p) => [p.names.v, p.names.h]).filter(Boolean))].sort();
  const atlas = streetAtlas(names);
  const bladeAcc = createAcc();
  if (atlas) addStreetBlades(bladeAcc, props, atlas);
  const bladeMat = new THREE.MeshLambertMaterial({ map: atlas?.tex ?? null, color: 0xffffff, emissive: 0xffffff, emissiveMap: atlas?.tex ?? null, emissiveIntensity: 0.18 });
  const bladeMesh = atlas ? new THREE.Mesh(accToGeometry(bladeAcc), bladeMat) : null;
  if (bladeMesh) { bladeMesh.name = "city-street-names"; bladeMesh.frustumCulled = false; }

  const propMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const headMat = new THREE.MeshBasicMaterial({ color: 0x999999 });
  const of = (type) => props.filter((p) => p.type === type);
  const lamps = of("lamp");
  const poles = instanced(GEOS.lampPole(), propMat, lamps);
  const heads = instanced(GEOS.lampHead(), headMat, lamps);
  const signs = instanced(GEOS.sign(), propMat, of("sign"));
  const stopTex = stopTexture();
  const stopMat = new THREE.MeshLambertMaterial({ map: stopTex, vertexColors: true, color: stopTex ? 0xffffff : 0xb81616 });
  const stops = instanced(stopPlateGeometry(), stopMat, of("sign").filter((p) => p.stop !== false)); // pas d'octogone STOP aux carrefours à feux (`stop: false`)
  stops.name = "city-stop-signs";
  const benches = instanced(GEOS.bench(), propMat, of("bench"));
  poles.name = "city-lamp-poles"; heads.name = "city-lamp-heads"; signs.name = "city-signs"; benches.name = "city-benches";

  // Arbres (instances avec échelle, rotation et teinte variables) et balises rouges des antennes.
  const trees = [...parks.flatMap((p) => p.trees), ...buildings.flatMap((b) => b.garden ?? [])].filter((t) => t.species !== "palm"); // parcs + jardins des villas (les palmiers sont dessinés par palms.js)
  const treeMesh = new THREE.InstancedMesh(treeGeometry(), propMat, Math.max(1, trees.length));
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  trees.forEach((t, i) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, (i * 2.399) % (Math.PI * 2), 0);
    dummy.scale.setScalar(t.h / 4);
    dummy.updateMatrix();
    treeMesh.setMatrixAt(i, dummy.matrix);
    treeMesh.setColorAt(i, tint.setRGB(0.8 + ((i * 37) % 30) / 100, 0.9 + ((i * 53) % 20) / 100, 0.8 + ((i * 29) % 25) / 100));
  });
  treeMesh.count = trees.length;
  treeMesh.instanceMatrix.needsUpdate = true;
  if (treeMesh.instanceColor) treeMesh.instanceColor.needsUpdate = true;
  treeMesh.frustumCulled = false; treeMesh.name = "city-trees";

  // Halos au sol sous les lampadaires : visibles seulement la nuit (rien sans canvas, ex. sous Node).
  const glowTex = glowTexture();
  const poolMat = new THREE.MeshBasicMaterial({
    map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const poolMesh = glowTex ? instanced(
    new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), poolMat,
    lamps.map((l) => ({ x: l.x + Math.sin(l.heading) * 1.5, y: l.y + 0.15, z: l.z + Math.cos(l.heading) * 1.5, heading: 0 })),
  ) : null;
  if (poolMesh) { poolMesh.name = "city-lamp-pools"; poolMesh.visible = false; poolMesh.renderOrder = 2; }

  // Arroseurs : un jet par parc et par villa des Hauteurs, visible seulement le matin (niveau piloté par l'heure et la météo).
  const spots = sprinklerSpots(buildings, parks);
  const sprayMat = new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const sprayMesh = new THREE.InstancedMesh(sprayGeometry(), sprayMat, Math.max(1, spots.length));
  sprayMesh.count = spots.length; sprayMesh.frustumCulled = false; sprayMesh.visible = false; sprayMesh.name = "city-sprinklers";
  const sprayDummy = new THREE.Object3D();
  let sprayTime = 0, sprayLevel = 0;
  function poseSprinklers() {
    spots.forEach((p, i) => {
      sprayDummy.position.set(p.x, p.y + 0.06, p.z);
      sprayDummy.rotation.set(0, sprayTime * 1.4 + i * 0.7, 0);
      sprayDummy.updateMatrix();
      sprayMesh.setMatrixAt(i, sprayDummy.matrix);
    });
    sprayMesh.instanceMatrix.needsUpdate = true;
  }
  poseSprinklers();

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x401010 });
  const beaconMesh = instanced(new THREE.BoxGeometry(0.5, 0.5, 0.5), beaconMat, beaconPos.map((b) => ({ ...b, heading: 0 })));
  beaconMesh.name = "city-beacons";

  const group = new THREE.Group();
  group.name = "city";
  if (plainMesh) group.add(plainMesh);
  group.add(...wallMeshes, roofMesh, groundMesh, neonMesh, glassMesh, stops, poles, heads, signs, benches, treeMesh, beaconMesh);
  if (poolMesh) group.add(poolMesh);
  if (bladeMesh) group.add(bladeMesh);
  group.add(sprayMesh);

  const dayHead = new THREE.Color(0x999999), nightHead = new THREE.Color(1.0, 0.85, 0.5);
  const dayGlass = new THREE.Color(0x213448), nightGlass = new THREE.Color(0.8, 0.6, 0.34);
  const dayBeacon = new THREE.Color(0x401010), nightBeacon = new THREE.Color(1.0, 0.1, 0.1);
  /** `n` : 0 (jour) .. 1 (nuit) : fenêtres et lampadaires s'allument. */
  function setNight(n) {
    for (const m of Object.values(wallMats)) m.emissiveIntensity = n;
    headMat.color.copy(dayHead).lerp(nightHead, n);
    beaconMat.color.copy(dayBeacon).lerp(nightBeacon, n);
    neonMat.color.setScalar(0.47 + 0.53 * n);
    glassMat.color.copy(dayGlass).lerp(nightGlass, n);
    poolMat.opacity = 0.8 * n;
    if (poolMesh) poolMesh.visible = n > 0.02;
  }
  setNight(0);

  function dispose() {
    group.removeFromParent();
    group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    for (const m of [...Object.values(wallMats), roofMat, plainMat, groundMat, neonMat, glassMat, poolMat, bladeMat, stopMat, sprayMat, propMat, headMat, beaconMat]) m.dispose();
    glowTex?.dispose(); atlas?.tex.dispose(); shopAtlas?.tex.dispose(); stopTex?.dispose();
    if (facadeTex) for (const t of Object.values(facadeTex)) { t.map.dispose(); t.emissive.dispose(); }
  }

  /** Niveau des arroseurs 0..1 (0 = cachés). */
  function setSprinklers(level) { sprayLevel = level; sprayMat.opacity = 0.5 * level; sprayMesh.visible = level > 0.02 && spots.length > 0; }
  /** Fait tourner les jets ; ne coûte rien quand ils sont cachés. */
  function tick(dt) { if (!sprayMesh.visible) return; sprayTime += dt; poseSprinklers(); }

  return { group, setNight, setSprinklers, tick, sprinklerCount: spots.length, getSprinklerLevel: () => sprayLevel, setHours: (h) => setNight(nightFactor(h)), dispose };
}

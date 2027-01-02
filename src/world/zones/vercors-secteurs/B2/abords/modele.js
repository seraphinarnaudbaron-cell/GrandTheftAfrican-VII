// Modèles des abords (Noé), créés en code. Chaque ligne suit le terrain par tronçons d'environ 1 m.
// Fonctions pures : elles remplissent un tampon (position, couleur) et des boîtes de collision.
import { LIGNES, PORTAILS } from "./donnees.js";
import * as THREE from "../../../../../render/three.js";

const C = { parpaing: [0x8b8883, 0x97938d, 0x827f7a], beton: [0xa5a29b, 0x9b988f, 0xaeaaa2], blanc: [0xdedad0, 0xd6d2c8], couvertine: 0xa9a59c, haie: [0x3f6330, 0x486f35, 0x395a2c], gabion: [0x9a958a, 0x7f7b73, 0xb0aa9c], metal: 0x8f969a, vert: 0x2f5743, gris: 0x7d8489, pierre: 0xa29c8f, piquet: 0x5d4630 };
export const HAUTEUR = { parpaing: 0.9, beton: 1.35, mur_blanc: 1.05, haie: 1.5, gabion: 0.6, grillage: 1.6, portail: 1.6 };
export const EPAISSEUR = { parpaing: 0.22, beton: 0.3, mur_blanc: 0.25, haie: 0.8, gabion: 0.6, grillage: 0.06, portail: 0.1 };

const _c = new THREE.Color();
/** Prisme de p à q (points [x, z]), pied et sommet propres à chaque bout : suit la pente. Sans le dessous. */
function prisme(t, p, q, ep, y0p, y1p, y0q, y1q, couleur) {
  const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * ep / 2, nz = (dx / l) * ep / 2;
  const v = (s, c, y) => { const b = s ? q : p; return [b[0] + c * nx, y, b[1] + c * nz]; };
  const a = v(0, 1, y0p), b = v(1, 1, y0q), c = v(1, 1, y1q), d = v(0, 1, y1p), e = v(0, -1, y0p), f = v(1, -1, y0q), g = v(1, -1, y1q), h = v(0, -1, y1p);
  _c.setHex(couleur);
  for (const [i, j, k, m] of [[a, b, c, d], [f, e, h, g], [b, f, g, c], [e, a, d, h], [d, c, g, h]])
    for (const s of [i, j, k, i, k, m]) { t.pos.push(s[0], s[1], s[2]); t.col.push(_c.r, _c.g, _c.b); }
}
const mel = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
/** Découpe un segment en tronçons d'au plus `pas` mètres. */
function troncons(a, b, pas) { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas)); return Array.from({ length: n }, (_, i) => [mel(a, b, i / n), mel(a, b, (i + 1) / n)]); }
const poteau = (t, p, ep, y0, y1, couleur) => prisme(t, [p[0] - ep / 2, p[1]], [p[0] + ep / 2, p[1]], ep, y0, y1, y0, y1, couleur);
/** Bande entre les hauteurs relatives h0 et h1 au-dessus du sol. */
const bande = (t, sol, p, q, ep, h0, h1, couleur) => { const yp = sol(p[0], p[1]), yq = sol(q[0], q[1]); prisme(t, p, q, ep, yp + h0, yp + h1, yq + h0, yq + h1, couleur); };

const DESSIN = {
  parpaing(t, a, b, sol) {
    troncons(a, b, 0.5).forEach(([p, q], i) => { for (let r = 0; r < 4; r++) bande(t, sol, p, q, EPAISSEUR.parpaing, r ? r * 0.225 : -0.4, (r + 1) * 0.225 - 0.012, C.parpaing[(i + r * 2) % 3]); });
    const n = troncons(a, b, 2);
    for (const [p, q] of n) { const y = sol(p[0], p[1]); poteau(t, p, 0.08, y + 0.85, y + 1.55, C.piquet); for (const h of [1.15, 1.45]) bande(t, sol, p, q, 0.015, h, h + 0.02, C.metal); }
  },
  beton(t, a, b, sol) { troncons(a, b, 1).forEach(([p, q], i) => bande(t, sol, p, q, EPAISSEUR.beton, -0.4, HAUTEUR.beton, C.beton[Math.floor(i / 3) % 3])); },
  mur_blanc(t, a, b, sol) { troncons(a, b, 1).forEach(([p, q], i) => { bande(t, sol, p, q, EPAISSEUR.mur_blanc, -0.4, 0.97, C.blanc[Math.floor(i / 4) % 2]); bande(t, sol, p, q, 0.34, 0.97, HAUTEUR.mur_blanc, C.couvertine); }); },
  haie(t, a, b, sol) { troncons(a, b, 0.7).forEach(([p, q], i) => bande(t, sol, p, q, EPAISSEUR.haie + (i % 3) * 0.04, -0.2, HAUTEUR.haie - (i % 2) * 0.05, C.haie[i % 3])); },
  gabion(t, a, b, sol) { troncons(a, b, 0.3).forEach(([p, q], i) => { for (let r = 0; r < 3; r++) bande(t, sol, p, q, EPAISSEUR.gabion - ((i + r) % 2) * 0.05, r ? r * 0.2 : -0.3, (r + 1) * 0.2 - 0.015, C.gabion[(i * 2 + r) % 3]); }); },
  grillage(t, a, b, sol) {
    for (const [p, q] of troncons(a, b, 2.5)) {
      for (const x of [p, q]) { const y = sol(x[0], x[1]); poteau(t, x, 0.07, y - 0.3, y + 1.65, C.metal); }
      for (const [r, s] of troncons(p, q, 1.25)) for (const h of [0.15, 0.8, 1.45]) bande(t, sol, r, s, 0.02, h, h + 0.03, C.metal);
      for (const [r] of troncons(p, q, 0.2)) { const y = sol(r[0], r[1]); poteau(t, r, 0.014, y + 0.12, y + HAUTEUR.grillage, C.metal); }
    }
  },
};

function portail(t, o, sol) {
  const c = C[o.couleur], l = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
  for (const p of [o.a, o.b]) { const y = sol(p[0], p[1]); poteau(t, p, 0.4, y - 0.3, y + 1.75, C.pierre); poteau(t, p, 0.5, y + 1.75, y + 1.85, C.couvertine); }
  let p = o.a, q = o.b;
  if (o.ouvert) { const d = Math.hypot(o.vers[0] - o.a[0], o.vers[1] - o.a[1]); p = o.a; q = mel(o.a, o.vers, Math.min(1, l / d)); }
  else { p = mel(o.a, o.b, 0.3 / l); q = mel(o.a, o.b, 1 - 0.3 / l); }
  for (const h of [0.15, 1.45]) bande(t, sol, p, q, 0.07, h, h + 0.1, c);
  for (const [r] of troncons(p, q, 0.18)) { const y = sol(r[0], r[1]); poteau(t, r, 0.04, y + 0.15, y + 1.55, c); }
  return [p, q];
}

/** { geometry, boites, stats } pour les lignes et portails donnés, posés sur `sol(x, z)`. */
export function construireAbords(sol, lignes = LIGNES, portails = PORTAILS) {
  const t = { pos: [], col: [] }, boites = [], parType = {};
  const bloque = (a, b, type) => {
    for (const [p, q] of troncons(a, b, 0.5)) {
      const r = Math.max(EPAISSEUR[type], 0.2) / 2, y0 = Math.min(sol(p[0], p[1]), sol(q[0], q[1])), y1 = Math.max(sol(p[0], p[1]), sol(q[0], q[1]));
      boites.push({ minX: Math.min(p[0], q[0]) - r, maxX: Math.max(p[0], q[0]) + r, minY: y0 - 0.3, maxY: y1 + HAUTEUR[type], minZ: Math.min(p[1], q[1]) - r, maxZ: Math.max(p[1], q[1]) + r });
    }
  };
  for (const o of lignes) {
    for (let i = 0; i + 1 < o.pts.length; i++) { DESSIN[o.type](t, o.pts[i], o.pts[i + 1], sol); bloque(o.pts[i], o.pts[i + 1], o.type); }
    parType[o.type] = (parType[o.type] || 0) + 1;
  }
  for (const o of portails) {
    const [p, q] = portail(t, o, sol); bloque(p, q, "portail");
    for (const x of [o.a, o.b]) bloque([x[0] - 0.05, x[1]], [x[0] + 0.05, x[1]], "portail");
    parType.portail = (parType.portail || 0) + 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(t.pos, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(t.col, 3));
  if (t.pos.length) geometry.computeVertexNormals();
  return { geometry, boites, stats: { lignes: lignes.length, portails: portails.length, parType, triangles: t.pos.length / 9 } };
}

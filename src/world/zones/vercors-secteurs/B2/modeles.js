// Modèles d'origine du hameau B2 (Noé) : créés par le projet, en code, aucun fichier ni texture importés.
// Fonctions pures : elles ne font que remplir des listes de sommets (position, couleur), testables sous Node.
// Repère local d'un objet : x = largeur, z = profondeur, y = hauteur ; `rot` autour de Y (radians).
import * as THREE from "../../../../render/three.js";

export const EMPRISES = { ferme: [12, 8], grange: [10, 7], abri: [5, 4], puits: [2, 2], botte_foin: [1.6, 1.6], tas_bois: [2.4, 1], charrette: [3, 1.8], abreuvoir: [2, 0.8] };
const C = { crepi: 0xd9ceb6, pierre: 0x8d877b, pierre2: 0x9d968a, bois: 0x6e4f34, bois2: 0x805d3d, toit: 0x4a4f57, tuile: 0x7d4a38, volet: 0x4f6b4a, porte: 0x4a3322, vitre: 0x26333f, foin: 0xc9a94f, eau: 0x2a3b44, terre: 0x7a5f40, ble: 0xb89d4c, piquet: 0x5d4630, tronc: 0x5a4230, feuille: 0x4d7a35, feuille2: 0x628c3c, haie: 0x3f6330, chemin: 0x8a7458, haie2: 0x4a7036, pomme: 0x7f9a3f };

/** Accumulateur de triangles non indexés avec couleur par sommet. */
export function tampon() { return { pos: [], col: [] }; }
const _c = new THREE.Color();
function tri(t, a, b, c, couleur) { _c.setHex(couleur); for (const p of [a, b, c]) { t.pos.push(p[0], p[1], p[2]); t.col.push(_c.r, _c.g, _c.b); } }
const quad = (t, a, b, c, d, couleur) => { tri(t, a, b, c, couleur); tri(t, a, c, d, couleur); };
/** Place un point local dans le monde. */
const monde = (o) => { const co = Math.cos(o.rot || 0), si = Math.sin(o.rot || 0), e = o.echelle || 1; return (x, y, z) => [o.x + (x * co + z * si) * e, y, o.z + (-x * si + z * co) * e]; };

/** Boîte (x0..x1, y0..y1, z0..z1) en repère local, faces vers l'extérieur (sans le dessous). */
function boite(t, P, x0, x1, y0, y1, z0, z1, c) {
  quad(t, P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), c);
  quad(t, P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), c);
  quad(t, P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), c);
  quad(t, P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), c);
  quad(t, P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), c);
}
/** Toit à deux pans (faîtage selon x) avec débord, et les deux pignons. */
function toit(t, P, L, p, y, h, couleur, pignon, debord = 0.6) {
  const x = L / 2 + debord, z = p / 2 + debord, yb = y - (debord * h) / (p / 2);
  quad(t, P(-x, yb, z), P(x, yb, z), P(x, y + h, 0), P(-x, y + h, 0), couleur);
  quad(t, P(x, yb, -z), P(-x, yb, -z), P(-x, y + h, 0), P(x, y + h, 0), couleur);
  tri(t, P(L / 2, y, p / 2), P(L / 2, y, -p / 2), P(L / 2, y + h, 0), pignon);
  tri(t, P(-L / 2, y, -p / 2), P(-L / 2, y, p / 2), P(-L / 2, y + h, 0), pignon);
}
/** Hauteurs du terrain sous l'emprise : { bas, haut }. */
export function assise(o, sol) {
  const [L, p] = EMPRISES[o.modele], P = monde(o); let bas = Infinity, haut = -Infinity;
  for (const i of [-0.5, 0, 0.5]) for (const j of [-0.5, 0, 0.5]) { const q = P(i * L, 0, j * p), h = sol(q[0], q[2]); bas = Math.min(bas, h); haut = Math.max(haut, h); }
  return { bas, haut };
}

function batiment(t, o, sol, { mur, couvre, hMur, hToit, fenetres }) {
  const [L, p] = EMPRISES[o.modele], P = monde(o), { bas, haut } = assise(o, sol), y = haut + 0.15, e = o.echelle || 1;
  boite(t, P, -L / 2 - 0.1, L / 2 + 0.1, bas - 0.4, y, -p / 2 - 0.1, p / 2 + 0.1, C.pierre);   // soubassement qui rattrape la pente
  boite(t, P, -L / 2, L / 2, y, y + hMur * e, -p / 2, p / 2, mur);
  toit(t, P, L, p, y + hMur * e, hToit * e, couvre, o.modele === "ferme" ? C.bois2 : mur);
  // La porte est au niveau du sol devant la façade (dans le soubassement quand la pente le découvre) : le chemin y arrive de plain-pied.
  const seuil = P(0, 0, p / 2 + 0.2), sp = sol(seuil[0], seuil[2]);
  boite(t, P, -0.7, 0.7, sp, sp + 2.2 * e, p / 2, p / 2 + 0.18, C.porte);
  for (let niveau = 0; niveau < fenetres; niveau++) for (const fx of [-L / 3, L / 3]) for (const face of [1, -1]) {
    const y0 = y + (0.9 + niveau * 2.5) * e, z0 = face * (p / 2), z1 = face * (p / 2 + 0.06);
    boite(t, P, fx - 0.55, fx + 0.55, y0, y0 + 1.1 * e, Math.min(z0, z1), Math.max(z0, z1), C.vitre);
    for (const s of [-1, 1]) boite(t, P, fx + s * 0.6 - 0.04 + s * 0.26 - 0.26, fx + s * 0.6 - 0.04 + s * 0.26 + 0.26, y0, y0 + 1.1 * e, Math.min(z0, face * (p / 2 + 0.1)), Math.max(z0, face * (p / 2 + 0.1)), C.volet);
  }
  if (o.modele === "ferme") boite(t, P, L / 4, L / 4 + 0.7, y + hMur * e, y + (hMur + hToit + 0.5) * e, -0.9, -0.2, C.pierre2);   // cheminée
}

/** Segment (clôture ou muret) qui suit le terrain, de (x, z) à (x2, z2). */
function segment(t, o, sol) {
  const dx = o.x2 - o.x, dz = o.z2 - o.z, L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / (o.modele === "muret" ? 2 : 2.5)));
  const nx = -dz / L, nz = dx / L, pt = (u, d) => [o.x + dx * u + nx * d, o.z + dz * u + nz * d];
  const bloc = (u0, u1, d, y0, y1, c) => {   // prisme incliné entre deux abscisses, hauteurs relatives au terrain
    const v = [pt(u0, -d), pt(u1, -d), pt(u1, d), pt(u0, d)], h0 = sol(...pt(u0, 0)), h1 = sol(...pt(u1, 0)), hs = [h0, h1, h1, h0];
    const b = v.map((q, i) => [q[0], hs[i] + y0, q[1]]), s = v.map((q, i) => [q[0], hs[i] + y1, q[1]]);
    quad(t, s[0], s[3], s[2], s[1], c);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(t, b[i], s[i], s[j], b[j], c); }
  };
  for (let i = 0; i < n; i++) {
    if (o.modele === "muret") bloc(i / n, (i + 1) / n, 0.25, -0.3, 0.85 + (i % 3) * 0.06, i % 2 ? C.pierre : C.pierre2);
    else { for (const h of [0.55, 0.95]) bloc(i / n, (i + 1) / n, 0.03, h, h + 0.1, C.bois2); bloc(i / n, i / n + 0.12 / L, 0.07, -0.3, 1.15, C.piquet); }
  }
  if (o.modele === "cloture") bloc(1 - 0.12 / L, 1, 0.07, -0.3, 1.15, C.piquet);
}

/** Champ drapé sur le terrain, en bandes (sillons). `largeur` selon x local, `profondeur` selon z local. */
function champ(t, o, sol) {
  const P = monde(o), nx = Math.ceil(o.largeur / 2), nz = Math.ceil(o.profondeur / 2);
  const v = (i, j) => { const q = P(-o.largeur / 2 + (o.largeur * i) / nx, 0, -o.profondeur / 2 + (o.profondeur * j) / nz); return [q[0], sol(q[0], q[2]) + 0.12, q[2]]; };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) quad(t, v(i, j), v(i, j + 1), v(i + 1, j + 1), v(i + 1, j), i % 2 ? C.terre : C.ble);
}

/** Houppier : octaèdre aplati, 8 triangles. */
function houppier(t, x, y, z, r, ry, c, tourne) {
  const eq = [0, 1, 2, 3].map((i) => { const a = tourne + (i * Math.PI) / 2; return [x + Math.cos(a) * r, y, z - Math.sin(a) * r]; });
  for (let i = 0; i < 4; i++) { const a = eq[i], b = eq[(i + 1) % 4]; tri(t, a, b, [x, y + ry, z], c); tri(t, b, a, [x, y - ry, z], c); }
}
/** Feuillu (grand) ou fruitier (petit, verger). Tronc + deux houppiers croisés. */
function arbre(t, o, sol) {
  const petit = o.modele === "fruitier", e = o.echelle || 1, h = sol(o.x, o.z), P = monde(o);
  const tr = petit ? 0.14 : 0.24, ht = (petit ? 1.4 : 2.6) * e, r = (petit ? 1.3 : 2.3) * e;
  boite(t, P, -tr, tr, h - 0.3, h + ht, -tr, tr, C.tronc);
  houppier(t, o.x, h + ht + r * 0.6, o.z, r, r * 0.95, petit ? C.pomme : C.feuille, o.rot || 0);
  houppier(t, o.x, h + ht + r * 1.0, o.z, r * 0.8, r * 0.85, petit ? C.feuille2 : C.feuille2, (o.rot || 0) + Math.PI / 4);
}
/** Haie : touffes chevauchantes de (x, z) à (x2, z2), qui suivent le terrain. */
function haie(t, o, sol) {
  const L = Math.hypot(o.x2 - o.x, o.z2 - o.z), n = Math.max(2, Math.ceil(L / 0.9) + 1);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), x = o.x + (o.x2 - o.x) * u, z = o.z + (o.z2 - o.z) * u;
    houppier(t, x, sol(x, z) + 0.6, z, 0.8 + (i % 3) * 0.07, 0.85 + (i % 2) * 0.12, i % 2 ? C.haie : C.haie2, i * 0.7);
  }
}

/** Chemin de terre de 1,3 m, drapé sur le terrain, de (x, z) à (x2, z2). */
function chemin(t, o, sol) {
  const dx = o.x2 - o.x, dz = o.z2 - o.z, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L)), nx = (-dz / L) * 0.65, nz = (dx / L) * 0.65;
  const v = (i, s) => { const x = o.x + (dx * i) / n + nx * s, z = o.z + (dz * i) / n + nz * s; return [x, sol(x, z) + 0.1, z]; };
  for (let i = 0; i < n; i++) quad(t, v(i, -1), v(i, 1), v(i + 1, 1), v(i + 1, -1), C.chemin);
}
/** Portail ouvert : deux poteaux à ±1,2 m et un vantail rabattu vers l'intérieur (-z local). */
function portail(t, o, sol) {
  const P = monde(o);
  for (const s of [-1, 1]) { const q = P(s * 1.2, 0, 0), h = sol(q[0], q[2]); boite(t, P, s * 1.2 - 0.12, s * 1.2 + 0.12, h - 0.3, h + 1.35, -0.12, 0.12, C.piquet); }
  const q = P(-1.2, 0, -1), h = sol(q[0], q[2]);
  for (const y of [0.35, 0.75, 1.05]) boite(t, P, -1.26, -1.18, h + y, h + y + 0.1, -2.1, -0.15, C.bois2);
  boite(t, P, -1.27, -1.17, h + 0.25, h + 1.2, -2.15, -2.05, C.bois);
}

/** Tas de bois : trois rangs de bûches entre deux piquets. */
function tasBois(t, o, sol) {
  const P = monde(o), h = sol(o.x, o.z) - 0.05;
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) { const x = -1.05 + i * 0.38 + r * 0.19; boite(t, P, x, x + 0.34, h + r * 0.32, h + r * 0.32 + 0.3, -0.45 + ((i + r) % 2) * 0.08, 0.45, (i + r) % 2 ? C.bois : C.bois2); }
  for (const s of [-1, 1]) boite(t, P, s * 1.18 - 0.05, s * 1.18 + 0.05, h - 0.2, h + 1.05, -0.05, 0.05, C.piquet);
}
/** Charrette : plateau, ridelles, deux roues octogonales et un timon. */
function charrette(t, o, sol) {
  const P = monde(o), h = sol(o.x, o.z), R = 0.55;
  boite(t, P, -0.9, 0.9, h + 0.7, h + 0.8, -0.65, 0.65, C.bois2);
  for (const z of [-0.65, 0.59]) boite(t, P, -0.9, 0.9, h + 0.8, h + 1.15, z, z + 0.06, C.bois);
  boite(t, P, 0.9, 1.9, h + 0.68, h + 0.76, -0.05, 0.05, C.piquet);
  for (const z of [-0.78, 0.78]) for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI, b = ((i + 1) / 8) * 2 * Math.PI; tri(t, P(0, h + R, z), P(Math.cos(a) * R, h + R + Math.sin(a) * R, z), P(Math.cos(b) * R, h + R + Math.sin(b) * R, z), C.porte); }
}
/** Abreuvoir en pierre, rempli d'eau. */
function abreuvoir(t, o, sol) {
  const P = monde(o), h = sol(o.x, o.z);
  boite(t, P, -1, 1, h - 0.3, h + 0.55, -0.4, 0.4, C.pierre2);
  boite(t, P, -0.88, 0.88, h + 0.55, h + 0.56, -0.28, 0.28, C.eau);
}

export const MODELES = {
  tas_bois: tasBois, charrette, abreuvoir,
  chemin, portail,
  arbre, fruitier: arbre, haie,
  ferme: (t, o, sol) => batiment(t, o, sol, { mur: C.crepi, couvre: C.toit, hMur: 5, hToit: 3.6, fenetres: 2 }),
  grange: (t, o, sol) => batiment(t, o, sol, { mur: C.bois, couvre: C.tuile, hMur: 3.8, hToit: 3, fenetres: 0 }),
  abri: (t, o, sol) => batiment(t, o, sol, { mur: C.bois2, couvre: C.toit, hMur: 2.4, hToit: 1.4, fenetres: 0 }),
  puits: (t, o, sol) => { const P = monde(o), h = sol(o.x, o.z); boite(t, P, -0.8, 0.8, h - 0.4, h + 0.8, -0.8, 0.8, C.pierre); boite(t, P, -0.55, 0.55, h + 0.8, h + 0.81, -0.55, 0.55, C.eau); for (const s of [-1, 1]) boite(t, P, s * 0.7 - 0.07, s * 0.7 + 0.07, h + 0.8, h + 2.2, -0.07, 0.07, C.bois); toit(t, P, 1.6, 1.6, h + 2.2, 0.6, C.tuile, C.bois, 0.2); },
  botte_foin: (t, o, sol) => { const P = monde(o), h = sol(o.x, o.z), N = 10, R = 0.75; const pt = (i, x) => P(x, h + R - 0.05 + Math.sin((i / N) * 2 * Math.PI) * R, Math.cos((i / N) * 2 * Math.PI) * R);
    for (let i = 0; i < N; i++) { quad(t, pt(i, -0.6), pt(i, 0.6), pt(i + 1, 0.6), pt(i + 1, -0.6), C.foin); tri(t, P(0.6, h + R - 0.05, 0), pt(i + 1, 0.6), pt(i, 0.6), C.ble); tri(t, P(-0.6, h + R - 0.05, 0), pt(i, -0.6), pt(i + 1, -0.6), C.ble); } },
  cloture: segment, muret: segment, champ,
};

/** Construit la géométrie fusionnée. Objet inconnu ou invalide : écarté et compté, jamais d'exception. */
export function construire(objets, sol) {
  const t = tampon(), stats = { poses: 0, ecartes: 0, parModele: {}, triangles: 0 };
  for (const o of Array.isArray(objets) ? objets : []) {
    const ok = o && MODELES[o.modele] && Number.isFinite(o.x) && Number.isFinite(o.z)
      && (!["cloture", "muret", "haie", "chemin"].includes(o.modele) || (Number.isFinite(o.x2) && Number.isFinite(o.z2) && Math.hypot(o.x2 - o.x, o.z2 - o.z) > 0.5))
      && (o.modele !== "champ" || (o.largeur > 0 && o.profondeur > 0));
    if (!ok) { stats.ecartes++; continue; }
    MODELES[o.modele](t, o, sol); stats.poses++; stats.parModele[o.modele] = (stats.parModele[o.modele] || 0) + 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(t.pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(t.col, 3));
  g.computeVertexNormals(); g.computeBoundingSphere(); stats.triangles = t.pos.length / 9;
  return { geometry: g, stats };
}

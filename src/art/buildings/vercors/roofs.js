// Générateur de toits et de bâtiments du Vercors (module de Gaspard). Fonctions pures : aucune dépendance au jeu, testables sous Node.
//
// Entrée : emprise BD TOPO { pts:[[x,z],...], h, etages, usage, murs, toit } (repère du jeu : x Est, z Sud, mètres) + `terrain.getHeightAt`.
// Sortie : un maillage non indexé à couleurs de sommets (1 appel de dessin par lot), murs + toit à pans + cheminées.
//
// Méthode (écrite ici pour être relue, aucune source externe) :
//  1. rectangle orienté d'aire minimale de l'emprise (calibre tournant sur les arêtes) -> axe long (e), axe court (v), demi-largeur hw, demi-longueur hl ;
//  2. forme : pignon (gable) h(e,v) = s·(hw − |v|) ; croupe (hip) h = s·min(hw − |v|, hl − |e|) ; plat sinon ;
//  3. l'emprise est triangulée (ShapeUtils), chaque triangle est découpé le long des droites où la fonction de hauteur change de plan
//     (v = 0 pour le pignon ; v = 0 et les 4 diagonales |e| − |v| = ±(hl − hw) pour la croupe) : chaque morceau est plan, sa hauteur
//     aux sommets est exacte ;
//  4. les murs montent jusqu'au toit : chaque arête de l'emprise est coupée aux mêmes droites, le haut du mur suit h (pignons triangulaires).
// CONFIRMÉ (2026-12-20) : `h` (BD TOPO « hauteur ») est « mesurée entre le sol et le point haut de la gouttière » (documentation IGN,
// bdtopoexplorer.ign.fr/batiment, point le plus bas du sol retenu) : c'est la hauteur à l'ÉGOUT, le faîtage s'ajoute au-dessus. Le rendu de
// remplacement d'Elsa lit h comme hauteur totale : il sous-estime donc les bâtiments à toit pentu de la hauteur du comble.
import * as THREE from "../../../render/three.js";
import { penteToit, hex } from "./codes.js";
import { decalagesDe } from "./decalages.js";
import { mesureDe, rectangleSelonAzimut } from "./mesures.js";
import { vercorsBuildingColors } from "../../../style/index.js"; // palette d'Urus (sRGB), convertie par `hex`
import { facadeSpec, FACADE_METERS, FACADE_ROWS, FACADE_NO_PATTERN } from "../vercors-facade.js"; // façades (Walter, #516) : motif par emprise, UV des murs

const EPS = 1e-6;
const COULEUR_CHEMINEE = hex(0x807268);

/** Hachage déterministe 0..1 d'après une position (même emprise = même choix à chaque chargement). */
export const hash = (a, b) => { let h = Math.imul(Math.round(a * 10) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.round(b * 10) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/** Aire signée (positive si anneau dans le sens x→z trigonométrique du plan (x, z)). */
export function aireSignee(pts) { let a = 0; for (let i = 0; i < pts.length; i++) { const [x, z] = pts[i], [x2, z2] = pts[(i + 1) % pts.length]; a += x * z2 - x2 * z; } return a / 2; }

/** Rectangle orienté d'aire minimale : { cx, cz, ux, uz (axe long unitaire), hl, hw (demi-longueur, demi-largeur), aire }. */
export function rectangleOriente(pts) {
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i], [x2, z2] = pts[(i + 1) % pts.length], l = Math.hypot(x2 - x, z2 - z);
    if (l < 1e-9) continue;
    const ax = (x2 - x) / l, az = (z2 - z) / l; // axe candidat
    let e0 = Infinity, e1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [px, pz] of pts) { const e = px * ax + pz * az, v = -px * az + pz * ax; if (e < e0) e0 = e; if (e > e1) e1 = e; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const aire = (e1 - e0) * (v1 - v0);
    if (!best || aire < best.aire) best = { ax, az, e0, e1, v0, v1, aire };
  }
  if (!best) return null;
  let { ax, az, e0, e1, v0, v1 } = best;
  let hl = (e1 - e0) / 2, hw = (v1 - v0) / 2;
  const ce = (e0 + e1) / 2, cv = (v0 + v1) / 2;
  if (hw > hl) { // l'axe long devient e : on tourne de 90°
    [hl, hw] = [hw, hl];
    const nax = -az, naz = ax; // nouvel axe long = ancien axe court
    return { cx: ce * ax - cv * az, cz: ce * az + cv * ax, ux: nax, uz: naz, hl, hw, aire: best.aire };
  }
  return { cx: ce * ax - cv * az, cz: ce * az + cv * ax, ux: ax, uz: az, hl, hw, aire: best.aire };
}

/** Choix de la forme de toit : "plat" | "pignon" | "croupe" (+ pente en degrés), d'après les attributs et la géométrie. */
export function choisirToit(b, r, aire) {
  const fill = aire / Math.max(r.aire, 1e-6), w = r.hw * 2, l = r.hl * 2;
  const pente = penteToit(b);
  if (pente === null) return { forme: "plat", pente: 0 };                      // toit béton / terrasse
  if (aire < 12 || fill < 0.6 || b.pts.length > 28) return { forme: "plat", pente: 0 }; // trop petit ou trop tourmenté pour deux pans honnêtes
  if (b.usage === "Industriel" || b.usage === "Sportif" || (b.usage === "Commercial et services" && aire > 450) || w > 24) return { forme: "pignon", pente: Math.min(pente, 12) }; // grands volumes : toit très plat à deux pans
  const t = hash(b.pts[0][0], b.pts[0][1]);
  const forme = l / w < 2.4 && t < 0.12 ? "croupe" : "pignon";
  return { forme, pente };
}

export const DEBORD = 0.6; // débord de toit en mètres (estimé à l'œil sur les photos C4b / D3, non mesuré)

/** Les photos C4b / D3 ne montrent presque pas de toits rouges : un toit roux de la palette devient brun sombre ou anthracite (tirage déterministe). */
const TOITS_SOMBRES = [0x5a4a42, 0x4b4a4c, 0x665349, 0x55524f];
export const teinteToit = (c, t) => { const r = (c >> 16) & 255, g = (c >> 8) & 255; return r > g * 1.2 && r - g > 24 ? TOITS_SOMBRES[Math.floor(t * TOITS_SOMBRES.length) % TOITS_SOMBRES.length] : c; };

/** Emprise élargie de `d` mètres (onglet borné). `null` si le résultat est douteux (aire incohérente) : le toit reste alors au nu des murs. */
export function elargir(pts, d) {
  const n = pts.length, sgn = aireSignee(pts) >= 0 ? 1 : -1, out = [];
  const normale = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(sgn * (q[1] - p[1])) / l, (-sgn * (q[0] - p[0])) / l]; };
  for (let i = 0; i < n; i++) {
    const a = normale(pts[(i + n - 1) % n], pts[i]), b = normale(pts[i], pts[(i + 1) % n]), k = d / Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]);
    out.push([pts[i][0] + (a[0] + b[0]) * k, pts[i][1] + (a[1] + b[1]) * k]);
  }
  const A = Math.abs(aireSignee(pts)), B = Math.abs(aireSignee(out));
  let per = 0; for (let i = 0; i < n; i++) per += Math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]);
  return B > A && B < A + per * d * 1.6 + 4 * d * d ? out : null;
}

// --- découpe de polygones convexes par une droite g = nx·e + nv·v − off = 0 -------------------------------------------------------
function decouper(poly, nx, nv, off) {
  const pos = [], neg = [], n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], ga = nx * a[0] + nv * a[1] - off, gb = nx * b[0] + nv * b[1] - off;
    if (ga >= -EPS) pos.push(a); if (ga <= EPS) neg.push(a);
    if ((ga > EPS && gb < -EPS) || (ga < -EPS && gb > EPS)) { const t = ga / (ga - gb), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; pos.push(p); neg.push(p); }
  }
  return [pos.length >= 3 ? pos : null, neg.length >= 3 ? neg : null];
}
const aireLoc = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(a) / 2; };

/** Droites de découpe [nx, nv, off] (repère local e, v) pour une forme de toit. */
function droites(forme, hl, hw) {
  if (forme === "pignon") return [[0, 1, 0]];
  const k = hl - hw;
  return [[0, 1, 0], [1, -1, k], [1, 1, k], [1, -1, -k], [1, 1, -k]];
}
function hauteurLocale(forme, s, hl, hw, e, v) {
  if (forme === "plat") return 0;
  const a = hw - Math.abs(v);
  return Math.max(0, s * (forme === "pignon" ? a : Math.min(a, hl - Math.abs(e))));
}

/**
 * Ajoute au tampon `T` ({pos, col}) les murs, le toit et la cheminée d'un bâtiment. Retourne { forme, triangles, cheminee }.
 * @param {object} t terrain (getHeightAt)
 * @param {object} b emprise BD TOPO
 */
export function ajouterBatiment(T, t, b) {
  const pts = b.pts; if (!pts || pts.length < 3) return null;
  if (!T.uv) { T.uv = []; T.pat = []; } // attributs de façade (Walter, #516) ; absents si l'appelant ne les a pas créés
  const n = pts.length, sgn = aireSignee(pts) >= 0 ? 1 : -1, aire = Math.abs(aireSignee(pts));
  let r = rectangleOriente(pts); if (!r) return null;
  let choix = choisirToit(b, r, aire);
  const m = mesureDe(b); // toit mesuré au LiDAR (Et) : prioritaire sur la devinette
  if (m) {
    const rm = m.forme === "plat" ? r : rectangleSelonAzimut(pts, m.azimut);
    if (m.forme !== "croupe" || rm.hl >= rm.hw) { r = rm; choix = { forme: m.forme, pente: m.pente }; }
  }
  let yMin = Infinity, yMax = -Infinity;
  for (const [x, z] of pts) { const y = t.getHeightAt(x, z); if (y < yMin) yMin = y; if (y > yMax) yMax = y; }
  const egout = b.h > 0 ? Math.min(b.h, 40) : (b.etages > 0 ? 2.8 * b.etages + 0.5 : 5.5); // hauteur à l'égout (hypothèse, voir l'en-tête)
  const yEgout = Math.max(yMin + egout, yMax + 2.2), yBas = yMin - 0.6;
  const teintes = vercorsBuildingColors(b), mur = hex(teintes.wall), toit = hex(teinteToit(teintes.roof, hash(pts[0][1] + 7, pts[0][0]))), v = 0.94 + 0.12 * hash(pts[0][0], pts[0][1]);
  const cm = mur.map((c) => c * v), ct = toit.map((c) => c * v);
  const loc = (x, z) => [(x - r.cx) * r.ux + (z - r.cz) * r.uz, -(x - r.cx) * r.uz + (z - r.cz) * r.ux]; // (e, v)
  const mon = (e, vv) => [r.cx + e * r.ux - vv * r.uz, r.cz + e * r.uz + vv * r.ux];                     // inverse
  // pente effective : faîtage plafonné à 6 m
  let s = Math.tan((choix.pente * Math.PI) / 180);
  if (choix.forme !== "plat") s = Math.min(s, 6 / Math.max(r.hw, 0.5));
  const H = (e, vv) => hauteurLocale(choix.forme, s, r.hl, r.hw, e, vv);
  const D = choix.forme === "plat" ? [] : droites(choix.forme, r.hl, r.hw);
  const tris0 = T.pos.length / 9;
  const tri = (A, B, C, want, c0, c1, c2, uvs, pat = FACADE_NO_PATTERN) => { // A,B,C = [x,y,z] ; oriente la face vers `want` ; uvs = [uvA, uvB, uvC] pour un mur
    const ax = B[0] - A[0], ay = B[1] - A[1], az = B[2] - A[2], bx = C[0] - A[0], by = C[1] - A[1], bz = C[2] - A[2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    if (nx * want[0] + ny * want[1] + nz * want[2] === 0 && nx === 0 && ny === 0 && nz === 0) return; // dégénéré
    const flip = nx * want[0] + ny * want[1] + nz * want[2] < 0, P = flip ? [A, C, B] : [A, B, C], K = flip ? [c0, c2, c1] : [c0, c1, c2], Q = uvs ? (flip ? [uvs[0], uvs[2], uvs[1]] : uvs) : null;
    for (let i = 0; i < 3; i++) { T.pos.push(P[i][0], P[i][1], P[i][2]); T.col.push(K[i][0], K[i][1], K[i][2]); T.uv.push(Q ? Q[i][0] : 0, Q ? Q[i][1] : 0); T.pat.push(Q ? pat : FACADE_NO_PATTERN); }
  };
  // --- toit : triangulation de l'emprise puis découpe par les droites ---
  const large = choix.forme === "plat" ? null : elargir(pts, DEBORD), bord = large || pts;
  // hauteur du toit SANS plancher à 0 : au-delà des murs, le pan continue à descendre
  const HT = (e, vv) => { if (choix.forme === "plat") return 0; const w = r.hw - Math.abs(vv); return s * (choix.forme === "pignon" ? w : Math.min(w, r.hl - Math.abs(e))); };
  if (large) { // sous-face du débord (entre le mur et la rive), tournée vers le bas
    const sous = ct.map((k) => k * 0.6);
    const P = (p) => { const [e, vv] = loc(p[0], p[1]); return [p[0], yEgout + HT(e, vv) - 0.02, p[1]]; };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(P(pts[i]), P(pts[j]), P(large[j]), [0, -1, 0], sous, sous, sous); tri(P(pts[i]), P(large[j]), P(large[i]), [0, -1, 0], sous, sous, sous); }
  }
  const contour = bord.map((p) => new THREE.Vector2(p[0], p[1]));
  const tr = THREE.ShapeUtils.triangulateShape(contour, []);
  let morceaux = tr.map((f) => f.map((i) => loc(bord[i][0], bord[i][1])));
  for (const [nx, nv, off] of D) {
    const suite = [];
    for (const m of morceaux) { const [p, q] = decouper(m, nx, nv, off); if (p && q) suite.push(p, q); else suite.push(m); }
    morceaux = suite;
  }
  for (const m of morceaux) {
    if (aireLoc(m) < 1e-5) continue;
    const V = m.map(([e, vv]) => { const [x, z] = mon(e, vv); return [x, yEgout + HT(e, vv), z]; });
    for (let i = 1; i + 1 < V.length; i++) tri(V[0], V[i], V[i + 1], [0, 1, 0], ct, ct, ct);
  }
  // --- murs : arêtes coupées aux droites de découpe, haut du mur = toit ---
  const spec = facadeSpec(b), fac = b.usage === "Sportif" ? { ...spec, pat: FACADE_NO_PATTERN } : spec, vDen = FACADE_ROWS * fac.floorH, per = []; // façade : U = périmètre cumulé / 32 m, V = (y − sol bas) / (8 étages)
  { let acc = 0; for (let i = 0; i < n; i++) { per[i] = acc; acc += Math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]); } }
  for (let i = 0; i < n; i++) {
    const [x, z] = pts[i], [x2, z2] = pts[(i + 1) % n], dx = x2 - x, dz = z2 - z, l = Math.hypot(dx, dz); if (l < 1e-6) continue;
    const ox = (sgn * dz) / l, oz = (-sgn * dx) / l, A = loc(x, z), B = loc(x2, z2), ts = [0, 1];
    for (const [nx, nv, off] of D) { const ga = nx * A[0] + nv * A[1] - off, gb = nx * B[0] + nv * B[1] - off; if ((ga > EPS && gb < -EPS) || (ga < -EPS && gb > EPS)) ts.push(ga / (ga - gb)); }
    ts.sort((p, q) => p - q);
    for (let j = 0; j + 1 < ts.length; j++) {
      const t0 = ts[j], t1 = ts[j + 1]; if (t1 - t0 < 1e-6) continue;
      const e0 = A[0] + (B[0] - A[0]) * t0, v0 = A[1] + (B[1] - A[1]) * t0, e1 = A[0] + (B[0] - A[0]) * t1, v1 = A[1] + (B[1] - A[1]) * t1;
      const p0 = [x + dx * t0, z + dz * t0], p1 = [x + dx * t1, z + dz * t1], h0 = H(e0, v0), h1 = H(e1, v1);
      const a = [p0[0], yBas, p0[1]], bb = [p1[0], yBas, p1[1]], c = [p1[0], yEgout + h1, p1[1]], d = [p0[0], yEgout + h0, p0[1]];
      const basC = cm.map((k) => k * 0.88), W = [ox, 0, oz];
      const uA = (per[i] + l * t0) / FACADE_METERS, uB = (per[i] + l * t1) / FACADE_METERS, vB = (yBas - yMin) / vDen, vC = (c[1] - yMin) / vDen, vD = (d[1] - yMin) / vDen;
      tri(a, bb, c, W, basC, basC, cm, [[uA, vB], [uB, vB], [uB, vC]], fac.pat); tri(a, c, d, W, basC, cm, cm, [[uA, vB], [uB, vC], [uA, vD]], fac.pat);
    }
  }
  // --- cheminée : sur le faîtage des toits à pans des logements assez grands ---
  let cheminee = false;
  if (choix.forme !== "plat" && aire >= 35 && (b.usage === "Résidentiel" || b.usage === "Indifférencié") && hash(pts[0][1], pts[0][0]) < 0.6) {
    const kk = choix.forme === "croupe" ? Math.max(0, r.hl - r.hw) : r.hl, sens = hash(pts[0][0] + 1, pts[0][1]) < 0.5 ? -1 : 1;
    for (const e of kk > 7 ? [sens * kk * 0.55, -sens * kk * 0.45] : [sens * kk * 0.55]) {
    const [cx, cz] = mon(e, 0), hy = yEgout + H(e, 0), c = 0.42, haut = hy + 1.4;
    const ang = Math.atan2(r.uz, r.ux), ca = Math.cos(ang), sa = Math.sin(ang);
    const coin = (sx, sz) => [cx + (sx * ca - sz * sa) * c, cz + (sx * sa + sz * ca) * c];
    const K = [coin(-1, -1), coin(1, -1), coin(1, 1), coin(-1, 1)], base = hy - 0.5;
    for (let i = 0; i < 4; i++) {
      const p = K[i], q = K[(i + 1) % 4], nx = (p[0] + q[0]) / 2 - cx, nz = (p[1] + q[1]) / 2 - cz, W = [nx, 0, nz];
      tri([p[0], base, p[1]], [q[0], base, q[1]], [q[0], haut, q[1]], W, COULEUR_CHEMINEE, COULEUR_CHEMINEE, COULEUR_CHEMINEE);
      tri([p[0], base, p[1]], [q[0], haut, q[1]], [p[0], haut, p[1]], W, COULEUR_CHEMINEE, COULEUR_CHEMINEE, COULEUR_CHEMINEE);
    }
    tri([K[0][0], haut, K[0][1]], [K[1][0], haut, K[1][1]], [K[2][0], haut, K[2][1]], [0, 1, 0], COULEUR_CHEMINEE, COULEUR_CHEMINEE, COULEUR_CHEMINEE);
    tri([K[0][0], haut, K[0][1]], [K[2][0], haut, K[2][1]], [K[3][0], haut, K[3][1]], [0, 1, 0], COULEUR_CHEMINEE, COULEUR_CHEMINEE, COULEUR_CHEMINEE);
    }
    cheminee = true;
  }
  return { forme: choix.forme, triangles: T.pos.length / 9 - tris0, cheminee };
}

/**
 * Un maillage non indexé (couleurs de sommets, normales plates) pour une liste d'emprises : 1 appel de dessin.
 * @returns {{ mesh: THREE.Mesh, stats: { batiments, triangles, pignon, croupe, plat, cheminees } }}
 */
export function buildVercorsBuildings(t, bati, material, name = "vercors-batiments") {
  const T = { pos: [], col: [], uv: [], pat: [] }, stats = { batiments: 0, triangles: 0, pignon: 0, croupe: 0, plat: 0, cheminees: 0 };
  const dec = decalagesDe(t);
  for (const b of bati) {
    const debut = T.pos.length, r = ajouterBatiment(T, t, b); if (!r) continue;
    const d = dec.get(b); if (d) for (let i = debut; i < T.pos.length; i += 3) { T.pos[i] += d[0]; T.pos[i + 2] += d[1]; }
    stats.batiments++; stats[r.forme]++; if (r.cheminee) stats.cheminees++;
  }
  stats.triangles = T.pos.length / 9;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(T.pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(T.col, 3));
  g.setAttribute("facadeUv", new THREE.Float32BufferAttribute(T.uv, 2)); g.setAttribute("facadePat", new THREE.Float32BufferAttribute(T.pat, 1)); // Walter, #516
  g.computeVertexNormals(); // non indexé : une normale par face (ombrage plat, voulu pour des toits à pans)
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, material); mesh.name = name;
  return { mesh, stats };
}

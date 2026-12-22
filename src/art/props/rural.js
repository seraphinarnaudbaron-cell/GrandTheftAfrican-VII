// Props ruraux et sauvages low-poly pour le Vercors (besoins cités par `claude/vercors-secteurs.md` : « clôtures et murets », « souches »).
// Proposition de D5 : aucun compte ne les a demandés. Convention de Fidel : géométrie non indexée `position`, `normal`, `color` (RVB brut 0..1),
// origine au sol, mètres, +y vers le haut ; à instancier avec un matériau à `vertexColors`. Fonctions pures et déterministes.
//   buildStump(seed) -> souche (21 triangles) ; { geometry, height, radius, triangles }
//   buildWall(seed)  -> segment de muret de pierre sèche, 2,4 m le long de x, centré en x = 0 ; 156 triangles ; à répéter bout à bout avec un pas de 2,4 m
//   buildFence(seed) -> segment de clôture de bois, 2 poteaux (départ et milieu) et 2 travées dont les lisses vont jusqu'au poteau du segment suivant : pas de 2,8 m, pas de poteau posé deux fois
//                       à la jonction ; le dernier segment d'une clôture n'a donc pas de poteau de fermeture (lisses ouvertes) ; 96 triangles ; mesure ~2,86 m en x, à peu près centré en x = 0
// Dimensions MESURÉES sur la géométrie. Teintes et dimensions : mes choix (pas de jeton de matériau chez Urus). Comptage Node, pas une mesure GPU ; non vus en jeu.
import * as THREE from '../../render/three.js';
import { mulberry32, hashSeed, hashString } from '../vehicles/rng.js';
import { accumulator, triangleCount, addShaded, jitter } from './build.js';

// teinte × un SEUL facteur pour les trois canaux (un facteur par canal décalait la teinte vers le rose ou le vert)
const shade = (c, f) => c.map((v) => v * f);
const measure = (geometry) => {
  geometry.computeBoundingBox(); const b = geometry.boundingBox, P = geometry.attributes.position; let r = 0;
  for (let i = 0; i < P.count; i++) r = Math.max(r, Math.hypot(P.getX(i), P.getZ(i)));
  return { height: b.max.y, length: b.max.x - b.min.x, depth: b.max.z - b.min.z, radius: r };
};

// triangle à normale de facette, orienté vers l'extérieur (`out` : vecteur approximatif du centre de la pièce vers la facette)
function flatTri(a, p0, p1, p2, c0, c1, c2, out) {
  const n = new THREE.Vector3().subVectors(new THREE.Vector3(...p1), new THREE.Vector3(...p0)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...p2), new THREE.Vector3(...p0)));
  if (n.dot(new THREE.Vector3(...out)) < 0) { [p1, p2] = [p2, p1]; [c1, c2] = [c2, c1]; n.negate(); }
  if (n.lengthSq() < 1e-12) return;
  n.normalize(); const N = [n.x, n.y, n.z]; a.tri([p0, p1, p2], [N, N, N], [c0, c1, c2]);
}

/** Souche : 7 pans évasés vers le pied, dessus de bois clair coupé. 21 triangles. */
export function buildStump(seed = 0) {
  const rng = mulberry32(hashSeed(seed, hashString('stump')));
  const h = 0.25 + 0.35 * rng(), rT = 0.14 + 0.16 * rng(), rB = rT * (1.3 + 0.25 * rng()), n = 7, a = accumulator();
  const bark = shade([0.33, 0.24, 0.16], 0.9 + 0.2 * rng()), wood = shade([0.62, 0.47, 0.3], 0.92 + 0.14 * rng());
  const top = [], bot = [], phase = rng() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const t = phase + (i / n) * Math.PI * 2, jt = 0.88 + 0.24 * rng(), jb = 0.9 + 0.2 * rng();
    top.push([Math.cos(t) * rT * jt, h * (0.96 + 0.08 * rng()), Math.sin(t) * rT * jt]); bot.push([Math.cos(t) * rB * jb, 0, Math.sin(t) * rB * jb]);
  }
  const dark = shade(bark, 0.78);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, mid = [(bot[i][0] + top[j][0]) / 2, 0, (bot[i][2] + top[j][2]) / 2];
    flatTri(a, bot[i], bot[j], top[j], dark, dark, bark, mid); flatTri(a, bot[i], top[j], top[i], dark, bark, bark, mid);
    flatTri(a, top[i], top[j], [0, h, 0], wood, wood, wood, [0, 1, 0]);
  }
  // centre du dessus à la hauteur h (le pourtour varie de 96 à 104 % de h)
  const geometry = a.build(); return { geometry, ...measure(geometry), triangles: triangleCount(geometry) };
}

// partition aléatoire d'une longueur en `k` pièces (largeurs relatives tirées, normalisées)
function cuts(rng, k, len) { const w = Array.from({ length: k }, () => 0.7 + 0.6 * rng()), s = w.reduce((x, y) => x + y, 0); let x = -len / 2; return w.map((v) => { const a = x; x += (v / s) * len; return [a, x]; }); }

/** Muret de pierre sèche : 3 assises (5, 4 et 4 pierres), joints décalés, chaperon plus épais. 156 triangles, 2,4 m de long. */
export function buildWall(seed = 0) {
  const rng = mulberry32(hashSeed(seed, hashString('wall'))), L = 2.4, a = accumulator();
  const th = 0.42 + 0.1 * rng(), hs = [0.28 + 0.05 * rng(), 0.26 + 0.05 * rng(), 0.2 + 0.04 * rng()], ks = [5, 4, 4], tone = 0.9 + 0.2 * rng();
  let y = 0;
  const total = hs.reduce((p, c) => p + c, 0);
  ks.forEach((k, c) => {
    const isCap = c === 2, d = th + (isCap ? 0.06 : 0) - (c === 1 ? 0.03 : 0);
    for (const [x0, x1] of cuts(rng, k, L)) {
      const w = (x1 - x0) * 0.96, hh = hs[c] * (0.94 + 0.1 * rng()), g = new THREE.BoxGeometry(w, hh, d * (0.94 + 0.1 * rng())).translate((x0 + x1) / 2, y + hh / 2, (rng() - 0.5) * 0.04);
      const jg = jitter(g, rng, 0.06), p = jg.attributes.position;
      for (let i = 0; i < p.count; i++) if (c === 0 && p.getY(i) < 0) p.setY(i, 0);
      jg.computeVertexNormals();
      addShaded(a, jg, shade([0.66, 0.63, 0.55], tone * (0.88 + 0.2 * rng())), rng, 0, total);
    }
    y += hs[c];
  });
  const geometry = a.build(); return { geometry, ...measure(geometry), triangles: triangleCount(geometry) };
}

/** Clôture de bois : 2 poteaux (x = -1,4 et 0) et 3 lisses par travée (2 travées, de -1,4 à +1,4). 96 triangles ; pas de 2,8 m. */
export function buildFence(seed = 0) {
  const rng = mulberry32(hashSeed(seed, hashString('fence'))), a = accumulator(), tone = 0.9 + 0.2 * rng();
  const wood = shade([0.46, 0.37, 0.27], tone), postC = shade(wood, 0.85);
  const ph = 1.05 + 0.15 * rng();
  for (const x of [-1.4, 0]) {
    const h = ph * (0.95 + 0.1 * rng()), s = 0.11 + 0.02 * rng();
    const g = jitter(new THREE.BoxGeometry(s, h, s).translate(x * (0.985 + 0.01 * rng()), h / 2, 0), rng, 0.03), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, 0);   // pied posé au sol (la déformation le faisait descendre sous y = 0)
    g.computeVertexNormals(); addShaded(a, g, shade(postC, 0.92 + 0.16 * rng()), rng, 0, ph);
  }
  const ys = [0.36 + 0.04 * rng(), 0.7 + 0.04 * rng(), ph * 0.9];
  for (const bx of [-0.7, 0.7]) for (const yr of ys) {
    const sag = (rng() - 0.5) * 0.04;
    addShaded(a, new THREE.BoxGeometry(1.4 * (0.985 + 0.015 * rng()), 0.09, 0.05).translate(bx, yr + sag, 0.08), shade(wood, 0.9 + 0.2 * rng()), rng, 0, ph);
  }
  const geometry = a.build(); return { geometry, ...measure(geometry), triangles: triangleCount(geometry) };
}

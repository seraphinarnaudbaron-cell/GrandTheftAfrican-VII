// Arbres de campagne (demande de Ben, plan de zone ; branche claude/ben) : feuillu et conifère procéduraux, low-poly à facettes,
// dans la convention de Fidel (`src/world/city/mesh.js`) : géométrie non indexée `position`, `normal`, `color` (RVB brut 0..1), origine au pied du
// tronc, mètres, +y vers le haut ; à instancier avec un matériau à `vertexColors` (par exemple `makeInstanced` de Boris, `src/render/lod.js`).
//   buildTree(seed, type) -> { geometry, type, height, crownRadius, triangles } | null  ('broadleaf' feuillu, 'conifer' conifère) ;
//   `height` et `crownRadius` sont mesurés sur la géométrie (sommet le plus haut, sommet le plus éloigné de l'axe).
// Fonction pure, déterministe (même graine, même arbre). Coût voisin des arbres de ville de Fidel (~75 triangles) : ~70 à 95 pour le feuillu,
// ~60 à 90 pour le conifère (comptage sous Node, pas une mesure GPU). Les teintes sont des choix locaux de D5 (pas de jeton de végétation chez Urus).
import * as THREE from '../../render/three.js';
import { mulberry32, hashSeed, hashString } from '../vehicles/rng.js';
import { accumulator, triangleCount, addShaded, jitter } from './build.js';

export const TREE_TYPES = ['broadleaf', 'conifer'];
const TRUNK = [0.36, 0.27, 0.2];

/** Hauteur et rayon de couronne MESURÉS sur la géométrie (ce qui est annoncé est ce qui est dessiné). */
function measure(geometry) {
  const P = geometry.attributes.position; let h = 0, r = 0;
  for (let i = 0; i < P.count; i++) { h = Math.max(h, P.getY(i)); r = Math.max(r, Math.hypot(P.getX(i), P.getZ(i))); }
  return { height: h, crownRadius: r };
}

function broadleaf(seed) {
  const rng = mulberry32(hashSeed(seed, hashString('tree_broadleaf')));
  const rH = rng(), rLean = rng(), rBlobs = rng(), rHue = rng(), rAz = rng();
  const H = 6 + 5 * rH, trunkH = 0.4 * H, R = (0.27 + 0.08 * rng()) * H, lean = (rLean - 0.5) * 0.5, az = rAz * Math.PI * 2;
  const green = [0.19 + 0.1 * rHue, 0.45 + 0.1 * rHue, 0.17 + 0.07 * rHue];
  const a = accumulator();
  // tronc : cône tronqué ouvert à 6 pans (le pied et la tête sont cachés), légèrement incliné
  const trunk = new THREE.CylinderGeometry(0.16 + 0.04 * rng(), 0.27 + 0.06 * rng(), trunkH * 1.15, 6, 1, true).translate(0, (trunkH * 1.15) / 2, 0);
  { const p = trunk.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / H, s = lean * t * t * H * 0.5; p.setX(i, p.getX(i) + s * Math.cos(az)); p.setZ(i, p.getZ(i) + s * Math.sin(az)); } trunk.computeVertexNormals(); }
  addShaded(a, trunk, TRUNK, rng, 0, trunkH);
  // couronne : 2 à 3 blobs (icosaèdres de 20 triangles) étirés et perturbés
  const nBlobs = 2 + Math.floor(rBlobs * 2) + 0, topY = H - R * 0.9;
  for (let b = 0; b < nBlobs; b++) {
    const r = b === 0 ? R : R * (0.62 + 0.14 * rng()), ang = az + b * 2.4, off = b === 0 ? 0 : R * (0.45 + 0.2 * rng());
    const cy = b === 0 ? topY : topY - R * (0.1 + 0.35 * rng()) - (b === 1 ? 0 : 0.2 * R);
    const geo = jitter(new THREE.IcosahedronGeometry(1, 0).scale(r * (0.95 + 0.15 * rng()), r * (0.8 + 0.15 * rng()), r * (0.95 + 0.15 * rng())).translate(off * Math.cos(ang) + lean * H * 0.15 * Math.cos(az), cy, off * Math.sin(ang) + lean * H * 0.15 * Math.sin(az)), rng, 0.1);
    addShaded(a, geo, green, rng, trunkH, H);
  }
  const geometry = a.build();
  return { geometry, type: 'broadleaf', ...measure(geometry), triangles: triangleCount(geometry) };
}

function conifer(seed) {
  const rng = mulberry32(hashSeed(seed, hashString('tree_conifer')));
  const rH = rng(), rTiers = rng(), rHue = rng(), rW = rng();
  const H = 8 + 7 * rH, trunkH = 0.18 * H, Rb = (0.17 + 0.07 * rW) * H, T = 3 + Math.floor(rTiers * 2);   // 3 ou 4 étages
  const green = [0.044, 0.102, 0.036].map((v) => v * (0.8 + 0.4 * rHue));   // valeurs LINÉAIRES (Three.js lit les couleurs de sommet ainsi) : sapin vert sombre ±20 %, base conseillée 0x3b5a35 ; l'ancienne plage s'affichait vert menthe (#528b65 à l'écran sur le Vercors)
  const a = accumulator();
  addShaded(a, new THREE.CylinderGeometry(0.14, 0.24, trunkH * 1.5, 6, 1, true).translate(0, (trunkH * 1.5) / 2, 0), TRUNK, rng, 0, trunkH);
  const span = H - trunkH * 0.8;
  for (let i = 0; i < T; i++) {
    const t = i / T, baseY = trunkH * 0.8 + span * t * 0.78, r = Rb * (1 - 0.72 * t), h = (H - baseY) * (i === T - 1 ? 1 : 0.5 + 0.1 * rng());
    addShaded(a, jitter(new THREE.ConeGeometry(r, h, 7, 1, false).translate(0, baseY + h / 2, 0), rng, 0.05), green, rng, trunkH, H);
  }
  const geometry = a.build();
  return { geometry, type: 'conifer', ...measure(geometry), triangles: triangleCount(geometry) };
}

const ALIASES = { feuillu: 'broadleaf', conifere: 'conifer', 'conifère': 'conifer' };   // noms français (tâche #242 de Fidel) acceptés

/**
 * @param {'broadleaf'|'conifer'|'feuillu'|'conifere'} type  noms canoniques : `broadleaf`, `conifer` ; alias français acceptés.
 * Un type inconnu LÈVE UNE ERREUR (avant : `null` silencieux, relevé par d5 : un arbre « posé » sans rien afficher).
 */
export function buildTree(seed = 0, type = 'broadleaf') {
  const t = ALIASES[type] || type;
  if (t === 'broadleaf') return broadleaf(seed);
  if (t === 'conifer') return conifer(seed);
  throw new Error(`buildTree : type inconnu « ${type} » (types : ${TREE_TYPES.join(', ')} ; alias : ${Object.keys(ALIASES).join(', ')})`);
}

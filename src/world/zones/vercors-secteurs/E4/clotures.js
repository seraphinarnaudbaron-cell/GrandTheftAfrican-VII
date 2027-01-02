// Jo : barrière en bois et muret de pierre de la rue du Professeur Debré (position R43, x 418, z 298), d'après la capture de
// référence du 2026-12-26 151527 (#730) : barrière à gauche en montant vers le nord-ouest, muret à droite. Modèles existants
// buildFence / buildWall de src/art/props/rural.js. Aucune image n'est utilisée dans le jeu.
import * as THREE from '../../../../render/three.js';
import { buildWall } from '../../../../art/props/rural.js';

// Axe de la rue (points du tronçon IGN de villard-5m.routes.json), du sud-est vers le nord-ouest.
export const AXE = [[437.7, 350.3], [431.3, 326.3], [427.2, 315.3], [423.6, 307.6], [418.5, 299.1], [408.8, 287.6], [393.8, 271.5], [375.9, 254.7]];
export const ECART = 3.6;   // m de l'axe à la clôture : demi-chaussée de 2 m + trottoir vu sur la photo (valeur estimée)

/** Travée de 2,8 m à lames verticales brun-rouge sous une lisse (forme vue sur la capture de référence). */
export function lames() {
  const P = [];
  const boite = (w, h, d, x, y) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, 0); P.push(...g.attributes.position.array); };
  for (let i = 0; i < 14; i++) boite(0.09, 0.95, 0.03, -1.3 + i * 0.2, 0.6);
  boite(2.8, 0.08, 0.08, 0, 1.12); boite(2.8, 0.06, 0.05, 0, 0.28);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  return g;
}
/** Pièces de longueur `pas` posées bout à bout, décalées de l'axe ; cote = +1 à gauche, -1 à droite. Pur. */
export function pieces(axe, cote, pas, ecart = ECART) {
  const out = []; let reste = pas / 2;
  for (let i = 1; i < axe.length; i++) {
    const [ax, az] = axe[i - 1], [bx, bz] = axe[i]; const l = Math.hypot(bx - ax, bz - az); if (!l) continue;
    const fx = (bx - ax) / l, fz = (bz - az) / l;
    for (; reste <= l; reste += pas) out.push({ x: ax + fx * reste + cote * fz * ecart, z: az + fz * reste - cote * fx * ecart, rot: Math.atan2(-fz, fx), ux: fx, uz: fz });
    reste -= l;
  }
  return out;
}
/** Garde les pièces dont le centre et les deux bouts sont libres (hors route, bâtiment, eau). */
export const libres = (liste, pas, terrain) => liste.filter((p) => [-0.45, 0, 0.45].every((k) => !terrain.checkPlacement || terrain.checkPlacement(p.x + p.ux * pas * k, p.z + p.uz * pas * k, 0.2) === null));

export function construire(terrain) {
  const groupe = new THREE.Group(); groupe.name = 'sector-E4-clotures'; const stats = {};
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(1, 1, 1);
  for (const [nom, build, cote, pas] of [['barriere', lames, 1, 2.8], ['muret', () => buildWall(1).geometry, -1, 2.4]]) {
    const liste = libres(pieces(AXE, cote, pas), pas, terrain); stats[nom] = liste.length; if (!liste.length) continue;
    const mesh = new THREE.InstancedMesh(build(), new THREE.MeshLambertMaterial(nom === 'muret' ? { vertexColors: true, color: 0x8d8a82 } : { color: 0x7a3b2a }), liste.length);
    liste.forEach((p, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, terrain.getHeightAt(p.x, p.z), p.z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot), e)));
    groupe.add(mesh);
  }
  // muret sombre surmonté d'un grillage devant la maison 1733 (captures 151330, 151336), à 1 m de sa façade (plus loin : la route du jeu)
  const mur = libres(pieces([[517.9, 489.9], [532.9, 504.8]], 1, 2.4, 0), 2.4, terrain); stats.muret1733 = mur.length;
  const pierre = new THREE.MeshLambertMaterial({ color: 0x4f4d49 }), fer = new THREE.MeshLambertMaterial({ color: 0x55585c });
  for (const p of mur) {
    const y = terrain.getHeightAt(p.x, p.z), bloc = (w, h, d, dy, dx, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(p.x + p.ux * dx, y + dy, p.z + p.uz * dx); b.rotation.y = p.rot; groupe.add(b); };
    bloc(2.4, 0.9, 0.35, 0.45, 0, pierre);
    for (const dx of [-1.1, -0.37, 0.37, 1.1]) bloc(0.05, 0.8, 0.05, 1.3, dx, fer);
    for (const dy of [1.15, 1.4, 1.68]) bloc(2.4, 0.025, 0.025, dy, 0, fer);
  }
  // buisson taillé en boule sur le talus, à droite de la rue (position estimée d'après la capture)
  const bx = 412.8, bz = 282.2;   // 7 m à droite de l'axe
  if (!terrain.checkPlacement || terrain.checkPlacement(bx, bz, 1.3) === null) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 2), new THREE.MeshLambertMaterial({ color: 0x3f6b2c, flatShading: true }));
    b.scale.y = 0.8; b.position.set(bx, terrain.getHeightAt(bx, bz) + 0.9, bz); groupe.add(b); stats.buisson = 1;
  }
  return { groupe, stats };
}

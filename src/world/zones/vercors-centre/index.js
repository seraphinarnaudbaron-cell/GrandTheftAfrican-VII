// Centre de Villard-de-Lans : fontaine et mobilier près de l'église (Bo, secteur C4b). Formes procédurales : une ÉVOCATION,
// pas une reproduction du mobilier réel. Positions dans objets.json, contrôlées par test/run.test.mjs (placement.js).
// Un maillage instancié par type (un appel de rendu par type d'objet, plus un pour le dallage de la place).
// Le clocher est dessiné par `vercors-eglise` (Gi), qui importe `placeClocher` et `COTE_CLOCHER` d'ici : ne pas les retirer. Aucune collision (les colliders viennent de game.city, qui n'est pas à moi).
// Ne fait rien hors ?carte=vercors (pas de terrain.real).
import * as THREE from '../../../render/three.js';
import { PROPS } from '../../../art/props/index.js';   // arbres procéduraux communs (clonés : la géométrie d'origine est partagée)
import { motifRefus } from './placement.js';

/** Zone pavée de la place de la Libération, à l'est de la rue (photo R07). */
export const PLACE = { x0: -83, x1: -57, z0: 42, z1: 72 };
/** Dallage posé sur le terrain, case de 1 m par case de 1 m, hors routes, bâtiments et eau. Retourne une géométrie ou null. */
export function dallage(terrain, real) {
  const pos = [], col = [], a = new THREE.Color(0xa9a39a), b = new THREE.Color(0x989288);
  for (let x = PLACE.x0; x < PLACE.x1; x++) for (let z = PLACE.z0; z < PLACE.z1; z++) {
    if (motifRefus(x + 0.5, z + 0.5, 0.6, real)) continue;
    const c = (Math.floor(x / 2) + Math.floor(z / 2)) % 2 ? a : b;
    for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { pos.push(x + u, terrain.getHeightAt(x + u, z + v) + 0.06, z + v); col.push(c.r, c.g, c.b); }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
import { rectangleOriente } from '../../../art/buildings/vercors/roofs.js';   // Gaspard : réutilisé, non modifié
import { dansPolygone } from './placement.js';

let game = null, group = null, mat = null;

export const COTE_CLOCHER = 4.6;
/** Emplacement du clocher sur la plus grande emprise « Eglise » : carré entièrement DANS l'emprise, le plus près possible d'un bout du grand axe.
 *  Le bout choisi est arbitraire (les données ne disent pas où est le vrai clocher). Retourne { x, z, angle, h } ou null. */
export function placeClocher(batiments) {
  const eglise = batiments.filter((b) => b.nature === 'Eglise').sort((a, b) => (b.h || 0) - (a.h || 0))[0];
  const r = eglise && rectangleOriente(eglise.pts);
  if (!r) return null;
  const d = COTE_CLOCHER / 2;
  for (let e = r.hl - d; e >= 0; e -= 0.5) for (const sens of [-1, 1]) for (let v = 0; v <= r.hw - d; v += 0.5) for (const sv of [1, -1]) {
    const x = r.cx + r.ux * e * sens - r.uz * v * sv, z = r.cz + r.uz * e * sens + r.ux * v * sv;
    const coins = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [x + d * (a * r.ux - b * r.uz), z + d * (a * r.uz + b * r.ux)]);
    if (coins.every(([cx, cz]) => dansPolygone(cx, cz, eglise.pts))) return { x, z, angle: Math.atan2(-r.uz, r.ux), h: eglise.h };
  }
  return null;
}
/** Fusionne des formes simples [{ g, c, p:[x,y,z] }] en une géométrie à couleurs par sommet. */
function fusion(parts) {
  const pos = [], nor = [], col = [];
  for (const { g, c, p } of parts) {
    const n = g.toNonIndexed(); n.translate(p[0], p[1], p[2]); const k = new THREE.Color(c);
    pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array);
    for (let i = 0; i < n.attributes.position.count; i++) col.push(k.r, k.g, k.b);
    n.dispose(); g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const boite = (w, h, d, c, x, y, z) => ({ g: new THREE.BoxGeometry(w, h, d), c, p: [x, y, z] });
const cyl = (r0, r1, h, c, x, y, z, n = 10) => ({ g: new THREE.CylinderGeometry(r0, r1, h, n), c, p: [x, y, z] });
const PIERRE = 0xb9b2a4, EAU = 0x4f8fb8, BOIS = 0x8a5a34, METAL = 0x2f3438, LUMIERE = 0xfff0b8, FEUILLE = 0x3f7a35, FLEUR = 0xc4344a;

export const MODELES = {
  fontaine: () => fusion([cyl(2.6, 2.6, 0.7, PIERRE, 0, 0.35, 0, 12), cyl(2.3, 2.3, 0.04, EAU, 0, 0.72, 0, 12), cyl(0.3, 0.45, 1.8, PIERRE, 0, 1.4, 0), cyl(0.9, 0.5, 0.3, PIERRE, 0, 2.4, 0), cyl(0.8, 0.8, 0.04, EAU, 0, 2.57, 0)]),
  banc: () => fusion([boite(1.8, 0.08, 0.5, BOIS, 0, 0.48, 0), boite(1.8, 0.45, 0.07, BOIS, 0, 0.82, -0.25), boite(0.1, 0.48, 0.5, METAL, -0.75, 0.24, 0), boite(0.1, 0.48, 0.5, METAL, 0.75, 0.24, 0)]),
  // Crosse courbe (#429) : mât, puis bras en quart de cercle fait de 5 tronçons vers +z, lanterne suspendue au bout.
  lampadaire: () => { const R = 0.7, H = 3.6, arc = [1, 2, 3, 4, 5].map((i) => { const a = (i - 0.5) * Math.PI / 10, g = new THREE.CylinderGeometry(0.05, 0.05, 0.25, 6); g.rotateX(Math.PI / 2 - (Math.PI / 2 - a)); return { g, c: METAL, p: [0, H + R * Math.sin(a), R * (1 - Math.cos(a))] }; });
    return fusion([cyl(0.2, 0.25, 0.4, METAL, 0, 0.2, 0, 8), cyl(0.07, 0.09, H - 0.4, METAL, 0, 0.4 + (H - 0.4) / 2, 0, 6), ...arc, cyl(0.08, 0.24, 0.16, METAL, 0, H + R - 0.08, R + 0.1, 8), boite(0.24, 0.2, 0.24, LUMIERE, 0, H + R - 0.26, R + 0.1)]); },
  potelet: () => fusion([cyl(0.07, 0.08, 0.95, METAL, 0, 0.48, 0, 8), cyl(0.1, 0.1, 0.08, METAL, 0, 0.99, 0, 8)]),
  banc_pierre: () => fusion([boite(1.9, 0.16, 0.6, PIERRE, 0, 0.46, 0), boite(0.3, 0.38, 0.5, PIERRE, -0.65, 0.19, 0), boite(0.3, 0.38, 0.5, PIERRE, 0.65, 0.19, 0)]),
  terrasse: () => fusion([cyl(0.38, 0.38, 0.04, METAL, 0, 0.74, 0, 10), cyl(0.04, 0.04, 0.72, METAL, 0, 0.36, 0, 6),
    ...[-0.65, 0.65].flatMap((x) => [boite(0.42, 0.06, 0.42, BOIS, x, 0.46, 0), boite(0.06, 0.45, 0.42, BOIS, x + Math.sign(x) * 0.2, 0.72, 0), boite(0.34, 0.44, 0.34, METAL, x, 0.22, 0)])]),
  presentoir: () => fusion([boite(0.8, 0.06, 0.45, BOIS, 0, 0.75, 0), boite(0.06, 0.75, 0.4, METAL, -0.34, 0.37, 0), boite(0.06, 0.75, 0.4, METAL, 0.34, 0.37, 0), boite(0.3, 0.25, 0.3, PIERRE, -0.2, 0.9, 0), boite(0.25, 0.4, 0.25, FLEUR, 0.2, 0.98, 0)]),
  chevalet: () => fusion([boite(0.55, 0.8, 0.05, METAL, 0, 0.5, 0), boite(0.45, 0.6, 0.02, PIERRE, 0, 0.55, 0.035), boite(0.5, 0.05, 0.4, METAL, 0, 0.03, 0)]),
  pot: () => fusion([cyl(0.28, 0.2, 0.5, PIERRE, 0, 0.25, 0), cyl(0, 0.3, 0.7, FEUILLE, 0, 0.85, 0, 8)]),
  poubelle: () => fusion([cyl(0.25, 0.22, 0.85, FEUILLE, 0, 0.43, 0), cyl(0.28, 0.28, 0.08, METAL, 0, 0.9, 0)]),
  arbre_feuillu: () => PROPS.tree_broadleaf(1).geometry.clone(),
  arbre_conifere: () => PROPS.tree_conifer(1).geometry.clone(),
  muret: () => fusion([boite(2.0, 0.6, 0.4, PIERRE, 0, 0.3, 0), boite(2.0, 0.1, 0.5, 0xcfc8b9, 0, 0.65, 0)]),
  // Ours de la place : silhouette évocatrice en blocs, pas une copie de la statue.
  ours: () => fusion([boite(1.0, 0.2, 2.0, PIERRE, 0, 0.1, 0), boite(0.7, 0.7, 1.3, 0x6b4a33, 0, 0.95, -0.1), boite(0.5, 0.5, 0.5, 0x6b4a33, 0, 1.2, 0.75), boite(0.25, 0.2, 0.25, 0x503624, 0, 1.12, 1.08),
    ...[[-0.24, 0.4], [0.24, 0.4], [-0.24, -0.6], [0.24, -0.6]].map(([x, z]) => boite(0.2, 0.45, 0.26, 0x503624, x, 0.42, z)), boite(0.12, 0.14, 0.1, 0x503624, -0.18, 1.5, 0.7), boite(0.12, 0.14, 0.1, 0x503624, 0.18, 1.5, 0.7)]),
  jardiniere: () => fusion([boite(1.2, 0.5, 0.6, PIERRE, 0, 0.25, 0), boite(1.05, 0.25, 0.45, FEUILLE, 0, 0.6, 0), boite(0.25, 0.15, 0.25, FLEUR, -0.3, 0.77, 0), boite(0.25, 0.15, 0.25, FLEUR, 0.3, 0.77, 0)]),
};

export async function init(g) {
  if (!g.terrain?.real) return;
  const reponse = await fetch(new URL('./objets.json', import.meta.url));
  if (!reponse.ok) { console.warn('vercors-centre : objets.json absent'); return; }
  construire(g, await reponse.json());
}

/** Pose les objets (séparé d'init pour les tests Node). */
export function construire(g, objets) {
  game = g; group = new THREE.Group(); group.name = 'vercors-centre-group';
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), haut = new THREE.Vector3(0, 1, 0), un = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  for (const [type, modele] of Object.entries(MODELES)) {
    const liste = objets.filter((o) => o.type === type);
    if (!liste.length) continue;
    const mesh = new THREE.InstancedMesh(modele(), mat, liste.length); mesh.name = `vercors-centre-${type}`;
    liste.forEach((o, i) => { p.set(o.x, g.terrain.getHeightAt(o.x, o.z), o.z); q.setFromAxisAngle(haut, o.rot || 0); mesh.setMatrixAt(i, m.compose(p, q, un.setScalar(o.echelle || 1))); });
    mesh.computeBoundingSphere?.(); group.add(mesh);
  }
  const sol = dallage(g.terrain, g.terrain.real);
  if (sol) { const dalle = new THREE.Mesh(sol, mat); dalle.name = 'vercors-centre-dallage'; group.add(dalle); }
  g.render?.addToScene?.(group, { castShadow: false, receiveShadow: true });
  g.vercorsCentre = { getGroup: () => group };
}

export function dispose() {
  if (group) { game?.render?.removeFromScene?.(group); group.children.forEach((o) => { o.geometry.dispose(); o.dispose?.(); }); }
  mat?.dispose(); if (game?.vercorsCentre) delete game.vercorsCentre;
  game = null; group = null; mat = null;
}
export default { init, dispose };

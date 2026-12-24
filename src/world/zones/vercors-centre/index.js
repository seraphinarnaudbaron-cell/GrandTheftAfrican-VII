// Centre de Villard-de-Lans : clocher (accord d'Elsa, #614), fontaine et mobilier près de l'église (Bo, secteur C4b). Formes procédurales : une ÉVOCATION,
// pas une reproduction du mobilier réel. Positions dans objets.json, contrôlées par test/run.test.mjs (placement.js).
// Un maillage instancié par type et un pour le clocher (5 appels de rendu). Aucune collision (les colliders viennent de game.city, qui n'est pas à moi).
// Ne fait rien hors ?carte=vercors (pas de terrain.real).
import * as THREE from '../../../render/three.js';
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
/** Tour carrée et flèche : évocation. `h` de la BD TOPO = hauteur de gouttière (#551) ; la tour la dépasse de 9 m. */
function modeleClocher(h) {
  const tour = h + 9, c = COTE_CLOCHER, fleche = new THREE.ConeGeometry(c * 0.72, 9, 4); fleche.rotateY(Math.PI / 4);
  const parts = [boite(c, tour, c, 0xc9c0ae, 0, tour / 2, 0), { g: fleche, c: 0x4a4e57, p: [0, tour + 4.5, 0] }];
  for (const [dx, dz, w, p] of [[0, 1, 1.4, 0.12], [0, -1, 1.4, 0.12], [1, 0, 0.12, 1.4], [-1, 0, 0.12, 1.4]]) parts.push(boite(w, 2.2, p, METAL, dx * c / 2, tour - 2, dz * c / 2));   // abat-sons
  return fusion(parts);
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
  lampadaire: () => fusion([cyl(0.2, 0.25, 0.4, METAL, 0, 0.2, 0, 8), cyl(0.07, 0.09, 3.6, METAL, 0, 2.2, 0, 6), boite(0.35, 0.45, 0.35, LUMIERE, 0, 4.2, 0), cyl(0, 0.35, 0.25, METAL, 0, 4.55, 0, 4)]),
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
    liste.forEach((o, i) => { p.set(o.x, g.terrain.getHeightAt(o.x, o.z), o.z); q.setFromAxisAngle(haut, o.rot || 0); mesh.setMatrixAt(i, m.compose(p, q, un)); });
    mesh.computeBoundingSphere?.(); group.add(mesh);
  }
  const c = placeClocher(g.terrain.real.batiments);
  if (c) {
    const tour = new THREE.Mesh(modeleClocher(c.h), mat); tour.name = 'vercors-centre-clocher';
    tour.position.set(c.x, g.terrain.getHeightAt(c.x, c.z), c.z); tour.rotation.y = c.angle; group.add(tour);
  }
  g.render?.addToScene?.(group, { castShadow: false, receiveShadow: true });
  g.vercorsCentre = { getGroup: () => group };
}

export function dispose() {
  if (group) { game?.render?.removeFromScene?.(group); group.children.forEach((o) => { o.geometry.dispose(); o.dispose?.(); }); }
  mat?.dispose(); if (game?.vercorsCentre) delete game.vercorsCentre;
  game = null; group = null; mat = null;
}
export default { init, dispose };

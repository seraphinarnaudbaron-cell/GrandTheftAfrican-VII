// Prototype Po (#445) : mobilier de parking procédural et original, format de src/art/props (géométrie fusionnée, couleurs par sommet, non indexée, origine au sol, mètres).
// PAS branché au jeu (accord d’Elsa : #573). Toute pose devra passer par terrain.checkPlacement et rester dans le budget #348.
import * as THREE from "../../../render/three.js";

export function fusionner(parts) {
  const pos = [], nor = [], col = [];
  for (const [geo, hex, x, y, z] of parts) {
    const g = geo.toNonIndexed(); g.translate(x, y, z);
    const c = new THREE.Color(hex), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
    g.dispose(); geo.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  for (const [k, a] of [["position", pos], ["normal", nor], ["color", col]]) geometry.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  return { geometry, triangles: pos.length / 9 };
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r, h) => new THREE.CylinderGeometry(r, r, h, 6);

export const buildPoteletBois = () => fusionner([[cyl(0.08, 0.9), 0x8a6a45, 0, 0.45, 0]]);
export const buildPoteauRougeBlanc = () => fusionner([0, 1, 2, 3].map(i => [cyl(0.05, 0.25), i % 2 ? 0xf2f2f2 : 0xc0392b, 0, 0.125 + 0.25 * i, 0]));
export const buildBorneCovoiturage = () => fusionner([[box(0.08, 1.8, 0.08), 0x9aa0a6, 0, 0.9, 0], [box(0.6, 0.6, 0.05), 0x1f5fae, 0, 2.1, 0]]);
// n places perpendiculaires de 2,5 m x 5 m (dimensions d'usage, à vérifier) : n+1 lignes à 2 cm au-dessus du sol
export const buildMarquagePlaces = (n = 5) => fusionner(Array.from({ length: n + 1 }, (_, i) => [box(0.1, 0.01, 5), 0xe8e8e0, (i - n / 2) * 2.5, 0.02, 0]));
// Dalle de bitume plane (aucune couche « parking » dans les données, cf. #573). hauteur(x, z) suit le terrain ; par défaut 0.
export function buildDalleBitume(largeur = 12.5, profondeur = 5, hauteur = () => 0) {
  const g = new THREE.PlaneGeometry(largeur, profondeur, Math.ceil(largeur / 2.5), Math.ceil(profondeur / 2.5));
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hauteur(p.getX(i), p.getZ(i)) + 0.01);
  g.computeVertexNormals();
  return fusionner([[g, 0x4a4a4c, 0, 0, 0]]);
}

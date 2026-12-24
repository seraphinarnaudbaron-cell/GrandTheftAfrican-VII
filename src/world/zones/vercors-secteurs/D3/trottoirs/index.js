// Module « trottoirs » (Mia) : sur la carte réelle du Vercors, dessine les trottoirs du secteur D3 (géométrie : geometrie.js).
// Un seul maillage (1 appel de dessin). Visuel seulement : pas de collision, `isSidewalk` du terrain n'est pas modifié.
// Ne fait rien hors carte réelle.
import * as THREE from '../../../../../render/three.js';
import { construireTrottoirs } from './geometrie.js';

let mesh = null, stats = { actif: false };

export function init(g) {
  const t = g.terrain;
  g.trottoirs = { getStats: () => stats, getMesh: () => mesh };
  if (!t?.real?.routes) return;
  const r = construireTrottoirs({ routes: t.real.routes, batiments: t.real.batiments, hauteur: (x, z) => t.getHeightAt(x, z) });
  stats = { actif: true, ...r.stats };
  if (!r.positions.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(r.positions, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mesh = new THREE.Mesh(geo, mat); mesh.name = 'trottoirs';
  g.render?.addToScene?.(mesh, { castShadow: false, receiveShadow: true });
}

export function dispose() {
  mesh?.removeFromParent?.(); mesh?.geometry.dispose(); mesh?.material.dispose(); mesh = null; stats = { actif: false };
}

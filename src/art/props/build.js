// Outils communs aux props de D5 : accumulation de triangles (position, normale, couleur RVB brute 0..1) comme `mergeParts`
// de `src/world/city/mesh.js` (Fidel), pour que ses `InstancedMesh` à `vertexColors` les prennent tels quels.
import * as THREE from '../../render/three.js';
import { hexToUnit } from '../../style/index.js';

export const rgb = (hex) => hexToUnit(hex);   // couleur brute (non linéarisée), convention de Fidel

export function accumulator() {
  const pos = [], nor = [], col = [];
  const api = {
    /** Triangle avec normales et couleurs par sommet (tableaux de 3 [x,y,z] / 3 [r,g,b]). */
    tri(P, N, C) { for (let i = 0; i < 3; i++) { pos.push(...P[i]); nor.push(...N[i]); col.push(...C[i]); } },
    /** Ajoute une géométrie Three (indexée ou non) en une couleur unie. */
    geo(g, color) {
      const src = g.index ? g.toNonIndexed() : g, p = src.attributes.position, n = src.attributes.normal;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(...color); }
      if (src !== g) src.dispose(); g.dispose();
      return api;
    },
    /** Ajoute une géométrie qui a déjà un attribut `color`. */
    geoColored(g) {
      const src = g.index ? g.toNonIndexed() : g, p = src.attributes.position, n = src.attributes.normal, c = src.attributes.color;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.getX(i), c.getY(i), c.getZ(i)); }
      if (src !== g) src.dispose(); g.dispose();
      return api;
    },
    box(w, h, d, x, y, z, color) { return api.geo(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color); },
    build() {
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return out;
    },
  };
  return api;
}

export const triangleCount = (g) => g.attributes.position.count / 3;

/** Ajoute une géométrie non indexée avec ombrage par hauteur (plus clair en haut) et une légère variation de teinte par facette. */
export function addShaded(a, geo, base, rng, y0, y1) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i += 3) {
    // Écarte les triangles dégénérés (surface nulle) : un cône de Three en a au sommet, avec des normales invalides, et ils gonflent le compte.
    const ux = p.getX(i + 1) - p.getX(i), uy = p.getY(i + 1) - p.getY(i), uz = p.getZ(i + 1) - p.getZ(i), vx = p.getX(i + 2) - p.getX(i), vy = p.getY(i + 2) - p.getY(i), vz = p.getZ(i + 2) - p.getZ(i);
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-8) continue;
    const k = 0.94 + 0.12 * rng(), P = [], N = [], C = [];
    for (let j = 0; j < 3; j++) {
      const q = i + j, t = Math.min(1, Math.max(0, (p.getY(q) - y0) / Math.max(1e-6, y1 - y0))), f = (0.78 + 0.3 * t) * k;
      P.push([p.getX(q), p.getY(q), p.getZ(q)]); N.push([n.getX(q), n.getY(q), n.getZ(q)]); C.push([base[0] * f, base[1] * f, base[2] * f]);
    }
    a.tri(P, N, C);
  }
  if (g !== geo) g.dispose(); geo.dispose();
}

/** Perturbe chaque sommet d'une géométrie non indexée radialement (même perturbation pour les sommets confondus), puis recalcule les normales par facette. */
export function jitter(geo, rng, amount) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, seen = new Map();
  // centre de la géométrie : la perturbation est radiale AUTOUR DE CE CENTRE (pas de l'origine du monde, ce qui déplaçait les blobs au hasard)
  let cx = 0, cy = 0, cz = 0; for (let i = 0; i < p.count; i++) { cx += p.getX(i); cy += p.getY(i); cz += p.getZ(i); } cx /= p.count; cy /= p.count; cz /= p.count;
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    if (!seen.has(key)) seen.set(key, 1 - amount + 2 * amount * rng());
    const f = seen.get(key); p.setXYZ(i, cx + (p.getX(i) - cx) * f, cy + (p.getY(i) - cy) * f, cz + (p.getZ(i) - cz) * f);
  }
  g.computeVertexNormals();
  return g;
}

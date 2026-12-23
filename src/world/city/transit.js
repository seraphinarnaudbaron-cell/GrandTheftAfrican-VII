// Abribus (#166, Xavier) posés sur le trottoir de droite des arrêts de bus de Gaia (`game.traffic.getStops()` : { id, x, y, z, heading }).
//  - `planBusShelters(city, stops)` : logique PURE (testable sous Node) ; l'abribus est posé au milieu du trottoir, face ouverte vers la chaussée.
//  - `buildBusShelters(placements)` : géométries de `src/art/props` (couleurs de sommet), fusionnées par cellule de 150 m avec un seul matériau.
// Un abribus est aussi un ABRI contre la pluie : `game.city.getShelters()` les inclut (`kind: "bus_shelter"`).
import * as THREE from "../../render/three.js";
import { buildBusShelter } from "../../art/props/index.js";

export const SHELTER_VARIANTS = 6;      // variantes (marque et textes) tirées de l'identifiant de l'arrêt
export const SHELTER_W = 4.2, SHELTER_D = 1.8, SHELTER_H = 2.6; // emprise de `buildBusShelter`

const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/**
 * @param {{ zoneOf: Function, canPlace: Function }} city
 * @param {Array<{ id: string, x: number, y: number, z: number, heading: number }>} stops
 * @returns {{ placements: Array<{ id: string, x: number, y: number, z: number, ry: number, variant: number, stop: string }>, skipped: Array<{ stop: string, reason: string }> }}
 *   `ry` : l'avant (face ouverte, côté route) de l'abribus regarde la chaussée (rotation.y = ry). Un arrêt hors trottoir ou sans place est listé dans `skipped`.
 */
export function planBusShelters(city, stops) {
  const placements = [], skipped = [];
  for (const st of stops ?? []) {
    const h = st.heading, rx = -Math.cos(h), rz = Math.sin(h);   // droite de la marche (circulation à droite)
    let t0 = null, t1 = null;
    for (let t = 0; t <= 16; t += 0.25) {
      const z = city.zoneOf(st.x + rx * t, st.z + rz * t).zone;
      if (z === "sidewalk") { if (t0 === null) t0 = t; t1 = t; } else if (t0 !== null) break;
    }
    if (t0 === null) { skipped.push({ stop: st.id, reason: "pas de trottoir à droite de l'arrêt" }); continue; }
    const mid = (t0 + t1) / 2, ry = Math.atan2(-rx, -rz);        // face ouverte vers la chaussée (sens inverse de « droite »)
    let found = null;
    for (const along of [0, 3, -3, 6, -6]) {                       // on glisse le long de la rue si la place est prise (lampadaire, banc…)
      const x = st.x + rx * mid + Math.sin(h) * along, z = st.z + rz * mid + Math.cos(h) * along;
      // les 3 points de l'axe de la rue (centre et bouts) doivent être libres ; le trottoir fait 3 m, l'abribus 1,8 m de profondeur
      const ok = [-1.8, 0, 1.8].every((a) => city.canPlace(x + Math.sin(h) * a, z + Math.cos(h) * a, { r: 0.55, allow: ["sidewalk"] }).ok);
      if (ok) { found = { x, z }; break; }
    }
    if (!found) { skipped.push({ stop: st.id, reason: "trottoir occupé (props, coin) à moins de 6 m" }); continue; }
    placements.push({ id: `shelter:${st.id}`, x: found.x, y: st.y, z: found.z, ry, variant: hash(String(st.id)) % SHELTER_VARIANTS, stop: st.id });
  }
  return { placements, skipped };
}

/**
 * Fusion par cellule de `cell` m de géométries en couleurs de sommet (abribus, palmiers) : un matériau, un appel de rendu par cellule visible.
 * `items` : `[{ x, y, z, ry, variant }]` ; `models[variant]` : `{ geometry (non indexée : position, normal, color), triangles }`.
 */
export function bakeByCell(items, models, { name, cell = 150, maxDistance = 220 } = {}) {
  const group = new THREE.Group(); group.name = name;
  const buckets = new Map();
  for (const p of items) { const k = `${Math.floor(p.x / cell)}:${Math.floor(p.z / cell)}`; (buckets.get(k) ?? buckets.set(k, []).get(k)).push(p); }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), meshes = [], stats = { instances: items.length, triangles: 0, drawCalls: 0 };
  const rot = new THREE.Matrix4(), tr = new THREE.Matrix4();
  for (const [key, list] of buckets) {
    const pos = [], nor = [], col = [];
    for (const p of list) {
      const mdl = models[p.variant]; rot.makeRotationY(p.ry); tr.makeTranslation(p.x, p.y, p.z);
      const g = mdl.geometry.clone().applyMatrix4(tr.clone().multiply(rot));
      for (const v of g.attributes.position.array) pos.push(v);
      for (const v of g.attributes.normal.array) nor.push(v);
      for (const v of g.attributes.color.array) col.push(v);
      stats.triangles += mdl.triangles ?? g.attributes.position.count / 3; g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat); mesh.name = `${name}:${key}`; mesh.castShadow = false; mesh.receiveShadow = false;
    group.add(mesh); meshes.push(mesh);
  }
  stats.drawCalls = meshes.length;
  const update = (cam) => { for (const m of meshes) { const bs = m.geometry.boundingSphere; if (bs) m.visible = Math.hypot(bs.center.x - cam.x, bs.center.z - cam.z) - bs.radius <= maxDistance; } };
  return { group, update, stats, dispose() { group.parent?.remove(group); for (const m of meshes) m.geometry.dispose(); mat.dispose(); for (const m of models) m.geometry.dispose?.(); } };
}

/** Abribus fusionnés (voir `bakeByCell`). */
export function buildBusShelters(placements, opts = {}) {
  const models = [];
  for (let v = 0; v < SHELTER_VARIANTS; v++) models.push(buildBusShelter(v));
  const b = bakeByCell(placements, models, { name: "city-bus-shelters", ...opts });
  b.stats.shelters = placements.length;
  return b;
}

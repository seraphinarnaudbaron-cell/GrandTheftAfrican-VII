// Er : un InstancedMesh par (modèle, niveau de détail), rempli avec les tuiles proches de la caméra.
// Le nombre d'appels de dessin ne dépend donc pas du nombre de tuiles ni d'arbres.
import * as THREE from "../../render/three.js";
import { niveau, SEUILS } from "./tuiles.js";

/**
 * @param {object} o { tuiles, geometries: { id: [geo0, geo1, geo2] }, material, hauteur: (x,z)=>y, seuils?, pas? }
 * @returns {{ group, update(camera) -> boolean, stats, dispose() }}
 */
export function creerMoteur({ tuiles, geometries, material, hauteur, seuils = SEUILS, pas = 20 }) {
  const group = new THREE.Group(); group.name = "er-details";
  const meshes = new Map();   // "id|niveau" -> InstancedMesh
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), haut = new THREE.Vector3(0, 1, 0);
  const stats = { instances: [0, 0, 0], triangles: 0, appels: 0, remplissages: 0 };
  let px = Infinity, pz = Infinity;

  // Matrices d'une tuile, calculées au premier affichage puis gardées (les niveaux les partagent).
  function matrices(tuile, id) {
    tuile.matrices ??= new Map();
    let a = tuile.matrices.get(id);
    if (a) return a;
    const l = tuile.modeles.get(id);
    a = new Float32Array(l.length * 4);
    for (let i = 0; i < l.length; i += 4) {
      p.set(l[i], hauteur(l[i], l[i + 1]), l[i + 1]);
      q.setFromAxisAngle(haut, l[i + 2]);
      s.setScalar(l[i + 3]);
      m.compose(p, q, s).toArray(a, i * 4);
    }
    tuile.matrices.set(id, a);
    return a;
  }

  function mesh(id, n, capacite) {
    const k = `${id}|${n}`;
    let im = meshes.get(k);
    if (im && im.instanceMatrix.count >= capacite) return im;
    if (im) { group.remove(im); im.dispose(); }
    im = new THREE.InstancedMesh(geometries[id][n], material, Math.ceil(capacite * 1.3));
    im.name = `er:${id}:L${n}`;
    im.frustumCulled = false;   // l'anneau entoure la caméra : un culling global ne retirerait jamais rien
    im.castShadow = false; im.receiveShadow = false;
    meshes.set(k, im); group.add(im);
    return im;
  }

  function update(camera) {
    const { x, z } = camera;
    if (Math.hypot(x - px, z - pz) < pas) return false;
    px = x; pz = z;
    const lots = new Map();   // "id|niveau" -> { id, n, parts, total }
    for (const t of tuiles.values()) {
      const n = niveau(t, x, z, seuils);
      if (n < 0) continue;
      for (const id of t.modeles.keys()) {
        if (!geometries[id][n]) continue;   // pas de modèle à cette distance (mobilier au loin)
        const k = `${id}|${n}`;
        let lot = lots.get(k);
        if (!lot) lots.set(k, (lot = { id, n, parts: [], total: 0 }));
        const a = matrices(t, id);
        lot.parts.push(a); lot.total += a.length / 16;
      }
    }
    stats.instances.fill(0); stats.triangles = 0; stats.appels = 0; stats.remplissages++;
    for (const [k, im] of meshes) if (!lots.has(k)) { im.count = 0; im.visible = false; }
    for (const { id, n, parts, total } of lots.values()) {
      const im = mesh(id, n, total);
      let off = 0;
      for (const a of parts) { im.instanceMatrix.array.set(a, off); off += a.length; }
      im.count = total; im.visible = true; im.instanceMatrix.needsUpdate = true;
      const g = im.geometry;
      stats.instances[n] += total; stats.appels++;
      stats.triangles += total * (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
    return true;
  }

  function dispose() {
    for (const im of meshes.values()) im.dispose();
    meshes.clear(); group.clear(); group.parent?.remove(group);
  }
  return { group, update, stats, dispose };
}

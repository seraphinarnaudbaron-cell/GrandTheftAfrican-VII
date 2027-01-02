// Regroupe un véhicule GARÉ (immobile) en très peu de maillages (#607 : 28 à 97 par voiture) : les matériaux sans texture sont fondus
// en un seul maillage à couleurs par sommet ; chaque matériau texturé garde le sien. La forme et les triangles ne changent pas.
import * as THREE from "../../../render/three.js";

export function compacter(objet) {
  objet.updateMatrixWorld(true);
  const lots = new Map(); // matériau texturé ou "uni" -> { pos, nor, uv, col, mat }
  const visiter = (o) => {
    if (!o.visible) return;
    if (o.isLOD) { if (o.levels[0]) visiter(o.levels[0].object); return; }
    if (o.isMesh) ajouter(o);
    for (const c of o.children) visiter(c);
  };
  const ajouter = (m) => {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position;
    if (!g.attributes.normal) return;
    const n = g.attributes.normal, uv = g.attributes.uv, vc = g.attributes.color;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const groupes = Array.isArray(m.material) && g.groups.length ? g.groups : [{ start: 0, count: p.count, materialIndex: 0 }];
    const nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), v = new THREE.Vector3();
    for (const gr of groupes) {
      const mat = mats[gr.materialIndex];
      if (!mat || mat.visible === false) continue;
      const cle = mat.map ? mat : "uni";
      if (!lots.has(cle)) lots.set(cle, { pos: [], nor: [], uv: [], col: [], mat: mat.map ? mat : null });
      const l = lots.get(cle), teinte = mat.color ?? new THREE.Color(1, 1, 1);
      for (let i = gr.start; i < Math.min(p.count, gr.start + gr.count); i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); l.pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); l.nor.push(v.x, v.y, v.z);
        if (l.mat) l.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
        else { const s = mat.vertexColors && vc; l.col.push(teinte.r * (s ? vc.getX(i) : 1), teinte.g * (s ? vc.getY(i) : 1), teinte.b * (s ? vc.getZ(i) : 1)); }
      }
    }
    if (g !== m.geometry) g.dispose();
  };
  visiter(objet);
  const groupe = new THREE.Group();
  for (const l of lots.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(l.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(l.nor, 3));
    g.setAttribute(l.mat ? "uv" : "color", new THREE.Float32BufferAttribute(l.mat ? l.uv : l.col, l.mat ? 2 : 3));
    const mat = l.mat ? l.mat : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, mat);
    mesh.userData.aLiberer = !l.mat; // les matériaux texturés appartiennent au modèle d'origine
    groupe.add(mesh);
  }
  return groupe;
}

export function liberer(groupe) {
  groupe.removeFromParent();
  for (const m of groupe.children) { m.geometry.dispose(); if (m.userData.aLiberer) m.material.dispose(); }
}

// Maillages des feux tricolores (mobilier urbain) : poteaux et feux en InstancedMesh.
// Les feux sont des instances à couleur dynamique (allumé / éteint), mises à jour sur
// `traffic:signal-change` : aucun draw call par feu.

import * as THREE from "../../render/three.js";
import { LENS_COLORS, LENS_OFF, LENS_Y, POLE_HEIGHT, lensOn, planSignals } from "./signals-plan.js";

const LENS_NAMES = ["red", "yellow", "green"];

function poleGeometry() {
  const parts = [
    new THREE.CylinderGeometry(0.07, 0.07, POLE_HEIGHT, 8).translate(0, POLE_HEIGHT / 2, 0),
    new THREE.BoxGeometry(0.42, 1.25, 0.3).translate(0, 4.6, 0.12),
  ];
  const pos = [], nor = [], col = [];
  for (const geo of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const v of g.attributes.position.array) pos.push(v);
    for (const v of g.attributes.normal.array) nor.push(v);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(0.15, 0.16, 0.18);
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return out;
}

/**
 * createSignalMeshes(heads) : poteaux et feux pour une liste de têtes de feux de Gaia.
 * Retourne { group, poles, setState(nodeId, axis, state), sync(heads), dispose }.
 */
export function createSignalMeshes(heads) {
  const poles = planSignals(heads);
  const group = new THREE.Group();
  group.name = "city-signals";

  const poleMesh = new THREE.InstancedMesh(poleGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, poles.length));
  const lensMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.26, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, poles.length * 3));
  poleMesh.name = "city-signal-poles"; lensMesh.name = "city-signal-lenses";
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  const byKey = new Map(); // "nodeId:axe" -> indices de poteaux

  poles.forEach((p, i) => {
    dummy.scale.setScalar(1);
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.heading, 0);
    dummy.updateMatrix();
    poleMesh.setMatrixAt(i, dummy.matrix);
    LENS_NAMES.forEach((n, k) => {
      dummy.position.set(p.x + Math.sin(p.heading) * 0.3, p.y + LENS_Y[n], p.z + Math.cos(p.heading) * 0.3);
      dummy.updateMatrix();
      lensMesh.setMatrixAt(i * 3 + k, dummy.matrix);
    });
    (byKey.get(p.key) ?? byKey.set(p.key, []).get(p.key)).push(i);
  });
  poleMesh.count = poles.length; lensMesh.count = poles.length * 3;
  poleMesh.instanceMatrix.needsUpdate = true; lensMesh.instanceMatrix.needsUpdate = true;
  poleMesh.frustumCulled = false; lensMesh.frustumCulled = false;

  const current = new Map(); // état connu par clé, pour éviter les écritures inutiles
  function paint(i, state) {
    const on = lensOn(state);
    for (let k = 0; k < 3; k++) {
      const c = LENS_COLORS[k], f = on[k] ? 1 : LENS_OFF;
      lensMesh.setColorAt(i * 3 + k, tint.setRGB(c[0] * f, c[1] * f, c[2] * f));
    }
  }
  function setState(nodeId, axis, state) {
    const key = `${nodeId}:${axis}`;
    if (current.get(key) === state) return;
    current.set(key, state);
    for (const i of byKey.get(key) ?? []) paint(i, state);
    if (lensMesh.instanceColor) lensMesh.instanceColor.needsUpdate = true;
  }
  poles.forEach((p, i) => { current.set(p.key, p.state); paint(i, p.state); });
  if (lensMesh.instanceColor) lensMesh.instanceColor.needsUpdate = true;

  group.add(poleMesh, lensMesh);
  return {
    group, poles, setState,
    /** Remet les états à jour depuis une liste de têtes (getSignalHeads). */
    sync(list) { for (const h of list) for (let axis = 0; axis < h.states.length; axis++) setState(h.nodeId, axis, h.states[axis]); },
    dispose() {
      group.removeFromParent();
      poleMesh.geometry.dispose(); poleMesh.material.dispose(); lensMesh.geometry.dispose(); lensMesh.material.dispose();
    },
  };
}

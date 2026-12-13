// Fenêtres allumées de nuit en calque INSTANCIÉ (Issue #165) : un quadrilatère unitaire (2 triangles) + une matrice et une couleur
// par fenêtre, au lieu de 6 sommets (position, normale, couleur) par fenêtre dans le maillage fusionné `art-lit` de `build.js`.
// Même nombre de triangles dessinés ; l'écart porte sur la mémoire de tampons (comptée sous Node, pas de FPS).
// `buildFarNightLayer` est la version lointaine : un sous-ensemble de fenêtres, plus grandes (points lumineux).

import * as THREE from "../../render/three.js";
import { decorateFacade } from "./facade.js";

const NORMALS = { "+z": [0, 0, 1], "-z": [0, 0, -1], "+x": [1, 0, 0], "-x": [-1, 0, 0] };

/** Fenêtres allumées d'un bâtiment, en coordonnées monde : [{x,y,z,w,h,side,color}], d'après ses détails `windowlight`. */
export function litWindowsOf(b, details = b.details) {
  const out = [];
  for (const d of details ?? []) {
    if (d.type !== "windowlight") continue;
    const side = d.side ?? "+z", alongX = side === "+z" || side === "-z";
    out.push({ x: (d.minX + d.maxX) / 2, y: (d.minY + d.maxY) / 2, z: (d.minZ + d.maxZ) / 2, w: alongX ? d.maxX - d.minX : d.maxZ - d.minZ, h: d.maxY - d.minY, side, color: d.color });
  }
  return out;
}

/** Fenêtres allumées « générées pour la distance » (indépendantes de la texture de fenêtres de Fidel) : positions du kit, détail bas. */
export function farLitWindowsOf(b, opts = {}) {
  const { details } = decorateFacade(b, { style: b.style, lod: opts.lod ?? "low", only: ["windowlight"], nightLights: true, front: b.front });
  return litWindowsOf(b, details);
}

function quadGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** Calque instancié de fenêtres [{x,y,z,w,h,side,color}]. `group.userData.setNight(0..1)` règle l'opacité (0 = invisible de jour). */
export function buildNightWindowsInstanced(windows, opts = {}) {
  const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(quadGeometry(), mat, windows.length);
  mesh.name = opts.name ?? "art-night-windows";
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 0, 1);
  windows.forEach((w, i) => {
    const n = NORMALS[w.side];
    q.setFromUnitVectors(up, new THREE.Vector3(n[0], n[1], n[2]));
    p.set(w.x + n[0] * 0.01, w.y, w.z + n[2] * 0.01);
    s.set(w.w, w.h, 1);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setRGB(w.color[0], w.color[1], w.color[2]));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false; // la boîte englobante d'une instance n'est pas celle du calque
  mesh.visible = false;
  mesh.userData.setNight = (n) => { const v = Math.min(1, Math.max(0, n)); mat.opacity = v; mesh.visible = v > 0.02; };
  return mesh;
}

/**
 * Version lointaine : garde une fenêtre sur `keepEvery` (choix déterministe d'après la position) et l'agrandit de `scale`,
 * pour des points lumineux plutôt que des fenêtres. `scale` par défaut 1,3 (la surface éclairée totale baisse : choix pour la distance).
 */
export function farNightWindows(windows, { keepEvery = 4, scale = 1.3 } = {}) {
  return windows.filter((w) => (((Math.floor((w.x * 7.31 + w.y * 3.17 + w.z * 5.93) * 100) % keepEvery) + keepEvery) % keepEvery) === 0).map((w) => ({ ...w, w: w.w * scale, h: w.h * scale }));
}

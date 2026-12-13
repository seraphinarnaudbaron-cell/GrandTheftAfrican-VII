// Boîte englobante EXACTE (sommets transformés : `setFromObject(obj, true)`), en cache par (source, yaw).
// Sans `precise`, Three transforme la boîte LOCALE de chaque maillage : trop large dès qu'un nœud est tourné (mesuré par Ben, #245).
import * as THREE from "../render/three.js";
const BOXES = new WeakMap();
export function exactBox(src, yaw, pivot) {
  let per = BOXES.get(src); if (!per) BOXES.set(src, per = new Map());
  if (!per.has(yaw)) per.set(yaw, new THREE.Box3().setFromObject(pivot, true));
  return per.get(yaw).clone();
}
export const YAW = { "+z": 0, "-z": Math.PI, "+x": -Math.PI / 2, "-x": Math.PI / 2 };

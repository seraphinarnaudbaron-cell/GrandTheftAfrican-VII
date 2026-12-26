// Module « tu-f4 » (Tu) : bâtiments de F4 avec fenêtres et balcons (#624), à la place des volumes de `vercors-batiments`.
// Activé seulement avec ?carte=vercors&f4=tu tant que `vercors-batiments` n'écarte pas `terrain.hiddenBuildings` (sinon superposition).
// Accord d'Elsa (#624) : remplit le Set seulement si le GLB a chargé ; passe AVANT `vercors-batiments`.
import * as THREE from "../../../src/render/three.js";

let game = null, mesh = null, stats = { actif: false, batiments: 0, triangles: 0 };
const ici = (f) => new URL(`./f4_emprises/${f}`, import.meta.url);

/** Lit le GLB écrit par generer_emprises.py (positions, normales, couleurs en float32, dans cet ordre). */
export function lireGlb(buf) {
  const n = new DataView(buf).getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n)));
  return j.bufferViews.map((v) => new Float32Array(buf.slice(28 + n + v.byteOffset, 28 + n + v.byteOffset + v.byteLength)));
}

/** Pose chaque bâtiment sur le relief, avec la même règle que vercors-batiments : pied 0,6 m sous le point bas, étages depuis le point haut. */
export function poser(pos, infos, origine, t) {
  for (const b of infos.batiments) {
    let yMin = Infinity, yMax = -Infinity;
    for (const [x, z] of t.real.batiments[b.bati].pts) { const y = t.getHeightAt(x, z); yMin = Math.min(yMin, y); yMax = Math.max(yMax, y); }
    for (let i = b.debut; i < b.fin; i++) {
      pos[3 * i] += origine[0]; pos[3 * i + 2] += origine[1];
      pos[3 * i + 1] = pos[3 * i + 1] < 0.001 ? yMin - 0.6 : yMax + pos[3 * i + 1];
    }
  }
}

export async function init(g) {
  game = g;
  const t = g.terrain;
  if (!t?.real?.batiments || !t.hiddenBuildings) return;
  if (new URLSearchParams(globalThis.location?.search ?? "").get("f4") !== "tu") return;
  const [rg, rj] = await Promise.all([fetch(ici("scene.glb")), fetch(ici("f4.json"))]);
  if (!rg.ok || !rj.ok) return;
  const [pos, nor, col] = lireGlb(await rg.arrayBuffer()), infos = await rj.json();
  poser(pos, infos, infos.origine_monde_xz, t);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }));
  mesh.name = "tu-f4";
  g.render?.addToScene?.(mesh, { castShadow: false, receiveShadow: true });
  for (const b of infos.batiments) t.hiddenBuildings.add(b.bati);
  stats = { actif: true, batiments: infos.batiments.length, triangles: pos.length / 9 };
  g.tuF4 = { getStats: () => stats };
}

export function update() {}

export function dispose() {
  if (mesh) { game?.render?.removeFromScene?.(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
  if (game?.tuF4) delete game.tuF4;
  mesh = null; game = null; stats = { actif: false, batiments: 0, triangles: 0 };
}

export default { init, update, dispose };

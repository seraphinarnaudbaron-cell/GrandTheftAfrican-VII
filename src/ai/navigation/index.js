// Module « navigation » (Cy, #420). Expose game.navigation. Avec ?navdebug=1 : points verts (praticable) / rouges et un chemin.
import * as THREE from "../../render/three.js";
import { createWalkable } from "./walkable.js";
import { createPathSearch } from "./path.js";

let game = null, walkable = null, group = null, search = null, debug = false;
const stats = { praticables: 0, bloques: 0, chemin: 0, noeuds: 0 };

export function init(g) {
  game = g;
  debug = typeof location !== "undefined" && new URLSearchParams(location.search).get("navdebug") === "1";
  g.navigation = {
    isWalkable: (x, z) => (walkable ??= createWalkable(g))(x, z),
    findPath: (start, goal, opts) => createPathSearch({ ...opts, start, goal, walkable: g.navigation.isWalkable }),
    getStats: () => stats,
  };
}

function drawDebug(p) {
  group = new THREE.Group(); group.name = "navigation-debug";
  const R = 30, geo = new THREE.BoxGeometry(0.3, 0.15, 0.3);
  const at = (x, z, lift) => new THREE.Vector3(x, game.terrain.getHeightAt(x, z) + lift, z);
  const lots = { true: [], false: [] };
  for (let x = Math.round(p.x) - R; x <= p.x + R; x += 2)
    for (let z = Math.round(p.z) - R; z <= p.z + R; z += 2) lots[game.navigation.isWalkable(x, z)].push(at(x, z, 0.8));
  stats.praticables = lots.true.length; stats.bloques = lots.false.length;
  const m = new THREE.Matrix4();
  for (const [ok, color] of [["true", 0x22dd55], ["false", 0xee3333]]) {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color, depthTest: false }), lots[ok].length);
    mesh.renderOrder = 999; mesh.frustumCulled = false;
    lots[ok].forEach((v, i) => mesh.setMatrixAt(i, m.setPosition(v)));
    group.add(mesh);
  }
  game.render.addToScene(group, { castShadow: false, receiveShadow: false });
  // but : le point praticable le plus éloigné dont le chemin peut être demandé
  const far = lots.true.reduce((a, v) => (!a || Math.hypot(v.x - p.x, v.z - p.z) > Math.hypot(a.x - p.x, a.z - p.z) ? v : a), null);
  if (far) search = game.navigation.findPath({ x: p.x, z: p.z }, { x: Math.round(far.x), z: Math.round(far.z) });
}

export function update() {
  if (!debug || !game.terrain?.ready) return;
  const p = game.player?.getPosition?.() ?? game.player?.position;
  if (!group) { if (p && game.render?.addToScene) drawDebug(p); return; }
  if (!search || search.status !== "running" || search.step(200) === "running") return;
  stats.noeuds = search.expanded; stats.chemin = search.path?.length ?? 0;
  if (search.path) {
    const pts = search.path.map(({ x, z }) => new THREE.Vector3(x, game.terrain.getHeightAt(x, z) + 0.8, z));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffee00 })));
  }
}

export function dispose() {
  if (group) { game?.render?.removeFromScene?.(group); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
  if (game) delete game.navigation;
  game = walkable = group = search = null;
}

export default { init, update, dispose };

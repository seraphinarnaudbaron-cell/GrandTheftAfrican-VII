// Maillage de test provisoire (boîtes) en attendant les modèles de Paco et le rendu de Boris.
// THREE est passé en paramètre : ce module n'importe rien.

export function createDebugMesh(THREE, vehicle) {
  const { w, h, l } = vehicle.params.size;
  const group = new THREE.Group();
  const color = vehicle.color ?? (vehicle.params.type === "moto" ? 0xd04040 : 0x3070d0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.5, l), new THREE.MeshStandardMaterial({ color }));
  body.position.y = h * 0.4;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, h * 0.4, l * 0.5), new THREE.MeshStandardMaterial({ color: 0x222833 }));
  cabin.position.set(0, h * 0.8, -l * 0.05);
  group.add(body, cabin);
  group.rotation.order = "YXZ";
  return group;
}

export function syncDebugMesh(mesh, vehicle) {
  const s = vehicle.state;
  mesh.position.set(s.x, s.y, s.z);
  mesh.rotation.set(s.pitch, s.heading, s.roll);
}

/**
 * Affiche tous les véhicules avec des boîtes via le rendu de Boris (game.get("render").addToScene).
 * Usage (chef, dans main.js) : import { enableDebugView } from "./vehicles/index.js"; enableDebugView(game, THREE);
 * Retourne { sync, dispose }. sync() est appelé automatiquement par update() du module.
 */
export function attachDebugView(game, THREE) {
  const meshes = new Map();
  const render = () => game.get && game.get("render");
  const add = (id) => {
    const v = game.vehicles && game.vehicles.get(id), r = render();
    if (!v || !r || !r.addToScene || meshes.has(id)) return;
    const m = createDebugMesh(THREE, v);
    r.addToScene(m);
    meshes.set(id, { m, v });
  };
  const off1 = game.on("vehicle:spawn", (d) => add(d.vehicleId));
  const off2 = game.on("vehicle:remove", (d) => {
    const e = meshes.get(d.vehicleId), r = render();
    if (e && r && r.removeFromScene) r.removeFromScene(e.m);
    meshes.delete(d.vehicleId);
  });
  if (game.vehicles) for (const v of game.vehicles.list()) add(v.id);
  return {
    sync() { for (const { m, v } of meshes.values()) syncDebugMesh(m, v); },
    dispose() { off1 && off1(); off2 && off2(); },
  };
}

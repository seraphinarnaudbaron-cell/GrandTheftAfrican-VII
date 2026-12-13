// Vue de debug du joueur : une capsule provisoire pour voir le personnage tant que Paco n'a pas de modèle.
// THREE est passé en paramètre (pas d'import ici, comme chez Dante) pour garder un seul exemplaire de Three.js.
//
//   import * as THREE from "../render/three.js";
//   game.player && enableDebugView(game, THREE);

export function enableDebugView(game, THREE) {
  const root = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.3, 1.0, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0x3a7bd5, roughness: 0.7 }),
  );
  body.position.y = 0.8; // les pieds sont à y = 0 dans le groupe
  body.castShadow = true;
  // Petit nez pour voir où regarde le personnage (devant = +Z)
  const nose = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xffd166 }),
  );
  nose.position.set(0, 1.35, 0.35);
  root.add(body, nose);
  game.render.addToScene(root);

  let visible = true;
  game.on("player:visible", (d) => { visible = !!(d && d.visible); });
  game.player._onFrame(() => {
    const t = game.player.target; // position interpolée, même source que la caméra
    root.visible = visible;
    root.position.set(t.position.x, t.position.y, t.position.z);
    root.rotation.y = t.heading;
    // Accroupi : on écrase un peu la capsule
    body.scale.y = game.player.state.startsWith("crouch") ? 0.65 : 1;
    body.position.y = 0.8 * body.scale.y;
  });
  return root;
}

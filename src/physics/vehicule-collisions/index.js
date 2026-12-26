// Module « vehicule-collisions » (Léonie) : branche la déformation niveau 1 (deform.js) sur les maillages du rendu.
// Ne modifie le code de personne : lit `render.scene` (maillages nommés vehicle-<id>), écoute `vehicle:crash` et `vehicle:remove`.
// Les modèles importés partagent leurs géométries entre clones : on CLONE la géométrie de chaque maillage touché (une seule fois) et on la libère au retrait.
import { applyDent, dentDepth, outwardOfZone, MAX_DENT } from "./deform.js";

const SKIP = /wheel|tyre|tire|roue|glass|window|vitre|lamp|light|phare|siren|plate|interior/i; // pièces qu'on ne bosselle pas (noms supposés : à confirmer sur les 58 modèles)

const BUDGET_MS = 4;   // temps de déformation accordé par image

export function initDeformation(game) {
  const own = new Map();            // id → [{ mesh, orig }] géométries clonées par nous
  const offs = [];
  const queue = [];                 // travaux en attente, un par maillage

  function bodyMeshes(root) {
    const out = []; root.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position && !SKIP.test(o.name || "") && !(o.userData && o.userData.lampKind)) out.push(o); });
    return out;
  }
  // matrice du maillage vers le repère du véhicule (chaîne parent → racine, racine exclue)
  function toRoot(mesh, root) {
    mesh.updateMatrixWorld(true); root.updateMatrixWorld(true);
    const M = mesh.matrixWorld.clone(); return M.premultiply(root.matrixWorld.clone().invert());
  }

  function onCrash(d) {
    const root = game.render && game.render.scene && game.render.scene.getObjectByName("vehicle-" + d.vehicleId);
    const depth = dentDepth(d.speed);
    if (!root || !depth) return;
    const meshes = bodyMeshes(root); if (!meshes.length) return;
    const lst = own.get(d.vehicleId) || []; own.set(d.vehicleId, lst);
    // emprise du véhicule dans son repère : sert à placer la bosse au milieu du côté touché
    const V = meshes[0].position.constructor;
    let min = new V(1e9, 1e9, 1e9), max = new V(-1e9, -1e9, -1e9);
    const info = meshes.map((m) => {
      const M = toRoot(m, root); if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const p = new V(x, y, z).applyMatrix4(M); min.min(p); max.max(p); }
      return { m, M };
    });
    const out = outwardOfZone(d.zone), size = max.clone().sub(min);
    const c = new V((min.x + max.x) / 2, (min.y + max.y) / 2 + size.y * 0.1, (min.z + max.z) / 2);
    c.x += out.x * size.x / 2; c.z += out.z * size.z / 2;
    const radius = Math.max(0.5, Math.min(size.x, size.z) * 0.35);
    let moved = 0;
    // on met un travail par maillage touché en file ; tick() les traite avec un budget par image
    const crash = { vehicleId: d.vehicleId, zone: d.zone, depth, vertices: 0, left: 0 };
    for (const { m, M } of info) {
      const inv = M.clone().invert();
      const lc = c.clone().applyMatrix4(inv);
      const s = M.getMaxScaleOnAxis() || 1;   // rayon, profondeur et plafond sont en mètres : on les ramène aux unités du maillage
      // maillage hors de portée du choc : ni clone, ni boucle sur les sommets, ni recalcul des normales (coût)
      if (m.geometry.boundingBox.distanceToPoint(lc) >= radius / s) continue;
      const lo = new V(out.x, out.y, out.z).transformDirection(inv); // transformDirection normalise
      crash.left++;
      queue.push({ crash, m, lst, lc, lo, radius: radius / s, depth: depth / s, cap: MAX_DENT / s });
    }
    if (!crash.left) done(crash);
  }

  function done(crash) {
    game.emit && game.emit("vehicle:dented", { vehicleId: crash.vehicleId, zone: crash.zone, depth: crash.depth, vertices: crash.vertices });
  }

  function run(job) {
    const { crash, m, lst } = job;
    let rec = lst.find((r) => r.mesh === m);
    if (!rec) { const g = m.geometry.clone(); rec = { mesh: m, shared: m.geometry, orig: g.attributes.position.array.slice() }; m.geometry = g; lst.push(rec); }
    const pos = m.geometry.attributes.position;
    const n = applyDent(pos.array, rec.orig, job.lc, job.lo, job.radius, job.depth, job.cap);
    if (n) { crash.vertices += n; pos.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); }
    if (--crash.left === 0) done(crash);
  }

  // Traite la file jusqu'à épuisement du budget (ms). Au moins un maillage par appel : la file avance toujours.
  // Un maillage n'est pas découpé : un très grand maillage peut dépasser le budget à lui seul.
  function tick(budgetMs = BUDGET_MS) {
    const t0 = performance.now();
    while (queue.length) { run(queue.shift()); if (performance.now() - t0 >= budgetMs) break; }
  }

  function onRemove(d) {
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].crash.vehicleId === d.vehicleId) queue.splice(i, 1);
    const lst = own.get(d.vehicleId); if (!lst) return;
    for (const r of lst) { r.mesh.geometry.dispose(); r.mesh.geometry = r.shared; }   // libère NOTRE clone, rend la géométrie partagée
    own.delete(d.vehicleId);
  }

  offs.push(game.on("vehicle:crash", onCrash), game.on("vehicle:remove", onRemove));
  return { own, queue, tick, destroy() { queue.length = 0; offs.forEach((f) => typeof f === "function" && f()); } };
}

// --- Module du jeu (une ligne dans src/modules.js) ---
export let deformation = null;                                 // exposé pour les tests et captures
export function init(game) { deformation = initDeformation(game); }
export function update() { if (deformation) deformation.tick(); }
export function dispose() { if (deformation) deformation.destroy(); deformation = null; }

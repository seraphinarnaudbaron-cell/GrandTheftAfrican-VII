// Utilitaires de performance : LOD, instancing, culling par distance.
import * as THREE from './three.js';

/**
 * LOD : levels = [{ object, distance }, ...] triés du plus détaillé au moins détaillé.
 * Un niveau à { object: null } = rien n'est dessiné à partir de cette distance.
 */
export function makeLOD(levels) {
  const lod = new THREE.LOD();
  for (const l of levels) lod.addLevel(l.object || new THREE.Object3D(), l.distance);
  return lod;
}

/** Plusieurs milliers de copies d'une géométrie en un seul draw call. transforms = [Matrix4] ou [{position, rotationY, scale}]. */
export function makeInstanced(geometry, material, transforms, { castShadow = true, receiveShadow = true } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  transforms.forEach((t, i) => {
    if (t.isMatrix4) m.copy(t);
    else { q.setFromAxisAngle(up, t.rotationY || 0); const sc = t.scale ?? 1; s.set(sc, sc, sc); m.compose(t.position, q, s); }
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = castShadow; mesh.receiveShadow = receiveShadow;
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Culling par distance : masque les objets trop loin du point de référence.
 * Les objets sont répartis dans des cellules pour ne tester que ~1/N objets par image.
 * Usage : const c = createDistanceCuller({ range: 300 }); c.add(obj); ... c.update(camera.position)
 */
export function createDistanceCuller({ range = 300, perFrame = 400 } = {}) {
  const items = []; let cursor = 0;
  const r2 = range * range, p = new THREE.Vector3();
  return {
    add(obj, customRange) { items.push({ obj, r2: customRange ? customRange * customRange : r2 }); return obj; },
    remove(obj) { const i = items.findIndex((x) => x.obj === obj); if (i >= 0) items.splice(i, 1); },
    update(origin) {
      const n = Math.min(perFrame, items.length);
      for (let k = 0; k < n; k++) {
        const it = items[cursor = (cursor + 1) % items.length];
        it.obj.getWorldPosition(p);
        it.obj.visible = p.distanceToSquared(origin) <= it.r2;
      }
    },
    get count() { return items.length; },
  };
}

/**
 * Beaucoup d'exemplaires d'un même maillage (arbres, rochers, maisons…) répartis sur une grande zone, SANS dessiner ce qui est hors champ :
 * un `InstancedMesh` est coupé par le champ de la caméra EN BLOC (si un seul arbre est visible, tous le sont) ; on range donc les instances
 * par cellules carrées (`cell` mètres) et on crée un `InstancedMesh` par cellule (et par tranche de `maxPerCell` instances) avec sa propre sphère
 * englobante : la caméra ne dessine que les cellules visibles, et `createDistanceCuller` peut masquer les cellules lointaines.
 * transforms = [{ position, rotationY?, scale? }] (même format que makeInstanced). Renvoie un Group (`name` donné) ; `group.userData.cells` = liste des maillages.
 * Coût : 1 draw call par cellule visible (et par type), jamais par instance.
 */
export function makeInstancedGrid(geometry, material, transforms, { cell = 250, maxPerCell = 3000, castShadow = false, receiveShadow = false, name = 'instanced-grid' } = {}) {
  const group = new THREE.Group(); group.name = name; group.userData.cells = [];
  geometry.computeBoundingSphere();
  const gr = geometry.boundingSphere ? geometry.boundingSphere.radius : 1;
  const buckets = new Map();
  for (const t of transforms) {
    const key = Math.floor(t.position.x / cell) + ':' + Math.floor(t.position.z / cell);
    let a = buckets.get(key); if (!a) { a = []; buckets.set(key, a); } a.push(t);
  }
  for (const [key, list] of buckets) for (let i = 0; i < list.length; i += maxPerCell) {
    const part = list.slice(i, i + maxPerCell);
    const mesh = makeInstanced(geometry, material, part, { castShadow, receiveShadow });
    // Sphère englobante de la cellule : centre des instances + rayon de la plus éloignée + rayon de la géométrie mis à l'échelle.
    const c = new THREE.Vector3(); for (const t of part) c.add(t.position); c.divideScalar(part.length);
    let r = 0; for (const t of part) r = Math.max(r, t.position.distanceTo(c) + gr * (t.scale ?? 1));
    mesh.boundingSphere = new THREE.Sphere(c, r);
    mesh.frustumCulled = true; mesh.name = name + ':' + key + (i ? '#' + i / maxPerCell : '');
    mesh.userData.cell = key; group.add(mesh); group.userData.cells.push(mesh);
  }
  return group;
}

/**
 * `makeInstancedGrid` avec niveaux de détail par distance (arbres : modèle détaillé de près, plan « billboard » de loin).
 * levels = [{ geometry, material, maxDist, castShadow? }] du plus détaillé au moins détaillé ; le dernier niveau n'est pas borné.
 * Chaque niveau a ses propres cellules ; `group.update(positionCaméra)` n'affiche, pour chaque cellule, que le niveau qui correspond à sa
 * distance (avec une hystérésis de 10 % pour éviter le clignotement à la frontière). Coût : 1 draw call par cellule visible, jamais deux niveaux
 * pour la même cellule. Enregistrer le groupe avec `render.registerLOD(group)` pour qu'il soit mis à jour à chaque image.
 */
export function makeInstancedGridLOD(levels, transforms, { cell = 250, maxPerCell = 3000, hysteresis = 0.1, name = 'instanced-lod' } = {}) {
  const group = new THREE.Group(); group.name = name;
  const grids = levels.map((lv, i) => makeInstancedGrid(lv.geometry, lv.material, transforms, { cell, maxPerCell, castShadow: !!lv.castShadow, name: `${name}:L${i}` }));
  grids.forEach((g) => group.add(g));
  const bounds = levels.map((lv, i) => (i === levels.length - 1 ? Infinity : lv.maxDist));
  const current = new Map();               // clé de cellule -> niveau affiché
  const stats = levels.map(() => 0);
  group.userData.levels = grids; group.userData.stats = stats;
  const d = new THREE.Vector3();
  group.update = (cameraPosition) => {
    stats.fill(0);
    grids.forEach((g, li) => { for (const m of g.userData.cells) {
      const key = m.userData.cell + '#' + (m.name.split('#')[1] || 0);
      if (li === 0) {                      // le niveau 0 décide pour toutes les cellules de même clé
        d.copy(m.boundingSphere.center); const dist = Math.hypot(d.x - cameraPosition.x, d.z - cameraPosition.z);
        let lv = current.get(key) ?? -1;
        const pick = (extra) => { for (let k = 0; k < bounds.length; k++) if (dist <= bounds[k] * (1 + extra)) return k; return bounds.length - 1; };
        if (lv < 0) lv = pick(0);
        else { const up = pick(-hysteresis), down = pick(hysteresis); if (lv > up) lv = up; else if (lv < down) lv = down; }
        current.set(key, lv);
      }
    } });
    grids.forEach((g, li) => { for (const m of g.userData.cells) { const key = m.userData.cell + '#' + (m.name.split('#')[1] || 0); const on = current.get(key) === li || (current.get(key) === undefined && li === levels.length - 1); m.visible = on; if (on) stats[li]++; } });
    return stats;
  };
  return group;
}

/**
 * Instancie un objet importé (glTF : souvent plusieurs maillages) : un `makeInstancedGrid` par maillage, avec la transformation locale du
 * maillage « cuite » dans une copie de sa géométrie ; les MATÉRIAUX restent partagés (même instance que l'objet source).
 * `object` = ce que renvoie `game.zinedine.assets.build(kind, id)` pour un asset `instancier: true`, à l'échelle 1 (l'échelle de chaque
 * exemplaire va dans `transforms[i].scale`, jamais dans la géométrie). Renvoie un Group ; `group.userData.parts` = nombre de maillages (= appels
 * de dessin par cellule visible). Les géométries clonées sont à libérer avec `group.userData.dispose()` ; les matériaux et la scène source, jamais.
 */
export function makeInstancedGridFromObject(object, transforms, opts = {}) {
  object.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(object.matrixWorld).invert();
  const group = new THREE.Group(); group.name = opts.name || 'instanced-object'; group.userData.parts = 0;
  const owned = [];
  object.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    owned.push(geo);
    const grid = makeInstancedGrid(geo, o.material, transforms, { ...opts, name: `${group.name}:${o.name || group.userData.parts}` });
    group.add(grid); group.userData.parts++;
  });
  group.userData.dispose = () => { for (const g of owned) g.dispose(); };
  return group;
}

/**
 * Estime le coût en appels de dessin et en triangles d'un objet AVANT de le poser (planifier une zone, un lot de bâtiments) :
 * un maillage = 1 appel par matériau (groupe de géométrie), `InstancedMesh` = 1 appel par matériau quel que soit le nombre d'instances,
 * et un maillage qui projette des ombres est dessiné AUSSI dans la passe d'ombres (x 2) s'il est dans la portée des ombres du soleil.
 * Ne compte que les maillages visibles (`visible`) ; les niveaux d'un `THREE.LOD` : seul le niveau `level` (0 = le plus détaillé) est compté.
 * Renvoie { meshes, calls, callsAvecOmbres, triangles, trianglesAvecOmbres }. Estimation à plus ou moins quelques pour cent (le champ de la caméra et le culling ne sont pas simulés).
 */
export function estimateDrawCalls(object, { level = 0 } = {}) {
  let meshes = 0, calls = 0, callsShadow = 0, tris = 0, trisShadow = 0;
  const visit = (o) => {
    if (!o.visible) return;
    if (o.isLOD) { const lv = o.levels[Math.min(level, o.levels.length - 1)]; if (lv) visit(lv.object); return; }
    if (o.isMesh && o.geometry) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count;
      const c = Array.isArray(o.material) && g.groups.length ? g.groups.length : mats.length;
      const t = o.isInstancedMesh ? (n / 3) * o.count : n / 3;
      meshes++; calls += c; tris += t;
      callsShadow += c * (o.castShadow ? 2 : 1); trisShadow += t * (o.castShadow ? 2 : 1);
    }
    for (const ch of o.children) visit(ch);
  };
  visit(object);
  return { meshes, calls, callsAvecOmbres: callsShadow, triangles: Math.round(tris), trianglesAvecOmbres: Math.round(trisShadow) };
}

// ---------------------------------------------------------------------------------------------
// Budget de rendu par secteur du Vercors (#348). GARDE-FOU, PAS une mesure de performance :
// aucune mesure GPU n'existe (#69, #246). Les valeurs sont un partage des plafonds collectifs
// « dans le champ » (bâtiments 60 + végétation 40 + décor instancié 20 = 120 appels ; véhicules et
// personnages sont régis à part, décision 0007) entre les secteurs qu'une vue peut contenir à la fois :
// la vue porte à 2200 m (brouillard 1400 m) : le partage SUPPOSE le détail coupé au-delà de 400 m (createDistanceCuller / LOD), soit ~4 secteurs détaillés au pire (2 urbains + 1 rural + 1 sauvage
// = 120 appels). Triangles : même partage de ~200 000 (réf. : lot D d'arbres de Ben, +75 000 au plus ;
// 13 maillages de bâtiments d'Aristide, +26 000). Détail et justification : src/render/docs/budget-secteurs.md.
// Les valeurs comptent TOUT le secteur visible en même temps (pire cas), sans ombres portées.
export const SECTOR_BUDGET = Object.freeze({
  400: Object.freeze({
    urbain:  Object.freeze({ calls: 40, triangles: 60000 }),
    rural:   Object.freeze({ calls: 25, triangles: 35000 }),
    sauvage: Object.freeze({ calls: 15, triangles: 25000 }),
  }),
  // Secteurs coupés en quatre (C4, D4 : les plus denses). Pas de « sauvage » à 200 m.
  200: Object.freeze({
    urbain: Object.freeze({ calls: 20, triangles: 30000 }),
    rural:  Object.freeze({ calls: 12, triangles: 18000 }),
  }),
});

// Compare un secteur (THREE.Group dont tous les enfants sont considérés visibles en même temps) à son budget.
// Renvoie { ok, kind, size, calls, triangles, limit: {calls, triangles}, over: [...] } ; `callsAvecOmbres`
// est donné à titre d'information (le budget porte sur `calls`).
export function checkSectorBudget(group, kind, { size = 400 } = {}) {
  const limit = SECTOR_BUDGET[size] && SECTOR_BUDGET[size][kind];
  if (!limit) throw new TypeError(`checkSectorBudget : type « ${kind} » inconnu pour un secteur de ${size} m (types : ${Object.keys(SECTOR_BUDGET[400]).join(", ")} ; à 200 m : urbain, rural)`);
  const e = estimateDrawCalls(group, { level: 0 });
  const over = [];
  if (e.calls > limit.calls) over.push(`appels ${e.calls} > ${limit.calls}`);
  if (e.triangles > limit.triangles) over.push(`triangles ${e.triangles} > ${limit.triangles}`);
  return { ok: over.length === 0, kind, size, calls: e.calls, triangles: e.triangles, callsAvecOmbres: e.callsAvecOmbres, limit: { ...limit }, over };
}

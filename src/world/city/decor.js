// Mobilier de rue importé (#297) : poubelles, bornes à incendie, boîtes aux lettres et parcmètres de Damiens (`assets/decor/`).
//
// Deux parties, indépendantes :
//  - `planStreetDecor(city, opts)` : logique PURE (testable sous Node) qui choisit les emplacements sur les trottoirs
//    (`city.getSidewalkSlots`), de façon déterministe, avec un plafond par type et un budget de triangles.
//  - `buildStreetDecor(placements, assets, opts)` : prend les modèles de l'adaptateur `decor` de Zinedine
//    (`game.zinedine.assets.build("decor", id)`) et les fusionne en géométries statiques par cellule, en couleurs de sommet,
//    avec un seul matériau : un appel de rendu par cellule visible (voir `buildStreetDecor`).
//
// Les bancs ne sont pas posés ici : ceux de la ville (procéduraux, 48 triangles) restent la masse (Damiens : « garde le tien »).
import * as THREE from "../../render/three.js";
import { mulberry32, hashSeed } from "./rng.js";
import { adaptDecor } from "../../import/decor.js";

/**
 * Règles par type. `quarters` : probabilité par emplacement de trottoir selon le quartier ; `cap` : exemplaires au plus ;
 * `toward` : décalage (m) depuis le milieu du trottoir, vers la chaussée (+) ou vers les bâtiments (−) ; `face` : 0 = l'avant
 * regarde la chaussée, π = regarde les bâtiments (une boîte aux lettres s'ouvre côté piéton).
 * Budget cumulé : 120 × 104 + 36 × 356 + 40 × 440 + 30 × 104 = 46 088 triangles.
 */
export const DECOR_RULES = {
  parcmetre:         { cap: 120, toward: 0.9, face: 0,       quarters: { downtown: 0.45, modest: 0.08, heights: 0, suburb: 0, village: 0 } },
  borne_incendie:    { cap: 36,  toward: 0.9, face: 0,       quarters: { downtown: 0.06, modest: 0.07, heights: 0.07, suburb: 0.07, village: 0.05 } },
  poubelle_rue:      { cap: 40,  toward: 0.2, face: 0,       quarters: { downtown: 0.10, modest: 0.10, heights: 0.03, suburb: 0.04, village: 0.03 } },
  boite_aux_lettres: { cap: 30,  toward: -0.5, face: Math.PI, quarters: { downtown: 0.04, modest: 0.07, heights: 0.06, suburb: 0.07, village: 0.05 } },
};
export const DECOR_MIN_SPACING = 3; // m entre deux objets de mobilier posés par ce module

/**
 * Choisit les emplacements. Déterministe (mêmes emplacements de trottoir et même graine => même plan).
 * @param {{ getSidewalkSlots: Function, getQuarterAt: Function, canPlace?: Function, seed?: number }} city API de la ville
 * @param {{ seed?: number, rules?: object, step?: number }} [opts]
 * @returns {Array<{ asset: string, x: number, y: number, z: number, ry: number, slot: string }>} `ry` en radians (avant = (sin ry, cos ry))
 */
export function planStreetDecor(city, { seed = city.seed ?? 0, rules = DECOR_RULES, step = 9 } = {}) {
  const slots = city.getSidewalkSlots({ step, r: 0.4 });
  const cand = [];
  slots.forEach((s, i) => {
    const q = city.getQuarterAt(s.x, s.z)?.id;
    if (!q) return;
    const rng = mulberry32(hashSeed(seed, 2970, i));
    const roll = rng(), rank = rng();
    let acc = 0;
    for (const [asset, rule] of Object.entries(rules)) {
      acc += rule.quarters[q] ?? 0;
      if (roll < acc) { cand.push({ asset, s, rank, rule }); break; }
    }
  });
  // Plafond par type : on garde les `cap` premiers du rang aléatoire (répartis sur toute la ville, pas groupés par bloc).
  cand.sort((a, b) => a.rank - b.rank);
  const kept = [], count = {};
  for (const c of cand) {
    if ((count[c.asset] ?? 0) >= c.rule.cap) continue;
    const x = c.s.x + Math.sin(c.s.heading) * c.rule.toward, z = c.s.z + Math.cos(c.s.heading) * c.rule.toward;
    if (kept.some((k) => Math.hypot(k.x - x, k.z - z) < DECOR_MIN_SPACING)) continue;
    if (city.canPlace && !city.canPlace(x, z, { r: 0.3, allow: ["sidewalk"] }).ok) continue;
    count[c.asset] = (count[c.asset] ?? 0) + 1;
    kept.push({ asset: c.asset, x, y: c.s.y, z, ry: c.s.heading + c.rule.face, slot: c.s.id });
  }
  return kept.sort((a, b) => a.slot.localeCompare(b.slot) || a.asset.localeCompare(b.asset));
}

/** Retire du plan les objets qui toucheraient un abribus (`shelters` : placements de `planBusShelters`, 4,2 × 1,8 m ; marge de 0,4 m). */
export function avoidShelters(plan, shelters, { w = 4.2, d = 1.8, margin = 0.4 } = {}) {
  if (!shelters?.length) return plan;
  return plan.filter((p) => !shelters.some((s) => {
    const dx = p.x - s.x, dz = p.z - s.z, c = Math.cos(s.ry), n = Math.sin(s.ry);
    return Math.abs(dx * c - dz * n) <= w / 2 + margin && Math.abs(dx * n + dz * c) <= d / 2 + margin; // repère local de l'abribus
  }));
}

/**
 * Pose les placements : chaque exemplaire est « cuit » dans une géométrie statique par cellule de `cell` m, en COULEURS DE SOMMET
 * (la couleur unie de chaque matériau des modèles de Damiens), avec UN seul matériau : un appel de rendu par cellule visible,
 * quel que soit le nombre de types et de matériaux. Mesuré : l'instanciation par matériau et par cellule coûtait 25 à 120 appels
 * visibles sur cette ville ; la fusion en coûte moins de dix. Contrepartie : un objet n'est plus déplaçable seul (le mobilier
 * est fixe ; si un jour il se renverse, il faudra le sortir de sa cellule).
 * `assets` : `game.zinedine.assets` (ou toute chose avec `build(kind, id)` rendant un Object3D dont `userData.external` vaut true
 * quand le vrai modèle est chargé). Un modèle absent ou en repli (boîte grise) n'est PAS posé. Un matériau à texture est cuit
 * avec sa couleur de base (les modèles actuels n'en ont pas).
 * @returns {{ group: THREE.Group, update(camera): void, dispose(): void, stats: { instances: number, triangles: number, drawCalls: number, cells: number, types: object, ignores: string[] } }}
 */
export function buildStreetDecor(placements, assets, { cell = 150, maxDistance = 220 } = {}) {
  const group = new THREE.Group(); group.name = "city-decor"; group.userData.ombres = false;
  const stats = { instances: 0, triangles: 0, drawCalls: 0, cells: 0, types: {}, ignores: [] };
  const models = new Map(); // id -> [{ geometry (pose du maillage cuite), color: [r, g, b] }]
  for (const id of new Set(placements.map((p) => p.asset))) {
    let model = null;
    try { model = assets?.build?.("decor", id, {}) ?? null; } catch { model = null; }
    // Mesuré dans le jeu (2026-12-19) : `assets.build` refuse ces 4 modèles (budget des décors `instancier` : 300 triangles et 2 appels de rendu
    // PAR EXEMPLAIRE ; poubelle 440, borne 356, parcmètre 3 maillages, boîte 4) et rend la boîte grise de repli. Or ce module les fusionne par cellule : le
    // budget par exemplaire n'est pas le sien (coût mesuré : 46 016 triangles, 4 à 12 appels). On adapte donc la source chargée directement.
    if ((!model || model.userData?.external !== true) && assets?.sources?.get) {
      const src = assets.sources.get(`decor:${id}`), entry = assets.catalogue?.("decor")?.find((e) => e.id === id);
      if (src && entry) { try { model = adaptDecor(src, {}, entry); } catch { model = null; } }
    }
    if (!model || model.userData?.external !== true) { stats.ignores.push(id); continue; }
    model.updateMatrixWorld(true);
    const parts = [];
    model.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.position) return;
      const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);   // pose du maillage dans le modèle (échelle, pied au sol) cuite dans la géométrie
      const m = [].concat(o.material)[0], c = m?.color ?? { r: 0.5, g: 0.5, b: 0.5 };
      parts.push({ geometry: g, color: [c.r, c.g, c.b], triangles: (g.index ? g.index.count : g.attributes.position.count) / 3 });
    });
    if (parts.length) models.set(id, parts); else stats.ignores.push(id);
  }
  const buckets = new Map();
  for (const p of placements) {
    if (!models.has(p.asset)) continue;
    const key = `${Math.floor(p.x / cell)}:${Math.floor(p.z / cell)}`;
    (buckets.get(key) ?? buckets.set(key, []).get(key)).push(p);
  }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const meshes = [], rot = new THREE.Matrix4(), tr = new THREE.Matrix4();
  for (const [key, list] of buckets) {
    const pos = [], nor = [], col = [], idx = [];
    for (const p of list) {
      rot.makeRotationY(p.ry); tr.makeTranslation(p.x, p.y, p.z); const m = tr.clone().multiply(rot);
      let tri = 0;
      for (const part of models.get(p.asset)) {
        const g = part.geometry.clone().applyMatrix4(m);            // applyMatrix4 transforme aussi les normales
        const base = pos.length / 3, n = g.attributes.position.count;
        pos.push(...g.attributes.position.array); nor.push(...(g.attributes.normal?.array ?? new Float32Array(n * 3)));
        for (let i = 0; i < n; i++) col.push(...part.color);
        if (g.index) for (const i of g.index.array) idx.push(base + i); else for (let i = 0; i < n; i++) idx.push(base + i);
        tri += part.triangles; g.dispose();
      }
      stats.types[p.asset] ??= { instances: 0, trianglesParExemplaire: Math.round(tri) };
      stats.types[p.asset].instances++; stats.instances++; stats.triangles += Math.round(tri);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat); mesh.name = `city-decor:${key}`; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = true;
    group.add(mesh); meshes.push(mesh);
  }
  for (const parts of models.values()) for (const part of parts) part.geometry.dispose();
  stats.cells = meshes.length; stats.drawCalls = meshes.length;
  const update = (cam) => {
    for (const m of meshes) { const bs = m.geometry.boundingSphere; if (bs) m.visible = Math.hypot(bs.center.x - cam.x, bs.center.z - cam.z) - bs.radius <= maxDistance; }
  };
  return { group, update, dispose() { group.parent?.remove(group); for (const m of meshes) m.geometry.dispose(); mat.dispose(); }, stats };
}

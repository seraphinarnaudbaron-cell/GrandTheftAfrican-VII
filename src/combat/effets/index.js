// Effets visuels des armes (Eli, d3-gameplay) : explosions et projectiles (roquette, grenade).
// Lecture seule : écoute `combat:explosion` et lit `game.combat.projectiles()` (Iris) ; ne modifie ni le combat ni la physique.
// Contrat : `combat:explosion { x, y, z, radius }` ; `game.combat.projectiles() → [{ id, weaponId, x, y, z }]` (claude/API.md, section combat).
// Coût : géométries partagées, un matériau par explosion (opacité propre à chacune), 1 seule lumière (jamais ajoutée ni retirée : pas de
// recompilation de shader), plafonds dans LIMITS (8 explosions, 10 volutes chacune, 24 projectiles).
import { LIMITS, fireball, shockwave, flashIntensity, smokeCount, smokePuff, orient, explosionLife,
  IMPACT_TIME, CASING_TIME, impactNormal, sparkOffset, casingPosition } from "./core.js";
import { WEAPONS } from "../data/weapons.js";

let state = null;

export function init(game) {
  const R = game.render; const THREE = R && R.THREE;
  if (!THREE || !R.scene) { console.warn("[combat-effets] render.THREE/scene absents : effets désactivés"); return null; }
  const group = new THREE.Group(); group.name = "combat-effets"; R.scene.add(group);
  const sphere = new THREE.SphereGeometry(1, 12, 8), ring = new THREE.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2);
  const rocketBody = new THREE.CylinderGeometry(0.07, 0.07, 0.9, 8).rotateX(Math.PI / 2);   // axe long = +z
  const rocketFlame = new THREE.ConeGeometry(0.09, 0.7, 8).rotateX(-Math.PI / 2);           // pointe vers -z
  const mat = (color, additive, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, ...extra });
  const matRocket = new THREE.MeshBasicMaterial({ color: 0x5b6b4a }), matGrenade = new THREE.MeshBasicMaterial({ color: 0x3f4a2c }), matFlame = mat(0xffb040, true);
  const light = new THREE.PointLight(0xffa040, 0, 1, 2); light.position.y = -1000; group.add(light);   // une seule lumière, éteinte au repos

  const explosions = [];          // { x,y,z,radius, age, fire, ring, puffs[], mats[] }
  const shots = new Map();        // id -> { mesh, prev, dir }
  const stats = { explosionsTotales: 0, explosionsActives: 0, projectilesActifs: 0 };

  function removeExplosion(e) { group.remove(e.fire, e.ring, ...e.puffs); e.mats.forEach((m) => m.dispose()); }
  function spawnExplosion(d = {}) {
    const x = Number(d.x ?? d.position?.x), y = Number(d.y ?? d.position?.y ?? 0), z = Number(d.z ?? d.position?.z);
    const radius = Math.max(1, Math.min(40, Number(d.radius) || 6));
    if (![x, y, z].every(Number.isFinite)) return;
    while (explosions.length >= LIMITS.maxExplosions) removeExplosion(explosions.shift());
    const mf = mat(0xff7a14, false), mr = mat(0xffe2a0, true, { side: THREE.DoubleSide }), ms = mat(0x6b6560, false);
    const fire = new THREE.Mesh(sphere, mf), rg = new THREE.Mesh(ring, mr); fire.renderOrder = 2; rg.renderOrder = 1;   // le feu se dessine par-dessus la fumée
    fire.position.set(x, y + 0.5, z); rg.position.set(x, y + 0.08, z);
    const puffs = Array.from({ length: smokeCount(radius) }, () => { const p = new THREE.Mesh(sphere, ms); p.position.set(x, y, z); return p; });
    group.add(fire, rg, ...puffs); explosions.push({ x, y, z, radius, age: 0, fire, ring: rg, puffs, mats: [mf, mr, ms] }); stats.explosionsTotales++;
  }

  function updateExplosions(dt) {
    let flash = 0, flashOf = null;
    for (let k = explosions.length - 1; k >= 0; k--) {
      const e = explosions[k]; e.age += dt;
      if (e.age >= explosionLife()) { removeExplosion(e); explosions.splice(k, 1); continue; }
      const f = fireball(e.age, e.radius), s = shockwave(e.age, e.radius); let smokeOp = 0;
      e.fire.visible = f.opacity > 0.01; e.fire.scale.setScalar(f.scale); e.mats[0].opacity = f.opacity;
      e.ring.visible = s.opacity > 0.01; e.ring.scale.setScalar(s.scale); e.mats[1].opacity = s.opacity;
      e.puffs.forEach((p, i) => { const q = smokePuff(i, e.puffs.length, e.age, e.radius); p.position.set(e.x + q.x, e.y + q.y, e.z + q.z); p.scale.setScalar(q.scale); p.visible = q.opacity > 0.01; smokeOp = Math.max(smokeOp, q.opacity); });
      e.mats[2].opacity = smokeOp;
      const fl = flashIntensity(e.age); if (fl > flash) { flash = fl; flashOf = e; }
    }
    if (flashOf) { light.position.set(flashOf.x, flashOf.y + 2, flashOf.z); light.distance = flashOf.radius * 4; light.intensity = flash * flashOf.radius * 12; }
    else light.intensity = 0;
    stats.explosionsActives = explosions.length;
  }

  function makeShot(weaponId) {
    const g = new THREE.Group();
    if (weaponId === "grenade") { const m = new THREE.Mesh(sphere, matGrenade); m.scale.setScalar(0.07); g.add(m); }
    else { g.add(new THREE.Mesh(rocketBody, matRocket)); const f = new THREE.Mesh(rocketFlame, matFlame); f.position.z = -0.8; g.add(f); }
    return g;
  }
  function updateProjectiles() {
    const list = (game.combat && typeof game.combat.projectiles === "function") ? game.combat.projectiles() : [];
    const seen = new Set();
    for (const p of list.slice(0, LIMITS.maxProjectileMeshes)) {
      seen.add(p.id); let s = shots.get(p.id);
      if (!s) { s = { mesh: makeShot(p.weaponId), prev: { x: p.x, y: p.y, z: p.z }, dir: { x: 0, y: 0, z: 1 } }; shots.set(p.id, s); group.add(s.mesh); }
      s.dir = orient(s.prev, p, s.dir); s.prev = { x: p.x, y: p.y, z: p.z };
      s.mesh.position.set(p.x, p.y, p.z);
      if (p.weaponId !== "grenade") s.mesh.lookAt(p.x + s.dir.x, p.y + s.dir.y, p.z + s.dir.z);
    }
    for (const [id, s] of shots) if (!seen.has(id)) { group.remove(s.mesh); shots.delete(id); }
    stats.projectilesActifs = shots.size;
  }

  // Impacts (tous les tirs touchants) et douilles (armes à balles seulement).
  const spark = new THREE.BoxGeometry(0.035, 0.035, 0.035);
  const casingGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.045, 6);
  const sparkMats = { vehicle: mat(0xffd060, false), terrain: mat(0x9a8a70, false), ped: mat(0xb0a8a0, false), player: mat(0xb0a8a0, false) };   // aucun effet sanglant
  const matCasing = new THREE.MeshBasicMaterial({ color: 0xc9a13b });
  const impacts = [], casings = [];
  function spawnImpact(d = {}) {
    const p = d.point; if (!p || ![p.x, p.y, p.z].every(Number.isFinite)) return;
    while (impacts.length >= LIMITS.maxImpacts) group.remove(...impacts.shift().parts);
    const m = sparkMats[d.kind] || sparkMats.terrain;
    const parts = Array.from({ length: 6 }, () => { const x = new THREE.Mesh(spark, m); x.position.set(p.x, p.y, p.z); return x; });
    group.add(...parts); impacts.push({ p: { x: p.x, y: p.y, z: p.z }, nm: impactNormal(d.kind, d.direction), age: 0, parts });
  }
  function spawnCasing(d = {}) {
    if (WEAPONS[d.weaponId]?.kind !== "hitscan" || !d.direction || ![d.x, d.y, d.z].every(Number.isFinite)) return;
    while (casings.length >= LIMITS.maxCasings) group.remove(casings.shift().mesh);
    const h = game.terrain?.getHeightAt?.(d.x, d.z); const groundY = Number.isFinite(h) && h <= d.y ? h : d.y - 1.5;
    const mesh = new THREE.Mesh(casingGeo, matCasing); mesh.position.set(d.x, d.y, d.z); group.add(mesh);
    casings.push({ mesh, origin: { x: d.x, y: d.y, z: d.z }, dir: { ...d.direction }, groundY, age: 0 });
  }
  function updateSmall(dt) {
    for (let k = impacts.length - 1; k >= 0; k--) {
      const e = impacts[k]; e.age += dt;
      if (e.age >= IMPACT_TIME) { group.remove(...e.parts); impacts.splice(k, 1); continue; }
      e.parts.forEach((m, i) => { const o = sparkOffset(i, e.parts.length, e.age, e.nm); m.position.set(e.p.x + o.x, e.p.y + o.y, e.p.z + o.z); });
    }
    for (let k = casings.length - 1; k >= 0; k--) {
      const c = casings[k]; c.age += dt;
      if (c.age >= CASING_TIME) { group.remove(c.mesh); casings.splice(k, 1); continue; }
      const q = casingPosition(c.age, c.origin, c.dir, c.groundY); c.mesh.position.set(q.x, q.y, q.z);
      c.mesh.rotation.set(q.auSol ? Math.PI / 2 : c.age * 14, 0, q.auSol ? 0 : c.age * 9);
    }
  }

  const offs = [game.on("combat:explosion", spawnExplosion), game.on("weapon:hit", spawnImpact), game.on("weapon:fire", spawnCasing)];
  state = {
    stats, group, spawnExplosion, explosions: () => explosions.length, impacts: () => impacts.length, casings: () => casings.length,
    update(dt) { updateExplosions(dt); updateProjectiles(); updateSmall(dt); },
    dispose() {
      offs.forEach((f) => typeof f === "function" && f()); impacts.length = 0; casings.length = 0; spark.dispose(); casingGeo.dispose(); matCasing.dispose(); Object.values(sparkMats).forEach((m) => m.dispose());
      for (const e of explosions) removeExplosion(e); explosions.length = 0;
      for (const s of shots.values()) group.remove(s.mesh); shots.clear();
      R.scene.remove(group); [sphere, ring, rocketBody, rocketFlame].forEach((g) => g.dispose()); [matRocket, matGrenade, matFlame].forEach((m) => m.dispose()); light.dispose?.();
    },
  };
  game.combatEffets = state;
  return state;
}

export function update(dt) { if (state) state.update(dt); }
export function dispose() { if (state) state.dispose(); state = null; }

// Balles à vitesse finie (Lou) : `game.projectiles`. Voir claude/lou.md pour l'API.
// Une balle part de la bouche, subit la gravité et la traînée (trajectory.js), et à chaque pas fixe on balaie son segment avec
// `game.combat.castRay` (Iris) : piétons, cibles enregistrées, joueur, véhicules, bâtiments, arbres, terrain.
// Les dégâts restent ceux d'Iris : à l'impact on appelle `game.combat.applyHit(shooterId, weaponId, hit)` s'il existe (proposé à Iris,
// Issue to:iris). Sans lui, on émet seulement `projectiles:impact` avec `damageApplied: false` : aucun dégât n'est inventé ici.
import { WEAPONS } from "../data/weapons.js";
import { mulberry32, normalize, spreadDirection } from "../ballistics.js";
import { stepBullet } from "./trajectory.js";
import { BALLISTICS, LIMITS } from "./data.js";

export function createProjectiles(game, opts = {}) {
  const limits = { ...LIMITS, ...(opts.limits || {}) };
  const table = opts.ballistics || BALLISTICS;
  const rng = mulberry32(opts.seed ?? 20261221);
  const bullets = [];
  const stats = { spawned: 0, impacts: 0, expired: 0, dropped: 0 };
  let nextId = 1;
  const emit = (n, d) => game.emit?.(n, d);
  const defOf = (id) => game.combat?.WEAPONS?.[id] || WEAPONS[id];

  /** Cette arme est-elle simulée ici (vitesse finie) ? Aide pour Iris : `if (game.projectiles?.has(id))`. */
  const has = (weaponId) => !!table[weaponId] && defOf(weaponId)?.kind === "hitscan";

  /**
   * Tire une balle (ou `pellets` plombs) : MÊME signature que `game.combat.shootRay`, dont elle prend la place pour les armes de `has()`.
   * Ne consomme ni munitions ni cadence et n'émet pas `weapon:fire` (c'est `shootRay` / `fire` d'Iris qui l'annonce).
   * Renvoie les identifiants des balles créées ; les impacts arrivent plus tard (`projectiles:impact`).
   */
  function fire(shooterId, weaponId, origin, direction, { aiming = false, spreadMul = 1, ignoreVehicleId } = {}) {
    const w = defOf(weaponId), b = table[weaponId];
    if (!w || !b || w.kind !== "hitscan") return [];
    const ids = [];
    // Le joueur : "player" ou le personnage actif (même règle que le combat d'Iris).
    const isPlayer = shooterId === "player" || (!!shooterId && shooterId === game.state?.get?.("activeCharacter"));
    const cap = limits.maxBullets - (isPlayer ? 0 : limits.reservedForPlayer);
    let refused = 0;
    for (let i = 0; i < (w.pellets || 1); i++) {
      if (bullets.length >= cap) { stats.dropped++; refused++; continue; }
      const d = spreadDirection(normalize(direction), (w.spread || 0) * (aiming ? 0.5 : 1) * spreadMul, rng);
      const bullet = {
        id: nextId++, weaponId, shooterId, ignoreVehicleId,
        x: origin.x, y: origin.y, z: origin.z, vx: d.x * b.speed, vy: d.y * b.speed, vz: d.z * b.speed,
        speed0: b.speed, drag: b.drag || 0, range: w.range || 100, age: 0, travelled: 0,
      };
      bullets.push(bullet);
      stats.spawned++;
      ids.push(bullet.id);
      emit("projectiles:spawn", { id: bullet.id, weaponId, characterId: shooterId, position: { ...origin }, direction: d, speed: b.speed });
    }
    if (refused) emit("projectiles:dropped", { weaponId, characterId: shooterId, count: refused });
    return ids;
  }

  function remove(b) { const k = bullets.indexOf(b); if (k >= 0) bullets.splice(k, 1); }

  function impact(b, hit, dt, len) {
    const distance = b.travelled + hit.distance;                  // depuis la bouche : sert à l'atténuation d'Iris
    const dir = normalize({ x: b.vx, y: b.vy, z: b.vz });
    const full = { ...hit, distance, dir };
    let res = null;
    if (typeof game.combat?.applyHit === "function") res = game.combat.applyHit(b.shooterId, b.weaponId, full);
    stats.impacts++;
    emit("projectiles:impact", {
      id: b.id, weaponId: b.weaponId, characterId: b.shooterId, kind: hit.kind, targetId: hit.id ?? null,
      point: hit.point, distance, flightTime: b.age - dt + dt * (hit.distance / len),   // b.age compte déjà ce pas : on n'en garde que la part parcourue
      headshot: !!hit.headshot, damageApplied: !!res, damage: res?.damage ?? 0, killed: !!res?.killed,
    });
    remove(b);
  }

  function expire(b, reason) {
    stats.expired++;
    emit("projectiles:expire", { id: b.id, weaponId: b.weaponId, characterId: b.shooterId, reason, position: { x: b.x, y: b.y, z: b.z }, distance: b.travelled });
    remove(b);
  }

  function fixedUpdate(dt) {
    if (!bullets.length) return;
    for (const b of [...bullets]) {
      const x0 = b.x, y0 = b.y, z0 = b.z;
      stepBullet(b, dt, { drag: b.drag });
      b.age += dt;
      const dx = b.x - x0, dy = b.y - y0, dz = b.z - z0, len = Math.hypot(dx, dy, dz);
      if (len > 1e-9 && game.combat?.castRay) {
        const hit = game.combat.castRay({ x: x0, y: y0, z: z0 }, { x: dx / len, y: dy / len, z: dz / len }, len, { shooterId: b.shooterId, ignoreVehicleId: b.ignoreVehicleId });
        if (hit && hit.distance <= len + 1e-6) { impact(b, hit, dt, len); continue; }
      }
      b.travelled += len;
      if (b.travelled >= b.range) expire(b, "range");
      else if (b.age >= limits.maxAge) expire(b, "age");
      else if (b.y < limits.killBelowY) expire(b, "void");
    }
  }

  const list = () => bullets.map((b) => ({ id: b.id, weaponId: b.weaponId, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, age: b.age, travelled: b.travelled }));
  const clear = () => { bullets.length = 0; };

  return { fire, has, fixedUpdate, list, clear, stats: () => ({ ...stats, active: bullets.length }), BALLISTICS: table, LIMITS: limits };
}

// ---- Module du noyau (une ligne dans src/modules.js) ----
let api = null;

export function init(game) {
  api = createProjectiles(game, game.options?.projectiles || {});
  game.projectiles = api;
  return api;
}
export function fixedUpdate(dt) { if (api) api.fixedUpdate(dt); }
export function dispose() { if (api) api.clear(); api = null; }
// Pas de serialize : les balles sont éphémères (au plus quelques secondes), rien à sauvegarder.
export { stepBullet, flightAt, dropAt, elevationFor, G } from "./trajectory.js";
export { BALLISTICS, LIMITS } from "./data.js";

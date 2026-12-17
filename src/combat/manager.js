// Gestionnaire d'armes et de combat (Iris). API publique : claude/iris.md, « Infos pour les autres ».
// Dépendances facultatives (absentes = ignorées) : game.physics (raycastHit, Nils), game.pedestrians (Hugo),
// game.vehicles (Dante), game.player (Cleo), game.terrain (Elsa). Le module tourne sous Node (tests).
import { WEAPONS, SLOTS, HEADSHOT } from "./data/weapons.js";
import { createCover, COVER } from "./cover.js";
import { BOUNCE, vehicleAt, surfaceNormal, bounce } from "./projectiles.js";
import { mulberry32, normalize, spreadDirection, rayCapsule, falloff, blastDamage } from "./ballistics.js";

const EYE = 1.6;                 // hauteur des yeux du joueur (m)
const PED_CAPSULE = { radius: 0.35, height: 1.8 };
const MAX_PROJECTILES = 16;
const SKILL_GAIN = { shootingPerHit: 0.05, strengthPerHit: 0.1, headshotFactor: 2 };   // compétences 0..100 (Cleo) ; valeurs de départ à ajuster en jouant
const PROJECTILE_STEP_MAX = 1 / 30;

export function createCombat(game, opts = {}) {
  const rng = mulberry32(opts.seed ?? 20261204);
  const characters = new Map();   // characterId -> { weapons: Map, current, cooldown, reloadT, firing, aiming }
  const projectiles = [];
  const exploded = new Set();     // véhicules déjà traités (évite les boucles vehicle:explode)
  let aimProvider = null;
  const targetProviders = new Map();   // kind -> { getNear(x, z, r) => [{id,x,y,z,state}], damage(id, montant, by) => mort? } (ex. agents de Jules : kind "police")
  let nextProjectileId = 1;
  const offs = [];

  const isPlayerShooter = (id) => !!id && (id === "player" || id === activeId());
  // `characterId` garde le nom que l'appelant ou le jeu a donné (Dante filtre sur le vrai nom du personnage actif) ;
  // `byPlayer` dit si c'est le personnage du joueur, quel que soit son nom (Cleo, Jules). `skill:gain` suit la convention de Cleo.
  const emit = (n, d) => game.emit(n, d && d.characterId != null && n !== "skill:gain" ? { ...d, byPlayer: isPlayerShooter(d.characterId) } : d);
  const activeId = () => game.state?.get?.("activeCharacter") || "player";
  const cover = createCover({ game, emit, activeId, isPlayerShooter });
  /** "player" est un alias du personnage actif (`vehicles` et `economy` disent "player", `game.state` dit « michael »…). */
  const isActive = (id) => !id || id === "player" || id === activeId();
  const resolve = (id) => (isActive(id) ? activeId() : id);
  const ch = (id) => {
    id = resolve(id);
    let c = characters.get(id);
    if (!c) characters.set(id, (c = { weapons: new Map(), current: null, cooldown: 0, reloadT: 0, reloadFor: null, firing: false, aiming: false }));
    return c;
  };
  const def = (weaponId) => WEAPONS[weaponId] || null;

  // ---------- inventaire ----------
  function give(weaponId, ammo = null, characterId) {
    const w = def(weaponId);
    if (!w) return false;
    const c = ch(characterId), id = resolve(characterId);
    let s = c.weapons.get(weaponId);
    const isNew = !s;
    if (isNew) { s = { mag: 0, reserve: 0 }; c.weapons.set(weaponId, s); }
    if (w.kind === "melee") { s.mag = Infinity; }
    else {
      const add = ammo ?? (isNew ? (w.mag || 1) * 2 : 0);
      const room = (w.mag || 0) - s.mag;
      const toMag = Math.min(room, add);
      s.mag += toMag;
      s.reserve = Math.min(w.maxAmmo ?? 0, s.reserve + (add - toMag));
    }
    if (isNew) emit("weapon:give", { characterId: id, weaponId });
    if (!c.current) setCurrent(weaponId, id, { delay: false });
    emitAmmo(id, weaponId);
    return true;
  }

  function addAmmo(weaponId, amount, characterId) {
    const w = def(weaponId), c = ch(characterId), s = c.weapons.get(weaponId);
    if (!w || !s || w.kind === "melee") return false;
    s.reserve = Math.min(w.maxAmmo ?? 0, s.reserve + amount);
    emitAmmo(resolve(characterId), weaponId);
    return true;
  }

  function remove(weaponId, characterId) {
    const c = ch(characterId);
    const had = c.weapons.delete(weaponId);
    if (had && c.current === weaponId) { c.current = c.weapons.keys().next().value || null; c.reloadT = 0; emit("weapon:switch", { characterId: resolve(characterId), weaponId: c.current }); }
    return had;
  }

  function setCurrent(weaponId, characterId, { delay = true } = {}) {
    const c = ch(characterId);
    if (weaponId !== null && !c.weapons.has(weaponId)) return false;
    if (c.current === weaponId) return true;
    c.current = weaponId; c.reloadT = 0;
    if (delay && weaponId !== null) c.cooldown = Math.max(c.cooldown, 0.25);   // temps de sortie de l'arme
    emit("weapon:switch", { characterId: resolve(characterId), weaponId });
    return true;
  }

  function cycle(step, characterId) {
    const c = ch(characterId);
    const order = [...c.weapons.keys()].sort((a, b) => SLOTS.indexOf(WEAPONS[a].slot) - SLOTS.indexOf(WEAPONS[b].slot));
    if (!order.length) return null;
    const i = order.indexOf(c.current);
    const next = order[(i + step + order.length) % order.length];
    setCurrent(next, characterId);
    return next;
  }

  function emitAmmo(characterId, weaponId) {
    const s = ch(characterId).weapons.get(weaponId);
    if (s) emit("weapon:ammo", { characterId, weaponId, mag: s.mag === Infinity ? null : s.mag, reserve: s.reserve });
  }

  function getCurrent(characterId) {
    const c = ch(characterId);
    if (!c.current) return null;
    const s = c.weapons.get(c.current);
    return { weaponId: c.current, ...def(c.current), mag: s.mag === Infinity ? null : s.mag, reserve: s.reserve, reloading: c.reloadT > 0 };
  }

  function list(characterId) {
    return [...ch(characterId).weapons].map(([weaponId, s]) => ({ weaponId, mag: s.mag === Infinity ? null : s.mag, reserve: s.reserve }));
  }

  // ---------- visée ----------
  /** Direction 3D réelle de la caméra du jeu (three.js `camera.getWorldDirection`), ou, à défaut, la direction au sol de Boris. */
  function cameraDirection() {
    // three.js remplit un vrai Vector3 (il appelle set, normalize, negate…) : on en crée un du même type que la position de la caméra.
    const V = game.camera?.position?.constructor;
    const out = typeof V === "function" && V !== Object ? new V() : {
      x: 0, y: 0, z: 0,
      set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; },
      normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this; },
      negate() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; },
    };
    try {
      if (game.camera?.getWorldDirection) { game.camera.getWorldDirection(out); if (Math.hypot(out.x, out.y, out.z) > 0.5) return normalize(out); }
      if (game.render?.getCameraForward) { game.render.getCameraForward(out); if (Math.hypot(out.x, out.y, out.z) > 0.5) return normalize(out); }
    } catch { /* pas de caméra : repli sur le cap du joueur */ }
    return null;
  }

  /** Origine et direction du tir du personnage actif. `setAimProvider(fn)` impose une autre source (Boris / Cleo). */
  function getAim() {
    if (aimProvider) { const a = aimProvider(); if (a && a.origin && a.direction) return { origin: a.origin, direction: normalize(a.direction) }; }
    const p = game.player?.position;
    if (!p) return null;
    let origin = { x: p.x, y: p.y + EYE, z: p.z };
    const carId = game.player?.inVehicle;
    if (carId && game.vehicles?.seatPosition) {               // en voiture : la tête du joueur à sa place (Dante : seatPosition)
      const seats = game.vehicles.get?.(carId)?.seats || [];
      const who = activeId();
      let seat = seats.indexOf(who); if (seat < 0) seat = seats.indexOf("player");
      const sp = game.vehicles.seatPosition(carId, seat >= 0 ? seat : 0);
      if (sp) origin = { x: sp.x, y: sp.y, z: sp.z };
    }
    const dir = cameraDirection();
    if (dir) {
      // Visée à la GTA : le point visé est ce que la caméra voit au centre de l'écran ; le tir part de la tête du joueur vers ce point.
      const cam = game.camera?.position;
      let range = def(ch().current)?.range || 100;
      if (cam) {
        const hit = castRay({ x: cam.x, y: cam.y, z: cam.z }, dir, range + 20, { shooterId: activeId(), ignoreVehicleId: game.player?.inVehicle || undefined });
        const t = hit ? hit.distance : range + 20;
        const target = { x: cam.x + dir.x * t, y: cam.y + dir.y * t, z: cam.z + dir.z * t };
        const to = { x: target.x - origin.x, y: target.y - origin.y, z: target.z - origin.z };
        if (Math.hypot(to.x, to.y, to.z) > 1.5) return { origin, direction: normalize(to) };
      }
      return { origin, direction: dir };
    }
    const h = game.player?.heading ?? 0;
    return { origin, direction: { x: Math.sin(h), y: 0, z: Math.cos(h) } };
  }

  // ---------- résolution d'un rayon ----------
  /** Le premier objet touché par le rayon : { kind: ped|player|vehicle|building|terrain, id, distance, point, headshot } ou null. */
  function castRay(origin, dir, range, { shooterId = null, ignoreVehicleId } = {}) {
    let best = null;
    const world = game.physics?.raycastHit?.(origin, dir, range, { ignoreVehicleId });
    if (world) best = { kind: world.kind, id: world.id ?? null, distance: world.distance, point: world.point, headshot: false };
    else if (game.terrain?.getHeightAt) {   // repli sans physique : on marche le terrain
      for (let t = 0.5; t <= range; t += t < 30 ? 0.5 : 2) {
        const px = origin.x + dir.x * t, py = origin.y + dir.y * t, pz = origin.z + dir.z * t;
        const h = game.terrain.getHeightAt(px, pz);
        if (typeof h === "number" && py <= h) { best = { kind: "terrain", id: null, distance: t, point: { x: px, y: py, z: pz }, headshot: false }; break; }
      }
    }
    const limit = best ? best.distance : range;
    for (const [kind, src] of targets()) {
      for (const p of src.getNear(origin.x, origin.z, range + 2) || []) {
        if (p.state === "dead" || p.id === shooterId) continue;
        const hit = rayCapsule(origin, dir, { x: p.x, y: p.y ?? 0, z: p.z, ...PED_CAPSULE }, best ? best.distance : limit);
        if (hit && (!best || hit.distance < best.distance)) {
          best = { kind, id: p.id, distance: hit.distance, headshot: hit.headshot, point: at(origin, dir, hit.distance) };
        }
      }
    }
    if (!isActive(shooterId) && game.player?.position && game.player.status !== "dead") {
      const pp = game.player.position;
      const hit = rayCapsule(origin, dir, { x: pp.x, y: pp.y, z: pp.z, radius: 0.35, height: 1.8 }, best ? best.distance : range);
      if (hit && !game.player.inVehicle) best = { kind: "player", id: "player", distance: hit.distance, headshot: hit.headshot, point: at(origin, dir, hit.distance) };
    }
    return best;
  }
  /** Cibles vivantes : les piétons de Hugo (kind \"ped\") et celles enregistrées par `registerTargets`. */
  function targets() {
    const out = [];
    if (game.pedestrians?.getNear) out.push(["ped", { getNear: (x, z, r) => game.pedestrians.getNear(x, z, r), damage: (id, a, by) => game.pedestrians.damage?.(id, a, by) }]);
    for (const e of targetProviders) out.push(e);
    return out;
  }
  const at = (o, d, t) => ({ x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t });

  // ---------- dégâts ----------
  /** Dégâts infligés par le joueur × `game.player.damageDealtMultiplier` (Cleo : 2 pendant la rage de Trevor, sinon 1). */
  function dealtFactor(shooterId) {
    if (!isPlayerShooter(shooterId)) return 1;
    const f = Number(game.player?.damageDealtMultiplier);
    return Number.isFinite(f) && f > 0 ? f : 1;
  }

  function applyDamage(hit, amount, weapon, shooterId) {
    const headshot = !!hit.headshot;
    let dmg = amount * (headshot ? (HEADSHOT[hit.kind] ?? (targetProviders.has(hit.kind) ? HEADSHOT.ped : 1)) : 1) * dealtFactor(shooterId);
    let killed = false;
    if (hit.kind === "ped") {
      killed = !!game.pedestrians?.damage?.(hit.id, dmg, shooterId);
    } else if (targetProviders.has(hit.kind)) {
      killed = !!targetProviders.get(hit.kind).damage?.(hit.id, dmg, shooterId);
    } else if (hit.kind === "vehicle") {
      const body = dmg * 1.5, engine = dmg * 0.6;
      const tire = rng() < 0.06 ? Math.floor(rng() * 4) : null;
      game.vehicles?.damage?.(hit.id, { body, engine, tire, windshield: rng() < 0.08 });
    } else if (hit.kind === "player") {
      game.player?.damage?.(dmg, "bullet");
      killed = game.player?.status === "dead";
    } else dmg = 0;
    return { damage: dmg, headshot, killed };
  }

  function reportHit(shooterId, weapon, hit, res) {
    if (isPlayerShooter(shooterId) && res.damage > 0 && (hit.kind === "ped" || targetProviders.has(hit.kind))) {
      emit("skill:gain", { characterId: "player", skill: weapon.kind === "melee" ? "strength" : "shooting", amount: (weapon.kind === "melee" ? SKILL_GAIN.strengthPerHit : SKILL_GAIN.shootingPerHit) * (res.headshot ? SKILL_GAIN.headshotFactor : 1) });
    }
    emit("weapon:hit", { characterId: shooterId, weaponId: weapon.id, kind: hit.kind, id: hit.id, point: hit.point, distance: hit.distance, damage: res.damage, headshot: res.headshot, killed: res.killed, direction: hit.dir || null });
    if (res.killed && (hit.kind === "ped" || hit.kind === "player" || targetProviders.has(hit.kind))) emit("combat:kill", { characterId: shooterId, weaponId: weapon.id, victimKind: hit.kind, victimId: hit.id, headshot: res.headshot, point: hit.point, direction: hit.dir || null });
  }

  // ---------- tir ----------
  function announce(shooterId, weapon, origin, direction, noise) {
    emit("weapon:fire", { characterId: shooterId, weaponId: weapon.id, slot: weapon.slot, position: { ...origin }, x: origin.x, y: origin.y, z: origin.z, direction: { ...direction }, noise: noise ?? weapon.noise });
  }

  /** Un tir d'arme à feu sans munitions ni cadence : pour Jules (police) et les PNJ. Renvoie la liste des impacts. */
  function shootRay(shooterId, weaponId, origin, direction, { aiming = false, spreadMul = 1, ignoreVehicleId } = {}) {
    const w = def(weaponId);
    if (!w || w.kind !== "hitscan") return [];
    announce(shooterId, w, origin, direction);
    const hits = [];
    for (let i = 0; i < (w.pellets || 1); i++) {
      const dir = spreadDirection(direction, w.spread * (aiming ? 0.5 : 1) * spreadMul, rng);
      const hit = castRay(origin, dir, w.range, { shooterId, ignoreVehicleId });
      if (!hit) continue;
      hit.dir = dir;                                   // direction du tir : impulsion du ragdoll (Paco, Hugo)
      const res = applyDamage(hit, w.damage * falloff(hit.distance, w.range), w, shooterId);
      reportHit(shooterId, w, hit, res);
      hits.push({ ...hit, ...res });
    }
    return hits;
  }

  function melee(shooterId, w) {
    const p = game.player?.position;
    const aim = getAim();
    if (!p || !aim) return;
    const fwd = normalize({ x: aim.direction.x, y: 0, z: aim.direction.z });
    announce(shooterId, w, aim.origin, fwd);
    let target = null, bestD = w.reach;
    for (const n of game.pedestrians?.getNear?.(p.x, p.z, w.reach + 1) || []) {
      if (n.state === "dead") continue;
      const dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz);
      if (d > w.reach || d < 1e-6) continue;
      if ((dx * fwd.x + dz * fwd.z) / d < 0.5) continue;   // cône frontal d'environ 120°
      if (d < bestD) { bestD = d; target = n; }
    }
    if (!target) return;
    const hit = { kind: "ped", id: target.id, distance: bestD, point: { x: target.x, y: target.y ?? p.y, z: target.z }, headshot: false, dir: fwd };
    reportHit(shooterId, w, hit, applyDamage(hit, w.damage, w, shooterId));
  }

  function launch(shooterId, w, origin, direction) {
    if (projectiles.length >= MAX_PROJECTILES) return;
    const d = normalize({ x: direction.x, y: direction.y + (w.throwUp || 0), z: direction.z });
    projectiles.push({ id: nextProjectileId++, weaponId: w.id, shooterId, x: origin.x, y: origin.y, z: origin.z, vx: d.x * w.speed, vy: d.y * w.speed, vz: d.z * w.speed, age: 0, travelled: 0 });
    announce(shooterId, w, origin, d);
    emit("weapon:projectile", { id: nextProjectileId - 1, weaponId: w.id, characterId: shooterId, position: { ...origin }, direction: d });
  }

  /** Tente un tir du personnage actif (cadence, chargeur, rechargement). Renvoie true si le tir est parti. */
  function fire(characterId, { origin, direction } = {}) {
    const id = resolve(characterId), c = ch(id);
    if (c.cooldown > 0 || c.reloadT > 0) return false;
    if (isPlayerShooter(id) && game.player?.status && game.player.status !== "alive") return false;
    const w = def(c.current || "fist"), s = c.weapons.get(c.current) || { mag: Infinity, reserve: 0 };   // sans arme en main : coups de poing
    const carId = id === activeId() ? game.player?.inVehicle : null;
    if (carId && !w.driveBy) return false;                               // en voiture : pistolets et mitraillettes seulement
    if (w.kind !== "melee" && s.mag <= 0) {
      emit("weapon:empty", { characterId: id, weaponId: w.id });
      c.cooldown = 0.3;
      if (s.reserve > 0) reload(id);
      return false;
    }
    const aim = origin && direction ? { origin, direction: normalize(direction) } : getAim();
    if (!aim && w.kind !== "melee") return false;
    c.cooldown = 60 / w.rpm;
    if (w.kind === "melee") { melee(id, w); return true; }
    s.mag -= 1;
    if (w.kind === "hitscan") shootRay(id, w.id, aim.origin, aim.direction, { aiming: c.aiming, spreadMul: (carId ? 2 : 1) * (cover.active(id) && !c.aiming ? COVER.blindSpreadMul : 1), ignoreVehicleId: carId || undefined });
    else launch(id, w, aim.origin, aim.direction);
    emitAmmo(id, w.id);
    if (s.mag === 0 && s.reserve > 0 && w.reload > 0) reload(id);
    return true;
  }

  function reload(characterId) {
    const id = resolve(characterId), c = ch(id);
    if (!c.current || c.reloadT > 0) return false;
    const w = def(c.current), s = c.weapons.get(c.current);
    if (w.kind === "melee" || s.mag >= w.mag || s.reserve <= 0) return false;
    c.reloadT = Math.max(w.reload, 0.01); c.reloadFor = c.current;
    emit("weapon:reload", { characterId: id, weaponId: w.id, state: "start", duration: w.reload });
    return true;
  }

  function finishReload(id, c) {
    const s = c.weapons.get(c.reloadFor), w = def(c.reloadFor);
    if (!s || !w) return;
    const take = Math.min(w.mag - s.mag, s.reserve);
    s.mag += take; s.reserve -= take;
    emit("weapon:reload", { characterId: id, weaponId: w.id, state: "end" });
    emitAmmo(id, w.id);
  }

  // ---------- explosions ----------
  const away = (dx, dy, dz) => normalize({ x: dx, y: dy, z: dz });   // direction « loin du centre » pour l'impulsion du ragdoll
  /** Explosion : dégâts de zone aux piétons, véhicules et joueur, puis événement `explosion`. */
  function explode({ x, y = 0, z, radius = 8, damage = 150, source = "script", sourceId = null, characterId = null }) {
    const centre = { x, y, z };
    const victims = [];
    for (const p of game.pedestrians?.getNear?.(x, z, radius) || []) {
      if (p.state === "dead") continue;
      const d = Math.hypot(p.x - x, (p.y ?? y) - y, p.z - z), dmg = blastDamage(d, radius, damage * 2 * dealtFactor(characterId));
      if (dmg > 0) {
        const killed = !!game.pedestrians.damage(p.id, dmg, characterId || source); victims.push({ kind: "ped", id: p.id, damage: dmg, killed });
        if (killed) emit("combat:kill", { characterId, weaponId: source, victimKind: "ped", victimId: p.id, headshot: false, point: { x: p.x, y: p.y ?? y, z: p.z }, direction: away(p.x - x, (p.y ?? y) + 1 - y, p.z - z), explosion: true });
      }
    }
    for (const v of game.vehicles?.list?.() || []) {
      const s = v.state; if (!s || v.id === sourceId || s.destroyed) continue;
      const d = Math.hypot(s.x - x, (s.y ?? y) - y, s.z - z), dmg = blastDamage(d, radius + 2, damage * 4 * dealtFactor(characterId));
      if (dmg > 0) { game.vehicles.damage(v.id, { body: dmg, engine: dmg * 0.7, windshield: d < radius * 0.6 }); victims.push({ kind: "vehicle", id: v.id, damage: dmg }); }
    }
    const pp = game.player?.position;
    if (pp && game.player.status !== "dead") {
      const d = Math.hypot(pp.x - x, pp.y + 1 - y, pp.z - z), dmg = blastDamage(d, radius, damage);
      if (dmg > 0) {
        game.player.damage?.(dmg, "explosion"); victims.push({ kind: "player", id: "player", damage: dmg });
        if (game.player.status === "dead") emit("combat:kill", { characterId, weaponId: source, victimKind: "player", victimId: "player", headshot: false, point: { x: pp.x, y: pp.y, z: pp.z }, direction: away(pp.x - x, pp.y + 1 - y, pp.z - z), explosion: true });
      }
    }
    emit("combat:explosion", { x, y, z, position: centre, radius, damage, source, sourceId, characterId, victims });
    return victims;
  }

  // ---------- projectiles ----------
  function stepProjectiles(dt) {
    for (const p of [...projectiles]) {
      const w = def(p.weaponId);
      let remaining = dt;
      while (remaining > 1e-9 && projectiles.includes(p)) {
        const h = Math.min(remaining, PROJECTILE_STEP_MAX);
        remaining -= h; p.age += h;
        if (!p.stopped) {
          p.vy -= (w.gravity || 0) * h;
          const sp = Math.hypot(p.vx, p.vy, p.vz), len = sp * h;
          const dir = sp > 1e-9 ? { x: p.vx / sp, y: p.vy / sp, z: p.vz / sp } : { x: 0, y: -1, z: 0 };
          const from = { x: p.x, y: p.y, z: p.z };
          const ownCar = isActive(p.shooterId) ? game.player?.inVehicle || undefined : undefined;
          const hit = len > 0 ? castRay(from, dir, len, { shooterId: p.shooterId, ignoreVehicleId: ownCar }) : null;
          if (hit && !(hit.kind === "player" && isActive(p.shooterId))) {
            p.x = hit.point.x; p.y = hit.point.y; p.z = hit.point.z;
            const solid = hit.kind === "building" || hit.kind === "terrain" || hit.kind === "vehicle";
            if (w.id !== "grenade" || !solid) { detonate(p, w); continue; }   // roquette, ou grenade sur une cible vivante
            const car = hit.kind === "vehicle" ? game.vehicles?.list?.().find((v) => v.id === hit.id) : null;
            // point d'impact légèrement enfoncé dans la caisse : donne la face touchée
            const inside = car && vehicleAt([car], { x: p.x + dir.x * 0.01, y: p.y + dir.y * 0.01, z: p.z + dir.z * 0.01 });
            contact(p, inside ? inside.normal : surfaceNormal(game, hit, from, dir, len), car);
          } else {
            p.x += dir.x * len; p.y += dir.y * len; p.z += dir.z * len; p.travelled += len;
          }
          // un véhicule en mouvement peut venir sur le projectile sans que son rayon le voie
          const run = vehicleAt(game.vehicles?.list?.(), p, ownCar);
          if (run) {
            p.x = run.point.x; p.y = run.point.y; p.z = run.point.z;
            if (w.id !== "grenade") { detonate(p, w); continue; }
            contact(p, run.normal, run.vehicle);
          }
        } else {
          const run = vehicleAt(game.vehicles?.list?.(), p);   // grenade au sol heurtée par une voiture : elle repart
          if (run) { p.stopped = false; p.x = run.point.x; p.y = run.point.y; p.z = run.point.z; contact(p, run.normal, run.vehicle); }
        }
        if (p.age >= w.fuse || (w.id !== "grenade" && p.travelled >= w.range)) detonate(p, w);
      }
    }
  }
  /** Rebond de la grenade ; elle ne s'immobilise jamais sur un véhicule (il peut partir). */
  function contact(p, n, car) {
    bounce(p, n, car?.state.vx || 0, car?.state.vz || 0);
    p.x += n.x * BOUNCE.offset; p.y += n.y * BOUNCE.offset; p.z += n.z * BOUNCE.offset;
    if (!car && n.y > BOUNCE.restNormalY && Math.hypot(p.vx, p.vy, p.vz) < BOUNCE.restSpeed) p.stopped = true;
  }
  function detonate(p, w) {
    const k = projectiles.indexOf(p);
    if (k >= 0) projectiles.splice(k, 1);
    explode({ x: p.x, y: p.y, z: p.z, radius: w.explosionRadius, damage: w.damage, source: w.id, characterId: p.shooterId });
  }

  // ---------- boucle ----------
  function fixedUpdate(dt) {
    for (const [id, c] of characters) {
      if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);
      if (c.reloadT > 0) { c.reloadT -= dt; if (c.reloadT <= 0) { c.reloadT = 0; finishReload(id, c); } }
      if (c.firing && id === activeId() && c.current && def(c.current).auto) fire(id);
    }
    cover.update(dt);
    if (projectiles.length) stepProjectiles(dt);
  }

  // ---------- événements d'entrée ----------
  function bindEvents() {
    offs.push(game.on("character:switched", () => {
      cover.clear();          // Cleo : l'arsenal est rangé par personnage ; on remet à zéro l'état du tir
      for (const c of characters.values()) { c.firing = false; c.reloadT = 0; c.cooldown = 0.25; }
      const cur = getCurrent();
      emit("weapon:switch", { characterId: activeId(), weaponId: cur ? cur.weaponId : null });
      if (cur) emitAmmo(activeId(), cur.weaponId);
    }));
    offs.push(game.on("combat:cover-request", (d) => {     // demande d'abri (touche de Cleo) : { characterId?, action: "toggle" | "enter" | "leave" }
      const a = d?.action || "toggle";
      if (a === "enter") cover.enter(d?.characterId); else if (a === "leave") cover.leave(d?.characterId); else cover.toggle(d?.characterId);
    }));
    offs.push(game.on("player:aim", (d) => { ch().aiming = !!d?.aiming; }));
    offs.push(game.on("player:fire", (d) => {
      const c = ch(); const down = !!d?.down;
      const wasDown = c.firing; c.firing = down;
      if (down && !wasDown) fire();                       // un appui = au moins un tir, même pour une arme semi-auto
    }));
    offs.push(game.on("player:dpad", (d) => { if (d?.direction === "right") cycle(1); else if (d?.direction === "left") cycle(-1); }));
    offs.push(game.on("weapon:select-request", (d) => { if (d?.weaponId) setCurrent(d.weaponId, d.characterId); else if (d?.next) cycle(1, d.characterId); else if (d?.previous) cycle(-1, d.characterId); }));
    offs.push(game.on("weapon:reload-request", (d) => { reload(d?.characterId); }));
    offs.push(game.on("economy:purchase", (d) => {
      if (!d) return;
      const data = d.data || {};
      if (d.kind === "weapon") give(data.weaponId || d.itemId, data.amount ?? null, d.characterId);
      else if (d.kind === "ammo") addAmmo(data.weaponId || d.itemId, data.amount ?? d.qty ?? 0, d.characterId);
      else if (typeof data.armor === "number" && isActive(d.characterId)) game.player?.addArmor?.(data.armor * (d.qty || 1));   // gilet pare-balles (shops.js, kind "misc")
      else if (typeof data.health === "number" && isActive(d.characterId)) game.player?.heal?.(data.health * (d.qty || 1));    // trousse de soins
    }));
    offs.push(game.on("player:respawn", (d) => { if (d?.confiscate) confiscate(d.characterId); }));
    offs.push(game.on("vehicle:explode", (d) => {          // Dante n'émet que vehicle:explode : c'est ici qu'il devient un `explosion`
      if (!d || exploded.has(d.vehicleId)) return;
      exploded.add(d.vehicleId);
      explode({ x: d.x, y: d.y, z: d.z, radius: d.radius ?? 6, damage: 120, source: "vehicle", sourceId: d.vehicleId });
    }));
  }

  /** Arrestation : on garde les armes mais on perd les munitions et l'arme en main (MECANIQUES.md §12). */
  function confiscate(characterId) {
    const id = resolve(characterId), c = ch(id);
    for (const [wid, s] of c.weapons) { if (def(wid).kind !== "melee") { s.mag = 0; s.reserve = 0; } }
    if (c.current && def(c.current).kind !== "melee") remove(c.current, id);
    c.reloadT = 0;
    if (id === activeId()) game.player?.setArmor?.(0);   // MECANIQUES §12 : munitions, armure et arme en main (setArmor : Cleo, absent = ignoré)
    emit("weapon:confiscated", { characterId: id });
  }

  function serialize() {
    const out = {};
    for (const [id, c] of characters) out[id] = { current: c.current, weapons: Object.fromEntries([...c.weapons].map(([w, s]) => [w, { mag: s.mag === Infinity ? -1 : s.mag, reserve: s.reserve }])) };
    return { characters: out };
  }
  function deserialize(data) {
    characters.clear();
    for (const [id, d] of Object.entries(data?.characters || {})) {
      const c = ch(id);
      for (const [w, s] of Object.entries(d.weapons || {})) if (def(w)) c.weapons.set(w, { mag: s.mag < 0 ? Infinity : s.mag, reserve: s.reserve });
      c.current = c.weapons.has(d.current) ? d.current : (c.weapons.keys().next().value || null);
    }
  }

  function dispose() { while (offs.length) offs.pop()(); characters.clear(); projectiles.length = 0; cover.clear(); }

  return {
    WEAPONS, give, addAmmo, remove, setCurrent, next: (id) => cycle(1, id), previous: (id) => cycle(-1, id), getCurrent, list,
    cover: { find: (pos) => cover.find(pos || game.player?.position), enter: cover.enter, leave: cover.leave, toggle: cover.toggle, get: cover.get, active: cover.active },
    fire, reload, shootRay, registerTargets(kind, src) { targetProviders.set(kind, src); return () => targetProviders.delete(kind); }, castRay, explode, confiscate, getAim, setAimProvider(fn) { aimProvider = fn || null; },
    projectiles: () => projectiles.map((p) => ({ id: p.id, weaponId: p.weaponId, x: p.x, y: p.y, z: p.z })),
    bindEvents, fixedUpdate, serialize, deserialize, dispose,
  };
}

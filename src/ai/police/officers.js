// Agents de police à pied (Issue #105). L'état (position, santé, état) est tenu ICI ; Iris les voit comme des
// cibles via game.combat.registerTargets("police", …) ; Boris / Paco peuvent les afficher avec `list()`.
// Collisions : capsule de Nils (game.physics.resolveCapsule), murs et véhicules. Pas de recherche de chemin :
// un agent bloqué longe l'obstacle un moment puis reprend sa course. Perdu de vue trop longtemps, il est retiré.

import { createShooter, statsFor, aimError, jitterDirection } from "./shooting.js";
import { POLICE_LOADOUT, UNIT_TABLE } from "./units.js";
import { createWalkability } from "./walkable.js";
import { createContournement } from "./poursuite/contournement.js";   // A* de Cy (Max) ; sans game.navigation il ne fait rien

export const OFFICER = {
  hp: 100,
  runSpeed: 5.5,             // m/s
  spawnEvery: 1.2,           // s entre deux sorties de voiture
  perCar: 2,                 // agents par voiture
  dismountDist: 32,          // m : une voiture arrêtée à moins de ça du joueur fait sortir ses agents
  arrestDist: 1.8,           // m : un agent au contact du joueur (1 étoile : on arrête, on ne tire pas)
  holdMax: 20,               // m : distance de tir maximale choisie
  deadLifetime: 20,          // s : un cadavre reste au sol
  standDown: 6,              // s : les agents se retirent quand la recherche est finie
  maxDist: 170,              // m : au-delà du joueur, retiré
  lostSight: 14,             // s sans ligne de vue avant d'être retiré (assez pour longer un bâtiment)
  chestY: 1.4,
  radius: 0.35,              // m : capsule de l'agent
  height: 1.8,
  arrestDistVehicle: 3,      // m : joueur en véhicule (la carrosserie empêche d'approcher plus)
  detour: 1.2,               // s : durée d'un contournement quand l'agent est bloqué
  noDetourDist: 4,           // m : tout près du joueur, on ne contourne plus
};

// Décision pure d'un agent : "standdown" (plus de recherche), "advance" (se rapproche), "aim" (tire), "arrest" (au contact).
export function decideOfficer({ dist, stars, los, range, shootOnSight, arrestDist = OFFICER.arrestDist, holdMax = OFFICER.holdMax }) {
  if (stars <= 0) return "standdown";
  if (shootOnSight) return dist > Math.min(range * 0.5, holdMax) || !los ? "advance" : "aim";
  return dist > arrestDist ? "advance" : "arrest";
}

let counter = 0;

export function createOfficers(game, police, opts = {}) {
  const cfg = { ...OFFICER, ...opts };
  const rng = opts.rng || Math.random;
  const list = new Map();       // id → agent
  let spawnTimer = 0, unregister = null;

  const playerPos = () => { const p = game.player?.position; return p ? { x: p.x, y: p.y ?? 0, z: p.z } : null; };
  const ground = (x, z) => { const h = game.terrain?.getHeightAt?.(x, z); return typeof h === "number" ? h : 0; };
  const alive = () => [...list.values()].filter(o => o.state !== "dead");

  function lineClear(from, to, ignoreVehicleId) {
    if (!game.physics?.raycastHit) return true;
    const d = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    const hit = game.physics.raycastHit(from, { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, d, { ignoreVehicleId });
    return !hit || hit.distance >= d - (game.player?.inVehicle ? 3 : 0.5);   // tolérance : la caisse du véhicule du joueur
  }

  // Branchement d'Iris : pas avant que game.combat n'existe (ordre des modules).
  function register() {
    if (unregister || !game.combat?.registerTargets) return;
    unregister = game.combat.registerTargets("police", {
      getNear: (x, z, r) => alive().filter(o => Math.hypot(o.x - x, o.z - z) <= r).map(o => ({ id: o.id, x: o.x, y: o.y, z: o.z, state: o.state })),
      damage: (id, amount, by) => damage(id, amount, by),
    });
  }

  function damage(id, amount, by) {
    const o = list.get(id);
    if (!o || o.state === "dead") return false;
    o.hp -= amount;
    if (o.hp > 0) return false;
    o.hp = 0; o.state = "dead"; o.deadT = 0;
    game.emit("police:officer-down", { id, by: by ?? null, x: o.x, z: o.z });
    return true;
  }

  const capsule = { radius: cfg.radius, height: cfg.height };
  const contour = createContournement(createWalkability(game));
  // Déplacement vers (x, z), arrêté ou dévié par les murs et les véhicules (sans physique : déplacement direct).
  function move(o, x, z) {
    const r = game.physics?.resolveCapsule?.({ x: o.x, y: o.y, z: o.z }, { x, y: o.y, z }, capsule);
    o.x = r ? r.x : x; o.z = r ? r.z : z; o.y = ground(o.x, o.z);
  }

  // Un pas de course vers le joueur, avec contournement : bloqué, l'agent part à angle droit (et change de côté s'il l'est encore),
  // et continue tant qu'il ne voit pas le joueur (il longe le bâtiment jusqu'au coin) ; dès qu'il le revoit, il repart tout droit.
  function advance(o, dt, ux, uz, step, dist, los, target) {
    const path = dist > cfg.noDetourDist ? contour.direction(o, target, dt) : null;   // chemin A* quand la ligne droite est coupée
    if (path) { ux = path.x; uz = path.z; o.detourT = 0; }
    else if (o.detourT > 0) {
      o.detourT = los ? Math.min(o.detourT - dt, 0.3) : Math.max(o.detourT - dt, 2 * dt);
      [ux, uz] = [-uz * o.side, ux * o.side];
    }
    const x0 = o.x, z0 = o.z;
    o.heading = Math.atan2(ux, uz);
    move(o, o.x + ux * step, o.z + uz * step);
    if (dist > cfg.noDetourDist && Math.hypot(o.x - x0, o.z - z0) < step * 0.35) {
      if (o.detourT > 0) o.side = -o.side;
      o.detourT = cfg.detour;
    } else if (dist <= cfg.noDetourDist) o.detourT = 0;
  }

  function spawn(car, stars) {
    const right = { x: -Math.cos(car.heading), z: Math.sin(car.heading) };      // côté droit (convention de Dante)
    const x = car.x + right.x * 1.9, z = car.z + right.z * 1.9;
    const o = { id: `cop-${++counter}`, carId: car.id, x, z, y: ground(x, z), heading: car.heading, hp: cfg.hp, state: "run", deadT: 0, lostT: 0, standT: 0, shooter: createShooter(), heavy: car.kind === "heavy", weaponId: car.kind === "heavy" ? POLICE_LOADOUT.heavy : (POLICE_LOADOUT.foot[Math.min(stars, 5)] || "pistol") };
    o.detourT = 0; o.side = 1;
    move(o, x, z);                                   // voiture collée à un mur : l'agent ne sort pas dans le bâtiment
    list.set(o.id, o);
    game.emit("police:officer-spawn", { id: o.id, carId: car.id, x: o.x, z: o.z });
    return o;
  }

  function remove(o, reason) {
    list.delete(o.id); contour.forget(o.id);
    game.emit("police:officer-remove", { id: o.id, reason });
  }

  function tick(o, dt, p, stars, status) {
    if (o.state === "dead") { o.deadT += dt; if (o.deadT > cfg.deadLifetime) remove(o, "dead"); return; }
    const dx = p.x - o.x, dz = p.z - o.z, dist = Math.hypot(dx, dz);
    if (dist > cfg.maxDist) { remove(o, "far"); return; }
    o.weaponId = o.heavy ? POLICE_LOADOUT.heavy : (POLICE_LOADOUT.foot[Math.min(Math.max(stars, 1), 5)] || "pistol");
    const range = statsFor(o.weaponId).range;
    const shootOnSight = !!UNIT_TABLE[Math.min(stars, 5)]?.shootOnSight && status !== "dead" && status !== "arrested";
    const from = { x: o.x, y: o.y + cfg.chestY, z: o.z };
    const los = lineClear(from, { x: p.x, y: p.y + 1.1, z: p.z });
    o.lostT = los ? 0 : o.lostT + dt;
    const arrestDist = game.player?.inVehicle ? cfg.arrestDistVehicle : cfg.arrestDist;
    const act = decideOfficer({ dist, stars, los, range, shootOnSight, arrestDist, holdMax: cfg.holdMax });
    if (act === "standdown") { o.state = "idle"; o.standT += dt; if (o.standT > cfg.standDown) remove(o, "standdown"); return; }
    if (o.lostT > cfg.lostSight && !contour.enRoute(o.id)) { remove(o, "lost"); return; }
    if (dist > 0.01) o.heading = Math.atan2(dx, dz);
    if (act === "advance") {
      o.state = "run";
      const step = Math.min(cfg.runSpeed * dt, Math.max(0, dist - arrestDist * 0.5));
      if (step > 0) advance(o, dt, dx / dist, dz / dist, step, dist, los, p);
      o.shooter.update(dt, { weaponId: o.weaponId, distance: dist, los: false, allowed: false });   // il court : pas de tir, réaction à zéro
      return;
    }
    if (act === "arrest") { o.state = "arrest"; return; }
    o.state = "aim";
    if (o.shooter.update(dt, { weaponId: o.weaponId, distance: dist, los, allowed: !!game.combat?.shootRay })) {
      const dir = { x: p.x - from.x, y: (p.y + 1.1) - from.y, z: p.z - from.z };
      game.combat.shootRay(o.id, o.weaponId, from, jitterDirection(dir, aimError(o.weaponId, dist, 0), rng));
    }
  }

  return {
    // plan : { target: { foot } } ; cars : voitures de police [{ id, x, y, z, heading, vf }] pouvant faire sortir des agents.
    update(dt, plan, cars) {
      register();
      const p = playerPos(); if (!p) return;
      const stars = police.stars, status = game.player?.status;
      spawnTimer -= dt;
      if (stars > 0 && spawnTimer <= 0 && alive().length < (plan?.target?.foot ?? 0)) {
        const out = new Map(); for (const o of alive()) out.set(o.carId, (out.get(o.carId) || 0) + 1);
        const carList = typeof cars === "function" ? cars() : (cars || []);          // construite seulement quand on peut vraiment faire sortir un agent
        const car = carList.find(c => Math.abs(c.vf) < 2 && Math.hypot(p.x - c.x, p.z - c.z) <= cfg.dismountDist && (out.get(c.id) || 0) < cfg.perCar);
        if (car) { spawn(car, stars); spawnTimer = cfg.spawnEvery; }
      }
      for (const o of [...list.values()]) tick(o, dt, p, stars, status);
    },
    // Cette voiture a-t-elle encore de la place pour faire sortir des agents ? (pour qu'elle s'arrête)
    carWantsToStop(carId) { return alive().filter(o => o.carId === carId).length < cfg.perCar; },
    nearPlayer(r) { const p = playerPos(); return !!p && alive().some(o => Math.hypot(o.x - p.x, o.z - p.z) <= r); },
    damage,
    list: () => [...list.values()].map(o => ({ id: o.id, x: o.x, y: o.y, z: o.z, heading: o.heading, state: o.state, hp: o.hp, weaponId: o.weaponId, carId: o.carId, role: o.heavy ? "swat" : "patrol" })),
    get alive() { return alive().length; },
    get count() { return list.size; },
    clear(reason = "clear") { for (const o of [...list.values()]) remove(o, reason); },
    dispose() { this.clear("dispose"); unregister?.(); unregister = null; },
  };
}

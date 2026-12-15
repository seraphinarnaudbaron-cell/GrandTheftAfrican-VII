// Voitures de police : apparition selon le plan d'unités, itinéraire sur les routes, poursuite, recherche, départ.
// Utilise l'API de Dante (game.vehicles.spawn / setInput / setSiren / setLights / remove), le graphe de routes
// d'Elsa (game.terrain.getRoadGraph()) et, si elle existe, la physique de Nils (game.physics.raycastHit).
// Pas d'agents à pied ni d'hélicoptère ici : seulement des voitures.

import { findPath, pickNodeAround, pickNodeAhead, headingTo } from "./roads.js";
import { createDriver, createPathFollower, interceptPoint } from "./driving.js";
import { createShooter, statsFor, aimError, jitterDirection } from "./shooting.js";
import { UNIT_TABLE, POLICE_LOADOUT } from "./units.js";
import { createOfficers } from "./officers.js";
import { createHelicopters } from "./helicopter.js";

export const FLEET = {
  type: "police_cruiser",
  heavyType: "suv",                 // unités lourdes (4★ et plus) : SUV de Dante, reconnus comme police par leur conducteur « police-N »
  heavySpeed: 0.9,                  // fraction de la vitesse des voitures (plus lourd)
  spawnMin: 110, spawnMax: 220,     // m autour du joueur (PROVISOIRE : on ne sait pas ce qui est à l'écran ; Boris pourra fournir un test de visibilité)
  spawnEvery: 1.5,                  // s entre deux apparitions
  speed: [0, 22, 26, 30, 34, 38],   // m/s de croisière selon les étoiles
  stopForOfficers: 42,              // m : une voiture qui a de la place pour des agents s'arrête (à 14 m) en dessous de cette distance
  directDist: 45,                   // m : en dessous, et en vue, la voiture fonce droit sur le joueur
  repath: 1.5,                      // s entre deux recalculs d'itinéraire
  leaveDist: 140,                   // m : une voiture qui part est retirée au-delà
  leaveHardCap: 90,                 // s : retrait forcé d'une unité qui repart même si elle est encore à l'écran
  blockVisibleWait: 5,              // s : sans emplacement de barrage hors champ, on le pose quand même au bout de ce délai
  leaveMax: 40,                     // s : retrait forcé d'une voiture qui part (si elle est hors de vue : voir leaveDist)
  arriveDist: 50,                   // m : « arrivé » à la dernière position connue
  searchRadius: 120,                // m autour de la dernière position connue
  blocks: [0, 0, 0, 1, 1, 2],       // barrages simultanés selon les étoiles (GTA V : une voiture à 3★, plus lourds ensuite)
  blockMin: 150, blockMax: 260,     // m devant le joueur, dans son sens de marche
  blockEvery: 6,                    // s entre deux barrages
  stripChance: [0, 0, 0, 0.5, 0.75, 1],   // probabilité qu'un barrage ait une herse, selon les étoiles (GTA V : « parfois » à 3★)
  stripOffset: 14,                  // m : la herse est posée en amont du barrage, côté joueur
  stripWidth: 9,                    // m : largeur de la herse (en travers de la route)
  stripLife: 60,                    // s : durée maximale d'une herse
  blockPassed: 45,                  // m : une fois dépassé de plus que ça, le barrage rejoint la poursuite
  wreckRemove: 10,                  // s avant de retirer une épave
};

let counter = 0;

export function createFleet(game, police, opts = {}) {
  const cfg = { ...FLEET, ...opts };
  const rng = opts.rng || Math.random;
  const units = new Map();            // vehicleId → unité
  let spawnTimer = 0, blockTimer = 0, blockCounter = 0;
  const buf = [];                     // copie réutilisable des unités pour itérer pendant que tick() peut en retirer
  const strips = new Map();           // blockId → { a, b, age }
  let blockSince = null;              // instant (game.clock.time) où un barrage est devenu nécessaire sans pouvoir être posé hors champ
  const officers = createOfficers(game, police, { rng });
  const helicopters = createHelicopters(game, police, { rng });

  const playerPos = () => { const p = game.player?.position; return p ? { x: p.x, y: p.y ?? 0, z: p.z } : null; };
  // Vitesse du joueur (m/s) : son véhicule s'il en conduit un, sinon sa vitesse à pied.
  function playerVelocity() {
    const id = game.state?.get?.("inVehicle");
    const v = id ? game.vehicles?.get?.(id) : null;
    if (v) { const sp = v.state.vf ?? v.state.speed ?? 0; return { x: Math.sin(v.state.heading) * sp, z: Math.cos(v.state.heading) * sp }; }
    const vel = game.player?.velocity; return vel ? { x: vel.x ?? 0, z: vel.z ?? 0 } : null;
  }
  // Apparitions et retraits hors du champ de la caméra : game.render.isVisible(x, y, z, rayon) (Boris). Sans rendu (tests, serveur) : jamais visible.
  const visible = (x, y, z, r = 8) => { try { return game.render?.isVisible?.(x, y, z, r) === true; } catch { return false; } };
  const graph = () => game.terrain?.getRoadGraph?.() ?? null;
  const ready = () => !!(game.vehicles?.spawn && game.vehicles?.get && graph());

  // Ligne de vue de la voiture vers le joueur (raycast de Nils si disponible, sinon on suppose que c'est dégagé).
  function clearLine(v, p) {
    if (!game.physics?.raycastHit) return true;
    const o = { x: v.state.x, y: (v.state.y ?? 0) + 1.2, z: v.state.z };
    const d = Math.hypot(p.x - o.x, p.z - o.z) || 1;
    const hit = game.physics.raycastHit(o, { x: p.x - o.x, y: (p.y + 1) - o.y, z: p.z - o.z }, d, { ignoreVehicleId: v.id });
    return !hit || hit.distance >= d - 3;
  }

  function spawnOne(center, kind = "cruiser") {
    const g = graph();
    const taken = [...units.values()].map(u => game.vehicles.get(u.id)).filter(Boolean);
    const node = pickNodeAround(g, center, cfg.spawnMin, cfg.spawnMax, rng,
      n => taken.every(v => Math.hypot(v.state.x - n.x, v.state.z - n.z) > 12) && !visible(n.x, (n.y ?? 0) + 1, n.z, 10));
    if (!node) return null;
    const driverId = `police-${++counter}`;
    const v = game.vehicles.spawn(kind === "heavy" ? cfg.heavyType : cfg.type, { x: node.x, z: node.z, y: node.y ?? 0, heading: headingTo(node, center), driver: driverId });
    if (!v) return null;
    return registerUnit(v, driverId, "approach", { kind });
  }

  function registerUnit(v, driverId, mode, extra = {}) {
    game.vehicles.setLights?.(v.id, true);
    const u = { id: v.id, driverId, mode, driver: createDriver(), follower: createPathFollower(), repath: 0, age: 0, leaveAge: 0, wreck: 0, patrol: null, arrived: false, siren: false, shooter: createShooter(), ...extra };
    units.set(v.id, u);
    game.emit("police:unit-spawn", { vehicleId: v.id, driverId, kind: extra.blockId ? "roadblock" : (extra.kind || "cruiser") });
    return u;
  }

  // Direction dans laquelle le joueur avance : sa vitesse, sinon le cap de son véhicule. null s'il est à l'arrêt.
  function travelDir() {
    const vel = game.player?.velocity;
    if (vel && Math.hypot(vel.x ?? 0, vel.z ?? 0) > 3) return { x: vel.x, z: vel.z };
    const id = game.state?.get?.("inVehicle");
    const v = id ? game.vehicles.get(id) : null;
    if (v && Math.abs(v.state.vf ?? v.state.speed ?? 0) > 3) { const h = v.state.heading, sgn = (v.state.vf ?? v.state.speed) >= 0 ? 1 : -1; return { x: Math.sin(h) * sgn, z: Math.cos(h) * sgn }; }
    return null;
  }

  // Barrage : une ou deux voitures en travers de la route devant le joueur (GTA V : 3★ une voiture, ensuite plus lourd).
  function spawnBlock(p, dir, stars, allowVisible = false) {
    const g = graph();
    const taken = [...units.values()].map(u => game.vehicles.get(u.id)).filter(Boolean);
    const node = pickNodeAhead(g, p, dir, cfg.blockMin, cfg.blockMax, rng, n => taken.every(v => Math.hypot(v.state.x - n.x, v.state.z - n.z) > 25) && (allowVisible || !visible(n.x, (n.y ?? 0) + 1, n.z, 12)));
    if (!node) return false;
    // axe de la route : le voisin le plus aligné avec la direction du joueur, devant ou derrière (au bout d'une route il n'y a que derrière)
    // ; les voitures se mettent en travers (cap + 90°)
    let best = null, bd = -Infinity;
    for (const { node: nb } of g.neighbors(node.id)) { const l = Math.hypot(nb.x - node.x, nb.z - node.z) || 1; const d = Math.abs(((nb.x - node.x) * dir.x + (nb.z - node.z) * dir.z) / l); if (d > bd) { bd = d; best = nb; } }
    const roadH = best ? headingTo(node, best) : headingTo(p, node);
    const across = roadH + Math.PI / 2, cx = Math.sin(across), cz = Math.cos(across);          // vecteur « en travers »
    const offsets = stars >= 4 ? [-2.4, 2.4] : [1.6];
    const blockId = ++blockCounter;
    for (const o of offsets) {
      const driverId = `police-${++counter}`;
      const v = game.vehicles.spawn(cfg.type, { x: node.x + cx * o, z: node.z + cz * o, y: node.y ?? 0, heading: across, driver: driverId });
      if (v) registerUnit(v, driverId, "block", { blockId, travel: dir });
    }
    game.emit("police:roadblock", { blockId, x: node.x, z: node.z, cars: offsets.length });
    // Herse (si les véhicules de Dante savent crever des pneus sur un segment) : en amont du barrage, côté joueur, en travers de la route.
    if (typeof game.vehicles.puncturesOnSegment === "function" && rng() < (cfg.stripChance[Math.min(stars, cfg.stripChance.length - 1)] || 0)) {
      const ex = Math.sin(roadH), ez = Math.cos(roadH), sgn = (ex * dir.x + ez * dir.z) > 0 ? -1 : 1;   // axe de la route, vers le joueur
      const cxm = node.x + ex * sgn * cfg.stripOffset, czm = node.z + ez * sgn * cfg.stripOffset, hw = cfg.stripWidth / 2;
      const strip = { blockId, a: { x: cxm + cx * hw, z: czm + cz * hw }, b: { x: cxm - cx * hw, z: czm - cz * hw }, age: 0 };
      strips.set(blockId, strip);
      game.emit("police:spikes", { blockId, a: strip.a, b: strip.b });
    }
    return true;
  }

  function removeUnit(u, reason) {
    units.delete(u.id);
    game.vehicles.setSiren?.(u.id, false);
    game.vehicles.remove?.(u.id);
    game.emit("police:unit-remove", { vehicleId: u.id, driverId: u.driverId, reason });
  }

  function pathTo(u, v, x, z) {
    const g = graph();
    const a = g.nearestNode(v.state.x, v.state.z), b = g.nearestNode(x, z);
    u.follower.set(a && b ? findPath(g, a.id, b.id) : null);
  }

  function tick(u, dt, plan, p) {
    const v = game.vehicles.get(u.id);
    if (!v) { units.delete(u.id); return; }
    if (v.state.destroyed) { u.wreck += dt; if (u.wreck > cfg.wreckRemove) removeUnit(u, "wreck"); return; }
    u.age += dt; u.repath -= dt;
    if (u.mode === "block") {
      const passed = (v.state.x - p.x) * u.travel.x + (v.state.z - p.z) * u.travel.z < 0 && Math.hypot(p.x - v.state.x, p.z - v.state.z) > cfg.blockPassed;
      if (police.stars === 0 || police.phase === "idle" || passed) { u.mode = passed && police.stars > 0 ? "chase" : "leave"; u.repath = 0; u.follower.clear(); }
      else {                                                                // il tient sa position, sirène allumée ; les agents sortent quand le joueur approche
        if (!u.siren) { u.siren = true; game.vehicles.setSiren?.(u.id, true); }
        game.vehicles.setInput(u.id, { throttle: 0, brake: 1, steer: 0, handbrake: true });
        return;
      }
    }
    const s = { x: v.state.x, z: v.state.z, heading: v.state.heading, vf: v.state.vf ?? v.state.speed ?? 0 };
    const phase = police.phase, stars = police.stars;
    const cruise = (cfg.speed[Math.min(stars, cfg.speed.length - 1)] || 20) * (u.kind === "heavy" ? cfg.heavySpeed : 1);
    const distP = Math.hypot(p.x - s.x, p.z - s.z);
    let aim = null, speed = cruise, arrive = false, tactical = false;
    const needFoot = plan.delta.foot > 0;

    if (u.mode === "leave" || phase === "idle" || stars === 0) {
      u.mode = "leave"; u.leaveAge += dt;
      if (u.siren) { u.siren = false; game.vehicles.setSiren?.(u.id, false); }
      if (!u.goal || u.repath <= 0) {                       // objectif : un nœud de route loin du joueur
        const g = graph(); const far = pickNodeAround(g, p, cfg.leaveDist + 60, cfg.leaveDist + 400, rng);
        if (far) { u.goal = far; pathTo(u, v, far.x, far.z); }
        u.repath = 6;
      }
      aim = u.follower.next(s.x, s.z) || u.goal; speed = 14;
      const gone = distP > cfg.leaveDist || (u.leaveAge > cfg.leaveMax && distP > 60);
      if (gone && (!visible(s.x, (v.state.y ?? 0) + 1, s.z, 4) || u.leaveAge > cfg.leaveHardCap)) { removeUnit(u, "left"); return; }   // pas de disparition à l'écran
    } else if (phase === "chasing") {
      u.mode = "chase"; u.arrived = false;
      if (distP <= cfg.directDist && clearLine(v, p)) {                  // en vue et proche : on fonce, ou on s'arrête pour faire sortir les agents
        aim = interceptPoint(p, playerVelocity(), s, cruise); u.follower.clear();      // éperonnage : on vise où il sera
        // À 5★ « toute la police éperonne sans retenue » (D3) : seules les unités lourdes s'arrêtent pour faire descendre des agents.
        if (needFoot && (stars < 5 || u.kind === "heavy") && officers.carWantsToStop(u.id) && distP <= cfg.stopForOfficers) { arrive = true; tactical = true; }
      }
      else {
        if (u.repath <= 0 || !u.follower.length) { pathTo(u, v, p.x, p.z); u.repath = cfg.repath; }
        aim = u.follower.next(s.x, s.z) || p;
      }
    } else {                                                  // searching / lost : foncer vers la dernière position connue, puis fouiller autour
      u.mode = "search";
      const lk = police.lastKnown || p;
      if (!u.arrived && Math.hypot(lk.x - s.x, lk.z - s.z) < cfg.arriveDist) u.arrived = true;
      if (!u.arrived) {
        if (u.repath <= 0 || !u.follower.length) { pathTo(u, v, lk.x, lk.z); u.repath = cfg.repath * 2; }
        aim = u.follower.next(s.x, s.z) || lk;
      } else {
        speed = Math.min(cruise, 18);
        if (!u.patrol || Math.hypot(u.patrol.x - s.x, u.patrol.z - s.z) < 15 || u.repath <= 0 && !u.follower.length) {
          const g = graph(); u.patrol = pickNodeAround(g, lk, 0, cfg.searchRadius, rng) || lk;
          pathTo(u, v, u.patrol.x, u.patrol.z); u.repath = 10;
        }
        aim = u.follower.next(s.x, s.z) || u.patrol;
      }
    }
    // Sirène : en poursuite, ou en route vers le dernier endroit où le joueur a été vu.
    const siren = u.mode === "chase" || (u.mode === "search" && !u.arrived);
    if (siren !== u.siren) { u.siren = siren; game.vehicles.setSiren?.(u.id, siren); }
    if (!aim) return;
    game.vehicles.setInput(u.id, u.driver.drive(dt, s, aim, { speed, arrive, stopDist: tactical ? 14 : u.mode === "chase" && u.follower.length === 0 ? 2 : 6 }));
    shoot(u, v, s, p, dt, distP, stars);
  }

  // Tir depuis la voiture (les agents n'ont pas de corps à pied : voir claude/jules.md « Demandes »). Dès 2 étoiles
  // (UNIT_TABLE.shootOnSight), quand le joueur est vivant, à portée et en vue : rafales via game.combat.shootRay (Iris).
  function shoot(u, v, s, p, dt, distP, stars) {
    const status = game.player?.status;
    const weaponId = u.kind === "heavy" ? POLICE_LOADOUT.heavy : (POLICE_LOADOUT.foot[Math.min(stars, 5)] || "pistol");
    const allowed = u.mode !== "leave" && Math.abs(s.vf) >= 2 && !!UNIT_TABLE[Math.min(stars, 5)]?.shootOnSight && status !== "dead" && status !== "arrested" && !!game.combat?.shootRay;
    const los = allowed && distP <= statsFor(weaponId).range && clearLine(v, p);
    if (!u.shooter.update(dt, { weaponId, distance: distP, los, allowed })) return;
    const origin = { x: s.x + Math.sin(s.heading) * 1.2, y: (v.state.y ?? 0) + 1.3, z: s.z + Math.cos(s.heading) * 1.2 };
    const dir = { x: p.x - origin.x, y: (p.y + 1.1) - origin.y, z: p.z - origin.z };
    game.combat.shootRay(u.driverId, weaponId, origin, jitterDirection(dir, aimError(weaponId, distP, s.vf), rng), { ignoreVehicleId: v.id });
  }

  // Herses : retirées quand leur barrage ne tient plus (dépassé, recherche finie) ou après `stripLife` ; sinon, à chaque pas,
  // les pneus qui les croisent crèvent. La police est exclue par l'option `skip` de Dante (#272) : ses voitures ne sont ni crevées,
  // ni signalées, ni touchées. (Avant, je les réparais après coup avec `repair`, qui soignait aussi la carrosserie et le moteur
  // et laissait de fausses crevaisons à ceux qui écoutent `vehicle:tire-burst`.)
  const isPoliceVehicle = (v) => v.type === cfg.type || (typeof v.driver === "string" && v.driver.startsWith("police-"));
  function updateStrips(dt) {
    for (const [id, st] of strips) {
      st.age += dt;
      const held = [...units.values()].some(u => u.mode === "block" && u.blockId === id);
      if (!held || st.age > cfg.stripLife) { strips.delete(id); game.emit("police:spikes-remove", { blockId: id }); continue; }
      for (const hit of game.vehicles.puncturesOnSegment?.(st.a, st.b, { dt, skip: isPoliceVehicle }) || []) {
        game.emit("police:spikes-hit", { blockId: id, vehicleId: hit.vehicleId, tires: hit.tires });
      }
    }
  }

  return {
    update(dt) {
      const p = playerPos(); if (!p) return;
      // L'hélicoptère n'a besoin ni de routes ni de véhicules : il vole même si le reste de la flotte ne peut pas encore agir.
      if (!ready()) { helicopters.update(dt, police.plan({ cruisers: 0, heavy: 0, foot: 0, helicopter: helicopters.count })); return; }
      let nCruisers = 0, nHeavy = 0;
      for (const u of units.values()) if (u.mode !== "leave") { if (u.kind === "heavy") nHeavy++; else nCruisers++; }
      const plan = police.plan({ cruisers: nCruisers, heavy: nHeavy, foot: officers.alive, helicopter: helicopters.count });
      helicopters.update(dt, plan);
      // Place réservée aux barrages (3★ et plus) : un barrage qui attend un emplacement hors champ ne doit pas être affamé par les voitures
      // de poursuite, qui rempliraient sinon tout le plafond du palier.
      const stars = police.stars, phase = police.phase;
      const hunting = stars >= 3 && (phase === "chasing" || phase === "searching");
      const dir = hunting ? travelDir() : null;
      let activeBlocks = 0; { let last = -1; const seen = new Set(); for (const u of units.values()) if (u.mode === "block" && !seen.has(u.blockId)) { seen.add(u.blockId); activeBlocks++; last = u.blockId; } }
      const need = stars >= 4 ? 2 : 1;
      const wantsBlock = !!dir && activeBlocks < (cfg.blocks[Math.min(stars, cfg.blocks.length - 1)] || 0);
      const carRoom = plan.delta.cruisers - (wantsBlock ? need : 0);
      spawnTimer -= dt;
      if ((carRoom > 0 || plan.delta.heavy > 0) && spawnTimer <= 0) {
        const center = police.phase === "chasing" ? p : (police.lastKnown || p);
        spawnOne(center, carRoom > 0 ? "cruiser" : "heavy");      // les voitures d'abord, puis les unités lourdes
        spawnTimer = cfg.spawnEvery;
      }
      for (const kind of ["cruiser", "heavy"]) {
        const delta = kind === "heavy" ? plan.delta.heavy : plan.delta.cruisers;
        if (delta >= 0) continue;                                // trop d'unités : les plus éloignées partent
        const extra = [...units.values()].filter(u => u.mode !== "leave" && (u.kind === "heavy") === (kind === "heavy"))
          .sort((a, b) => { const da = dist2(game.vehicles.get(a.id), p), db = dist2(game.vehicles.get(b.id), p); return db - da; })
          .slice(0, -delta);
        for (const u of extra) u.mode = "leave";
      }
      // Barrages (3★ et plus) : poursuite ou recherche en cours, joueur en mouvement, voitures disponibles dans le plan
      blockTimer -= dt;
      if (blockTimer <= 0 && hunting) {
        if (wantsBlock && plan.delta.cruisers >= need) {
          const now = game.clock?.time ?? 0;
          if (blockSince === null) blockSince = now;
          if (spawnBlock(p, dir, stars, now - blockSince >= cfg.blockVisibleWait)) { blockSince = null; blockTimer = cfg.blockEvery; }
          else blockTimer = 0.5;                                  // aucun emplacement hors champ pour l'instant : on réessaie vite
        } else blockSince = null;
      }
      updateStrips(dt);
      buf.length = 0; for (const u of units.values()) buf.push(u);
      for (let i = 0; i < buf.length; i++) tick(buf[i], dt, plan, p);
      officers.update(dt, plan, () => [...units.values()].filter(u => u.mode !== "leave").map(u => game.vehicles.get(u.id)).filter(v => v && !v.state.destroyed).map(v => ({ id: v.id, x: v.state.x, y: v.state.y ?? 0, z: v.state.z, heading: v.state.heading, vf: v.state.vf ?? 0, kind: units.get(v.id)?.kind })));
    },
    get strips() { return [...strips.entries()].map(([blockId, st]) => ({ blockId, a: { ...st.a }, b: { ...st.b } })); },
    helicopters,
    dispose() { helicopters.dispose(); for (const id of [...strips.keys()]) { strips.delete(id); game.emit("police:spikes-remove", { blockId: id }); } officers.dispose(); for (const u of [...units.values()]) removeUnit(u, "dispose"); },
    officers,
    get count() { return units.size; },
    get units() { return [...units.values()].map(u => ({ id: u.id, driverId: u.driverId, mode: u.mode, kind: u.kind || "cruiser", blockId: u.blockId ?? null })); },
  };
}

const dist2 = (v, p) => v ? (v.state.x - p.x) ** 2 + (v.state.z - p.z) ** 2 : 0;

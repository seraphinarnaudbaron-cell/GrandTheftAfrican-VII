// Gangs et territoires (Luc, #421) : membres, hostilité, déplacements et tirs. Aucun rendu ici.
// Le tir passe par game.combat.shootRay (Iris) ; les membres sont des cibles « gang » via registerTargets.
import { CFG, findCover, nextState } from "./logic.js";
import { createObstacles } from "./obstacles.js";
import { createShooter, aimError, jitterDirection } from "../police/shooting.js";   // logique pure de Jules : lecture seule

export function createGangs(game, { cfg = CFG, rng = Math.random } = {}) {
  const gangs = new Map(), members = new Map();
  let counter = 0, unregister = null, sinceSearch = 0, last = null, speed = 0;
  const ground = (x, z) => game.terrain?.getHeightAt?.(x, z) ?? 0;
  const player = () => { const p = game.player?.position; return p ? { x: p.x, y: p.y ?? ground(p.x, p.z), z: p.z } : null; };
  let walls = null;   // façades lues une fois, dès que le module des bâtiments les fournit
  const facades = () => { if (!walls) { const b = game.vercorsBatiments?.getColliders?.(); if (b?.length) walls = createObstacles(b); } return walls; };
  const ray = (a, b) => {
    const mur = facades()?.segment(a, b) ?? null;
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
    const hit = game.physics?.raycastHit?.(a, { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, d);
    const h = Math.min(hit ? hit.distance : Infinity, mur ?? Infinity);
    return h < d - 0.6 ? h : null;
  };
  const world = { ray, ground, walkable: (x, z) => !facades()?.inside(x, z, cfg.radius) && (game.navigation?.isWalkable?.(x, z) ?? true) };
  const living = (g) => g.ids.map((id) => members.get(id)).filter((m) => m && m.state !== "dead");

  function register() {
    if (unregister || !game.combat?.registerTargets) return;
    unregister = game.combat.registerTargets("gang", {
      getNear: (x, z, r) => [...members.values()].filter((m) => m.state !== "dead" && Math.hypot(m.x - x, m.z - z) <= r).map((m) => ({ id: m.id, x: m.x, y: m.y, z: m.z, state: m.state })),
      damage,
    });
  }
  function provoke(g, why) { if (g.hostile) return; g.hostile = true; game.emit("gang:hostile", { id: g.id, why }); }
  function damage(id, amount, by) {
    const m = members.get(id);
    if (!m || m.state === "dead" || String(by).startsWith("gang-")) return false;    // pas de tir ami
    m.hp -= amount; provoke(gangs.get(m.gangId), "hit");
    if (m.hp > 0) return false;
    m.hp = 0; m.state = "dead"; m.t = 0; game.emit("gang:member-down", { id, gangId: m.gangId, by: by ?? null, x: m.x, z: m.z });
    return true;
  }

  // Crée un gang autour de `center`. La taille passe par le budget commun (game.budget, comme les piétons de Hugo).
  function spawnGang({ center, size = 4, radius = cfg.territoryRadius }) {
    register();
    const n = Math.round(game.budget?.allow ? game.budget.allow(size, { min: Math.min(3, size) }) : size);
    const g = { id: `territoire-${gangs.size + 1}`, center: { x: center.x, z: center.z }, radius, hostile: false, ids: [] };
    gangs.set(g.id, g);
    for (let i = 0; g.ids.length < n && i < n * 12; i++) {
      const a = rng() * Math.PI * 2, r = 2 + rng() * 6, x = center.x + Math.sin(a) * r, z = center.z + Math.cos(a) * r;
      if (!world.walkable(x, z)) continue;
      const m = { id: `gang-${++counter}`, gangId: g.id, x, z, y: ground(x, z), heading: a, hp: cfg.hp, state: "idle", t: 0, cover: null, shooter: createShooter(), weaponId: cfg.weaponId };
      members.set(m.id, m); g.ids.push(m.id);
    }
    return g;
  }

  // Abri inatteignable : on le note pour que la recherche suivante en choisisse un autre.
  function reject(m) { if (m.cover) m.bad = [...(m.bad || []).slice(-5), m.cover]; m.cover = null; m.path = null; m.stuck = 0; }

  function step(m, to, dt, speed = cfg.runSpeed) {
    const dx = to.x - m.x, dz = to.z - m.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return;
    const s = Math.min(speed * dt, d), want = { x: m.x + (dx / d) * s, y: m.y, z: m.z + (dz / d) * s };
    const r = game.physics?.resolveCapsule?.({ x: m.x, y: m.y, z: m.z }, want, { radius: cfg.radius, height: cfg.height }) || want;
    if (facades()?.inside(r.x, r.z, cfg.radius) && !facades().inside(m.x, m.z, cfg.radius)) { r.x = m.x; r.z = m.z; }   // pas à travers une façade
    // bloqué contre un mur : on oublie cet abri, la prochaine recherche en choisira un autre
    if (Math.hypot(r.x - m.x, r.z - m.z) < s * 0.3) { m.stuck = (m.stuck || 0) + dt; if (m.stuck > 1) reject(m); } else m.stuck = 0;
    m.x = r.x; m.z = r.z; m.y = ground(m.x, m.z); m.heading = Math.atan2(dx, dz);
  }
  // Chemin vers l'abri avec la navigation de Cy (calcul étalé sur plusieurs pas) ; sans elle, ligne droite.
  function follow(m, dt) {
    const goal = m.cover;
    if (m.path?.goal !== goal) m.path = { goal, i: 1, search: game.navigation?.findPath?.({ x: m.x, z: m.z }, { x: Math.round(goal.x), z: Math.round(goal.z) }, { maxNodes: 600 }) || null };
    const s = m.path.search;
    if (s?.status === "running") s.step(40);
    if (s && s.status !== "running" && !s.path) return reject(m);   // aucun chemin
    const pts = s?.path;
    while (pts && m.path.i < pts.length - 1 && Math.hypot(pts[m.path.i].x - m.x, pts[m.path.i].z - m.z) < 0.6) m.path.i++;
    step(m, pts && m.path.i < pts.length - 1 ? pts[m.path.i] : goal, dt);
  }

  function fire(m, p, dt) {
    const g = gangs.get(m.gangId);
    const from = { x: m.x, y: m.y + cfg.eyeY, z: m.z }, to = { x: p.x, y: p.y + 1.1, z: p.z }, dist = Math.hypot(p.x - m.x, p.z - m.z);
    const los = ray(from, to) === null;
    m.heading = Math.atan2(p.x - m.x, p.z - m.z);
    if (m.shooter.update(dt, { weaponId: m.weaponId, distance: dist, los, allowed: !!game.combat?.shootRay && !g.gap })) {
      g.gap = cfg.gangShotGap;
      game.combat.shootRay(m.id, m.weaponId, from, jitterDirection({ x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, aimError(m.weaponId, dist, speed) * cfg.aimMul, rng));
      game.emit("gang:shot", { id: m.id });
    }
  }

  function update(dt) {
    register();
    const p = player(); if (!p) return;
    sinceSearch++;
    // vitesse du joueur (m/s) : les tirs sont moins précis sur une cible rapide ; un saut (téléportation) ne compte pas
    const v = last && dt > 0 ? Math.hypot(p.x - last.x, p.z - last.z) / dt : 0;
    speed = v > 60 ? 0 : v; last = { x: p.x, z: p.z };
    const dead = game.player?.status && game.player.status !== "alive";
    for (const g of gangs.values()) {
      if (g.hostile && (dead || Math.hypot(p.x - g.center.x, p.z - g.center.z) > cfg.leashRadius)) { g.hostile = false; game.emit("gang:calm", { id: g.id }); }
      const alive = living(g).length;
      g.gap = Math.max(0, (g.gap || 0) - dt);
      for (const id of g.ids) {
        const m = members.get(id); if (!m) continue;
        m.t += dt; m.wait = Math.max(0, (m.wait || 0) - dt);
        if (m.state === "dead") { if (m.t > 20) members.delete(id); continue; }
        // une seule recherche d'abri tous les `searchEvery` pas (rayons : poste le plus cher)
        // le joueur a bougé : un abri qui ne coupe plus la vue est abandonné (un rayon par seconde et par membre)
        m.check = (m.check ?? rng() * cfg.coverCheck) - dt;
        if (g.hostile && m.cover && m.check <= 0) { m.check = cfg.coverCheck; if (ray({ x: m.cover.x, y: ground(m.cover.x, m.cover.z) + cfg.chestY, z: m.cover.z }, { x: p.x, y: p.y + cfg.eyeY, z: p.z }) === null) reject(m); }
        if (g.hostile && !m.cover && m.state !== "flee" && !m.wait && sinceSearch >= cfg.searchEvery) {
          sinceSearch = 0; m.t = 0;
          m.cover = findCover(m, p, world, [...living(g).filter((o) => o !== m && o.cover).map((o) => o.cover), ...(m.bad || [])], cfg);
          if (!m.cover) m.wait = cfg.retryAfter;   // rien trouvé : pas de rayons à chaque pas
        }
        const state = nextState(m, { hostile: g.hostile, alive, total: g.ids.length }, cfg);
        if (state !== m.state) { m.state = state; m.t = 0; if (state === "move" || state === "idle") m.shooter = createShooter(); }
        const d = Math.hypot(p.x - m.x, p.z - m.z);
        if (state === "move") { if (m.cover) follow(m, dt); }
        else if (state === "peek") { step(m, m.cover.peek, dt); fire(m, p, dt); }
        else if (state === "hide") step(m, m.cover, dt);
        else if (state === "advance") { if (d > 18) step(m, p, dt); fire(m, p, dt); }
        else if (state === "flee") { step(m, { x: m.x * 2 - p.x, z: m.z * 2 - p.z }, dt); if (d > cfg.fleeDist) members.delete(id); }
      }
    }
  }

  // Le joueur tire dans le territoire : le gang réagit.
  function onShot(pos) { for (const g of gangs.values()) if (pos && Math.hypot(pos.x - g.center.x, pos.z - g.center.z) <= g.radius) provoke(g, "shot"); }

  // Ce point offre-t-il un abri face à `threat` ? (sert à choisir l'emplacement du scénario)
  const hasCover = (at, threat) => !!findCover(at, threat, world, [], cfg);

  return { playerSpeed: () => speed, hasCover, spawnGang, update, damage, onShot, provoke: (id) => gangs.has(id) && provoke(gangs.get(id), "api"),
    list: () => [...members.values()], gangs: () => [...gangs.values()],
    dispose() { unregister?.(); unregister = null; members.clear(); gangs.clear(); } };
}

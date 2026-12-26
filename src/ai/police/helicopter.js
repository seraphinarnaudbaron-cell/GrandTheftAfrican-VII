// Hélicoptère de police scripté (non pilotable, pas dans le catalogue de Dante : « un hélicoptère de police scripté, à construire
// de ton côté » — Dante, #181). L'état est tenu ICI ; Boris / Paco l'affichent avec `list()` (position, cap, projecteur).
// Il arrive de loin, tourne autour du joueur (poursuite) ou de la dernière position connue (recherche), le voit depuis
// le ciel (c'est lui qui rend la recherche difficile à semer), et tire à partir de 3 étoiles. Il ne peut pas être abattu
// (les cibles d'Iris sont des capsules de piéton) : `aircraft_downed` n'a donc toujours pas de cible.

import { sightFactor } from "./sight.js";
import { createShooter, aimError, jitterDirection } from "./shooting.js";
import { POLICE_LOADOUT } from "./units.js";

export const HELI = {
  altitude: 45,          // m au-dessus du sol
  climb: 8,              // m/s
  speed: 42,             // m/s en vol
  orbitRadius: 35,       // m autour de la cible
  searchRadius: 70,      // m autour de la dernière position connue (recherche) : balayage plus large
  spawnMin: 300, spawnMax: 450,
  sightRange: 160,       // m (horizontal) à laquelle il voit le joueur
  fireStars: 3,          // il tire à partir de ce niveau (GTA V, recherche D3 : « hélicoptère avec tireurs d'élite » à 3★)
  fireRange: 75,         // m (distance réelle) : sous la portée du fusil d'assaut d'Iris, avec un tir déjà imprécis
  sniperAim: 1.6,        // s : durée totale d'une visée du tireur d'élite (3★)
  sniperLock: 0.7,       // s (fin de la visée) : le point visé est figé, le joueur esquive en bougeant
  sniperPause: 3,        // s entre deux tirs de précision
  aimBody: 1.1,          // m au-dessus des pieds : hauteur où la balle doit entrer dans le corps (tête au-delà de ~1,5 m : dégâts ×2,5)
  leaveMax: 30,          // s avant retrait forcé d'un hélicoptère qui repart
  leaveDist: 500,        // m : retiré au-delà (sauf s'il est encore à l'écran, jusqu'à `leaveHardCap`)
  leaveHardCap: 90,      // s : retrait forcé même à l'écran
};

let counter = 0;

export function createHelicopters(game, police, opts = {}) {
  const cfg = { ...HELI, ...opts };
  const rng = opts.rng || Math.random;
  const list = new Map();
  let spawnTimer = 0;

  const playerPos = () => { const p = game.player?.position; return p ? { x: p.x, y: p.y ?? 0, z: p.z } : null; };
  const ground = (x, z) => { const h = game.terrain?.getHeightAt?.(x, z); return typeof h === "number" ? h : 0; };
  const visible = (x, y, z, r) => { try { return game.render?.isVisible?.(x, y, z, r) === true; } catch { return false; } };   // Boris : champ de la caméra
  const alive = () => [...list.values()].filter(h => h.mode !== "leave");

  function lineClear(h, p) {
    if (!game.physics?.raycastHit) return true;
    const d = Math.hypot(p.x - h.x, p.y + 1 - h.y, p.z - h.z) || 1;
    const hit = game.physics.raycastHit({ x: h.x, y: h.y, z: h.z }, { x: p.x - h.x, y: (p.y + 1) - h.y, z: p.z - h.z }, d, {});
    return !hit || hit.distance >= d - 3;                          // un toit, un pont ou un tunnel coupe la vue
  }

  function spawn(p) {
    let a, r, x, z;                                                         // on essaie jusqu'à 8 directions pour apparaître hors du champ de la caméra
    for (let k = 0; k < 8; k++) {
      a = rng() * Math.PI * 2; r = cfg.spawnMin + rng() * (cfg.spawnMax - cfg.spawnMin);
      x = p.x + Math.cos(a) * r; z = p.z + Math.sin(a) * r;
      if (!visible(x, ground(x, z) + cfg.altitude, z, 25)) break;
    }
    const h = { id: `heli-${++counter}`, x, z, y: ground(x, z) + cfg.altitude, heading: Math.atan2(p.x - x, p.z - z), mode: "approach", angle: a, age: 0, spot: null, sees: false, shooter: createShooter() };
    list.set(h.id, h);
    game.emit("police:helicopter-spawn", { id: h.id, x, y: h.y, z });
    return h;
  }

  function remove(h, reason) { list.delete(h.id); game.emit("police:helicopter-remove", { id: h.id, reason }); }

  // Tireur d'élite : il suit le joueur, fige son point de visée (montré par le projecteur), puis tire là, sans dispersion.
  // Rester immobile = touché ; bouger pendant le verrouillage = esquivé. Perdre la vue annule la visée.
  function snipe(h, dt, p, canAim, weaponId) {
    if (!canAim) { h.aim = null; return; }
    if (h.pause > 0) { h.pause -= dt; return; }
    const a = h.aim || (h.aim = { t: 0, x: p.x, y: p.y, z: p.z, locked: false });
    a.t += dt;
    if (!a.locked) {
      a.x = p.x; a.y = p.y; a.z = p.z;
      if (a.t >= cfg.sniperAim - cfg.sniperLock) { a.locked = true; game.emit("police:helicopter-aim", { id: h.id, x: a.x, y: a.y, z: a.z, delay: cfg.sniperLock }); }
      return;
    }
    if (a.t < cfg.sniperAim) return;
    const from = { x: h.x, y: h.y - 1, z: h.z };
    const d = Math.hypot(a.x - from.x, a.y + aimHeight(from, a) - from.y, a.z - from.z) || 1;
    game.combat.shootRay(h.id, weaponId, from, { x: (a.x - from.x) / d, y: (a.y + aimHeight(from, a) - from.y) / d, z: (a.z - from.z) / d }, { spreadMul: 0 });
    h.aim = null; h.pause = cfg.sniperPause;
  }

  // Tir plongeant : la balle entre dans la capsule (rayon ~0,35 m) au-dessus du point visé, d'autant plus que le tir est raide.
  // On vise donc plus bas pour que l'entrée reste au torse.
  const aimHeight = (from, to) => Math.min(cfg.aimBody, Math.max(0.05,
    cfg.aimBody - 0.35 * (from.y - to.y - cfg.aimBody) / Math.max(1, Math.hypot(to.x - from.x, to.z - from.z))));

  function tick(h, dt, p, stars, phase) {
    h.age += dt;
    const focus = phase === "chasing" ? p : (police.lastKnown || p);       // poursuite : le joueur ; recherche : dernière position connue
    if (stars === 0 && h.mode !== "leave") h.mode = "leave";
    let tx, tz, speed = cfg.speed;
    if (h.mode === "leave") {
      h.leaveAge = (h.leaveAge || 0) + dt;
      const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1;
      tx = h.x + (dx / d) * 200; tz = h.z + (dz / d) * 200;
      if ((d > cfg.leaveDist || h.leaveAge > cfg.leaveMax) && (!visible(h.x, h.y, h.z, 15) || h.leaveAge > cfg.leaveHardCap)) { remove(h, "left"); return; }
    } else {
      const R = phase === "chasing" ? cfg.orbitRadius : cfg.searchRadius;
      const dFocus = Math.hypot(focus.x - h.x, focus.z - h.z);
      if (h.mode === "approach" && dFocus <= R * 1.4) { h.mode = "orbit"; h.angle = Math.atan2(h.z - focus.z, h.x - focus.x); }
      if (h.mode === "orbit") {
        h.angle += (cfg.speed * 0.7 / R) * dt;                           // il tourne un peu moins vite qu'il ne vole
        tx = focus.x + Math.cos(h.angle) * R; tz = focus.z + Math.sin(h.angle) * R;
      } else { tx = focus.x; tz = focus.z; }
    }
    const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz);
    if (d > 0.01) { const step = Math.min(speed * dt, d); h.x += (dx / d) * step; h.z += (dz / d) * step; }
    const wantY = ground(h.x, h.z) + cfg.altitude + (h.mode === "leave" ? 40 : 0);
    h.y += Math.max(-cfg.climb * dt, Math.min(cfg.climb * dt, wantY - h.y));
    h.heading = Math.atan2(focus.x - h.x, focus.z - h.z);                    // le nez vers ce qu'il observe
    h.sees = h.mode !== "leave" && Math.hypot(p.x - h.x, p.z - h.z) <= cfg.sightRange * sightFactor(game) && lineClear(h, p);
    h.spot = h.mode === "leave" ? null : (h.sees ? { x: p.x, y: p.y, z: p.z } : { x: focus.x, y: ground(focus.x, focus.z), z: focus.z });

    // Tir (4★ et plus) : il vise le joueur qu'il voit, avec une imprécision de vol stationnaire (jamais mortel d'un coup).
    const status = game.player?.status;
    const allowed = stars >= cfg.fireStars && h.sees && status !== "dead" && status !== "arrested" && !!game.combat?.shootRay;
    const dist3 = Math.hypot(p.x - h.x, p.y + 1 - h.y, p.z - h.z);
    const marksman = stars < 4;                                           // 3★ : tireurs d'élite ; 4★ et plus : rafales
    const weaponId = marksman ? POLICE_LOADOUT.marksman : POLICE_LOADOUT.helicopter;
    if (marksman) {
      h.shooter.reset();
      snipe(h, dt, p, allowed && dist3 <= cfg.fireRange, weaponId);
      if (h.aim) h.spot = { x: h.aim.x, y: h.aim.y, z: h.aim.z };            // le projecteur annonce où le tir tombera
      return;
    }
    h.aim = null;
    if (h.shooter.update(dt, { weaponId, distance: Math.min(dist3, 40), los: allowed && dist3 <= cfg.fireRange, allowed })) {
      const dir = { x: p.x - h.x, y: (p.y + aimHeight(h, p)) - h.y, z: p.z - h.z };
      game.combat.shootRay(h.id, weaponId, { x: h.x, y: h.y - 1, z: h.z }, jitterDirection(dir, aimError(weaponId, dist3, cfg.speed), rng));
    }
  }

  return {
    // plan : { target: { helicopter } }
    update(dt, plan) {
      const p = playerPos(); if (!p) return;
      const stars = police.stars, phase = police.phase;
      spawnTimer -= dt;
      if (stars > 0 && spawnTimer <= 0 && alive().length < (plan?.target?.helicopter ?? 0)) { spawn(p); spawnTimer = 4; }
      const extra = alive().length - (plan?.target?.helicopter ?? 0);
      if (extra > 0 && stars > 0) alive().sort((a, b) => Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z)).slice(0, extra).forEach(h => { h.mode = "leave"; });
      for (const h of [...list.values()]) tick(h, dt, p, stars, phase);
    },
    // Un hélicoptère voit-il ce point ? (la police l'utilise comme source de vue)
    sees: () => [...list.values()].some(h => h.sees),
    list: () => [...list.values()].map(h => ({ id: h.id, x: h.x, y: h.y, z: h.z, heading: h.heading, mode: h.mode, sees: h.sees, spot: h.spot ? { ...h.spot } : null, aim: h.aim ? { x: h.aim.x, y: h.aim.y, z: h.aim.z, locked: h.aim.locked } : null })),
    get count() { return alive().length; },
    get total() { return list.size; },
    clear(reason = "clear") { for (const h of [...list.values()]) remove(h, reason); },
    dispose() { this.clear("dispose"); },
  };
}

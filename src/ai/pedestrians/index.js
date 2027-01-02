// Piétons (Hugo). Population autour du joueur, marche sur trottoirs, feux, réactions.
// Brancher (chef) : game.register("pedestrians", pedestrians, { deps: ["terrain"] });
// Pose game.pedestrians (API dans claude/hugo.md). Logique sans Three.js ; le maillage
// provisoire (capsules instanciées) n'est créé que si game.render.scene existe.
import { createNetwork } from "./network.js";
import { makeAgent, stepAgent, startFlee, kill, freeSeat } from "./agent.js";
import { skeletonOffset, THRESHOLD as SKELETON_THRESHOLD } from "./skeleton-check.js";

const DEFAULTS = {
  maxPeds: 40, spawnMin: 35, spawnMax: 110, despawnRadius: 140, seed: 4242,
  // Secteurs habités que le terrain classe « campagne » (carte Vercors seulement). E2, tâche de d2 (#786) : sans cela, 2 piétons visés pour tout le secteur. 0,3 = bourg rural, à ajuster.
  vercorsAreas: [{ minX: 400, maxX: 800, minZ: -800, maxZ: -400, density: 0.3 }],
  dormantRecycle: 10, // s : un piéton figé (au-delà de lodDistance) aussi longtemps est retiré, sinon la foule s'accumule entre 100 et 140 m et les rues se vident
  models: true, modelRadius: 100, maxModels: 40, modelVariety: 8, modelVarietyMax: 24, modelVarietyEvery: 30, // puis un modèle de plus toutes les 30 s, 24 au plus : les modèles chargés restent en mémoire (#762)
  // modelVariety : nombre de modèles différents que la foule demande à charger (#615)
   // models : personnages importés (MakeHuman, game.zinedine.assets) pour les piétons à moins de 100 m, 40 au plus (avant : 12 à 25 m) ; coût de rendu NON mesuré (#246)
  characters: false, characterRadius: 25, maxCharacters: 12, // characters : rig procédural de Paco (même corps que le joueur) ; désactivé : il remplaçait les modèles MakeHuman par des clones du joueur
  groupChance: 0.35, // part des discussions qui accueillent un troisième piéton
  photoTypes: ["sport_coupe"], photoRadius: 14, photoChance: 0.12, // une voiture de ces types, en bon état, attire les photographes
  watchChance: 0.5, watchRadius: 45, // un accident (vehicle:crash) fait s'arrêter pour regarder une partie des piétons à distance sûre
  spawnPerTick: 2, spawnBurst: 8, burstDeficit: 10, // apparitions par contrôle de 0,5 s ; en rafale quand il manque au moins burstDeficit piétons (après une téléportation, un respawn)
  sitChance: 0.04, benchReach: 8, lodNear: 70, lodDistance: 100, // < lodNear : simulation complète ; jusqu'à lodDistance : 1 pas sur 4 ; au-delà : dormant (figé)
  mesh: true, panicRadius: 40, fleeTime: [8, 14], deadLifetime: 20,
  rainThreshold: 0.3, rainPace: 1.6, rainDensityDrop: 0.5, // pluie (state "rain" d'Opale) : à partir du seuil, pas pressé et fin des pauses ; population réduite en proportion (moitié à pluie 1)
  threatEvents: ["weapon:fire", "combat:explosion", "vehicle:explode", "vehicle:crash"], // noms confirmés par Iris et Dante
  aimRadius: 12, // un joueur qui vise (player:aim) fait fuir les piétons à moins de 12 m
  hurryCarDistance: 14, hurryCarSpeed: 3, detourMax: 2.2, holdMax: 4, parkedSpeed: 1.5, vehicleRadius: 2, playerRadius: 0.9, // évitement : voitures presque à l'arrêt et joueur repoussent les piétons
};

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Facteur d'heure : creux la nuit, plein le jour, un peu moins le soir. */
export function hourFactor(h) {
  const pts = [[0, 0.1], [5, 0.1], [7, 0.5], [9, 1], [17, 1], [20, 0.7], [23, 0.25], [24, 0.1]];
  for (let i = 1; i < pts.length; i++) {
    if (h <= pts[i][0]) { const [h0, v0] = pts[i - 1], [h1, v1] = pts[i]; return v0 + ((h - h0) / (h1 - h0)) * (v1 - v0); }
  }
  return 0.1;
}

const posOf = (o) => (o && (o.position || o)) || null;

export function createPedestrianSystem(game, options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const rng = mulberry32(opts.seed);
  let net = null, nextId = 1, focus = null, forcedFocus = null, clock = 0, manageT = 0, frame = 0;
  let desired = opts.maxPeds, maxPeds = opts.maxPeds, threatT = 0;
  const peds = new Map();
  const stats = { spawned: 0, removed: 0, scared: 0, killed: 0, dormant: 0, seated: 0, models: 0 };
  const offs = [];
  let mesh = null, THREE = null, tmp = null, tmpColor = null;

  const emit = (n, d) => game.emit && game.emit(n, d);
  const terrain = () => game.terrain || (game.get && game.get("terrain"));

  function setRoadGraph(graph) { crossCache.clear(); net = graph ? createNetwork(graph, opts.network) : null; if (net) { for (const p of [...peds.values()]) remove(p.id); } }

  function readFocus() {
    if (forcedFocus) return forcedFocus;
    try {
      const vid = game.state && game.state.get("inVehicle");
      if (vid && game.vehicles && game.vehicles.get) {
        const v = game.vehicles.get(vid); const p = v && (v.state && (v.state.position || v.state));
        if (p && Number.isFinite(p.x)) return { x: p.x, z: p.z };
      }
      const p = posOf(game.player);
      if (p && Number.isFinite(p.x)) return { x: p.x, z: p.z };
    } catch { /* ignore */ }
    if (focus) return focus;
    const t = terrain();
    if (t && t.getSpawnPoints) { const sp = t.getSpawnPoints().player; if (sp) return { x: sp.x, z: sp.z }; }
    return null;
  }

  const hour = () => (game.state && game.state.get("hour")) ?? (game.environment && game.environment.hour) ?? 12;
  const rainNow = () => Math.min(1, Math.max(0, Number(game.state && game.state.get("rain")) || 0));
  const areas = []; // densités déclarées par d'autres modules (addDensityArea, #631) : un village classé « campagne » par le terrain peut ainsi être peuplé
  let vercorsDone = false;
  const zoneDensity = (x, z) => {
    let d = 1; const t = terrain();
    if (!vercorsDone && t && t.map) { vercorsDone = true; if (String(t.map.name).startsWith("Vercors")) areas.push(...opts.vercorsAreas); } try { const i = t && t.getZoneInfo && t.getZoneInfo(x, z); if (i) d = i.pedestrians; } catch { /* sans zone */ }
    for (const a of areas) if (x >= a.minX && x <= a.maxX && z >= a.minZ && z <= a.maxZ && a.density > d) d = a.density;
    return d;
  };

  // getSignalHeads parcourt tous les feux et alloue à chaque appel : la réponse est gardée 0,15 s par (nœud, branche).
  const crossCache = new Map();
  function canCross(nodeId, edgeId) {
    const key = nodeId * 1048576 + edgeId, c = crossCache.get(key);
    if (c && clock - c.t < 0.15 && clock >= c.t) return c.v;
    const v = canCrossNow(nodeId, edgeId);
    if (c) { c.t = clock; c.v = v; } else crossCache.set(key, { t: clock, v });
    return v;
  }
  function canCrossNow(nodeId, edgeId) {
    const tr = game.traffic;
    if (!tr || !tr.getSignalHeads) return true;
    const n = net.nodes.get(nodeId);
    const heads = tr.getSignalHeads(n.x, n.z, 3).filter((h) => h.nodeId === nodeId);
    if (!heads.length) return true;
    for (const h of heads) {
      const ap = h.approaches.find((a) => a.edgeId === edgeId);
      if (ap) return h.states[ap.axis] === "red"; // voitures de la route traversée à l'arrêt
    }
    return true;
  }

  function spawnOne() {
    if (!net || !focus || !net.edges.size) return false;
    const list = [...net.edges.values()];
    for (let tries = 0; tries < 12; tries++) {
      const e = list[Math.floor(rng() * list.length)];
      const t = rng() * e.length;
      const x = e.ax + e.ux * t, z = e.az + e.uz * t;
      const d = Math.hypot(x - focus.x, z - focus.z);
      if (d < opts.spawnMin || d > opts.spawnMax) continue;
      if (rng() > zoneDensity(x, z)) continue;
      const city = game.city;
      if (city && city.isInsideBuilding && city.isInsideBuilding(x, z, 0.5)) continue;
      const p = makeAgent(nextId++, net, rng, e.id, t);
      peds.set(p.id, p); stats.spawned++;
      emit("ped:spawn", { id: p.id, x: p.x, z: p.z });
      return true;
    }
    return false;
  }

  // Bancs (Fidel : game.city.getProps(), type "bench") : des piétons s'y assoient, un seul par banc.
  let benches = null;
  const loadBenches = () => {
    const c = game.city;
    if (!c || !c.getProps) return [];
    try { return (c.getProps() || []).filter((q) => q && q.type === "bench" && Number.isFinite(q.x + q.z)).map((q) => ({ x: q.x, y: Number.isFinite(q.y) ? q.y : 0, z: q.z, heading: q.heading || 0, taken: null })); } catch { return []; }
  };
  function seat() {
    if (benches === null) { if (!game.city) return; benches = loadBenches(); }
    if (!benches.length || !focus) return;
    for (const p of peds.values()) {
      if (p.state !== "walk" || p.crossing || p.via || p.bold || rng() > opts.sitChance) continue;
      if (Math.hypot(p.x - focus.x, p.z - focus.z) > opts.lodNear) continue;
      let best = null, bd = opts.benchReach;
      for (const b of benches) { if (b.taken !== null) continue; const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd) { bd = d; best = b; } }
      if (!best) continue;
      best.taken = p.id; p.sit = best; p.state = "idle"; p.idleKind = "sit"; p.speed = 0; p.timer = 20 + rng() * 40; p.face = null;
    }
  }

  function remove(id) {
    const gone = peds.get(id); freeSeat(gone || {}); dropCharacter(gone);
    if (peds.delete(id)) { stats.removed++; emit("ped:remove", { id }); }
  }

  function manage() {
    if (!net) return;
    const rain = rainNow();
    const base = maxPeds * hourFactor(hour()) * (focus ? zoneDensity(focus.x, focus.z) : 1) * (1 - opts.rainDensityDrop * rain);
    desired = Math.round(game.budget && game.budget.allow ? game.budget.allow(base, { min: Math.min(6, base) }) : base);
    for (const p of [...peds.values()]) {
      if (p.state === "dead" ? p.timer <= 0 : focus && Math.hypot(p.x - focus.x, p.z - focus.z) > opts.despawnRadius) remove(p.id);
    }
    const living = () => [...peds.values()].filter((p) => p.state !== "dead").length;
    let n = living();
    if (n > desired) { // surplus : retire d'abord les plus loin, hors de la vue proche
      const far = [...peds.values()].filter((p) => p.state !== "dead").sort((a, b) => Math.hypot(b.x - focus.x, b.z - focus.z) - Math.hypot(a.x - focus.x, a.z - focus.z));
      for (const p of far) { if (n <= desired) break; if (Math.hypot(p.x - focus.x, p.z - focus.z) > (rain > 0 ? opts.lodNear : opts.spawnMin)) { remove(p.id); n--; } } // sous la pluie, on ne retire que hors de la vue proche
    }
    const perTick = desired - n >= opts.burstDeficit ? opts.spawnBurst : opts.spawnPerTick;
    for (let i = 0; i < perTick && n < desired; i++) if (spawnOne()) n++;
  }

  /** Effraie les piétons dans le rayon. Renvoie le nombre de piétons touchés. */
  function scare(x, z, radius = opts.panicRadius, kind = "danger") {
    if (!net) return 0;
    let n = 0;
    for (const p of peds.values()) {
      if (p.state === "dead") continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > radius) continue;
      emit("ped:witness", { id: p.id, x: p.x, z: p.z, kind, source: { x, z }, distance: d });
      if (p.bold && d > 8 && p.state !== "flee") { p.state = "idle"; p.idleKind = "watch"; p.timer = 5; p.speed = 0; p.face = { x, z }; continue; }
      startFlee(p, net, x, z, opts.fleeTime[0] + rng() * (opts.fleeTime[1] - opts.fleeTime[0]));
      emit("ped:flee", { id: p.id, x: p.x, z: p.z, kind }); n++;
    }
    stats.scared += n;
    return n;
  }

  function damage(id, amount, by) {
    const p = peds.get(id); if (!p || p.state === "dead") return false;
    p.hp -= amount;
    if (p.hp <= 0) { kill(p, opts.deadLifetime); stats.killed++; emit("ped:killed", { id, x: p.x, y: p.y, z: p.z, by }); scare(p.x, p.z, 30, "death"); return true; }
    startFlee(p, net, p.x - Math.sin(p.heading), p.z - Math.cos(p.heading), 10);
    return false;
  }

  function getNear(x, z, r) {
    const out = [];
    for (const p of peds.values()) if (Math.hypot(p.x - x, p.z - z) <= r) out.push({ id: p.id, x: p.x, y: p.y, z: p.z, state: p.state, hp: p.hp, heading: p.heading });
    return out;
  }

  function obstacles(list) { // Gaia : les piétons sur la chaussée arrêtent les voitures
    for (const p of peds.values()) {
      if (p.state === "dead" || !p.onRoad) continue;
      const sp = p.dormant || p.state === "wait" || p.state === "idle" ? 0 : p.speed; // un piéton figé est annoncé immobile
      list.push({ id: "ped-" + p.id, x: p.x, z: p.z, vx: sp ? Math.sin(p.heading) * sp : 0, vz: sp ? Math.cos(p.heading) * sp : 0, speed: sp, len: 0.6, w: 0.6, dormant: !!p.dormant });
    }
  }

  // --- Séparation locale : les piétons proches se repoussent doucement (grille de 3 m).
  const SEP = 0.8;
  // Obstacles dynamiques : voitures presque à l'arrêt (garées) et joueur, rafraîchis toutes les 0,5 s.
  const dynObst = [];
  function refreshObstacles() {
    dynObst.length = 0;
    if (!focus) return;
    const list = game.vehicles && game.vehicles.list && game.vehicles.list();
    if (list) for (const v of list) {
      const st = v && v.state;
      if (!st || !Number.isFinite(st.x + st.z) || Math.abs(st.speed || 0) > opts.parkedSpeed) continue;
      if (Math.hypot(st.x - focus.x, st.z - focus.z) > opts.lodNear + 10) continue;
      dynObst.push({ x: st.x, z: st.z, r: opts.vehicleRadius });
    }
    dynObst.push({ x: focus.x, z: focus.z, r: opts.playerRadius });
  }
  // Contournement : un obstacle devant (voiture à l'arrêt, joueur) fait décaler le piéton du côté libre, en restant sur le trottoir ;
  // si ce côté n'existe pas, il attend (au plus holdMax s), puis la poussée prend le relais.
  function avoid(p, dt) {
    let tx = 0, tz = 0;
    if (p.state === "walk" && !p.via && !p.crossing && p.speed > 0) {
      const e = net && net.edges.get(p.edge); // sens de marche = celui de l'arête (le cap du corps tourne pendant le contournement)
      const hx = e ? e.ux * p.dir : Math.sin(p.heading), hz = e ? e.uz * p.dir : Math.cos(p.heading);
      for (const o of dynObst) {
        const rx = o.x - p.x, rz = o.z - p.z, ahead = rx * hx + rz * hz;
        if (ahead < -0.2 || ahead > o.r + 2.2) continue;
        const lat = rx * hz - rz * hx; // > 0 : l'obstacle est à droite du sens de marche
        if (Math.abs(lat) > o.r + 0.6) continue;
        const need = Math.min(opts.detourMax, o.r + 0.6 - Math.abs(lat)); // décalage nécessaire pour passer à côté
        let side = lat > 0 ? -1 : 1;
        if (Math.abs(lat) < 0.15) side = p.id % 2 ? 1 : -1;
        const ox = hz * side, oz = -hx * side; // vecteur unitaire vers le côté choisi
        let free = need < opts.detourMax;
        if (free && e) { // ne pas finir sur la chaussée : le décalage ne doit pas rapprocher du milieu de la route au-delà du trottoir
          const lateral = Math.abs(-(p.x + ox * need - e.ax) * e.uz + (p.z + oz * need - e.az) * e.ux);
          free = lateral >= e.width / 2 + 0.3;
        }
        if (free) { tx = ox * need; tz = oz * need; p.waitObst = 0; }
        else {
          p.waitObst = (p.waitObst || 0) + dt;
          if (p.waitObst < opts.holdMax) p.hold = 0.15;
          else { const full = o.r + 0.6 - Math.abs(lat); tx = ox * full; tz = oz * full; } // attente finie : on passe quand même, par le côté choisi
        }
        break;
      }
    }
    const k = Math.min(1, 2 * dt), ex = tx - (p.offX || 0), ez = tz - (p.offZ || 0);
    p.offX = (p.offX || 0) + ex * k; p.offZ = (p.offZ || 0) + ez * k;
    if (Math.abs(p.offX) < 1e-3 && Math.abs(p.offZ) < 1e-3 && !tx && !tz) { p.offX = 0; p.offZ = 0; }
    if (!tx && !tz && p.waitObst && !(p.hold > 0)) p.waitObst = 0;
  }

  // Voitures en mouvement près du joueur, avec leur vitesse estimée entre deux rafraîchissements : font presser le pas à qui traverse.
  const movingCars = [], lastCar = new Map();
  let lastCarClock = 0;
  function refreshMovingCars() {
    const dt = clock - lastCarClock; lastCarClock = clock;
    movingCars.length = 0;
    const list = focus && game.vehicles && game.vehicles.list && game.vehicles.list();
    const seen = new Map();
    if (list) for (const v of list) {
      const st = v && v.state; if (!st || !Number.isFinite(st.x + st.z)) continue;
      const key = v.id ?? v;
      const prev = lastCar.get(key);
      seen.set(key, { x: st.x, z: st.z });
      if (!prev || dt <= 0) continue;
      const vx = (st.x - prev.x) / dt, vz = (st.z - prev.z) / dt;
      if (Math.hypot(vx, vz) >= opts.hurryCarSpeed && Math.hypot(st.x - focus.x, st.z - focus.z) <= opts.lodNear + 20) movingCars.push({ x: st.x, z: st.z, vx, vz });
    }
    lastCar.clear(); for (const [k, v] of seen) lastCar.set(k, v);
  }
  function carCutsIn(p) { // une voiture proche se dirige vers le piéton
    for (const c of movingCars) {
      const rx = p.x - c.x, rz = p.z - c.z, d = Math.hypot(rx, rz);
      if (d < opts.hurryCarDistance && rx * c.vx + rz * c.vz > 0) return true;
    }
    return false;
  }
  // Curiosité : photographier une belle voiture, regarder un accident de loin (poses `photo` et `watch`).
  const showpieces = [];
  function refreshShowpieces() {
    showpieces.length = 0;
    const list = focus && game.vehicles && game.vehicles.list && game.vehicles.list();
    if (!list) return;
    for (const v of list) {
      const st = v && v.state;
      if (!st || !opts.photoTypes.includes(v.type) || !Number.isFinite(st.x + st.z)) continue;
      const maxBody = v.params && v.params.bodyHealth, body = st.health && st.health.body;
      if (maxBody && Number.isFinite(body) && body < maxBody * 0.8) continue; // carrosserie abîmée : plus un beau spectacle
      if (Math.abs(st.speed || 0) > 12 || Math.hypot(st.x - focus.x, st.z - focus.z) > opts.lodNear + 20) continue;
      showpieces.push({ x: st.x, z: st.z });
    }
  }
  function admire() {
    if (!showpieces.length) return;
    for (const p of peds.values()) {
      if (p.state !== "walk" || p.crossing || p.via || p.sit || (p.photoCd || 0) > clock) continue;
      const c = showpieces.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < opts.photoRadius);
      if (!c || rng() > opts.photoChance) continue;
      p.state = "idle"; p.idleKind = "photo"; p.speed = 0; p.timer = 3 + rng() * 3; p.face = { x: c.x, z: c.z }; p.photoCd = clock + 90;
    }
  }
  function gawk(x, z, fleeRadius) { // regarder l'événement sans fuir : anneau entre le rayon de fuite et watchRadius
    for (const p of peds.values()) {
      if (p.state !== "walk" || p.crossing || p.via) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d <= fleeRadius || d > opts.watchRadius || rng() > opts.watchChance) continue;
      p.state = "idle"; p.idleKind = "watch"; p.speed = 0; p.timer = 6 + rng() * 6; p.face = { x, z };
    }
  }

  function pushOut(p) {
    for (const o of dynObst) {
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), lim = o.r + 0.3;
      if (d >= lim) continue;
      if (d < 1e-3) { p.x += lim; continue; }
      p.x += dx / d * (lim - d); p.z += dz / d * (lim - d);
    }
  }

  const sepGrid = new Map(), sepNear = []; // réutilisés d'une image à l'autre (pas d'allocation par image)
  const sepKey = (cx, cz) => cx * 73856093 ^ cz * 19349663;
  function separate(dt) {
    const grid = sepGrid, key = sepKey, near = sepNear;
    for (const cell of grid.values()) cell.length = 0;
    if (grid.size > 512) grid.clear(); // le joueur se déplace : on oublie les cases anciennes
    near.length = 0;
    for (const p of peds.values()) {
      if (p.state === "dead" || (focus && Math.hypot(p.x - focus.x, p.z - focus.z) > opts.lodNear)) continue;
      near.push(p);
      const k = key(Math.floor(p.x / 3), Math.floor(p.z / 3));
      let cell = grid.get(k); if (!cell) { cell = []; grid.set(k, cell); }
      cell.push(p);
    }
    for (const p of near) {
      const cx = Math.floor(p.x / 3), cz = Math.floor(p.z / 3);
      let px = 0, pz = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const cell = grid.get(key(cx + i, cz + j)); if (!cell) continue;
        for (const q of cell) {
          if (q === p) continue;
          const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
          if (d >= SEP) continue;
          if (d < 1e-4) { px += ((p.id % 7) - 3) * 0.05 + 0.02; pz += ((p.id % 5) - 2) * 0.05 + 0.02; continue; }
          const f = (SEP - d) * 0.5 / d; px += dx * f; pz += dz * f;
        }
      }
      if (!(p.look > 0)) { p.x += px; p.z += pz; } // arrêté au bord du passage pour regarder : un passant ne le fait pas glisser
      avoid(p, dt);
      pushOut(p);
    }
  }

  // --- Discussions : deux piétons qui se croisent s'arrêtent parfois pour parler.
  function socialize() {
    const walkers = [...peds.values()].filter((p) => p.state === "walk" && !p.crossing && (!focus || Math.hypot(p.x - focus.x, p.z - focus.z) < opts.lodNear));
    for (let i = 0; i < walkers.length; i++) {
      const a = walkers[i]; if (a.state !== "walk") continue;
      for (let j = i + 1; j < walkers.length; j++) {
        const b = walkers[j]; if (b.state !== "walk") continue;
        if (Math.hypot(a.x - b.x, a.z - b.z) > 2.5 || rng() > 0.08) continue;
        const dur = 6 + rng() * 9;
        for (const [u, v] of [[a, b], [b, a]]) { u.state = "idle"; u.idleKind = "chat"; u.timer = dur; u.speed = 0; u.face = { x: v.x, z: v.z }; }
        if (rng() < opts.groupChance) { // petit groupe : un troisième piéton proche se joint à la discussion
          const c = walkers.find((w) => w !== a && w !== b && w.state === "walk" && Math.hypot(w.x - a.x, w.z - a.z) < 3.5);
          if (c) { c.state = "idle"; c.idleKind = "chat"; c.timer = dur; c.speed = 0; c.face = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; }
        }
        break;
      }
    }
  }

  // --- Véhicules : fuir devant un véhicule rapide, être renversé en cas de contact.
  function vehicleThreats() {
    const vs = game.vehicles && game.vehicles.list ? game.vehicles.list() : null;
    if (!vs) return;
    for (const v of vs) {
      const s = v.state; if (!s || !(s.speed > 6)) continue;
      if (focus && Math.hypot(s.x - focus.x, s.z - focus.z) > opts.despawnRadius) continue;
      const fx = s.vx / s.speed, fz = s.vz / s.speed;
      const half = ((v.params && v.params.size && v.params.size.l) || 4.4) / 2;
      for (const p of peds.values()) { // parcours direct : supprimer pendant le parcours d'une Map est sûr
        if (p.state === "dead" || p.dormant) continue; // un piéton figé à plus de lodDistance ne peut être ni touché ni effrayé
        const rx = p.x - s.x, rz = p.z - s.z;
        const ahead = rx * fx + rz * fz, side = Math.abs(-rx * fz + rz * fx);
        if (ahead < -half || ahead > 8 + s.speed * 0.5 || side > 3) continue;
        if (ahead <= half + 0.3 && side < 1.1 && s.speed > 8) {
          emit("ped:hit", { id: p.id, vehicleId: v.id, speed: s.speed });
          damage(p.id, s.speed * 6, "vehicle:" + v.id);
        } else if (p.state !== "flee") {
          startFlee(p, net, s.x, s.z, 6 + rng() * 4);
          emit("ped:flee", { id: p.id, x: p.x, z: p.z, kind: "vehicle" });
          emit("ped:witness", { id: p.id, x: p.x, z: p.z, kind: "vehicle", source: { x: s.x, z: s.z }, distance: Math.hypot(rx, rz) });
        }
      }
    }
  }

  const ctx = { get net() { return net; }, rng, canCross };

  const toDrop = []; // piétons à retirer après la boucle (réutilisé)
  // Le réseau interpole y en ligne droite entre deux nœuds et ne suit pas le relief : pieds enfoncés ou flottants (#756, relevé par Noa).
  // Au-delà de GROUND_TOLERANCE, l'écart vient d'un pont ou d'un tunnel : on garde la hauteur du réseau.
  const GROUND_TOLERANCE = 1.5;
  function snapToGround() {
    const t = terrain(); if (!t || !t.getHeightAt) return;
    for (const p of peds.values()) {
      if (p.sit) continue;
      const h = t.getHeightAt(p.x, p.z);
      if (Number.isFinite(h) && Math.abs(h - p.y) < GROUND_TOLERANCE) p.y = h;
    }
  }

  function update(dt) {
    if (!dt) return;
    clock += dt; frame++;
    focus = readFocus();
    if (net && !net.edges.size) return;
    if (!net) { const t = terrain(); if (t && t.getRoadGraph) setRoadGraph(t.getRoadGraph()); if (!net) return; }
    ctx.wet = rainNow() >= opts.rainThreshold; ctx.pace = ctx.wet ? opts.rainPace : 1;
    manageT -= dt;
    if (manageT <= 0) { manageT = 0.5; refreshObstacles(); refreshMovingCars(); refreshShowpieces(); manage(); if (!ctx.wet) { admire(); socialize(); seat(); } }
    threatT -= dt;
    if (threatT <= 0) { threatT = 0.2; vehicleThreats(); }
    let dormant = 0, seated = 0; toDrop.length = 0;
    for (const p of peds.values()) {
      if (p.sit && p.state !== "idle") freeSeat(p); else if (p.sit) seated++;
      const d = focus ? Math.hypot(p.x - focus.x, p.z - focus.z) : 0;
      p.dormant = p.state !== "dead" && d > opts.lodDistance;
      p.dormantT = p.dormant ? (p.dormantT || 0) + dt : 0;
      if (p.dormantT > opts.dormantRecycle) { toDrop.push(p.id); continue; }
      if (p.dormant) { // très loin : pas de déplacement, seuls les minuteurs d'état avancent ; repris au retour du joueur
        if (p.onRoad || p.crossing || (p.via && p.via.length) || p.state === "flee") { toDrop.push(p.id); continue; } // jamais figé sur la chaussée (#235) : retiré, il est à plus de lodDistance donc invisible
        dormant++;
        if (p.state === "flee") { p.fleeTimer -= dt; if (p.fleeTimer <= 0) { p.state = "walk"; p.speed = p.walkSpeed; p.threat = null; } }
        else if (p.state === "idle") { p.timer -= dt; if (p.timer <= 0) { p.state = "walk"; p.speed = p.walkSpeed; p.idleKind = null; p.face = null; } }
        continue;
      }
      p.hurry = !!(p.via && p.via.length && !(p.look > 0) && (carCutsIn(p) || (p.viaNode !== undefined && !canCross(p.viaNode, p.viaEdge)))); // presse le pas en pleine traversée
      const far = d > opts.lodNear;
      if (far) { // simulation allégée : un pas sur quatre, avec le dt cumulé
        if ((frame + p.id) % 4 !== 0) continue;
        stepAgent(p, dt * 4, ctx);
      } else stepAgent(p, dt, ctx);
    }
    for (let i = 0; i < toDrop.length; i++) remove(toDrop[i]);
    stats.dormant = dormant; stats.seated = seated;
    separate(dt);
    for (const p of peds.values()) { // regard vers l'interlocuteur ou la source de l'événement
      if (p.state === "idle" && p.face) p.heading = Math.atan2(p.face.x - p.x, p.face.z - p.z);
      else if (p.state !== "idle" && p.face) p.face = null;
    }
    snapToGround();
    growVariety(dt);
    syncCharacters();
    syncMesh();
  }

  async function initMesh() {
    if (!opts.mesh || !game.render || !game.render.scene) return;
    THREE = await import("../../render/three.js");
    const geo = new THREE.CapsuleGeometry(0.25, 1.0, 3, 8);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    mesh = new THREE.InstancedMesh(geo, mat, 400);
    mesh.name = "pedestrians"; mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = true;
    tmp = new THREE.Object3D(); tmpColor = new THREE.Color();
    game.render.scene.add(mesh);
  }
  const PALETTE = [0xc0504d, 0x4f81bd, 0x9bbb59, 0xf2c14e, 0x8064a2, 0x4bacc6, 0xe3e3e3, 0x555555];
  // Personnages (Paco) : un par piéton proche, au plus maxCharacters ; les autres restent des capsules instanciées.
  function dropCharacter(p) {
    if (!p || !p.h) return;
    const h = p.h; p.h = null;
    if (h.isModel) { releaseModel(h, p); return; }
    try { game.characters.remove(h); } catch { /* module retiré */ }
  }

  // ---- Modèles importés (Zinedine, MakeHuman) pour les piétons proches (Issue #292) ----
  // Types retenus : « pieton » et « pnj » (+ « personnage » avec profil et ≤ 10 000 triangles). Écartés : « personnage » sans profil (soldat, policier : rôles d'autres modules, 36 000 triangles),
  // « protagoniste », « arme », « vehicule_militaire », et les versions « _loin » (le LOD de l'adaptateur les gère).
  const MODEL_TYPES = new Set(["pieton", "pnj"]);
  const modelPool = new Map(), modelAsked = new Set();
  const skeletonSeen = new Set(), broken = new Set(); // #344 : modèles au squelette décalé, écartés du tirage (vérifiés une fois, à la première construction)
  let eligibleCache = null, eligibleKey = -1;
  const modelAssets = () => { const a = game.zinedine && game.zinedine.assets; return a && a.build && a.catalogue ? a : null; };
  const modelScene = () => (game.render && game.render.scene) || null;
  const hashId = (id) => { let h = (opts.seed | 0) ^ Math.imul(id + 1, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
  function eligibleModels(A) {
    const loaded = A.sources ? A.sources.size : 0;
    if (eligibleCache && eligibleKey === loaded) return eligibleCache;
    eligibleKey = loaded;
    eligibleCache = A.catalogue("personnage").filter((e) => e && !broken.has(e.id) && (MODEL_TYPES.has(e.type) || (e.type === "personnage" && e.profil && Number(e.triangles) > 0 && Number(e.triangles) <= 10000)) && !/_loin$/.test(e.id)); // « personnage » avec profil et léger : PNJ de zia et nael ; soldat et policier (sans profil, 10 000 à 36 000 triangles) restent écartés
    return eligibleCache;
  }
  // Zones reconnues (identifiants d'Elsa, `terrain.getZoneInfo(x, z).id`). Une étiquette de `profil.zones` hors de cette liste (« village », « road », « snow »…) est ignorée :
  // un profil sans aucune zone reconnue n'a pas de restriction, au lieu d'être exclu partout (#651).
  const KNOWN_ZONES = new Set(["downtown", "residential", "countryside", "hills", "mountain", "desert", "beach", "river", "lake", "sea", "military"]);
  const inZone = (e, zone) => { const z = e.profil && Array.isArray(e.profil.zones) ? e.profil.zones.filter((x) => KNOWN_ZONES.has(x)) : []; return !z.length || !zone || z.includes(zone); };
  function pickModel(A, p) { // choix déterministe par piéton (graine + identifiant), selon la zone si l'entrée en déclare
    const all = eligibleModels(A); if (!all.length) return null;
    let zone = null; try { const t = terrain(); const zi = t && t.getZoneInfo && t.getZoneInfo(p.x, p.z); zone = zi && zi.id; } catch { /* sans zone */ }
    const ready = all.filter((e) => !A.sources || A.sources.get("personnage:" + e.id));
    const pool = ready.length ? ready : all;
    const byZone = pool.filter((e) => inZone(e, zone));
    const list = byZone.length ? byZone : pool;
    return list[hashId(p.id) % list.length];
  }
  // Sans ceci, dès qu'un modèle est prêt, pickModel ne sert plus que les prêts : les autres ne seraient jamais demandés (#615, signalé par Ka).
  let varietyBonus = 0, varietyClock = 0;
  function growVariety(dt) { // sans nouvel arrivant (joueur immobile), c'est ici que part la demande suivante
    if (!opts.models || opts.modelVariety + varietyBonus >= opts.modelVarietyMax) return;
    varietyClock += dt;
    if (varietyClock < opts.modelVarietyEvery) return;
    varietyClock = 0; varietyBonus++;
    const A = modelAssets(); if (A) askVariety(A, { id: 7919 * varietyBonus });
  }
  function askVariety(A, p) {
    if (typeof A.ensure !== "function" || !A.sources || modelAsked.size - broken.size >= opts.modelVariety + varietyBonus) return;
    const missing = eligibleModels(A).filter((e) => !modelAsked.has(e.id) && !A.sources.get("personnage:" + e.id));
    if (!missing.length) return;
    const e = missing[hashId(p.id) % missing.length]; modelAsked.add(e.id);
    try { const r = A.ensure("personnage", e.id); if (r && r.catch) r.catch(() => {}); } catch { /* sans chargement */ }
  }
  function acquireModel(p) {
    const A = modelAssets(), scene = modelScene();
    if (!A || !scene) return null;
    const entry = pickModel(A, p); if (!entry) return null;
    const loaded = !A.sources || A.sources.get("personnage:" + entry.id);
    if (!loaded) { // chargement à la demande si l'interface existe (à fournir par Zinedine) ; en attendant, capsule
      if (typeof A.ensure === "function" && !modelAsked.has(entry.id)) { modelAsked.add(entry.id); try { const r = A.ensure("personnage", entry.id); if (r && r.catch) r.catch(() => {}); } catch { /* sans chargement */ } }
      return null;
    }
    askVariety(A, p);
    const pool = modelPool.get(entry.id);
    let obj = pool && pool.length ? pool.pop() : null;
    if (!obj) {
      try { obj = A.build("personnage", entry.id, { foule: true }); } catch { obj = null; }
      if (!obj || !obj.userData || obj.userData.external !== true) return null; // repli de l'adaptateur (« bonhomme ») : on garde la capsule
      if (!skeletonSeen.has(entry.id)) {
        skeletonSeen.add(entry.id);
        let off = null; try { off = skeletonOffset(obj); } catch { /* géométrie illisible : on garde le modèle */ }
        if (off !== null && off > SKELETON_THRESHOLD) {
          broken.add(entry.id); eligibleCache = null; stats.brokenModels = broken.size;
          console.warn(`[pedestrians] modèle écarté, squelette décalé de ${Math.round(100 * off)} % : ${entry.id} (#344)`);
          return null; // capsule ce tour-ci ; un autre modèle sera tiré à l'image suivante
        }
      }
      scene.add(obj);
    }
    obj.visible = true;
    emit("ped:model", { id: p.id, object: obj, entry: entry.id });
    return { isModel: true, object: obj, entryId: entry.id,
      syncPed(d) { const dead = d.state === "dead"; obj.position.set(d.x, d.y + (dead ? 0.2 : 0), d.z); obj.rotation.y = d.heading; obj.rotation.x = dead ? -Math.PI / 2 : 0; } };
  }
  function releaseModel(h, p) {
    const obj = h.object; obj.visible = false; obj.rotation.x = 0;
    let pool = modelPool.get(h.entryId); if (!pool) modelPool.set(h.entryId, pool = []);
    if (pool.length < 4) pool.push(obj); else disposeModel(obj); // quelques exemplaires gardés pour éviter de reconstruire
    emit("ped:model:drop", { id: p ? p.id : null, entry: h.entryId });
  }
  function disposeModel(obj) {
    const scene = modelScene(); if (scene) scene.remove(obj);
    if (obj.traverse) obj.traverse((o) => { if (o.isSkinnedMesh && o.skeleton && o.skeleton.dispose) o.skeleton.dispose(); }); // libère la texture d'os ; géométries et matériaux sont partagés
  }
  function disposeAllModels() {
    for (const pool of modelPool.values()) for (const obj of pool) disposeModel(obj);
    modelPool.clear();
  }
  const SYNC = { x: 0, y: 0, z: 0, heading: 0, state: "walk", speed: 0, idleKind: null }; // syncPed lit les champs sans garder l'objet
  function syncCharacters() {
    const useModels = opts.models && modelAssets() && modelScene();
    const api = game.characters, useChars = opts.characters && api && api.createPed;
    if (!useModels && !useChars) return;
    let nModels = 0, nChars = 0;
    for (const p of peds.values()) if (p.h) { if (p.h.isModel) nModels++; else nChars++; }
    stats.models = nModels;
    for (const p of peds.values()) {
      const d = focus ? Math.hypot(p.x - focus.x, p.z - focus.z) : Infinity;
      if (p.h && d > (p.h.isModel ? opts.modelRadius : opts.characterRadius)) { if (p.h.isModel) nModels--; else nChars--; dropCharacter(p); }
      if (p.h && !p.h.isModel && useModels && d <= opts.modelRadius && nModels < opts.maxModels) { // rig de repli : on passe au modèle importé dès qu'il est chargé
        const h = acquireModel(p); if (h) { nChars--; dropCharacter(p); p.h = h; nModels++; }
      }
      if (!p.h) { // modèle importé d'abord ; à défaut, personnage procédural de Paco (si activé) ; à défaut, capsule
        if (useModels && d <= opts.modelRadius && nModels < opts.maxModels) { const h = acquireModel(p); if (h) { p.h = h; nModels++; } }
        if (!p.h && useChars && d <= opts.characterRadius && nChars < opts.maxCharacters) { p.h = api.createPed({ colorIndex: p.color }); nChars++; }
      }
      if (p.h) { const q = SYNC; q.x = p.x; q.y = p.y; q.z = p.z; q.heading = p.heading; q.state = p.state; q.speed = p.speed; q.idleKind = p.idleKind; p.h.syncPed(q); }
    }
    stats.models = nModels;
  }

  function syncMesh() {
    if (!mesh) return;
    let i = 0;
    // portée des vrais personnages (modèles importés ou Paco) : au-delà, on ne dessine rien plutôt qu'une capsule ; sans aucun des deux, capsules partout
    const reach = Math.max(opts.models && modelAssets() && modelScene() ? opts.modelRadius : 0, opts.characters && game.characters && game.characters.createPed ? opts.characterRadius : 0);
    for (const p of peds.values()) {
      if (p.h) continue; // déjà représenté par un personnage
      if (reach > 0 && focus && Math.hypot(p.x - focus.x, p.z - focus.z) > reach) continue;
      if (i >= 400) break;
      tmp.position.set(p.x, p.y + 0.8, p.z);
      tmp.rotation.set(p.state === "dead" ? Math.PI / 2 : 0, p.heading, 0);
      if (p.state === "dead") tmp.position.y = p.y + 0.25;
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
      mesh.setColorAt(i, tmpColor.setHex(PALETTE[p.color % PALETTE.length]));
      i++;
    }
    mesh.count = i; mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  async function init() {
    offs.push(game.on("player:spawn", (d) => { const p = posOf(d && d.player); if (p) focus = { x: p.x, z: p.z }; }));
    offs.push(game.on("terrain:ready", () => { if (!net) { const t = terrain(); if (t && t.getRoadGraph) setRoadGraph(t.getRoadGraph()); } }));
    for (const name of opts.threatEvents) {
      offs.push(game.on(name, (d) => {
        const p = d && (d.position || d.origin || d);
        if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return;
        let r = opts.panicRadius; // même logique que le trafic (Gaia)
        if (name === "weapon:fire") { const noise = Number(d.noise); if (!(noise > 0)) return; r = Math.min(noise, opts.panicRadius); } // tir silencieux : personne ne fuit
        else if (name === "combat:explosion") r = Math.max(opts.panicRadius, (Number(d.radius) || 0) * 2);
        else if (name === "vehicle:crash") { if (!((d.damage ?? 1) > 0)) return; r = 15; }
        scare(p.x, p.z, r, name);
        if (name === "vehicle:crash") gawk(p.x, p.z, r);
      }));
    }
    offs.push(game.on("player:aim", (d) => { if (d && d.aiming && focus) scare(focus.x, focus.z, opts.aimRadius, "player:aim"); }));
    offs.push(game.on("vehicle:exit", () => {}));
    const t = terrain(); if (t && t.getRoadGraph) setRoadGraph(t.getRoadGraph());
    const hook = () => { if (game.traffic && game.traffic.addObstacleProvider) offs.push(game.traffic.addObstacleProvider(obstacles)); };
    if (game.traffic) hook(); else offs.push(game.on("core:module-ready", (d) => { if (d && d.name === "traffic") hook(); }));
    await initMesh();
  }

  function dispose() {
    for (const o of offs.splice(0)) if (typeof o === "function") o();
    if (mesh) { mesh.parent && mesh.parent.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null; }
    for (const p of peds.values()) dropCharacter(p);
    disposeAllModels();
    peds.clear();
  }

  return {
    init, update, dispose, setRoadGraph, scare, damage, getNear, obstacles,
    setFocus(x, z) { forcedFocus = { x, z }; }, clearFocus() { forcedFocus = null; },
    setDensity(n) { maxPeds = n; },
    /** Densité minimale (0..1, 1 = centre-ville) dans un rectangle du monde ; ne baisse jamais celle du terrain. Renvoie la fonction qui la retire. */
    addDensityArea({ minX, maxX, minZ, maxZ, density }) {
      if (![minX, maxX, minZ, maxZ, density].every(Number.isFinite)) return () => {};
      const a = { minX, maxX, minZ, maxZ, density: Math.min(1, Math.max(0, density)) }; areas.push(a);
      return () => { const i = areas.indexOf(a); if (i >= 0) areas.splice(i, 1); };
    },
    /** Arrête un piéton pour une activité (`kind` libre : « rest », « phone »…) pendant `duration` s (1 à 120), puis il repart seul. false s'il ne marche pas, traverse, ou s'il pleut. */
    pause(id, kind = "rest", duration = 8) {
      const p = peds.get(id);
      if (!p || p.state !== "walk" || p.crossing || rainNow() >= opts.rainThreshold) return false;
      p.state = "idle"; p.idleKind = String(kind); p.timer = Math.min(120, Math.max(1, Number(duration) || 8)); p.speed = 0;
      return true;
    },
    fill() { focus = readFocus(); manage(); for (let i = 0; i < 400 && peds.size < desired; i++) spawnOne(); },
    list: () => [...peds.values()], get: (id) => peds.get(id),
    getStats: () => ({ count: peds.size, desired, ...stats }),
    get network() { return net; },
  };
}

let system = null;
export async function init(game, opts) {
  system = createPedestrianSystem(game, { ...(game.options && game.options.pedestrians), ...opts });
  game.pedestrians = system;
  await system.init();
}
export function update(dt) { if (system) system.update(dt); }
export function dispose() { if (system) system.dispose(); system = null; }

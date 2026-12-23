// Gestionnaire de trafic : réseau, feux, population de voitures PNJ, branchement sur game.vehicles.
import { createNetwork } from "./network.js";
import { createSignals } from "./signals.js";
import { drive, pickNext, releaseNode } from "./driver.js";
import { createRng } from "./rng.js";

const COLORS = [0xc0392b, 0x2e86c1, 0xf1c40f, 0x27ae60, 0xecf0f1, 0x2c3e50, 0x7f8c8d, 0xd35400, 0x8e44ad, 0x1abc9c];
const DEFAULT_FLEET = [{ type: "city_hatch", weight: 0.45 }, { type: "suv", weight: 0.2 }, { type: "sport_coupe", weight: 0.15 }, { type: "street_bike", weight: 0.1 }, { type: "truck", weight: 0.06 }, { type: "taxi", weight: 0.08 }, { type: "van", weight: 0.06 }, { type: "bus", weight: 0.05 }];
const THREAT_EVENTS = ["combat:explosion"]; // noms d'Iris ; `vehicle:explode` de Dante devient un `combat:explosion` ; `weapon:fire` est traité à part (rayon = bruit)

const lerpCurve = (pts, h) => {
  for (let i = 1; i < pts.length; i++) {
    if (h <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + ((b[1] - a[1]) * (h - a[0])) / (b[0] - a[0]); }
  }
  return pts[pts.length - 1][1];
};

/** Densité de circulation selon l'heure, en semaine (0..1) : creux la nuit, pointes le matin et en fin d'après-midi. */
export function hourFactor(h) {
  return lerpCurve([[0, 0.25], [5, 0.2], [7, 0.8], [8.5, 1], [11, 0.7], [13, 0.8], [15, 0.75], [17.5, 1], [19.5, 0.8], [22, 0.45], [24, 0.25]], h);
}

/**
 * Densité le week-end (0..1) : pas de pointe de trajets domicile-travail, mais une circulation soutenue de la fin de matinée
 * à la soirée (sorties, courses, retours). Jamais au-dessus de 1, donc jamais au-dessus de `maxCars` (décision 0007).
 */
export function weekendHourFactor(h) {
  return lerpCurve([[0, 0.45], [4, 0.3], [8, 0.5], [10, 0.85], [12, 1], [20, 1], [22, 0.85], [24, 0.45]], h);
}

const kindOf = (type) => (type === "bus" ? "bus" : type === "taxi" ? "taxi" : null);

export function createTraffic(game, opts = {}) {
  const cfg = {
    realRules: opts.realRules !== false, // règle BD TOPO des routes réelles (realroads.js), si les arêtes portent `bd`
    maxCars: 30, spawnMin: 70, spawnMax: 190, despawnRadius: 250, lodDistance: 120, metersPerCar: 35, laneChange: true, pedRadius: 100, pedFrozenBeyond: 100, farStuckRadius: 100, pedCautionSpeed: 7, controlHz: 30, popHz: 4,
    fleet: DEFAULT_FLEET, seed: (Math.random() * 2 ** 31) | 0, ...opts,
  };
  const rng = createRng(cfg.seed);
  const drivers = new Map();       // vehicleId -> driver
  const abandoned = new Set();     // véhicules sans conducteur à nettoyer quand ils sont loin
  const reservations = new Map();  // nœud -> { id, until }
  const providers = [];
  const offs = [];
  const sigState = new Map();
  const sirens = new Set();
  const stats = { spawned: 0, removed: 0, stuckRemoved: 0, carjacked: 0, panicked: 0, orbits: 0, orbitRemoved: 0, kturns: 0, laneChanges: 0 };
  let net = null, signals = null, edgeList = [];
  let manualFocus = null, playerRef = null, visibleTest = null;
  let controlTick = 0, ctrlAcc = 0, popAcc = 0, sigAcc = 0, nextId = 1, desired = 0;

  // ---------- Réseau ----------
  function setRoadGraph(graph) {
    edgeZone.clear();
    net = createNetwork(graph, { realRules: cfg.realRules, crosswalks: game.terrain?.getCrosswalks?.() ?? graph.crosswalks ?? [], stops: game.terrain?.getBusStops?.() ?? graph.stops ?? null });
    signals = createSignals(net);
    edgeList = [...net.edges.values()];
    reservations.clear();
    for (const d of [...drivers.values()]) removeDriver(d);
  }
  function ensureNetwork() {
    if (net) return true;
    const g = game.terrain?.getRoadGraph?.();
    if (g && g.nodes?.length) { setRoadGraph(g); return true; }
    return false;
  }

  // ---------- Contexte de jeu ----------
  const focusBuf = { x: 0, z: 0 }; // réutilisé : getFocus() est appelé à chaque pas de commande
  function getFocus() {
    if (manualFocus) return manualFocus;
    const vid = game.state.get("inVehicle");
    const pv = vid ? game.vehicles?.get(vid) : null;
    if (pv) { focusBuf.x = pv.state.x; focusBuf.z = pv.state.z; return focusBuf; }
    const pos = (game.player ?? playerRef)?.position;
    if (pos) { focusBuf.x = pos.x; focusBuf.z = pos.z; return focusBuf; }
    const sp = game.terrain?.getSpawnPoints?.()?.player;
    focusBuf.x = sp ? sp.x : 0; focusBuf.z = sp ? sp.z : 0;
    return focusBuf;
  }
  const getHour = () => game.environment?.hour ?? game.state.get("hour") ?? 12; // l'API d'Opale fait foi ; l'état partagé en repli
  // Météo (Opale) : la pluie (0..1) réduit la circulation, la pluie et la chaussée mouillée réduisent la vitesse.
  // Week-end (Opale) : `game.environment.isWeekend` ; absent → comportement de semaine.
  const isWeekend = () => !!(game.environment?.isWeekend ?? game.state.get("isWeekend"));
  const curve = () => (isWeekend() ? weekendHourFactor(getHour()) : hourFactor(getHour()));
  const rain = () => game.state.get("rain") ?? 0;
  // Types de météo d'Opale (`game.state.get("weather")`) : le brouillard et l'orage s'ajoutent à la pluie, le smog ralentit un peu.
  const weatherType = () => game.state.get("weather");
  const speedFactor = () => Math.max(0.4, 1 - 0.2 * rain() - 0.1 * (game.state.get("wetness") ?? 0) - ({ fog: 0.2, smog: 0.08, storm: 0.1 }[weatherType()] ?? 0));
  // Phares : la nuit et dès que la visibilité baisse (pluie, brouillard, orage, smog). Boris les allume déjà la nuit au rendu ;
  // `state.lights` sert surtout à la pluie et au brouillard de jour (et aux autres modules qui lisent l'état).
  const lightsWanted = () => { const h = getHour(); return h < 6.5 || h >= 19.5 || rain() > 0.25 || ({ fog: 1, smog: 1, storm: 1 }[weatherType()] ?? 0) === 1; };
  const densityFactor = () => Math.max(0.4, 1 - 0.35 * rain() - ({ fog: 0.15, storm: 0.1 }[weatherType()] ?? 0));

  function pickType() {
    const types = game.vehicles.types;
    const fleet = cfg.fleet.filter((f) => types[f.type]);
    if (!fleet.length) return null;
    let r = rng() * fleet.reduce((a, f) => a + f.weight, 0);
    for (const f of fleet) if ((r -= f.weight) <= 0) return f.type;
    return fleet[0].type;
  }

  // ---------- Création / suppression ----------
  function spawnAt(seg, s, { speedFactor = 0.8, type: forced } = {}) {
    let type = forced ?? pickType();
    if (!type) return null;
    // Bus et camions n'apparaissent pas sur une route étroite (routes réelles) : on retire un autre véhicule.
    if (!forced && seg.edge.narrow) for (let k = 0; k < 8 && (game.vehicles.types[type]?.size?.l ?? 0) > 6; k++) type = pickType() ?? type;
    if ((game.vehicles.types[type]?.size?.l ?? 0) > 6 && !forced && seg.edge.narrow) return null;
    const pt = net.pointAt(seg, s);
    const id = `traffic-${nextId++}`;
    const veh = game.vehicles.spawn(type, { x: pt.x, y: pt.y, z: pt.z, heading: seg.heading, color: rng.pick(COLORS), driver: id });
    const d = {
      id, vehicleId: veh.id, seg, next: null, cruise: rng.range(0.7, 1.0), patience: rng.range(0.85, 1.2),
      reserved: new Set(), stuck: 0, leadGap: Infinity, bornAt: game.clock.time, big: veh.params.size.l > 6, kind: cfg.stops === false ? null : kindOf(veh.type),
      shift: 0, shiftTarget: 0, panicUntil: 0, hornUntil: 0, overtake: null, lc: null, yield: false, plan: [], dest: null, lodPhase: rng.int(3),
    };
    d.next = pickNext(net, rng, seg, d);
    drivers.set(veh.id, d);
    if (game.vehicles.setLights && lightsWanted()) game.vehicles.setLights(veh.id, true);
    const sp = Math.min(seg.speed * d.cruise, veh.params.maxSpeed * 0.8) * speedFactor;
    game.vehicles.setState(veh.id, { vx: Math.sin(seg.heading) * sp, vz: Math.cos(seg.heading) * sp, vf: sp, speed: sp });
    stats.spawned++;
    game.emit("traffic:spawn", { vehicleId: veh.id, driverId: id, type });
    return d;
  }

  function removeDriver(d, { keepVehicle = false } = {}) {
    drivers.delete(d.vehicleId);
    releaseNode({ reservations }, d);
    if (!keepVehicle && game.vehicles.get(d.vehicleId)) game.vehicles.remove(d.vehicleId);
    stats.removed++;
    game.emit("traffic:remove", { vehicleId: d.vehicleId, driverId: d.id });
  }

  /**
   * Arêtes de l'anneau d'apparition autour du joueur, pondérées par longueur × densité de la zone (`getZoneInfo().traffic`).
   * Calculé une fois par pas de population : sur la vraie carte (200+ arêtes) un tirage uniforme sur tout le graphe tombait presque
   * toujours hors de l'anneau, et la campagne (densité 0,15) ne se repeuplait pratiquement pas après une téléportation.
   */
  const ring = { list: [], total: 0 }, ringPool = [], edgeZone = new Map(); // réutilisés (4 fois par seconde) ; densité de zone par arête : statique, calculée une fois
  function spawnRing(focus) {
    ring.list.length = 0; ring.total = 0;
    let k = 0;
    for (let i = 0; i < edgeList.length; i++) {
      const e = edgeList[i];
      if (net.isRestricted(e.id)) continue;
      const mx = (e.ax + e.bx) / 2, mz = (e.az + e.bz) / 2, md = Math.hypot(mx - focus.x, mz - focus.z);
      if (md > cfg.spawnMax + e.length / 2 || md < cfg.spawnMin - e.length / 2 || e.length < 12) continue;
      let density = edgeZone.get(e.id);
      if (density === undefined) { const zone = game.terrain?.getZoneInfo?.(mx, mz); density = zone ? zone.traffic : 1; edgeZone.set(e.id, density); }
      const w = density * e.length;
      if (w > 0) { const c = ringPool[k] || (ringPool[k] = { e: null, w: 0 }); k++; c.e = e; c.w = w; ring.list.push(c); ring.total += w; }
    }
    return ring;
  }

  /**
   * Plafond de voitures selon la route disponible autour du joueur : une voiture pour `metersPerCar` mètres de route pondérés par la
   * densité de la zone. En ville (beaucoup de route, densité 1) il n'a aucun effet ; à la campagne (peu de route, densité 0,15) il évite
   * d'entasser la population cible sur quelques tronçons, ce qui bouchait les carrefours (mesuré sur la côtière sud d'Elsa).
   */
  const capByRoad = (n, ring) => Math.min(n, Math.max(3, Math.round(ring.total / cfg.metersPerCar)));

  function trySpawn(focus, ring = spawnRing(focus)) {
    if (!ring.list.length) return null;
    let vl = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      let r = rng() * ring.total, pick = ring.list[ring.list.length - 1];
      for (const c of ring.list) { if ((r -= c.w) <= 0) { pick = c; break; } }
      const e = pick.e;
      let dir = e.oneway || (rng() < 0.5 ? 1 : -1);
      if (net.isTrap(e.id, dir)) { if (e.oneway) continue; if (!net.isTrap(e.id, -dir)) dir = -dir; } // on n'apparaît pas en route vers un cul-de-sac, sauf s'il n'y a que ça
      const seg = net.segment(e.id, dir, rng.int(net.lanesPerDir(e)));
      const s = rng.range(5, seg.len - 5);
      const pt = net.pointAt(seg, s);
      const dist = Math.hypot(pt.x - focus.x, pt.z - focus.z);
      if (dist < cfg.spawnMin || dist > cfg.spawnMax) continue;
      if (visibleTest && visibleTest(pt.x, pt.z)) continue;
      let free = true;
      const vlist = vl || (vl = game.vehicles.list()); // une seule fois par appel, pas à chaque tentative
      for (let i = 0; i < vlist.length; i++) {
        const v = vlist[i];
        if ((v.state.x - pt.x) ** 2 + (v.state.z - pt.z) ** 2 < 14 * 14) { free = false; break; }
      }
      if (!free) continue;
      return spawnAt(seg, s);
    }
    return null;
  }

  // ---------- Boucles ----------
  // Objets réutilisés à chaque pas de commande (30 Hz) : sans cela le trafic créait 30 à 60 Ko d'objets par image (Issue d'Ada :
  // pression sur le ramasse-miettes). Rien de ce qui est ici ne doit être gardé d'un pas à l'autre par un appelant.
  const others = [], othersPool = [], pedPool = [], haveSet = new Set(), sirenList = [], sirenPool = [], selfObj = { id: 0, x: 0, z: 0, heading: 0, vf: 0, len: 0, w: 0, params: null };
  let fcx = 0, fcz = 0;
  const frozenSq = () => cfg.pedFrozenBeyond * cfg.pedFrozenBeyond;
  const ctx = {
    // fonctions créées une seule fois ; leurs lectures (fcx, fcz…) se font à l'appel
    audible: (x, z) => (x - fcx) ** 2 + (z - fcz) ** 2 < 90 * 90,
    onHonk: (d) => game.emit("traffic:honk", { vehicleId: d.vehicleId }),
    onOrbit: () => { stats.orbits++; },
    onKTurn: () => { stats.kturns++; },
    laneChanged: () => { stats.laneChanges++; },
    onStop: (d, st, what) => game.emit(`traffic:stop-${what}`, { vehicleId: d.vehicleId, stopId: st.id, kind: d.kind, x: st.x, z: st.z }),
    onArrive: (d, dest) => game.emit("traffic:arrived", { vehicleId: d.vehicleId, x: dest.x, z: dest.z }),
    pedCautionSpeed: 7, speedFactor: 1, cwBusy: new Map(), net: null, signals: null, rng, time: 0, dt: 0, others, reservations, sirens: sirenList,
  };

  function controlStep(dt) {
    if (!ensureNetwork() || !drivers.size) return;
    const list = game.vehicles.list();
    others.length = 0;
    for (let i = 0; i < list.length; i++) {
      const v = list[i], st = v.state, sz = v.params.size;
      const o = othersPool[i] || (othersPool[i] = { id: 0, x: 0, z: 0, vx: 0, vz: 0, heading: 0, speed: 0, len: 0, w: 0, kind: "other", stuck: 0, ped: false, planStop: false });
      const dd = drivers.get(v.id);
      o.id = v.id; o.x = st.x; o.z = st.z; o.vx = st.vx; o.vz = st.vz; o.heading = st.heading; o.speed = st.speed; o.len = sz.l; o.w = sz.w;
      o.kind = dd ? "traffic" : "other"; o.stuck = dd ? dd.stuck : 0;
      o.planStop = dd ? !!(dd.dwell || (dd.stopPlan && dd.stopPlan.stop && dd.skipStop !== dd.stopPlan.id)) : false; // bus ou taxi qui va s'arrêter ou y est
      others.push(o);
    }
    const nVehicles = others.length;
    for (const prov of providers) prov(others);
    // Piétons de Hugo, lus directement dans game.pedestrians.list() en plus de ses obstacles : mesuré, tous les piétons renversés par
    // le trafic étaient en fuite et « hors chaussée » pour son fournisseur d'obstacles ; ils étaient en réalité figés (au-delà de sa
    // distance de simulation, 100 m) en plein milieu de la voie. On les voit donc jusqu'à `pedRadius` du joueur : les voitures s'arrêtent
    // devant au lieu de leur rouler dessus (et les voitures bloquées à plus de 60 m du joueur sont retirées après 45 s comme d'habitude).
    const fc = getFocus(), pr2 = cfg.pedRadius * cfg.pedRadius, fz2 = frozenSq();
    fcx = fc.x; fcz = fc.z;
    // Au-delà de la distance de simulation des piétons ils sont figés : leur vitesse annoncée est fausse, on les traite comme immobiles.
    haveSet.clear();
    for (let i = nVehicles; i < others.length; i++) {
      const o = others[i];
      o.ped = typeof o.id === "string" && o.id.startsWith("ped"); // calculé une fois ici, pas à chaque voiture
      if (o.ped && cfg.pedestrianAwareness !== false) { haveSet.add(o.id); if ((o.x - fcx) ** 2 + (o.z - fcz) ** 2 > fz2) { o.vx = 0; o.vz = 0; o.speed = 0; } }
    }
    if (cfg.pedestrianAwareness !== false && game.pedestrians?.list) {
      const peds = game.pedestrians.list();
      let k = 0;
      for (let i = 0; i < peds.length; i++) {
        const p = peds[i];
        if (p.state === "dead" || p.dormant) continue; // un piéton endormi (champ `dormant` de Hugo, Issue #235) n'est jamais sur la chaussée : inutile
        const dxp = p.x - fcx, dzp = p.z - fcz, d2 = dxp * dxp + dzp * dzp;
        if (d2 > pr2) continue;
        const id = "ped-" + p.id;
        if (haveSet.has(id)) continue;
        const sp = p.state === "wait" || p.state === "idle" || d2 > fz2 ? 0 : (p.speed ?? 0);
        const o = pedPool[k] || (pedPool[k] = { id: "", x: 0, z: 0, vx: 0, vz: 0, heading: 0, speed: 0, len: 0.6, w: 0.6, src: "list", ped: true });
        k++;
        o.id = id; o.x = p.x; o.z = p.z; o.vx = Math.sin(p.heading) * sp; o.vz = Math.cos(p.heading) * sp; o.heading = p.heading; o.speed = sp;
        others.push(o);
      }
    }
    sirenList.length = 0;
    let si = 0;
    for (const id of sirens) {
      const v = game.vehicles.get(id);
      if (!v) { sirens.delete(id); continue; }
      const o = sirenPool[si] || (sirenPool[si] = { id: 0, x: 0, z: 0, heading: 0 });
      si++; o.id = id; o.x = v.state.x; o.z = v.state.z; o.heading = v.state.heading;
      sirenList.push(o);
    }
    ctx.laneChange = cfg.laneChange !== false; ctx.pedCautionSpeed = cfg.pedCautionSpeed; ctx.speedFactor = speedFactor(); ctx.cwBusy.clear();
    ctx.net = net; ctx.signals = signals; ctx.time = game.clock.time;
    const lod2 = cfg.lodDistance * cfg.lodDistance;
    controlTick++;
    for (const d of drivers.values()) { // (retirer le conducteur courant pendant le parcours est permis)
      const veh = game.vehicles.get(d.vehicleId);
      if (!veh || veh.driver !== d.id) { removeDriver(d, { keepVehicle: true }); continue; }
      const st = veh.state;
      // Simulation adaptative : au-delà de lodDistance, une voiture n'est recalculée qu'un pas sur trois (10 Hz au lieu de 30).
      const far = (st.x - fcx) ** 2 + (st.z - fcz) ** 2 > lod2;
      if (far && (controlTick + d.lodPhase) % 3 !== 0 && !st.destroyed) continue;
      ctx.dt = far ? dt * 3 : dt;
      if (st.destroyed) { removeDriver(d, { keepVehicle: true }); abandoned.add(veh.id); continue; }
      const sz = veh.params.size;
      selfObj.id = veh.id; selfObj.x = st.x; selfObj.z = st.z; selfObj.heading = st.heading; selfObj.vf = st.vf; selfObj.len = sz.l; selfObj.w = sz.w; selfObj.params = veh.params;
      game.vehicles.setInput(veh.id, drive(ctx, d, selfObj));
      if (d.broken) { stats.orbitRemoved++; removeDriver(d); }
    }
  }

  function popStep() {
    if (!ensureNetwork()) return;
    const focus = getFocus();
    const ring = spawnRing(focus);
    desired = capByRoad(game.budget ? game.budget.allow(Math.round(cfg.maxCars * curve() * densityFactor()), { min: 4 }) : cfg.maxCars, ring);
    const far2 = cfg.despawnRadius ** 2;
    if (game.vehicles.setLights) { const want = lightsWanted(); for (const d of drivers.values()) { const v = game.vehicles.get(d.vehicleId); if (v && v.state.lights !== want && !v.state.destroyed) game.vehicles.setLights(v.id, want); } }
    for (const d of [...drivers.values()]) {
      const v = game.vehicles.get(d.vehicleId);
      if (!v) { removeDriver(d, { keepVehicle: true }); continue; }
      const dist2 = (v.state.x - focus.x) ** 2 + (v.state.z - focus.z) ** 2;
      // (un feu rouge, un passage piéton ou un arrêt de bus n'est pas un blocage : `blocked` ne les compte pas)
      if (dist2 > far2 || (d.stuck > 45 && dist2 > 60 * 60) || ((d.blocked || 0) > 15 && dist2 > cfg.farStuckRadius * cfg.farStuckRadius)) {
        if (d.stuck > 15 || (d.blocked || 0) > 15) stats.stuckRemoved++;
        removeDriver(d);
      }
    }
    for (const id of [...abandoned]) {
      const v = game.vehicles.get(id);
      if (!v) { abandoned.delete(id); continue; }
      if (game.state.get("inVehicle") === id || v.driver) { abandoned.delete(id); continue; }
      if ((v.state.x - focus.x) ** 2 + (v.state.z - focus.z) ** 2 > far2) { game.vehicles.remove(id); abandoned.delete(id); }
    }
    if (drivers.size > desired) { // trop de monde : on retire le plus éloigné, s'il est hors du champ proche
      let worst = null, wd = 100 * 100;
      for (const d of drivers.values()) {
        const v = game.vehicles.get(d.vehicleId);
        const dd = (v.state.x - focus.x) ** 2 + (v.state.z - focus.z) ** 2;
        if (dd > wd) { wd = dd; worst = d; }
      }
      if (worst) removeDriver(worst);
    } else {
      let n = Math.min(desired - drivers.size, 3);
      while (n-- > 0 && trySpawn(focus, ring));
    }
  }

  function signalStep() {
    if (!signals) return;
    const focus = getFocus(), t = game.clock.time;
    for (const id of signals.ids) {
      const n = net.nodes.get(id);
      if ((n.x - focus.x) ** 2 + (n.z - focus.z) ** 2 > 300 * 300) continue;
      for (const axis of [0, 1]) {
        const st = signals.stateOfAxis(id, axis, t), key = id * 2 + axis;
        if (sigState.get(key) !== st) { sigState.set(key, st); game.emit("traffic:signal-change", { nodeId: id, axis, state: st }); }
      }
    }
  }

  function fixedUpdate(dt) {
    ctrlAcc += dt;
    const step = 1 / cfg.controlHz;
    if (ctrlAcc >= step) { controlStep(ctrlAcc); ctrlAcc = 0; }
  }
  function update(dt) {
    popAcc += dt; sigAcc += dt;
    if (popAcc >= 1 / cfg.popHz) { popAcc = 0; if (cfg.population !== false) popStep(); }
    if (sigAcc >= 0.2) { sigAcc = 0; signalStep(); }
  }

  /** Remplit tout de suite la zone autour du joueur (au démarrage ou après une téléportation). */
  function fill() {
    if (!ensureNetwork()) return 0;
    const focus = getFocus();
    const ring = spawnRing(focus);
    desired = capByRoad(game.budget ? game.budget.allow(Math.round(cfg.maxCars * curve() * densityFactor()), { min: 4 }) : cfg.maxCars, ring);
    let guard = desired * 4;
    while (drivers.size < desired && guard-- > 0) trySpawn(focus, ring);
    return drivers.size;
  }


  // ---------- Panique ----------
  function panic(d, duration) {
    const was = game.clock.time < d.panicUntil;
    d.panicUntil = game.clock.time + (Array.isArray(duration) ? rng.range(duration[0], duration[1]) : duration);
    if (!was) { d.hornUntil = game.clock.time + 1.5; stats.panicked++; game.emit("traffic:panic", { vehicleId: d.vehicleId }); game.emit("traffic:honk", { vehicleId: d.vehicleId }); }
  }
  function panicAt(x, z, radius, duration) {
    let n = 0;
    for (const d of drivers.values()) {
      const v = game.vehicles.get(d.vehicleId);
      if (v && (v.state.x - x) ** 2 + (v.state.z - z) ** 2 < radius * radius) { panic(d, duration); n++; }
    }
    return n;
  }
  const posOf = (e) => (e?.position ?? e?.origin ?? (e && e.x !== undefined && e.z !== undefined ? e : null));

  // ---------- Événements ----------
  function bind() {
    offs.push(game.on("vehicle:exit", (e) => { // carjacking ou sortie : le conducteur PNJ quitte le trafic, la voiture reste
      const d = drivers.get(e.vehicleId);
      if (d && e.characterId === d.id) {
        removeDriver(d, { keepVehicle: true });
        abandoned.add(e.vehicleId);
        if (e.carjacked) stats.carjacked++;
      }
    }));
    offs.push(game.on("vehicle:remove", (e) => { const d = drivers.get(e.vehicleId); if (d) removeDriver(d, { keepVehicle: true }); abandoned.delete(e.vehicleId); }));
    offs.push(game.on("vehicle:explode", (e) => { const d = drivers.get(e.vehicleId); if (d) { removeDriver(d, { keepVehicle: true }); abandoned.add(e.vehicleId); } }));
    offs.push(game.on("player:spawn", (e) => { if (e?.player) playerRef = e.player; }));
    offs.push(game.on("terrain:ready", () => ensureNetwork()));
    for (const name of cfg.threatEvents ?? THREAT_EVENTS) offs.push(game.on(name, (e) => {
      const p = posOf(e);
      if (p) panicAt(p.x, p.z ?? p.y, Math.max(cfg.panicRadius ?? 40, (e.radius ?? 0) * 2), [8, 14]);
    }));
    // Coup de feu : les conducteurs dans le rayon audible (au plus panicRadius) paniquent.
    offs.push(game.on("weapon:fire", (e) => {
      const p = posOf(e), noise = e?.noise ?? 0;
      if (p && noise > 0) panicAt(p.x, p.z ?? p.y, Math.min(noise, cfg.panicRadius ?? 40), [6, 10]);
    }));
    offs.push(game.on("ped:hit", (e) => { const d = e?.vehicleId && drivers.get(e.vehicleId); if (d) panic(d, [8, 12]); }));
    // Choc de véhicule (Dante) : le conducteur concerné panique ; les voisins proches un court instant.
    offs.push(game.on("vehicle:crash", (e) => {
      const d = drivers.get(e.vehicleId);
      if (d && (e.damage ?? 1) > 0) panic(d, [6, 10]);
      if (e.x !== undefined) { for (const o of drivers.values()) { if (o === d) continue; const v = game.vehicles.get(o.vehicleId); if (v && (v.state.x - e.x) ** 2 + (v.state.z - e.z) ** 2 < 15 * 15) panic(o, [3, 5]); } }
    }));
  }

  function dispose() {
    for (const off of offs.splice(0)) off();
    for (const d of [...drivers.values()]) removeDriver(d);
  }

  // ---------- API publique ----------
  return {
    cfg, bind, dispose, fixedUpdate, update, fill,
    /** Pour les tests et le debug : fait apparaître un conducteur sur une voie donnée. */
    spawnForTest: (seg, s, o) => { ensureNetwork(); return spawnAt(seg, s, o); },
    setRoadGraph,
    setFocus(x, z) { manualFocus = { x, z }; },
    clearFocus() { manualFocus = null; },
    setDensity(maxCars) { cfg.maxCars = Math.max(0, maxCars | 0); },
    setVisibilityTest(fn) { visibleTest = fn; },
    addObstacleProvider(fn) { providers.push(fn); return () => providers.splice(providers.indexOf(fn), 1); },

    // ---------- Itinéraires, panique, sirènes, adoption ----------
    /** Envoie un véhicule du trafic vers un point : il suit le plus court chemin jusqu'au nœud le plus proche, puis `traffic:arrived`. */
    driveTo(vehicleId, x, z) {
      const d = drivers.get(vehicleId);
      if (!d || !ensureNetwork()) return false;
      const target = net.nearestNode(x, z);
      const plan = net.route(d.next.to, d.next.edgeId, target.id);
      if (!plan) return false;
      d.plan = plan; d.dest = { node: target.id, x: target.x, z: target.z };
      return true;
    },
    cancelDestination(vehicleId) { const d = drivers.get(vehicleId); if (d) { d.plan = []; d.dest = null; } },
    /** Met sous contrôle du trafic un véhicule sans conducteur (taxi, véhicule de mission) posé près d'une route. */
    adopt(vehicleId) {
      const veh = game.vehicles.get(vehicleId);
      if (!veh || veh.driver || drivers.has(vehicleId) || !ensureNetwork()) return null;
      const lane = net.nearestLane(veh.state.x, veh.state.z, veh.state.heading);
      if (!lane) return null;
      const id = `traffic-${nextId++}`;
      game.vehicles.enter(vehicleId, id);
      abandoned.delete(vehicleId);
      const d = {
        id, vehicleId, seg: lane.seg, next: null, cruise: rng.range(0.7, 1.0), patience: rng.range(0.85, 1.2),
        reserved: new Set(), stuck: 0, leadGap: Infinity, bornAt: game.clock.time, big: veh.params.size.l > 6, kind: cfg.stops === false ? null : kindOf(veh.type),
        shift: 0, shiftTarget: 0, panicUntil: 0, hornUntil: 0, overtake: null, lc: null, yield: false, plan: [], dest: null, lodPhase: rng.int(3),
      };
      d.next = pickNext(net, rng, lane.seg, d);
      drivers.set(vehicleId, d);
      game.emit("traffic:spawn", { vehicleId, driverId: id, type: veh.type, adopted: true });
      return d;
    },
    /** Fait paniquer les conducteurs du trafic dans un rayon : ils foncent, brûlent les feux et klaxonnent. */
    panicAt(x, z, radius = 40, duration = [8, 14]) { return panicAt(x, z, radius, duration); },
    panicDriver(vehicleId, duration = 10) { const d = drivers.get(vehicleId); if (d) panic(d, duration); return !!d; },
    /** Active/coupe la sirène d'un véhicule (Jules) : les voitures du trafic devant lui se serrent à droite et ralentissent. */
    setSiren(vehicleId, on = true) { if (on) sirens.add(vehicleId); else sirens.delete(vehicleId); },
    /** Arrêts de bus et de taxi : [{id, edgeId, dir, lane, s, x, y, z, heading}] (tous, ou ceux dans un rayon). */
    getStops(x, z, radius) { if (!ensureNetwork()) return []; return x === undefined ? net.stops : net.stops.filter((st) => (st.x - x) ** 2 + (st.z - z) ** 2 <= radius * radius); },
    /** Véhicule actuellement arrêté à un arrêt (en attente) : {vehicleId, kind, until} ou null. */
    dwellingAt(stopId) { for (const d of drivers.values()) if (d.dwell && d.dwell.id === stopId) return { vehicleId: d.vehicleId, kind: d.kind, until: d.dwell.until }; return null; },
    /**
     * Places de stationnement au bord des rues : [{id, edgeId, dir, s, x, y, z, heading}] (toutes, ou celles dans un rayon).
     * Un véhicule sans conducteur posé exactement là ne gêne pas la circulation.
     */
    getParkingSpots(x, z, radius) {
      if (!ensureNetwork()) return [];
      const all = net.parkingSpots();
      return x === undefined ? all : all.filter((p) => (p.x - x) ** 2 + (p.z - z) ** 2 <= radius * radius);
    },
    /** Libère un véhicule du trafic (la police ou une mission le reprend). */
    release(vehicleId) { const d = drivers.get(vehicleId); if (d) removeDriver(d, { keepVehicle: true }); return !!d; },
    isTraffic: (vehicleId) => drivers.has(vehicleId),
    list: () => [...drivers.values()],
    getStats: () => ({ ...stats, count: drivers.size, desired, abandoned: abandoned.size }),
    /** Têtes de feux dans un rayon : {nodeId, x, y, z, half, states:[axe0, axe1], approaches:[{edgeId, axis, ux, uz}]}. */
    getSignalHeads(x, z, radius = 200) {
      if (!signals) return [];
      const t = game.clock.time, out = [];
      for (const id of signals.ids) {
        const n = net.nodes.get(id);
        if ((n.x - x) ** 2 + (n.z - z) ** 2 > radius * radius) continue;
        out.push({
          nodeId: id, x: n.x, y: n.y ?? 0, z: n.z, half: net.nodeHalf(id),
          states: [signals.stateOfAxis(id, 0, t), signals.stateOfAxis(id, 1, t)],
          approaches: n.edges.map((eid) => {
            const e = net.edges.get(eid), sgn = e.a === id ? 1 : -1;
            return { edgeId: eid, axis: signals.axisOf(e), ux: ((e.bx - e.ax) / e.length) * sgn, uz: ((e.bz - e.az) / e.length) * sgn };
          }),
        });
      }
      return out;
    },
    get network() { return net; },
    get reservations() { return reservations; },
    get signals() { return signals; },
  };
}

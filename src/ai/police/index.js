// Police (Jules) : niveau de recherche branché au jeu. La logique pure est dans wanted.js,
// les données (crimes, durées) dans crimes.js. Voir claude/jules.md pour l'API et les limites.
//
// ÉTAT : niveau de recherche, flotte (voitures, agents à pied, hélicoptères, barrages), arrestation et zones
// interdites sont branchés (voir claude/jules.md). Ce qui est encore provisoire est marqué PROVISOIRE.

import { createWantedSystem } from "./wanted.js";
import { planUnits, createArrestMeter } from "./units.js";
import { createFleet } from "./cruisers.js";
import { createZoneWatcher } from "./zones.js";
import { sightFactor } from "./sight.js";
import { VICTIM_CRIMES, VEHICLE_TYPE_CRIMES, ZONE_KIND_CRIMES } from "./crimes.js";

export const CONFIG = {
  sightRange: 60,          // m : portée de vue d'une voiture de police (PROVISOIRE, à régler en jeu)
  policeVehicleType: "police_cruiser",   // type Dante (game.vehicles.types)
  witnessWindow: 0.25,     // s : un ped:witness proche d'un crime en fait un crime « vu par un civil »
  crashSpeed: 12,          // m/s : en dessous, un choc n'est pas un délit (PROVISOIRE)
  dedupe: 1,               // s : un même crime n'est pas compté deux fois d'affilée
};

export function createPolice(game, opts = {}) {
  const cfg = { ...CONFIG, ...opts };
  const wanted = createWantedSystem({ ...opts, emit: (n, d) => game.emit(n, d) });
  const offs = [];
  let sightProvider = null;       // fn(game) => { seen, position? } ; null = vue provisoire ci-dessous
  let lastSight = { seen: false };
  let lastWitness = -Infinity;
  const queue = [];               // crimes en attente de qualification : { id, position, time }
  const arrestMeter = createArrestMeter(opts.arrest);
  const fleet = opts.fleet === false ? null : createFleet(game, { get phase() { return wanted.phase; }, get stars() { return wanted.stars; }, get lastKnown() { return wanted.lastKnown; }, plan: (have) => planUnits(wanted.stars, have, { budgetScale: game.budget?.scale ?? 1 }) }, opts.fleet || {});
  const zones = createZoneWatcher((id, pos) => wanted.reportCrime(id, { position: pos, seen: "police" }));
  let seenVehicle;                // véhicule du joueur la dernière fois qu'un agent l'a vu (undefined = jamais vu)
  let resistT = 0;
  const lastCrime = new Map();    // id → temps du dernier crime (dédoublonnage)

  const now = () => game.clock?.time ?? 0;
  // Cleo met `inVehicle` à false (pas null) quand le joueur est à pied : on ramène tout à null.
  const playerVehicleId = () => { const v = game.state?.get?.("inVehicle"); return v === false || v == null ? null : v; };
  // Véhicule de police : une voiture de police, ou n'importe quel véhicule piloté par un de mes conducteurs (SUV lourds).
  // Un SUV civil du trafic n'est PAS de la police.
  const isPolice = (v) => v.type === cfg.policeVehicleType || (typeof v.driver === "string" && v.driver.startsWith("police-"));
  const cops = [];                // véhicules de police de cette image, remplis une fois par update() (évite 2 list().filter par image)
  function refreshCops() { cops.length = 0; const l = game.vehicles?.list?.(); if (l) for (const v of l) if (isPolice(v) && !v.state?.destroyed) cops.push(v); }
  const playerPos = () => { const p = game.player?.position; return p ? { x: p.x, y: p.y, z: p.z } : null; };

  // Vue PROVISOIRE : une voiture de police à moins de `sightRange` voit le joueur, sauf si le raycast de
  // Nils (game.physics.raycastHit, quand il existera) montre un obstacle. Sans physique : distance seule.
  function defaultSight() {
    const p = playerPos();
    if (!p) return { seen: false };
    for (const v of cops) {
      const dx = p.x - v.state.x, dz = p.z - v.state.z, dist = Math.hypot(dx, dz);
      if (dist > cfg.sightRange * sightFactor(game)) continue;      // nuit et discrétion (sight.js)
      const hit = game.physics?.raycastHit?.(
        { x: v.state.x, y: (v.state.y ?? 0) + 1.5, z: v.state.z },
        { x: dx, y: (p.y + 1.2) - ((v.state.y ?? 0) + 1.5), z: dz }, dist, { ignoreVehicleId: v.id });
      if (hit && hit.distance < dist - 3) continue;       // 3 m de tolérance : le véhicule du joueur lui-même
      return { seen: true, position: p };
    }
    if (fleet?.helicopters?.sees()) return { seen: true, position: p };                      // l'hélicoptère voit depuis le ciel
    return { seen: false };
  }

  // Un crime vient de se produire : on le qualifie à la fin de la fenêtre (vu par la police, par un témoin, ou par personne).
  function crime(id, position = playerPos()) {
    const t = now();
    if (t - (lastCrime.get(id) ?? -Infinity) < cfg.dedupe) return;
    lastCrime.set(id, t);
    queue.push({ id, position, time: t });
  }

  function resolveCrimes() {
    const t = now();
    while (queue.length && t - queue[0].time >= cfg.witnessWindow) {
      const c = queue.shift();
      const seen = lastSight.seen ? "police" : (lastWitness >= c.time - cfg.witnessWindow ? "witness" : false);
      wanted.reportCrime(c.id, { position: c.position, seen });
    }
  }

  // Qui est « le joueur » pour un événement d'arme ? Iris donne `characterId` (personnage actif par défaut).
  const isPlayerCharacter = (id) => id != null && (id === "player" || id === game.state?.get?.("activeCharacter"));
  // Qui a tué ce piéton ? Hugo reçoit `by` d'Iris (le personnage qui tire : "michael", "franklin", "trevor", ou "cop-N" / "police-N" / "heli-N" pour
  // la police) ou de sa propre collision avec un véhicule ("vehicle:<id>"). Le joueur = son personnage actif ou son véhicule du moment.
  const byPlayer = (by) => {
    if (by == null) return false;
    if (isPlayerCharacter(by)) return true;
    const veh = playerVehicleId();
    if (veh == null) return false;
    if (typeof by === "string" && by.startsWith("vehicle:")) return by.slice(8) === String(veh);
    return by === veh;
  };

  function init() {
    offs.push(
      game.on("ped:witness", () => { lastWitness = now(); }),
      // Format de Hugo : ped:killed { id, x, y, z, by } (voir byPlayer).
      game.on("ped:killed", (d = {}) => { if (byPlayer(d.by)) crime("pedestrian_killed", { x: d.x, z: d.z }); }),
      game.on("ped:hit", (d = {}) => { if (d.vehicleId != null && d.vehicleId === playerVehicleId()) crime("pedestrian_hit"); }),
      game.on("player:death", () => { wanted.clear("death"); fleet?.officers?.clear("death"); }),
      game.on("player:busted", () => wanted.clear("busted")),
      game.on("player:respawn", () => wanted.clear("respawn")),
    );
    // Noms PROPOSÉS pour #14 par Iris (claude/iris.md) : à confirmer par la décision. Si un nom change, tout est ici.
    offs.push(
      // Coup de feu du joueur (`noise` = 0 : arme silencieuse, seul un témoin qui voit la scène compte).
      game.on("weapon:fire", (d = {}) => { if (isPlayerCharacter(d.characterId)) crime("shot_fired", d.position ?? { x: d.x, z: d.z }); }),
      // Un agent tué par le joueur ; les piétons ordinaires passent déjà par ped:killed.
      game.on("combat:kill", (d = {}) => { if (isPlayerCharacter(d.characterId) && d.victimKind === "police") crime("police_killed", d.point); }),
      // Agent touché (même sans mort) par le joueur : agression ; l'agent tué est traité par combat:kill ci-dessus.
      game.on("weapon:hit", (d = {}) => {
        if (!isPlayerCharacter(d.characterId)) return;
        if (d.kind === "police") crime("police_assault", d.point);
        else if (VICTIM_CRIMES[d.kind]) crime(VICTIM_CRIMES[d.kind], d.point);      // vigile, pompier, soldat, aéronef…
        else if (d.kind === "vehicle" && VEHICLE_TYPE_CRIMES[game.vehicles?.get?.(d.id)?.type]) crime(VEHICLE_TYPE_CRIMES[game.vehicles.get(d.id).type], d.point);   // fourgon blindé
      }),
      // Tout module peut signaler un délit du joueur : game.emit("crime:committed", { crime: "shop_robbery", characterId, x, z }).
      game.on("crime:committed", (d = {}) => { if (isPlayerCharacter(d.characterId)) crime(d.crime, d.x != null ? { x: d.x, z: d.z } : undefined); }),
      // Explosion provoquée par le joueur (les explosions sans responsable ne lui sont pas imputées).
      game.on("combat:explosion", (d = {}) => { if (isPlayerCharacter(d.characterId)) crime("explosion", d.position ?? { x: d.x, z: d.z }); }),
      // Choc violent du véhicule du joueur.
      game.on("vehicle:crash", (d = {}) => {
        const mine = d.vehicleId != null && d.vehicleId === playerVehicleId();
        if (mine && (d.speed ?? 0) >= cfg.crashSpeed) crime("reckless_driving", { x: d.x, z: d.z });
      }),
    );
    // Mona : une mission réussie peut effacer la recherche.
    offs.push(game.on("mission:passed", (d = {}) => { if (d.clearWanted) wanted.clear("mission"); }));
  }

  function update(dt) {
    refreshCops();
    lastSight = (sightProvider ? sightProvider(game) : defaultSight()) || { seen: false };
    trackVehicle();
    wanted.observe(lastSight);
    syncTerrainZones();
    zones.update(dt, playerPos());
    resolveCrimes();
    wanted.update(dt);
    checkArrest(dt);
    fleet?.update(dt);
  }

  // Zones interdites du terrain (Elsa : game.terrain.restrictedZones, rectangles) → mes zones. Resynchronisé si la liste change.
  let terrainZones = -1;
  function syncTerrainZones() {
    const list = game.terrain?.restrictedZones;
    if (!Array.isArray(list) || list.length === terrainZones) return;
    terrainZones = list.length;
    for (const z of list) {
      const id = "terrain:" + z.id; zones.remove(id);
      const crime = ZONE_KIND_CRIMES[z.kind] || (z.stars >= 4 ? "restricted_zone" : z.stars === 3 ? "airport_tarmac" : "restricted_prison");
      zones.add({ id, rect: { minX: z.minX, maxX: z.maxX, minZ: z.minZ, maxZ: z.maxZ }, crime });
    }
  }

  // Mémoire du véhicule (GTA V) : la police retient le véhicule du joueur quand elle le voit ; en prendre un autre
  // hors de sa vue lui fait perdre la trace. (L'identité du véhicule suffit : couleur, marque et modèle en découlent.)
  function trackVehicle() {
    if (wanted.stars === 0) { seenVehicle = undefined; return; }
    const veh = playerVehicleId();
    if (lastSight.seen) { seenVehicle = veh; return; }
    if (seenVehicle !== undefined && veh != null && veh !== seenVehicle && wanted.loseTrack("vehicle-change")) seenVehicle = veh;
  }

  // Arrestation : une voiture de police ou un agent à pied au contact d'un joueur quasi immobile (Cleo : game.player.arrest()).
  function checkArrest(dt) {
    const p = playerPos();
    if (!p || wanted.stars === 0 || game.player?.status === "arrested" || game.player?.status === "dead") { arrestMeter.reset(); return; }
    const range = opts.arrest?.range ?? 3;
    const contact = cops.some(v => Math.hypot(p.x - v.state.x, p.z - v.state.z) <= range + 2.5)   // +2,5 m : demi-longueur de la voiture
      || !!fleet?.officers?.nearPlayer(range);                                                     // ou un agent à pied
    const inVeh = playerVehicleId();
    const veh = inVeh != null ? game.vehicles?.get?.(inVeh) : null;
    const vel = game.player?.velocity;
    const speed = veh ? Math.abs(veh.state?.speed ?? 0) : vel ? Math.hypot(vel.x ?? 0, vel.z ?? 0) : 0;
    // À pied, bouger au contact d'un agent quand on est en dessous de 3 étoiles = résister : la recherche monte à 3 étoiles.
    const maxSpeed = opts.arrest?.maxSpeed ?? 2, resistTime = opts.arrest?.resistTime ?? 1.2;
    if (contact && inVeh == null && speed > maxSpeed && wanted.stars < 3) {
      resistT += dt;
      if (resistT >= resistTime) { resistT = 0; wanted.reportCrime("resist_arrest", { position: p, seen: "police" }); }
    } else resistT = Math.max(0, resistT - dt);
    if (arrestMeter.update(dt, { stars: wanted.stars, contact, speed, inVehicle: inVeh != null })) game.emit("player:arrest-request", { by: "police" });
  }

  function dispose() { for (const off of offs.splice(0)) off(); fleet?.dispose(); }

  return {
    init, update, dispose, wanted, crime,
    reportCrime: (id, o) => wanted.reportCrime(id, o),
    setLevel: (n, pos) => wanted.setLevel(n, pos),
    clear: (reason) => wanted.clear(reason),
    plan: (have) => planUnits(wanted.stars, have, { budgetScale: game.budget?.scale ?? 1 }),
    fleet,
    addZone: (zone) => zones.add(zone), removeZone: (id) => zones.remove(id), get zones() { return zones.list; },
    // Pour Mona et Quentin : tant que la police est sur le coup, pas de mission annexe ni d'achat en magasin.
    get blocksActivities() { return wanted.stars > 0; },
    get arrestProgress() { return arrestMeter.progress; },
    setSightProvider: (fn) => { sightProvider = fn || null; },
    get stars() { return wanted.stars; },
    get phase() { return wanted.phase; },
    get lastKnown() { return wanted.lastKnown; },
    get searchProgress() { return wanted.searchProgress; },
    serialize: () => wanted.serialize(),
    // Au chargement : les voitures et agents de la session précédente disparaissent (ils ne sont pas sauvegardés) ;
    // si une recherche est restaurée, la flotte se reforme d'elle-même autour de la dernière position connue.
    deserialize: (d) => { fleet?.dispose(); wanted.deserialize(d); seenVehicle = undefined; },
  };
}

// Forme « module » du manifeste (src/modules.js) : init(game) pose game.police.
let current = null;
export function init(game, opts = {}) { current = createPolice(game, opts); current.init(); game.police = current; return current; }
export function update(dt) { current?.update(dt); }
export function serialize() { return current ? current.serialize() : {}; }
export function deserialize(d) { current?.deserialize(d); }
export function dispose() { current?.dispose(); current = null; }

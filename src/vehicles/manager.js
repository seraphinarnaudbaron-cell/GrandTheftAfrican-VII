// Gestionnaire de véhicules : création, entrée/sortie, entrées de conduite, dégâts, événements.
import { VEHICLES } from "./data/vehicles.js";
import { createState, stepModel } from "./model.js";
import { vehicleBox, zoneOfPoint, seatPositionOf, tireIndices, tireWorldPositions, distToSegment, segmentDistance } from "./geometry.js";
import { MAX_LEVEL, MODS, PAINT_COLORS, emptyMods, applyMods } from "./mods.js";
import { DRIVING_SKILL as SK } from "./data/skill.js";
import { damage as dmg, applyImpact as impact, tickDamage } from "./damage.js";

const PARKED = { throttle: 0, brake: 0, steer: 0, handbrake: true };
const idle = (i) => !i.throttle && !i.brake && !i.steer && !i.handbrake;

export function createVehicleManager(game, { types = VEHICLES, rng = Math.random } = {}) {
  const vehicles = new Map();
  const seatOf = new Map(); // characterId -> { id, seat }
  let nextId = 1;
  let useCounter = 0; // ordre d'usage des véhicules persistants (pour la sauvegarde)
  let heightAt = null;

  const emitAll = (evts) => { for (const e of evts) game.emit(e.name, e.data); };
  const wake = (v) => { v.asleep = false; v.idleTime = 0; };

  // `model` : nom d'une variante (famille sonore ou modèle importé), choisi par qui compose le véhicule (trafic, boutique, rendu).
  // Chaîne non vide d'au plus 64 caractères, sinon null (= la valeur par défaut du type). Le gestionnaire ne l'interprète pas.
  const cleanModel = (m) => (typeof m === "string" && m.length > 0 && m.length <= 64 ? m : null);
  /**
   * Téléporte un véhicule (utile à /tp au volant) : position (x, z), cap facultatif, hauteur du terrain, vitesse remise à zéro,
   * véhicule réveillé. Le rendu interpole la pose entre deux pas : on aligne aussi la pose précédente pour éviter une traînée d'une image.
   * Rend `false` si le véhicule n'existe pas ou si les coordonnées ne sont pas des nombres finis.
   */
  function teleport(id, x, z, heading) {
    const v = vehicles.get(id);
    if (!v || !Number.isFinite(x) || !Number.isFinite(z)) return false;
    const s = v.state;
    s.x = x; s.z = z;
    if (Number.isFinite(heading)) s.heading = heading;
    if (heightAt) s.y = heightAt(x, z);
    s.vx = 0; s.vz = 0; s.vf = 0; s.vl = 0; s.speed = 0; s.yawRate = 0; s.slip = 0; s.skidding = false; s.wheelspin = false; s.pitch = 0; s.roll = 0;
    wake(v);
    const prev = game.physics?.getPreviousPose?.(id);
    if (prev) { prev.x = s.x; prev.y = s.y; prev.z = s.z; prev.heading = s.heading; }
    return true;
  }

  function setModel(id, model) {
    const v = vehicles.get(id);
    if (!v) return false;
    v.model = cleanModel(model);
    return true;
  }

  function spawn(type, { x = 0, z = 0, y = 0, heading = 0, color = null, driver = null, persistent = false, model = null } = {}) {
    const params = types[type];
    if (!params) throw new Error(`vehicles: type inconnu "${type}"`);
    const id = nextId++;
    const state = createState(params, { id, x, y: heightAt ? heightAt(x, z) : y, z, heading });
    // Cible pour la caméra de Boris : { position, heading, speed } suivant l'état en direct.
    const target = { get position() { return state; }, get heading() { return state.heading; }, get speed() { return state.speed; } };
    const v = { id, type, params, baseParams: params, mods: emptyMods(), state, target, color, model: cleanModel(model), input: { throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false }, driver: null, seats: Array(params.seats).fill(null), asleep: false, idleTime: 0, persistent: !!persistent, lastUsed: 0, skill: { pending: 0, pause: 0 }, humanDriver: false };
    if (persistent) v.lastUsed = ++useCounter;
    vehicles.set(id, v);
    game.emit("vehicle:spawn", { vehicleId: id, type, size: params.size, color, model: v.model });
    if (driver) enter(id, driver);
    return v;
  }

  function remove(id) {
    const v = vehicles.get(id);
    if (!v) return false;
    ejectAll(v);
    vehicles.delete(id);
    game.emit("vehicle:remove", { vehicleId: id });
    return true;
  }

  function setInput(id, input) {
    const v = vehicles.get(id);
    if (!v) return;
    // Recopie champ par champ dans l'objet du véhicule : aucune allocation (appelé à chaque pas pour tout le trafic).
    // Un champ absent vaut « relâché » ; l'objet reçu n'est pas gardé, l'appelant peut le réutiliser.
    const i = v.input;
    i.throttle = input?.throttle || 0;
    i.brake = input?.brake || 0;
    i.steer = input?.steer || 0;
    i.handbrake = !!input?.handbrake;
    i.horn = !!input?.horn;
    if (!idle(i)) wake(v);
  }

  const ZERO = () => ({ throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false });

  /** seat 0 = conducteur (carjacking si occupé), seat > 0 = passager (refusé si occupé). */
  function enter(id, characterId = "player", { seat = 0 } = {}) {
    const v = vehicles.get(id);
    if (!v || v.state.destroyed || seat < 0 || seat >= v.params.seats) return false;
    const cur = seatOf.get(characterId);
    if (cur && cur.id === id && cur.seat === seat) return true;
    const occ = v.seats[seat];
    if (occ && occ !== characterId && seat > 0) return false;
    if (cur) exit(characterId);
    if (occ && occ !== characterId) exit(occ, { carjacked: true });
    v.seats[seat] = characterId;
    seatOf.set(characterId, { id, seat });
    if (characterId === "player") { v.persistent = true; v.lastUsed = ++useCounter; } // la voiture du joueur est sauvegardée
    if (seat === 0) { v.driver = characterId; v.humanDriver = isHuman(characterId); v.input = ZERO(); } // calculé une fois ici, pas à chaque pas
    wake(v);
    if (characterId === "player") { game.state.set("inVehicle", id); game.state.set("vehicleSeat", seat); }
    game.emit("vehicle:enter", { vehicleId: id, characterId, type: v.type, seat, vehicle: v.target });
    return true;
  }

  /** Premier siège passager libre (>= 1), ou -1. */
  const freePassengerSeat = (v) => { for (let i = 1; i < v.seats.length; i++) if (!v.seats[i]) return i; return -1; };

  function exit(characterId = "player", { carjacked = false, forced = false, thrown = false } = {}) {
    const cur = seatOf.get(characterId);
    const v = cur && vehicles.get(cur.id);
    if (!v) return null;
    const { id, seat } = cur;
    const s = v.state;
    // Gauche = (cos h, -sin h). Conducteur et sièges pairs à gauche, sièges impairs à droite.
    const side = seat % 2 === 0 ? 1 : -1;
    const off = v.params.size.w / 2 + 0.9;
    const position = { x: s.x + side * Math.cos(s.heading) * off, y: s.y, z: s.z - side * Math.sin(s.heading) * off };
    if (heightAt) position.y = heightAt(position.x, position.z);
    if (seat === 0) emitSkill(v, SK.flushMin); // reste de la compétence de conduite non encore émis
    seatOf.delete(characterId);
    v.seats[seat] = null;
    if (seat === 0) { v.driver = null; v.humanDriver = false; v.input = ZERO(); setHorn(v, false); }
    wake(v);
    if (characterId === "player") { game.state.set("inVehicle", null); game.state.set("vehicleSeat", null); }
    // `player` : cible de repli pour la caméra (point de sortie) ; Cleo peut la remplacer par son personnage.
    const player = { position: { ...position }, heading: s.heading, speed: 0 };
    const data = { vehicleId: id, characterId, seat, position, heading: s.heading, speed: s.speed, bailOut: forced || s.speed > 8, carjacked, thrown, player };
    game.emit("vehicle:exit", data);
    return data;
  }

  const ejectAll = (v, opts) => { for (const c of [...v.seats]) if (c) exit(c, opts); };

  function setHorn(v, on) {
    if (v.state.horn === on) return;
    v.state.horn = on;
    game.emit("vehicle:horn", { vehicleId: v.id, on });
  }
  function setLights(id, on) {
    const v = vehicles.get(id);
    if (!v || v.state.lights === !!on) return;
    v.state.lights = !!on;
    game.emit("vehicle:lights", { vehicleId: id, on: !!on });
  }
  function setSiren(id, on) {
    const v = vehicles.get(id);
    if (!v || v.state.siren === !!on) return;
    v.state.siren = !!on;
    game.emit("vehicle:siren", { vehicleId: id, on: !!on });
  }

  // --- Compétence de conduite (Issue #239) ---
  const isHuman = (id) => SK.humans.includes(id);
  function emitSkill(v, min) {
    const k = v.skill;
    if (!v.driver || !isHuman(v.driver) || !(k.pending >= min)) return;
    game.emit("skill:gain", { characterId: v.driver, skill: "driving", amount: Math.round(k.pending * 10000) / 10000 });
    k.pending = 0;
  }

  const get = (id) => vehicles.get(id) || null;
  const list = () => [...vehicles.values()];

  function nearest(x, z, radius = 4, filter = null) {
    let best = null, bd = radius * radius;
    for (const v of vehicles.values()) {
      if (v.state.destroyed || (filter && !filter(v))) continue;
      const d = (v.state.x - x) ** 2 + (v.state.z - z) ** 2;
      if (d <= bd) { bd = d; best = v; }
    }
    return best;
  }

  /**
   * Modifie un véhicule. mod : engine|brakes|tires|armor (+ level 1..MAX_LEVEL) ou paint (+ color).
   * Renvoie { ok: true, ... } ou { ok: false, reason } (unknown-vehicle | unknown-mod | bad-level | already-better).
   */
  function setMod(id, mod, { level, color } = {}, characterId = null) {
    const v = vehicles.get(id);
    if (!v) return { ok: false, reason: "unknown-vehicle" };
    if (mod === "paint") {
      v.color = color ?? PAINT_COLORS[Math.floor(rng() * PAINT_COLORS.length)];
      game.emit("vehicle:mod", { vehicleId: id, characterId, mod, color: v.color });
      return { ok: true, mod, color: v.color };
    }
    if (!MODS.includes(mod)) return { ok: false, reason: "unknown-mod" };
    if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) return { ok: false, reason: "bad-level" };
    if (level <= v.mods[mod]) return { ok: false, reason: "already-better" };
    v.mods[mod] = level;
    const oldBody = v.params.bodyHealth;
    v.params = applyMods(v.baseParams, v.mods);
    v.state.health.body += v.params.bodyHealth - oldBody; // le blindage ajoute de la résistance
    wake(v);
    game.emit("vehicle:mod", { vehicleId: id, characterId, mod, level });
    return { ok: true, mod, level };
  }

  /** Véhicule occupé par un personnage ("player" ou son vrai nom, si c'est le personnage actif). */
  function vehicleOf(characterId) {
    let cur = seatOf.get(characterId);
    if (!cur && characterId === game.state.get("activeCharacter")) cur = seatOf.get("player");
    return cur ? cur.id : undefined;
  }

  // --- Sauvegarde (Rosa : game.save() / game.load()) ---
  // Seuls les véhicules persistants (conduits par le joueur, ou créés avec { persistent: true }) sont
  // sauvegardés ; le trafic de Gaia réapparaît tout seul. Aucun occupant, aucune vitesse : voiture à l'arrêt.
  const SAVE_VERSION = 1, SAVE_MAX = 12;
  const num = (x, d = 0) => (Number.isFinite(x) ? x : d);
  const r3 = (x) => Math.round(x * 1000) / 1000;

  function serialize() {
    const list = [...vehicles.values()].filter((v) => v.persistent && !v.state.destroyed).sort((a, b) => b.lastUsed - a.lastUsed).slice(0, SAVE_MAX);
    return {
      version: SAVE_VERSION,
      vehicles: list.map((v) => {
        const s = v.state, h = s.health;
        const x = r3(s.x), z = r3(s.z);
        // y dérive des coordonnées ARRONDIES : au chargement on recalcule y de la même façon, donc save -> load -> save est un point fixe.
        const y = heightAt ? r3(heightAt(x, z)) : r3(s.y);
        return {
          type: v.type, x, y, z, heading: r3(s.heading), color: v.color ?? null, model: v.model,
          mods: { ...v.mods }, lights: !!s.lights, siren: !!s.siren, onFire: !!s.onFire, burn: r3(s.burn),
          health: { engine: r3(h.engine), body: r3(h.body), tires: [...h.tires], windshield: !!h.windshield },
        };
      }),
    };
  }

  function deserialize(data) {
    if (!data) return; // pas de données de véhicules dans cette sauvegarde : on garde les véhicules actuels
    // Version inconnue ou données illisibles : on lève AVANT de retirer quoi que ce soit (les véhicules actuels restent intacts) ;
    // le noyau rattrape l'erreur et émet `core:module-error` { phase: "deserialize" } (Issue #565, décision 0018).
    if (data.version !== SAVE_VERSION) throw new Error(`vehicles : version de sauvegarde inconnue (${data.version}, attendue ${SAVE_VERSION})`);
    if (!Array.isArray(data.vehicles)) throw new Error("vehicles : sauvegarde illisible (liste de véhicules absente)");
    for (const v of [...vehicles.values()]) if (v.persistent) remove(v.id); // remplace les véhicules persistants courants
    // La liste est triée du plus récemment utilisé au plus ancien : on recrée du plus ancien au plus récent pour que les
    // compteurs d'usage conservent cet ordre (sinon chaque chargement l'inverserait : Issue #153).
    for (const d of data.vehicles.slice(0, SAVE_MAX).reverse()) {
      if (!d || !types[d.type]) continue;
      const v = spawn(d.type, { x: num(d.x), y: num(d.y), z: num(d.z), heading: num(d.heading), color: Number.isFinite(d.color) ? d.color : null, model: d.model, persistent: true });
      if (!heightAt) v.state.y = num(d.y);
      const mods = emptyMods();
      for (const m of MODS) mods[m] = Number.isInteger(d.mods?.[m]) ? Math.min(MAX_LEVEL, Math.max(0, d.mods[m])) : 0;
      v.mods = mods;
      v.params = applyMods(v.baseParams, mods);
      const h = v.state.health, sh = d.health || {};
      h.engine = Math.min(v.params.engineHealth, Math.max(0, num(sh.engine, v.params.engineHealth)));
      h.body = Math.min(v.params.bodyHealth, Math.max(0, num(sh.body, v.params.bodyHealth)));
      if (Array.isArray(sh.tires)) for (let i = 0; i < h.tires.length; i++) h.tires[i] = !!sh.tires[i];
      h.windshield = !!sh.windshield;
      v.state.smoking = h.engine < 300;
      if (d.onFire && h.engine <= 0) { v.state.onFire = true; v.state.burn = Math.max(0, num(d.burn)); }
      if (d.lights) setLights(v.id, true);
      if (d.siren) setSiren(v.id, true);
    }
  }

  /** Boîte orientée du véhicule (pour la physique, la police, les tirs) ou null. */
  function box(id) {
    const v = vehicles.get(id);
    return v ? vehicleBox(v.state, v.params) : null;
  }
  /** Zone touchée (front|rear|left|right) pour un point de contact du monde ; null si le véhicule n'existe pas. */
  function zoneAt(id, x, z) {
    const v = vehicles.get(id);
    return v ? zoneOfPoint(v.state, v.params, x, z) : null;
  }

  /** Position monde (x, y, z) d'une place, ou null (véhicule ou place inexistants). y = tête assise. */
  function seatPosition(id, seat = 0) {
    const v = vehicles.get(id);
    if (!v || !Number.isInteger(seat) || seat < 0 || seat >= v.params.seats) return null;
    return seatPositionOf(v.state, v.params, seat);
  }

  function damage(id, opts) {
    const v = vehicles.get(id);
    if (!v) return;
    emitAll(dmg(v.state, v.params, opts));
    wake(v);
  }
  function applyImpact(id, opts) {
    const v = vehicles.get(id);
    if (!v) return;
    const hurt = impact(v.state, v.params, opts, rng);
    emitAll(hurt);
    if (hurt.some((e) => e.name === "vehicle:crash")) { v.skill.pending = 0; v.skill.pause = SK.crashPause; } // « sans accident »
    wake(v);
    // Motard (ou cycliste) projeté par un choc assez fort : tous les occupants sortent (bailOut, thrown).
    // Le seuil `ejectSpeed` est un choix de conception de Dante (la recherche ne donne aucune valeur).
    if (v.params.type === "moto" && v.params.ejectSpeed && (opts?.speed || 0) >= v.params.ejectSpeed && !v.state.destroyed) ejectAll(v, { forced: true, thrown: true });
  }

  /**
   * Crève des pneus (herse, tir, sabotage). which : "all" | "front" | "rear" | "left" | "right" | indice | tableau
   * (convention des indices : voir geometry.js, tireLayout). Renvoie les indices nouvellement crevés.
   */
  function puncture(id, which = "all") {
    const v = vehicles.get(id);
    if (!v || v.state.destroyed) return [];
    const done = [];
    for (const i of tireIndices(v.params, which)) {
      if (v.state.health.tires[i]) continue;
      emitAll(dmg(v.state, v.params, { tire: i }));
      done.push(i);
    }
    if (done.length) wake(v);
    return done;
  }

  /**
   * Herse : segment au sol [a, b] ({x, z}). Crève les pneus dont la trajectoire pendant le pas (de la position précédente
   * à l'actuelle) passe à moins de `radius` m du segment : balayage exact, donc aucune traversée sans effet à grande vitesse
   * et aucun élargissement parasite de la herse. À appeler à chaque pas tant que la herse existe.
   * Option `skip(v) => boolean` : les véhicules pour lesquels elle renvoie vrai sont ignorés (ni crevés, ni signalés, ni touchés) ;
   * c'est la bonne façon d'épargner la police, sans `repair` (qui remettrait aussi toute la santé à neuf).
   * Renvoie [{ vehicleId, tires: [indices] }] pour les véhicules touchés ce pas-ci.
   */
  function puncturesOnSegment(a, b, { radius = 0.4, dt = 1 / 60, skip = null } = {}) {
    const hits = [];
    for (const v of vehicles.values()) {
      const s = v.state;
      if (s.destroyed || (typeof skip === "function" && skip(v))) continue;
      if (distToSegment(s.x, s.z, a, b) > radius + s.speed * dt + v.params.size.l / 2 + 0.5) continue; // rejet rapide
      const pos = tireWorldPositions(s, v.params), tires = [];
      for (let i = 0; i < pos.length; i++) {
        if (s.health.tires[i]) continue;
        const prev = { x: pos[i].x - s.vx * dt, z: pos[i].z - s.vz * dt };
        if (segmentDistance(prev, pos[i], a, b) <= radius) tires.push(i);
      }
      if (tires.length) { puncture(v.id, tires); hits.push({ vehicleId: v.id, tires }); }
    }
    return hits;
  }
  function repair(id) {
    const v = vehicles.get(id);
    if (!v) return;
    const s = v.state, p = v.params;
    s.health = { engine: p.engineHealth, body: p.bodyHealth, tires: Array(p.tires).fill(false), windshield: false };
    s.onFire = false; s.burn = 0; s.destroyed = false; s.smoking = false;
  }
  /** Pour la physique (Nils) : écrase position/vitesse après une collision, un téléport, etc. */
  function setState(id, patch) {
    const v = vehicles.get(id);
    if (!v) return;
    Object.assign(v.state, patch);
    wake(v);
  }

  /** `game.skills.multiplier('drivingGrip')` (module de Paul, #554, 1 à 1,15) borné à 0,5..1,5 ; 1 si le module est absent, en panne ou renvoie n'importe quoi. */
  function skillGripMultiplier() {
    const f = game.skills?.multiplier;
    if (typeof f !== "function") return 1;
    try { const m = f.call(game.skills, "drivingGrip"); return Number.isFinite(m) ? Math.min(1.5, Math.max(0.5, m)) : 1; } catch { return 1; }
  }

  function fixedUpdate(dt) {
    const env = { heightAt, wetness: game.state.get("wetness") || 0, gripMul: 1 };
    let humanGrip = null; // multiplicateur de compétence, lu une seule fois par pas et seulement s'il y a un conducteur humain
    for (const v of vehicles.values()) {
      const s = v.state;
      emitAll(tickDamage(s, v.params, dt));
      if (s.destroyed) { if (v.seats.some(Boolean)) ejectAll(v, { forced: true }); setHorn(v, false); continue; }
      setHorn(v, !!(v.driver && v.input.horn) && s.engineOn !== false);
      if (v.asleep) continue;
      const input = v.driver ? v.input : PARKED;
      if (v.humanDriver) { if (humanGrip === null) humanGrip = skillGripMultiplier(); env.gripMul = humanGrip; } else env.gripMul = 1;
      stepModel(s, v.params, input, dt, env);
      if (v.humanDriver && v.params.drivingSkill !== false) {
        const k = v.skill;
        if (k.pause > 0) k.pause -= dt;
        else if (s.vf > SK.minSpeed) { k.pending += s.vf * dt * SK.perMeter; emitSkill(v, SK.emitAt); }
      }
      if (s.speed < 0.05 && Math.abs(s.yawRate) < 0.01 && (!v.driver || idle(input))) {
        if ((v.idleTime += dt) > 1) v.asleep = true;
      } else v.idleTime = 0;
    }
  }

  function bindEvents() {
    game.on("vehicle:input", (d = {}) => {
      const id = d.vehicleId ?? seatOf.get(d.characterId || "player")?.id;
      if (id !== undefined) setInput(id, d);
    });
    game.on("vehicle:enter-request", (d = {}) => {
      const id = d.vehicleId ?? (d.position ? nearest(d.position.x, d.position.z, d.radius || 3.5)?.id : undefined);
      if (id === undefined) return;
      const v = vehicles.get(id);
      const seat = d.seat ?? (d.passenger && v ? freePassengerSeat(v) : 0);
      if (seat >= 0) enter(id, d.characterId || "player", { seat });
    });
    const target = (d) => d.vehicleId ?? seatOf.get(d.characterId || "player")?.id;
    game.on("vehicle:lights-request", (d = {}) => { const id = target(d), v = vehicles.get(id); if (v) setLights(id, d.on ?? !v.state.lights); });
    game.on("vehicle:siren-request", (d = {}) => { const id = target(d), v = vehicles.get(id); if (v) setSiren(id, d.on ?? !v.state.siren); });
    // Atelier de modification (Quentin) : économie a déjà débité ; en cas d'échec on émet vehicle:mod-failed.
    game.on("economy:purchase", (d = {}) => {
      if (d.kind !== "vehicle-mod") return;
      const { mod, level, color } = d.data || {};
      const id = d.data?.vehicleId ?? vehicleOf(d.characterId);
      const res = id === undefined ? { ok: false, reason: "no-vehicle" } : setMod(id, mod, { level, color }, d.characterId);
      if (!res.ok) game.emit("vehicle:mod-failed", { characterId: d.characterId, itemId: d.itemId, mod, level, reason: res.reason, price: d.price });
    });
    game.on("vehicle:exit-request", (d = {}) => { exit(d.characterId || "player"); });
  }

  return {
    types, spawn, remove, get, list, nearest, box, zoneAt, seatPosition, puncture, puncturesOnSegment, setMod, vehicleOf, serialize, deserialize, setInput, setModel, teleport, enter, exit, setLights, setSiren, freePassengerSeat,
    damage, applyImpact, repair, setState, fixedUpdate,
    setGroundProvider(fn) { heightAt = fn; },
    /** Hauteur du terrain en (x, z) selon le fournisseur de sol du jeu ; `null` s'il n'y en a pas (sol plat). */
    groundHeight(x, z) { return heightAt ? heightAt(x, z) : null; },
    bindEvents,
  };
}

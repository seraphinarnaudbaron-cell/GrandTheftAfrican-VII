// Objet `game` : point central passé à init(game) de chaque module.
// Il assemble le bus d'événements, l'horloge, l'état global, le registre et le budget de simulation.

import { EventBus } from "./events.js";
import { Clock } from "./clock.js";
import { ModuleRegistry } from "./registry.js";
import { createState } from "./state.js";
import { SimBudget } from "./budget.js";
import { Profiler } from "./profiler.js";
import { CommandRegistry } from "./commands.js";

// Clés de game.state restaurées par load() (voir load). Le reste de l'état est la propriété des modules.
const RESTORED_STATE_KEYS = ["activeCharacter"];

export class Game {
  /**
   * @param {object} opts
   * @param {number} [opts.fixedStep=1/60]  pas de la physique (fixedUpdate), en secondes
   * @param {number} [opts.maxSubSteps=5]   nombre max de fixedUpdate par frame (anti spirale de la mort)
   * @param {number} [opts.maxDt=0.1]       plafond du dt réel par frame, en secondes
   * @param {number} [opts.timeScaleEase=10] vitesse de lissage du timeScale (1/s), Infinity = instantané
   * @param {number} [opts.targetFps=60]
   * @param {(cb:Function)=>any} [opts.raf]  requestAnimationFrame injectable (tests)
   * @param {()=>number} [opts.now]          horloge en ms injectable (tests)
   */
  constructor(opts = {}) {
    this.events = new EventBus();
    this.clock = new Clock({ maxDt: opts.maxDt ?? 0.1 });
    this.state = createState(this.events);
    this.registry = new ModuleRegistry();
    this._saveMigrator = null;
    // Commandes de jeu (Issue #487) : désactivées par défaut, le point d'entrée les active (`opts.commands` ou `game.commands.enabled = true`).
    this.commands = new CommandRegistry(this, { enabled: opts.commands });
    this.commands.register("aide", { alias: ["help"], aide: "liste les commandes", usage: "/aide", executer: () => this.commands.list().map((c) => `${c.usage} : ${c.aide}`).join("\n") });
    this._now = opts.now ?? (() => (globalThis.performance ? performance.now() : Date.now()));
    this.budget = new SimBudget({ targetMs: 1000 / (opts.targetFps ?? 60), now: this._now });
    this.perf = new Profiler();
    this.alpha = 0; // part de pas fixe non consommée (0..1) : sert à interpoler le rendu entre deux fixedUpdate

    this.fixedStep = opts.fixedStep ?? 1 / 60;
    this.maxSubSteps = opts.maxSubSteps ?? 5;
    this.timeScaleEase = opts.timeScaleEase ?? 10;

    this._raf = opts.raf ?? ((cb) => (globalThis.requestAnimationFrame ? globalThis.requestAnimationFrame(cb) : setTimeout(() => cb(this._now()), 16)));

    this._accumulator = 0;
    this._running = false;
    this._initialized = false;
    this._lastFrame = 0;
    this._handle = null;
    this._timeScaleRequests = new Map(); // source -> valeur
    this._targetScale = 1;
    this._errorCounts = new Map();

    this.initialized = false;
  }

  // ---- Raccourcis bus d'événements ----
  on(name, fn) { return this.events.on(name, fn); }
  once(name, fn) { return this.events.once(name, fn); }
  off(name, fn) { this.events.off(name, fn); }
  emit(name, data) { return this.events.emit(name, data); }

  // ---- Modules ----
  /** Enregistre un module (voir ModuleRegistry.register). À appeler avant init()/start(). */
  register(name, module, opts) {
    this.registry.register(name, module, opts);
    // Module ajouté après l'init : on l'initialise tout de suite.
    if (this._initialized) return this._initModule(this.registry._entries.get(name));
    return this;
  }
  /** Récupère un module enregistré (ou undefined). */
  get(name) { return this.registry.get(name); }

  async _initModule(entry) {
    try {
      if (typeof entry.module.init === "function") await entry.module.init(this);
      this.events.emit("core:module-ready", { name: entry.name });
    } catch (err) {
      console.error(`[core] init du module "${entry.name}" a échoué`, err);
      this.events.emit("core:module-error", { name: entry.name, phase: "init", error: err });
    }
  }

  /** Initialise tous les modules dans l'ordre des dépendances (init peut être async). */
  async init() {
    if (this._initialized) return;
    this._initialized = true;
    for (const entry of this.registry.sorted()) await this._initModule(entry);
    this.initialized = true;
    this.events.emit("core:init", { modules: this.registry.names });
  }

  // ---- Boucle ----
  /** Initialise (si besoin) puis lance la boucle de jeu. */
  async start() {
    if (this._running) return;
    await this.init();
    this._running = true;
    this._lastFrame = this._now();
    this.events.emit("core:start");
    const frame = (t) => {
      if (!this._running) return;
      const now = typeof t === "number" ? t : this._now();
      const frameMs = now - this._lastFrame;
      this._lastFrame = now;
      this.budget.record(frameMs);
      this.step(frameMs / 1000);
      this._handle = this._raf(frame);
    };
    this._handle = this._raf(frame);
  }

  stop() {
    if (!this._running) return;
    this._running = false;
    if (this._handle != null && globalThis.cancelAnimationFrame) globalThis.cancelAnimationFrame(this._handle);
    this.events.emit("core:stop");
  }

  get running() { return this._running; }

  /**
   * Avance le jeu d'une frame de `rawDt` secondes réelles. Appelée par la boucle ;
   * utilisable directement pour les tests ou un mode pas-à-pas.
   *
   * Ordre : fixedUpdate (0..n fois) -> update -> lateUpdate.
   * Modules "pausable" : reçoivent le dt de jeu (0 en pause, multiplié par timeScale).
   * Modules non pausables (rendu, UI, menu) : reçoivent le dt réel, jamais ralenti.
   */
  step(rawDt) {
    this.budget.beginFrame();
    this._easeTimeScale(rawDt);
    const paused = this.state.get("paused");
    this.clock.tick(rawDt, paused);
    const realDt = this.clock.realDt;
    const gameDt = this.clock.dt;
    const modules = this.registry.sorted();

    // Pas fixe (physique) : uniquement en jeu, sur le temps de jeu.
    if (!paused && gameDt > 0) {
      this._accumulator += gameDt;
      let steps = 0;
      while (this._accumulator >= this.fixedStep && steps < this.maxSubSteps) {
        for (const e of modules) if (e.pausable) this._call(e, "fixedUpdate", this.fixedStep);
        this._accumulator -= this.fixedStep;
        steps++;
      }
      if (steps === this.maxSubSteps) this._accumulator = 0; // on abandonne le retard
    }
    this.alpha = paused ? this.alpha : this._accumulator / this.fixedStep;

    for (const e of modules) this._call(e, "update", e.pausable ? gameDt : realDt);
    for (const e of modules) this._call(e, "lateUpdate", e.pausable ? gameDt : realDt);
  }

  _call(entry, method, dt) {
    const fn = entry.module[method];
    if (typeof fn !== "function") return;
    const timed = this.perf.enabled;
    const t0 = timed ? this._now() : 0;
    try {
      fn.call(entry.module, dt);
      if (timed) this.perf.record(entry.keys[method], this._now() - t0); // clé précalculée : aucune allocation par appel
    } catch (err) {
      const key = `${entry.name}.${method}`;
      const n = (this._errorCounts.get(key) ?? 0) + 1;
      this._errorCounts.set(key, n);
      if (n === 1 || n % 300 === 0) { // évite de noyer la console à 60 erreurs/s
        console.error(`[core] erreur dans ${key} (occurrence ${n})`, err);
        this.events.emit("core:module-error", { name: entry.name, phase: method, error: err, count: n });
      }
    }
  }

  // ---- Sauvegarde ----
  /**
   * Collecte l'état à sauvegarder (JSON-safe). Chaque module peut exporter `serialize()` ;
   * un module sans `serialize` peut aussi écouter `core:save` et écrire dans `data.modules[nom]`.
   * Rosa se charge de stocker l'objet (localStorage, fichier...).
   * Format : { version, time, state, modules: { nom: données } }
   */
  save() {
    const data = { version: 1, time: this.clock.time, state: this.state.snapshot(), modules: {} };
    delete data.state.paused; // on ne recharge jamais en pause
    for (const e of this.registry.sorted()) {
      if (typeof e.module.serialize !== "function") continue;
      try { data.modules[e.name] = e.module.serialize(); } catch (err) {
        console.error(`[core] serialize("${e.name}") a échoué`, err);
        this.events.emit("core:module-error", { name: e.name, phase: "serialize", error: err });
      }
    }
    this.events.emit("core:save", { data });
    return data;
  }

  /**
   * Branche une fonction `(sauvegarde) => enveloppe de version 1` que load() appelle sur toute sauvegarde dont la version
   * n'est pas 1 (Issue #489, migration d'enveloppe confiée à src/save/). Elle doit lever une erreur si elle ne sait pas
   * migrer. Sans migrateur, le comportement est inchangé. Le noyau n'importe rien de src/save/ : la dépendance va de
   * src/save/ vers le noyau, pas l'inverse.
   */
  setSaveMigrator(fn) { this._saveMigrator = typeof fn === "function" ? fn : null; }

  /** Restaure un objet produit par save(). Chaque module reçoit sa part via `deserialize(données)`. */
  load(data) {
    // Issue #489 : une sauvegarde d'une autre version passe d'abord par le migrateur branché (src/save/), s'il y en a un.
    if (data && typeof data === "object" && data.version !== 1 && this._saveMigrator) data = this._saveMigrator(data);
    if (!data || typeof data !== "object") throw new Error("load : sauvegarde invalide");
    if (data.version !== 1) {
      throw new Error(Number.isFinite(data.version) && data.version > 1
        ? `load : sauvegarde de version ${data.version}, plus récente que ce jeu (version 1) : elle n'a pas été modifiée`
        : "load : sauvegarde invalide ou version inconnue");
    }
    this.clock.time = Number.isFinite(data.time) ? data.time : 0;
    // On ne restaure que les clés d'état dont le noyau est propriétaire. Les autres (`inVehicle`, `mode`, `hour`...) sont
    // dérivées et appartiennent à un module : les rétablir ici ferait croire au joueur qu'il est dans une voiture
    // qui n'existe plus après un rechargement de page. Chaque module les restaure via son propre `deserialize`.
    for (const key of RESTORED_STATE_KEYS) if (data.state && key in data.state) this.state.set(key, data.state[key]);
    for (const e of this.registry.sorted()) {
      if (typeof e.module.deserialize !== "function" || !(e.name in (data.modules ?? {}))) continue;
      try { e.module.deserialize(data.modules[e.name]); } catch (err) {
        console.error(`[core] deserialize("${e.name}") a échoué`, err);
        this.events.emit("core:module-error", { name: e.name, phase: "deserialize", error: err });
      }
    }
    this.events.emit("core:load", { data });
  }

  // ---- Pause ----
  pause() {
    if (this.state.set("paused", true)) this.events.emit("core:pause");
  }
  resume() {
    if (this.state.set("paused", false)) this.events.emit("core:resume");
  }
  togglePause() { this.state.get("paused") ? this.resume() : this.pause(); }
  get paused() { return this.state.get("paused"); }

  // ---- Facteur de temps (ralentis) ----
  /**
   * Demande un facteur de temps au nom d'une source ("michael-special", "weapon-wheel"...).
   * Plusieurs sources peuvent coexister : le facteur effectif est le plus petit demandé.
   * Le changement est lissé (voir timeScaleEase).
   */
  requestTimeScale(source, value) {
    this._timeScaleRequests.set(source, Math.max(0, value));
    this._refreshTargetScale();
  }
  /** Retire la demande d'une source. */
  releaseTimeScale(source) {
    if (this._timeScaleRequests.delete(source)) this._refreshTargetScale();
  }
  /** Force immédiatement un facteur (sans lissage, annule les demandes). Réservé aux cas particuliers (cinématiques). */
  setTimeScale(value) {
    this._timeScaleRequests.clear();
    this._targetScale = Math.max(0, value);
    this.clock.setTimeScale(this._targetScale);
    this.events.emit("core:timescale", { value: this._targetScale, target: this._targetScale });
  }
  get timeScale() { return this.clock.timeScale; }

  _refreshTargetScale() {
    let target = 1;
    for (const v of this._timeScaleRequests.values()) target = Math.min(target, v);
    if (target !== this._targetScale) {
      this._targetScale = target;
      this.events.emit("core:timescale", { value: this.clock.timeScale, target });
    }
  }

  _easeTimeScale(rawDt) {
    const cur = this.clock.timeScale;
    const target = this._targetScale;
    if (cur === target) return;
    if (!Number.isFinite(this.timeScaleEase)) return this.clock.setTimeScale(target);
    const k = 1 - Math.exp(-this.timeScaleEase * Math.min(rawDt, this.clock.maxDt));
    const next = cur + (target - cur) * k;
    this.clock.setTimeScale(Math.abs(next - target) < 0.005 ? target : next);
  }
}

export function createGame(opts) {
  return new Game(opts);
}

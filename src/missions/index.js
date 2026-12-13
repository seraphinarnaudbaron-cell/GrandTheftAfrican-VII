// Module « missions » (Mona) : moteur de missions piloté par des données.
// API et événements : voir claude/mona.md (« Infos pour les autres »). Pas de Three.js ni de DOM ici.

import { createRunner, validateMission } from "./engine.js";
import { createHeistPlan, validateHeist } from "./heist.js";
import { MISSIONS } from "./data/index.js";
import { HEISTS } from "./data/heists.js";

const TRIGGER_PERIOD = 0.25; // s de jeu entre deux vérifications des marqueurs de départ

let game = null;
let runner = null;
let completed = {};            // id -> { time, gold, medals: [ids d'or acquis, cumulés], skipped, count }
let replaying = false;         // la mission en cours est un rejeu (pas de récompense)
let sinceTrigger = 0;
const registry = new Map();    // id -> définition validée
const heistDefs = new Map();   // id -> définition de braquage validée
const heistPlans = new Map();  // id -> plan (état : approche, équipe, compétences)

function host(replay = false, missionId = null) {
  return {
    replay,
    emit: (name, data) => game.emit(name, data),
    playerPos: () => (game.player?.position ? { ...game.player.position } : null),
    teleport: (p) => game.player?.teleport?.(p.x, p.z, p.y, p.heading),
    lockInput: (v) => game.player?.setInputLocked?.(v),
    lockSwitch: (v) => game.player?.lockCharacterSwitch?.(`mission:${missionId}`, v),
    onPassed: (r) => {
      const prev = completed[r.id];
      // Médailles d'or : les conditions se CUMULENT d'une partie à l'autre ; l'or est acquis quand toutes sont faites.
      const achieved = [...new Set([...(prev?.medals ?? []), ...r.medals.achieved])];
      r.medals = { achieved, total: r.medals.total, thisRun: r.medals.achieved };
      r.gold = r.medals.total.length > 0 && r.medals.total.every((m) => achieved.includes(m));
      completed[r.id] = {
        time: r.skipped ? (prev?.time ?? null) : Math.min(prev?.time ?? Infinity, r.time),
        gold: r.gold,
        medals: achieved,
        skipped: r.skipped && !prev,
        count: (prev?.count ?? 0) + 1,
      };
      runner = null;
    },
  };
}

// Les objectifs « goto » peuvent viser un lieu de la ville : { type: "goto", poi: { kind: "hospital", index: 0 } }.
// On les remplace par des coordonnées au démarrage (game.city.getPOIs). Renvoie null si un lieu est introuvable.
function resolveObjective(o) {
  if (o.type === "all" || o.type === "any") {
    const of = o.of.map(resolveObjective);
    return of.includes(null) ? null : { ...o, of };
  }
  if (o.poi === undefined) return o;
  const list = game.city?.getPOIs?.(o.poi.kind) ?? [];
  const p = list[o.poi.index ?? 0];
  if (!p) return null;
  const { poi, ...rest } = o;
  return { ...rest, x: p.x, z: p.z };
}

function resolveDef(def) {
  const steps = def.steps.map((s) => ({ ...s, objective: resolveObjective(s.objective) }));
  if (steps.some((s) => s.objective === null)) {
    console.warn(`[missions] « ${def.id} » : lieu introuvable (module city absent ou lieu manquant)`);
    return null;
  }
  return { ...def, steps };
}

function isAvailable(def) {
  if (runner && runner.status === "running") return false;
  // Pendant une recherche de police, les missions annexes ne se lancent pas (demande de Jules, #159).
  if (def.category === "side" && game.police?.blocksActivities === true) return false;
  if (completed[def.id] && !def.repeatable) return false;
  return (def.requires ?? []).every((id) => completed[id]);
}

function launch(def, replay) {
  const resolved = resolveDef(def);
  if (!resolved) return false;
  replaying = replay;
  runner = createRunner(resolved, host(replay, def.id));
  return runner.start();
}

function start(id) {
  const def = registry.get(id);
  return !!def && isAvailable(def) && launch(def, false);
}

/** Rejoue une mission déjà terminée (menu pause) : pas de récompense, les conditions d'or se cumulent. */
function replay(id) {
  const def = registry.get(id);
  if (!def || !completed[id]) return false;
  if (runner && runner.status === "running") return false;
  if (def.category === "side" && game.police?.blocksActivities === true) return false;
  return launch(def, true);
}

function register(def) {
  const errs = validateMission(def);
  if (errs.length) throw new Error(`Mission invalide :\n- ${errs.join("\n- ")}`);
  registry.set(def.id, def);
  return def;
}

function registerHeist(def) {
  const errs = validateHeist(def);
  if (errs.length) throw new Error(`Braquage invalide :\n- ${errs.join("\n- ")}`);
  heistDefs.set(def.id, def);
  heistPlans.delete(def.id);
  return def;
}

/** Plan (état) d'un braquage : approche, équipe, compétences. Créé à la demande, sauvegardé avec le module. */
function heist(id) {
  const def = heistDefs.get(id);
  if (!def) return null;
  if (!heistPlans.has(id)) heistPlans.set(id, createHeistPlan(def, { isCompleted: (m) => !!completed[m] }));
  return heistPlans.get(id);
}

function current() {
  if (!runner) return null;
  return { id: runner.def.id, title: runner.def.title, status: runner.status, step: runner.stepIndex, total: runner.def.steps.length, elapsed: runner.elapsed, failures: runner.failures, partFailures: runner.partFailures, replay: replaying };
}

export function init(g) {
  game = g;
  registry.clear(); heistDefs.clear(); heistPlans.clear();
  runner = null;
  replaying = false;
  completed = {};
  sinceTrigger = 0;
  for (const def of MISSIONS) {
    try { register(def); } catch (e) { console.error(`[missions] ${e.message}`); }
  }
  for (const def of HEISTS) {
    try { registerHeist(def); } catch (e) { console.error(`[missions] ${e.message}`); }
  }

  game.missions = {
    register,
    start,
    replay,
    registerHeist,
    heist,
    heists: () => [...heistDefs.values()].map((d) => ({ id: d.id, title: d.title })),
    list: () => [...registry.values()].map((d) => ({ id: d.id, title: d.title, category: d.category ?? "main", available: isAvailable(d), completed: !!completed[d.id], gold: !!completed[d.id]?.gold })),
    current,
    retry: () => !!runner?.retry(),
    skip: () => !!runner?.skip(),
    abort: () => { const ok = !!runner?.abort(); if (ok) runner = null; return ok; },
    isCompleted: (id) => !!completed[id],
    get completed() { return { ...completed }; },
  };

  // Les missions peuvent attendre ou réagir à n'importe quel événement du bus (objectif « event », règles « fail »).
  game.on("*", (name, data) => {
    if (runner && !name.startsWith("mission:")) runner.onEvent(name, data);
  });
  // Demandes venant des menus / de l'interface (Kira, Rosa).
  game.on("mission:start-request", (d) => start(d?.id));
  game.on("mission:replay-request", (d) => replay(d?.id));
  game.on("mission:retry-request", () => { runner?.retry(); });
  game.on("mission:skip-request", () => { runner?.skip(); });
}

export function update(dt) {
  if (!game) return;
  if (runner) { runner.update(dt, { player: game.player, stars: game.police?.stars ?? 0 }); return; }
  sinceTrigger += dt;
  if (sinceTrigger < TRIGGER_PERIOD) return;
  sinceTrigger = 0;
  const pos = game.player?.position;
  if (!pos) return;
  for (const def of registry.values()) {
    const t = def.trigger;
    if (t && isAvailable(def) && Math.hypot(pos.x - t.x, pos.z - t.z) <= t.radius) { start(def.id); break; }
  }
}

// Sauvegarde (Rosa) : missions terminées (avec médailles cumulées), point de contrôle de la mission en cours, braquages.
export function serialize() {
  const heists = {};
  for (const [id, plan] of heistPlans) heists[id] = plan.serialize();
  return { completed: { ...completed }, active: runner ? { ...runner.serialize(), replay: replaying } : null, heists };
}

export function deserialize(data) {
  completed = { ...(data?.completed ?? {}) };
  runner = null;
  replaying = false;
  heistPlans.clear();
  for (const [id, saved] of Object.entries(data?.heists ?? {})) heist(id)?.restore(saved);
  const a = data?.active;
  const def = a && registry.get(a.id);
  if (!def) return;
  const resolved = resolveDef(def);
  if (!resolved) return;
  replaying = a.replay === true;
  runner = createRunner(resolved, host(replaying, def.id));
  runner.restore(a);
  if (a.status === "running") runner.start(true); // reprise au dernier point de contrôle
}

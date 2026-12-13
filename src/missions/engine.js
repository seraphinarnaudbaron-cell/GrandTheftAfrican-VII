// Moteur d'exécution d'UNE mission (Mona). Pur : pas de Three.js, pas de DOM, pas de noyau.
// Tout ce qui touche le jeu passe par `host` :
//   host.emit(nom, data)         publie un événement (le module `index.js` le branche sur game.emit)
//   host.playerPos()             -> { x, z, y? } | null   (pour poser un point de contrôle « ici »)
//   host.teleport(pos)           replace le joueur au redémarrage (facultatif)
//   host.lockInput(bool)         verrouille / libère les contrôles du joueur pendant une cinématique (facultatif)
//   host.lockSwitch(bool)        interdit / autorise le changement de personnage (mission avec lockCharacterSwitch) (facultatif)
//   host.onPassed(result) / host.onFailed(result)   bookkeeping côté module (facultatif)
//
// Format d'une mission (données, un fichier par mission dans data/) :
// {
//   id: "essai", title: "…",
//   trigger: { x, z, radius } | null,        // marqueur de départ ; null = lancée par start(id)
//   requires: ["autre-id"],                   // missions à terminer avant (facultatif)
//   repeatable: false,
//   timeLimit: 120,                           // s de jeu pour toute la mission (facultatif)
//   fail: [{ on: "ma:cible-morte", reason: "target-dead", match: {…} }],   // en plus de la mort / l'arrestation
//   lockCharacterSwitch: true,                // interdit le changement de personnage pendant la mission (Cleo : lockCharacterSwitch)
//   category: "main" | "side",                // « side » = mission annexe : ne se lance pas pendant une recherche de police
//   stats: { headshots: { on: "combat:kill", match: { headshot: true } } },   // compteurs d'événements (pour les médailles)
//   medals: { gold: [                          // conditions d'or ; elles se CUMULENT d'une partie à l'autre (index.js)
//     { id: "time", type: "time", seconds: 60, failureDisables: true },       // fini en moins de `seconds`
//     { id: "aim", type: "stat", stat: "headshots", min: 3, failureDisables: true },   // compteur >= min (et <= max si donné)
//   ] },                                       // ancien format accepté : medals: { gold: { time: 60 } }
//   reward: { money: 500 },                   // simple donnée : Quentin la lit dans mission:passed
//   clearWanted: true,                        // terminer une mission efface en général les étoiles
//   steps: [{
//     id: "a", text: "Rejoins le point A",
//     objective: { type: "goto", x, z, radius },   // voir conditions.js
//     timeLimit: 30,                         // s pour CETTE étape (facultatif)
//     checkpoint: true | { x, z, heading? },  // point de contrôle une fois l'étape réussie
//     fail: [...],                           // échecs propres à l'étape (facultatif)
//     emit: [{ name: "mon:evenement", data: {…} }],   // événements publiés au début de l'étape (facultatif) ; `atPlayer: true` dans data
//                                            // ajoute x, z = position du joueur (ex. crime:committed pour la police)
//     cutscene: true | "id",                 // cinématique : HUD masqué (cutscene:start/end) et contrôles verrouillés ; un même
//                                            // id sur des étapes consécutives = une seule cinématique
//   // objectif { type: "say", lines: [{ speaker, text, duration?, voice? }] } : dialogue (dialogue:line), voir conditions.js
//   }],
// }
//
// Événements publiés (documentés aussi dans claude/mona.md) :
//   mission:started   { id, title }
//   mission:objective { id, step, total, text, target, timeLimit }
//   mission:step-complete { id, step }
//   mission:checkpoint { id, step }          (step = première étape à rejouer)
//   mission:passed    { id, title, time, gold, medals, reward, clearWanted, skipped, replay }
//   mission:failed    { id, title, reason, failures, partFailures, canSkip }
//   mission:part-skipped { id, step, next }   (la partie ratée 3 fois est passée ; la mission continue à l'étape `next`)
//   mission:retry     { id, step }
//   mission:aborted   { id }
//   dialogue:line     { id, mission, speaker, text, duration, voice? }   (objectif « say » ; une ligne à la fois)
//   dialogue:clear    {}                                                  (échec / abandon / fin pendant une ligne)
//   cutscene:start    { id, mission }  /  cutscene:end { id, mission }    (étapes « cutscene »)

import { createObjective, validateObjective, matches } from "./conditions.js";

export const SKIP_AFTER_FAILURES = 3;

/** Conditions d'or normalisées : liste de { id, type, ..., failureDisables }. Accepte l'ancien format { gold: { time } }. */
export function goldObjectives(def) {
  const g = def.medals?.gold;
  if (!g) return [];
  if (Array.isArray(g)) return g;
  return g.time !== undefined ? [{ id: "time", type: "time", seconds: g.time, failureDisables: true }] : [];
}

const DEFAULT_FAIL = [
  { on: "player:death", reason: "death" },
  { on: "player:busted", reason: "busted" },
];

export function validateMission(def) {
  const errs = [];
  if (!def || typeof def !== "object") return ["mission : objet attendu"];
  const id = def.id;
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(id)) errs.push(`mission « ${id} » : id attendu en minuscules, chiffres et tirets`);
  if (typeof def.title !== "string" || !def.title) errs.push(`mission « ${id} » : title manquant`);
  if (def.trigger != null) {
    const t = def.trigger;
    if (!(Number.isFinite(t.x) && Number.isFinite(t.z) && t.radius > 0)) errs.push(`mission « ${id} » : trigger demande x, z, radius > 0`);
  }
  if (!Array.isArray(def.steps) || def.steps.length === 0) {
    errs.push(`mission « ${id} » : au moins une étape (steps)`);
  } else {
    const seen = new Set();
    def.steps.forEach((s, i) => {
      const w = `mission « ${id} », étape ${i}`;
      if (typeof s.text !== "string" || !s.text) errs.push(`${w} : text manquant`);
      if (s.id !== undefined) { if (seen.has(s.id)) errs.push(`${w} : id « ${s.id} » en double`); seen.add(s.id); }
      errs.push(...validateObjective(s.objective, `${w}, objectif`));
      if (s.timeLimit !== undefined && !(s.timeLimit > 0)) errs.push(`${w} : timeLimit doit être > 0`);
      if (s.cutscene !== undefined && s.cutscene !== true && !(typeof s.cutscene === "string" && s.cutscene)) errs.push(`${w} : cutscene = true ou un id (chaîne)`);
      for (const f of s.fail ?? []) if (typeof f.on !== "string" || !f.reason) errs.push(`${w} : une règle fail demande on et reason`);
      for (const e of s.emit ?? []) if (typeof e.name !== "string" || !e.name.includes(":")) errs.push(`${w} : emit demande un nom « module:action »`);
    });
  }
  if (def.timeLimit !== undefined && !(def.timeLimit > 0)) errs.push(`mission « ${id} » : timeLimit doit être > 0`);
  if (def.lockCharacterSwitch !== undefined && typeof def.lockCharacterSwitch !== "boolean") errs.push(`mission « ${id} » : lockCharacterSwitch doit être un booléen`);
  if (def.category !== undefined && !["main", "side"].includes(def.category)) errs.push(`mission « ${id} » : category attendue « main » ou « side »`);
  for (const [name, st] of Object.entries(def.stats ?? {})) {
    if (typeof st?.on !== "string" || !st.on.includes(":")) errs.push(`mission « ${id} » : stats.${name} demande on « module:action »`);
  }
  const seenMedal = new Set();
  for (const m of goldObjectives(def)) {
    const w = `mission « ${id} », médaille « ${m?.id} »`;
    if (typeof m?.id !== "string" || !m.id) { errs.push(`mission « ${id} » : une médaille demande un id`); continue; }
    if (seenMedal.has(m.id)) errs.push(`${w} : id en double`);
    seenMedal.add(m.id);
    if (m.type === "time") { if (!(m.seconds > 0)) errs.push(`${w} : time demande seconds > 0`); }
    else if (m.type === "stat") {
      if (!def.stats?.[m.stat]) errs.push(`${w} : stat « ${m.stat} » absente de stats`);
      if (m.min === undefined && m.max === undefined) errs.push(`${w} : stat demande min et/ou max`);
    } else errs.push(`${w} : type attendu « time » ou « stat »`);
  }
  for (const f of def.fail ?? []) if (typeof f.on !== "string" || !f.reason) errs.push(`mission « ${id} » : une règle fail demande on et reason`);
  return errs;
}

export function createRunner(def, host) {
  let status = "idle";            // idle | running | passed | failed
  let stepIndex = 0;
  let objective = null;
  let elapsed = 0;                // temps de jeu depuis le début (ou le point de contrôle)
  let stepElapsed = 0;
  let failures = 0;               // échecs de toute la mission
  let failuresByPart = {};        // échecs par « partie » (clé = première étape de la partie = point de contrôle)
  let failedThisRun = false;      // au moins un échec : désactive les médailles « failureDisables »
  let skippedParts = 0;
  let stats = {};                 // compteurs d'événements (def.stats) pour les médailles
  let checkpoint = { step: 0, elapsed: 0, pos: null };
  let cutscene = null;            // id de la cinématique en cours (HUD masqué, contrôles verrouillés)
  let switchLocked = false;       // le changement de personnage est interdit par cette mission

  const emit = (name, data) => host.emit?.(name, data);
  const step = () => def.steps[stepIndex];
  /** `data: { atPlayer: true, … }` : l'événement part avec x, z = position du joueur à cet instant (ex. crime:committed). */
  const withPlayerPos = (data) => {
    if (!data?.atPlayer) return data;
    const { atPlayer, ...rest } = data;
    const p = host.playerPos?.();
    return p ? { ...rest, x: p.x, z: p.z } : rest;
  };
  const partFailures = () => failuresByPart[checkpoint.step] ?? 0;

  function endCutscene() {
    if (cutscene === null) return;
    const id = cutscene;
    cutscene = null;
    emit("cutscene:end", { id, mission: def.id });
    host.lockInput?.(false);
  }

  /** Cinématique voulue par l'étape : démarre, continue (même id) ou s'arrête. */
  function syncCutscene(s) {
    const want = s.cutscene ? (s.cutscene === true ? `${def.id}:${s.id ?? stepIndex}` : s.cutscene) : null;
    if (want === cutscene) return;
    endCutscene();
    if (want !== null) {
      cutscene = want;
      host.lockInput?.(true);
      emit("cutscene:start", { id: want, mission: def.id });
    }
  }

  /** Verrou du changement de personnage : posé tant que la mission tourne (idempotent), rendu à l'échec, à l'abandon et à la fin. */
  function setSwitchLock(on) {
    if (!def.lockCharacterSwitch || switchLocked === on) return;
    switchLocked = on;
    host.lockSwitch?.(on);
  }

  /** Mission interrompue ou terminée : on rend les contrôles, le changement de personnage, et on efface le sous-titre en cours. */
  function stopScene() {
    if (objective?.active?.()) emit("dialogue:clear", {});
    endCutscene();
    setSwitchLock(false);
  }

  function beginStep() {
    const s = step();
    setSwitchLock(true);
    syncCutscene(s);
    const obj = createObjective(s.objective, { emit, mission: def.id, step: s.id ?? stepIndex });
    objective = obj;
    stepElapsed = 0;
    emit("mission:objective", {
      id: def.id, step: stepIndex, total: def.steps.length, text: s.text,
      target: objective.target(), timeLimit: s.timeLimit ?? null,
    });
    for (const e of s.emit ?? []) emit(e.name, withPlayerPos(e.data));
    // Un événement publié ci-dessus a pu faire échouer la mission (ou la relancer) : on ne démarre l'objectif que s'il est toujours le courant.
    if (status === "running" && objective === obj) obj.begin?.();
  }

  function completeStep() {
    const s = step();
    emit("mission:step-complete", { id: def.id, step: stepIndex });
    if (s.checkpoint) {
      const pos = s.checkpoint === true ? host.playerPos?.() ?? null : { ...s.checkpoint };
      checkpoint = { step: stepIndex + 1, elapsed, pos };
      emit("mission:checkpoint", { id: def.id, step: checkpoint.step });
    }
    stepIndex++;
    if (stepIndex >= def.steps.length) return pass();
    beginStep();
  }

  /** Médailles d'or de CETTE partie : { achieved: [ids], total: [ids] }. Un échec ou une partie passée désactive celles qui le demandent. */
  function evaluateMedals(skipped) {
    const objs = goldObjectives(def);
    const achieved = [];
    for (const m of objs) {
      if (skipped || skippedParts > 0) continue;
      if (failedThisRun && m.failureDisables !== false) continue;
      if (m.type === "time" && elapsed <= m.seconds) achieved.push(m.id);
      if (m.type === "stat") {
        const v = stats[m.stat] ?? 0;
        if ((m.min === undefined || v >= m.min) && (m.max === undefined || v <= m.max)) achieved.push(m.id);
      }
    }
    return { achieved, total: objs.map((m) => m.id) };
  }

  function pass(skipped = false) {
    stopScene();
    status = "passed";
    objective = null;
    const medals = evaluateMedals(skipped);
    const noPay = skipped || skippedParts > 0 || host.replay === true; // rejeu ou partie passée : pas de récompense
    const result = {
      id: def.id, title: def.title, time: elapsed,
      gold: medals.total.length > 0 && medals.achieved.length === medals.total.length,
      medals: { achieved: medals.achieved, total: medals.total },
      reward: noPay ? null : (def.reward ?? null),
      clearWanted: def.clearWanted !== false,
      skipped: skipped || skippedParts > 0,
      replay: host.replay === true,
    };
    host.onPassed?.(result); // peut compléter `gold` et `medals` (cumul entre les parties, index.js)
    emit("mission:passed", result);
  }

  function fail(reason) {
    if (status !== "running") return;
    stopScene();
    status = "failed";
    objective = null;
    failures++;
    failedThisRun = true;
    failuresByPart[checkpoint.step] = partFailures() + 1;
    const result = { id: def.id, title: def.title, reason, failures, partFailures: partFailures(), canSkip: partFailures() >= SKIP_AFTER_FAILURES };
    host.onFailed?.(result);
    emit("mission:failed", result);
  }

  return {
    def,
    get status() { return status; },
    get stepIndex() { return stepIndex; },
    get elapsed() { return elapsed; },
    get failures() { return failures; },
    get partFailures() { return partFailures(); },
    get stats() { return { ...stats }; },
    get checkpoint() { return { ...checkpoint }; },
    get objective() { return objective?.spec ?? null; },

    /** Démarre au début (ou, si `resume`, au point de contrôle sans téléporter ni compter d'échec). */
    start(resume = false) {
      if (status === "running") return false;
      if (!resume) {
        checkpoint = { step: 0, elapsed: 0, pos: null };
        failures = 0; failuresByPart = {}; failedThisRun = false; skippedParts = 0; stats = {};
      }
      stepIndex = checkpoint.step;
      elapsed = checkpoint.elapsed;
      status = "running";
      emit("mission:started", { id: def.id, title: def.title, replay: host.replay === true });
      beginStep();
      return true;
    },

    /** Après un échec : repart de la dernière étape validée par un point de contrôle. */
    retry() {
      if (status !== "failed") return false;
      stepIndex = checkpoint.step;
      elapsed = checkpoint.elapsed;
      status = "running";
      if (checkpoint.pos) host.teleport?.(checkpoint.pos);
      emit("mission:retry", { id: def.id, step: stepIndex });
      beginStep();
      return true;
    },

    /**
     * Après 3 échecs de la MÊME partie (entre deux points de contrôle), on peut passer cette partie : la mission
     * reprend à l'étape qui suit le prochain point de contrôle, ou se termine s'il n'y en a plus. Pas de récompense
     * ni de médaille d'or pour une mission où une partie a été passée.
     */
    skip() {
      if (status !== "failed" || partFailures() < SKIP_AFTER_FAILURES) return false;
      let end = checkpoint.step;
      while (end < def.steps.length && !def.steps[end].checkpoint) end++;
      const next = end + 1;
      skippedParts++;
      emit("mission:part-skipped", { id: def.id, step: checkpoint.step, next: Math.min(next, def.steps.length) });
      if (next >= def.steps.length) { pass(true); return true; }
      const cp = def.steps[end].checkpoint;
      checkpoint = { step: next, elapsed, pos: cp === true ? null : { ...cp } };
      stepIndex = next;
      status = "running";
      if (checkpoint.pos) host.teleport?.(checkpoint.pos);
      beginStep();
      return true;
    },

    abort() {
      if (status !== "running") return false;
      stopScene();
      status = "idle"; objective = null;
      emit("mission:aborted", { id: def.id });
      return true;
    },

    update(dt, ctx) {
      if (status !== "running") return;
      elapsed += dt;
      stepElapsed += dt;
      if (def.timeLimit !== undefined && elapsed > def.timeLimit) return fail("timeout");
      const s = step();
      if (s.timeLimit !== undefined && stepElapsed > s.timeLimit) return fail("step-timeout");
      if (objective.update(dt, ctx)) completeStep();
    },

    onEvent(name, data) {
      if (status !== "running" || !objective) return; // pas d'objectif = on est au milieu d'un changement d'étape
      for (const [k, st] of Object.entries(def.stats ?? {})) if (st.on === name && matches(data, st.match)) stats[k] = (stats[k] ?? 0) + 1;
      const rules = [...DEFAULT_FAIL, ...(def.fail ?? []), ...(step().fail ?? [])];
      for (const r of rules) if (r.on === name && matches(data, r.match)) return fail(r.reason);
      if (objective.onEvent(name, data)) completeStep();
    },

    /** Données JSON-safe : seul le point de contrôle compte (on reprend là, pas au milieu d'une étape). */
    serialize() {
      return { id: def.id, status, checkpoint: { ...checkpoint }, failures, failuresByPart: { ...failuresByPart }, failedThisRun, skippedParts, stats: { ...stats } };
    },
    restore(data) {
      checkpoint = { step: data.checkpoint?.step ?? 0, elapsed: data.checkpoint?.elapsed ?? 0, pos: data.checkpoint?.pos ?? null };
      failures = data.failures ?? 0;
      failuresByPart = { ...(data.failuresByPart ?? {}) };
      failedThisRun = !!data.failedThisRun;
      skippedParts = data.skippedParts ?? 0;
      stats = { ...(data.stats ?? {}) };
      status = data.status === "failed" ? "failed" : "idle";
    },
  };
}

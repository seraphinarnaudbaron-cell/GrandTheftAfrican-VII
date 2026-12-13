// Modèle de l'affichage des missions (Kira) : logique pure, sans DOM, testable sous Node.
// Contrat : claude/mona.md (« Événements émis ») :
//   mission:started { id, title } · mission:objective { id, step, total, text, target, timeLimit }
//   mission:checkpoint { id, step } · mission:passed { id, title, time, gold, reward, clearWanted, skipped }
//   mission:failed { id, title, reason, failures, canSkip } · mission:retry { id, step } · mission:aborted { id }
// Demandes émises par les boutons (voir index.js) : mission:retry-request, mission:skip-request.

export const MISSION_CONFIG = {
  toastHold: 2.5,       // s : « MISSION START » / « CHECKPOINT »
  toastFade: 0.5,
  passedHold: 5,        // s : écran de réussite
  fade: 0.5,            // s : fondu des écrans de réussite / d'échec
  urgentBelow: 10,      // s : le compte à rebours passe en rouge
  labels: {
    start: "MISSION START", checkpoint: "CHECKPOINT", passed: "MISSION PASSED", skipped: "MISSION SKIPPED", failed: "MISSION FAILED",
    gold: "GOLD MEDAL", retry: "Retry", skip: "Skip mission",
    reasons: { death: "You died", busted: "You were arrested", timeout: "Out of time", "step-timeout": "Out of time" },
  },
};

const clamp01 = (v) => (v > 1 ? 1 : v > 0 ? v : 0);
const isNum = (v) => typeof v === "number" && isFinite(v);
const humanize = (r) => { const t = String(r || "").replace(/[-_:]+/g, " ").trim(); return t ? t[0].toUpperCase() + t.slice(1) : ""; };
const money = (n) => "$" + Math.max(0, Math.round(n)).toLocaleString("en-US");
export const formatTime = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/** deps.paused() → vrai pendant la pause : le compte à rebours s'arrête (le HUD, lui, reçoit le dt réel). */
export function createMissionModel(config = MISSION_CONFIG, deps = {}) {
  const view = { objective: null, toast: null, result: null };
  let id = null;
  let objective = null;   // { text, step, total, timeLimit, elapsed }
  let toast = null;       // { text, timer }
  let result = null;      // { kind, title, lines, canRetry, canSkip, hold, age }

  const forMe = (d) => !!d && (id === null || d.id === undefined || d.id === id);

  function onStarted(d) {
    if (!d) return;
    id = d.id; objective = null; result = null;
    toast = { text: d.title ? `${config.labels.start}: ${d.title}` : config.labels.start, timer: config.toastHold + config.toastFade };
  }
  function onObjective(d) {
    if (!d || typeof d.text !== "string") return;
    if (id === null) id = d.id;
    if (!forMe(d)) return;
    result = null; // un nouvel objectif après un échec = le retry a eu lieu
    const t = d.target;
    objective = { target: t && isNum(t.x) && isNum(t.z) ? { x: t.x, z: t.z, radius: isNum(t.radius) && t.radius > 0 ? t.radius : 0 } : null, text: d.text, step: d.step, total: d.total, timeLimit: isNum(d.timeLimit) && d.timeLimit > 0 ? d.timeLimit : null, elapsed: 0 };
  }
  function onCheckpoint(d) {
    if (!forMe(d)) return;
    toast = { text: config.labels.checkpoint, timer: config.toastHold + config.toastFade };
  }
  function onPassed(d) {
    if (!d) return;
    const L = config.labels;
    const lines = [];
    if (d.title) lines.push(d.title);
    if (d.gold) lines.push(L.gold);
    if (d.reward && isNum(d.reward.money) && d.reward.money > 0) lines.push(money(d.reward.money));
    if (isNum(d.time)) lines.push(formatTime(d.time));
    result = { kind: "passed", title: d.skipped ? L.skipped : L.passed, lines, canRetry: false, canSkip: false, hold: config.passedHold, age: 0 };
    objective = null; toast = null; id = null;
  }
  function onFailed(d) {
    if (!d) return;
    const L = config.labels;
    const reason = L.reasons[d.reason] || humanize(d.reason);
    result = { kind: "failed", title: L.failed, lines: [d.title, reason].filter(Boolean), canRetry: true, canSkip: !!d.canSkip, hold: Infinity, age: 0 };
    objective = null; toast = null;
  }
  function onRetry() { result = null; }
  function onAborted(d) {
    if (d && d.id !== undefined && id !== null && d.id !== id) return;
    id = null; objective = null; toast = null; result = null;
  }

  function tick(dt) {
    dt = isNum(dt) ? dt : 0;
    const paused = !!(deps.paused && deps.paused());
    if (objective && !paused) objective.elapsed += dt;
    if (toast) { toast.timer -= dt; if (toast.timer <= 0) toast = null; }
    if (result) { result.age += dt; if (result.age >= result.hold + config.fade) result = null; }

    if (objective) {
      const remaining = objective.timeLimit === null ? null : Math.max(0, objective.timeLimit - objective.elapsed);
      view.objective = {
        text: objective.text,
        target: objective.target, // { x, z, radius } ou null : marqueur de la minimap
        // `step` est un index à partir de 0 (src/missions/engine.js) : on affiche « étape n sur total ».
        step: objective.total > 1 ? `${objective.step + 1}/${objective.total}` : "",
        timer: remaining === null ? "" : formatTime(remaining),
        urgent: remaining !== null && remaining <= config.urgentBelow,
      };
    } else view.objective = null;
    view.toast = toast ? { text: toast.text, alpha: clamp01(toast.timer / config.toastFade) } : null;
    if (result) {
      const out = result.age > result.hold ? 1 - (result.age - result.hold) / config.fade : 1;
      view.result = {
        kind: result.kind, title: result.title, lines: result.lines,
        retry: result.canRetry ? config.labels.retry : "", skip: result.canSkip ? config.labels.skip : "",
        opacity: clamp01(Math.min(result.age / config.fade, out)),
      };
    } else view.result = null;
    return view;
  }

  return { view, onStarted, onObjective, onCheckpoint, onPassed, onFailed, onRetry, onAborted, tick };
}

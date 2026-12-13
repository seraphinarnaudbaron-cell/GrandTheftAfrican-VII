// Outils de debug (Tess) : logique pure, sans DOM ni Three.js, donc testable sous Node.
// Utilisé par src/tools/index.js (overlay de performances et journal d'événements).

/** Mesure des FPS à partir du dt réel (secondes) de chaque frame, sur une fenêtre glissante. */
export class FpsMeter {
  /** @param {number} [windowSec=1] durée de la fenêtre de mesure, en secondes de temps réel */
  constructor(windowSec = 1) {
    this.windowSec = windowSec;
    this._dts = [];
    this._sum = 0;
  }

  /** Enregistre la durée d'une frame (secondes). Les valeurs invalides sont ignorées. */
  push(dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    this._dts.push(dt);
    this._sum += dt;
    // On garde au moins 2 échantillons, même si une frame est plus longue que la fenêtre.
    while (this._dts.length > 2 && this._sum - this._dts[0] >= this.windowSec) this._sum -= this._dts.shift();
  }

  get samples() { return this._dts.length; }

  /** FPS moyen sur la fenêtre (0 si aucune mesure). */
  get fps() { return this._sum > 0 ? this._dts.length / this._sum : 0; }

  /** Durée moyenne d'une frame sur la fenêtre, en ms. */
  get avgMs() { return this._dts.length ? (this._sum / this._dts.length) * 1000 : 0; }

  /** Pire frame de la fenêtre, en ms. */
  get worstMs() { return this._dts.length ? Math.max(...this._dts) * 1000 : 0; }
}

/** Gravité d'un FPS : "ok" (>= 55), "warn" (>= 30), "bad" (< 30), "idle" (pas de mesure). */
export function fpsLevel(fps) {
  if (!(fps > 0)) return "idle";
  if (fps >= 55) return "ok";
  if (fps >= 30) return "warn";
  return "bad";
}

const finite = (n, fallback = 0) => (Number.isFinite(n) ? n : fallback);

/** Modules toujours affichés dans l'overlay, en plus des plus coûteux (demande de d1, décision 0007). */
export const DEFAULT_PINNED = ["physics", "render"];

/**
 * Photographie l'état de performance du jeu. Tolère l'absence de n'importe quel module
 * (rendu non chargé, profileur désactivé...) : on n'invente rien, le champ vaut `null`.
 * @param {object} game  l'objet game du noyau
 * @param {FpsMeter} meter
 * @param {{top?: number, pinned?: string[]}} [opts] `top` : nombre de lignes du profileur à garder ;
 *   `pinned` : modules suivis en permanence, même s'ils sont légers (défaut : physics et render, décision 0007).
 */
export function takeSnapshot(game, meter, { top = 8, pinned = DEFAULT_PINNED } = {}) {
  const stats = game?.render?.stats ?? null; // Boris : { fps, calls, triangles }
  const report = typeof game?.perf?.report === "function" ? game.perf.report() : [];
  const rows = report.slice(0, top);
  // Pour chaque module épinglé : toutes ses lignes du profileur (clé "module.phase"), vide si jamais mesuré.
  const pinnedRows = pinned.map((module) => ({ module, rows: report.filter((r) => r.key.startsWith(module + ".")) }));
  // Chaque clé du profileur est "module.phase" : la somme est un majorant du coût JS par frame.
  const totalMs = report.reduce((s, r) => s + finite(r.avgMs), 0);
  return {
    fps: meter.fps,
    frameMs: meter.avgMs,
    worstMs: meter.worstMs,
    level: fpsLevel(meter.fps),
    renderFps: stats ? finite(stats.fps, null) : null,
    calls: stats ? finite(stats.calls, null) : null,
    triangles: stats ? finite(stats.triangles, null) : null,
    // Mémoire GPU : seulement si `render.stats` les fournit (demandé à Boris) ; null sinon, rien d'inventé.
    geometries: stats ? finite(stats.geometries, null) : null,
    textures: stats ? finite(stats.textures, null) : null,
    programs: stats ? finite(stats.programs, null) : null, // shaders compilés (Boris, render.stats.programs)
    budgetScale: game?.budget ? finite(game.budget.scale, null) : null,
    timeScale: game?.clock ? finite(game.clock.timeScale, null) : null,
    paused: !!game?.paused,
    mode: game?.state?.get ? game.state.get("mode") ?? null : null,
    profilerOn: !!game?.perf?.enabled,
    totalMs,
    top: rows,
    pinned: pinnedRows,
  };
}

const n0 = (v) => (v == null ? "-" : Math.round(v).toLocaleString("en-US").replace(/,/g, " "));
const n1 = (v) => (v == null ? "-" : v.toFixed(1));
const n2 = (v) => (v == null ? "-" : v.toFixed(2));

/** Transforme un snapshot en lignes de texte pour l'overlay. */
export function formatLines(s) {
  const lines = [];
  lines.push(`FPS ${n0(s.fps)}  (${n1(s.frameMs)} ms, pire ${n1(s.worstMs)} ms)`);
  lines.push(`rendu: ${n0(s.calls)} draw calls, ${n0(s.triangles)} triangles`);
  // Ligne affichée seulement si le rendu expose au moins l'une des deux valeurs : sinon elle serait « - » en permanence.
  if (s.geometries != null || s.textures != null) {
    lines.push(`mémoire: ${n0(s.geometries)} géométries, ${n0(s.textures)} textures${s.programs != null ? `, ${n0(s.programs)} programmes` : ""}`);
  }
  const flags = [];
  if (s.paused) flags.push("PAUSE");
  if (s.timeScale != null && Math.abs(s.timeScale - 1) > 0.01) flags.push(`temps x${n2(s.timeScale)}`);
  if (s.mode) flags.push(`mode ${s.mode}`);
  lines.push(`budget x${n2(s.budgetScale)}${flags.length ? "  " + flags.join("  ") : ""}`);
  if (!s.profilerOn) lines.push("profileur désactivé (game.perf.enabled = false)");
  else if (!s.top.length) lines.push("profileur: aucune mesure");
  else {
    lines.push(`modules (JS, somme ${n2(s.totalMs)} ms)`);
    const row = (r) => `${r.key.padEnd(24)} ${n2(r.avgMs).padStart(6)}  max ${n2(r.maxMs).padStart(6)}`;
    for (const r of s.top) lines.push(row(r));
    // Modules épinglés : seulement ce qui n'est pas déjà affiché ci-dessus ; un module jamais mesuré
    // (absent du manifeste, ou pas encore appelé) est signalé plutôt que passé sous silence.
    const shown = new Set(s.top.map((r) => r.key));
    const extra = [];
    for (const p of s.pinned ?? []) {
      if (!p.rows.length) extra.push(`${(p.module + " (aucune mesure)").padEnd(24)}      -`);
      else for (const r of p.rows) if (!shown.has(r.key)) extra.push(row(r));
    }
    if (extra.length) lines.push("suivis en permanence", ...extra);
  }
  return lines;
}

/** Journal d'événements : anneau de taille fixe + compteur par nom, pour repérer qui spamme. */
export class EventLog {
  /** @param {{size?: number, ignore?: (name:string)=>boolean}} [opts] */
  constructor({ size = 12, ignore = () => false } = {}) {
    this.size = size;
    this.ignore = ignore;
    this._ring = [];
    this._counts = new Map();
  }

  /** `time` : temps de jeu (s) à afficher ; `data` n'est jamais conservé (évite de retenir des objets 3D). */
  record(name, data, time = 0) {
    if (this.ignore(name)) return;
    this._counts.set(name, (this._counts.get(name) ?? 0) + 1);
    this._ring.push({ name, time, hint: describe(data) });
    if (this._ring.length > this.size) this._ring.shift();
  }

  get recent() { return this._ring.slice(); }
  get total() { let t = 0; for (const c of this._counts.values()) t += c; return t; }

  /** Les `n` événements les plus fréquents depuis le dernier reset. */
  busiest(n = 5) {
    return [...this._counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, count }));
  }

  reset() { this._ring.length = 0; this._counts.clear(); }
}

/** Résumé court et sûr d'une donnée d'événement (jamais de JSON.stringify d'un objet 3D : références circulaires). */
function describe(data) {
  if (data == null) return "";
  const t = typeof data;
  if (t === "number" || t === "boolean") return String(data);
  if (t === "string") return data.length > 24 ? data.slice(0, 23) + "…" : data;
  if (t === "object") {
    const keys = Object.keys(data);
    return keys.length ? `{${keys.slice(0, 3).join(",")}${keys.length > 3 ? ",…" : ""}}` : "{}";
  }
  return t;
}

export function formatEventLines(log) {
  const lines = [`événements (${log.total} depuis le reset)`];
  const recent = log.recent;
  if (!recent.length) lines.push("(aucun)");
  for (const e of recent) lines.push(`${e.time.toFixed(1).padStart(7)}s  ${e.name} ${e.hint}`.trimEnd());
  const busy = log.busiest(3);
  if (busy.length) lines.push("fréquents: " + busy.map((b) => `${b.name} x${b.count}`).join(", "));
  return lines;
}

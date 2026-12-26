// Module « tools » (Tess) : overlay de performances et journal d'événements, pour le debug.
//
//   F3  affiche / masque l'overlay de performances (FPS, draw calls, coût par module)
//   F4  affiche / masque le journal d'événements du bus
//
// Enregistré avec { pausable: false } : il reçoit le dt réel, la pause ne le fige pas.
// Le DOM n'a pas sa place dans src/core/ (demande d'Ada) : il vit ici. Sans `document`
// (tests sous Node), le module fonctionne quand même : seule l'interface est absente.
//
// API (game.tools) : voir claude/tess.md, section « Infos pour les autres ».
import { FpsMeter, EventLog, DEFAULT_PINNED, takeSnapshot, formatLines, formatEventLines } from "./format.js";
import { registerToolsCommands } from "./commands.js";

const REFRESH_SEC = 0.25; // le texte n'est réécrit que 4 fois par seconde : l'overlay doit rester gratuit
const COLORS = { ok: "#7CFC8A", warn: "#FFD166", bad: "#FF6B6B", idle: "#AAAAAA" };

// Événements qui partent à chaque frame ou presque : ils noieraient le journal.
const NOISY = /^(core:|state:|camera:look$|player:aim$|vehicle:input$|time:update$)/;

let ctx = null; // un seul overlay par jeu

function makePanel(doc, { top, left, right }) {
  const el = doc.createElement("pre");
  const s = el.style;
  s.position = "fixed";
  if (top != null) s.top = top;
  if (left != null) s.left = left;
  if (right != null) s.right = right;
  s.margin = "0";
  s.padding = "6px 8px";
  s.font = "12px/1.35 ui-monospace, Menlo, Consolas, monospace";
  s.color = "#EEE";
  s.background = "rgba(0,0,0,0.62)";
  s.borderRadius = "4px";
  s.pointerEvents = "none"; // ne vole jamais un clic au jeu
  s.zIndex = "2147483000";
  s.whiteSpace = "pre";
  s.display = "none";
  el.setAttribute?.("data-gta-wish-tools", "");
  return el;
}

/**
 * @param {object} game
 * @param {{document?: Document, window?: Window, visible?: boolean, events?: boolean, top?: number,
 *          pinned?: string[], ignoreEvents?: (name:string)=>boolean}} [opts]
 */
export function init(game, opts = {}) {
  dispose(); // ré-init propre (rechargement à chaud, tests)

  const doc = opts.document ?? globalThis.document ?? null;
  const win = opts.window ?? globalThis.window ?? null;
  const meter = new FpsMeter(1);
  const log = new EventLog({ size: 12, ignore: opts.ignoreEvents ?? ((n) => NOISY.test(n)) });

  const c = (ctx = {
    game, meter, log, doc, win,
    perfEl: null, eventsEl: null,
    perfOn: opts.visible ?? false,
    eventsOn: opts.events ?? false,
    sinceRefresh: REFRESH_SEC, // force un premier affichage
    top: opts.top ?? 8,
    pinned: opts.pinned ?? DEFAULT_PINNED, // modules toujours affichés (physics, render)
    offs: [],
    onKey: null,
    unregisterCommands: null, // commandes /perf, /modules, /evenements, /overlay (registre d'Ada, absent tant que le noyau ne l'a pas créé)
  });

  // Le journal écoute tout le bus, mais ne retient ni les données ni les références.
  c.offs.push(game.on("*", (name, data) => log.record(name, data, game.clock?.time ?? 0)));

  if (doc?.body) {
    c.perfEl = makePanel(doc, { top: "6px", left: "6px" });
    c.eventsEl = makePanel(doc, { top: "6px", right: "6px" });
    doc.body.appendChild(c.perfEl);
    doc.body.appendChild(c.eventsEl);
    c.onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "F3") { e.preventDefault?.(); api.toggle(); }
      else if (e.code === "F4") { e.preventDefault?.(); api.toggleEvents(); }
    };
    win?.addEventListener?.("keydown", c.onKey);
  }

  const api = {
    get visible() { return c.perfOn; },
    get eventsVisible() { return c.eventsOn; },
    show() { c.perfOn = true; c.sinceRefresh = REFRESH_SEC; apply(); },
    hide() { c.perfOn = false; apply(); },
    toggle() { c.perfOn ? api.hide() : api.show(); return c.perfOn; },
    showEvents() { c.eventsOn = true; c.sinceRefresh = REFRESH_SEC; apply(); },
    hideEvents() { c.eventsOn = false; apply(); },
    toggleEvents() { c.eventsOn ? api.hideEvents() : api.showEvents(); return c.eventsOn; },
    /** Photographie de performance (même contenu que l'overlay), utilisable sans DOM. */
    snapshot(topN = c.top) { return takeSnapshot(game, meter, { top: topN, pinned: c.pinned }); },
    /** Derniers événements du bus [{ name, time, hint }] (hors bruit). */
    recentEvents() { return log.recent; },
    /** Événements les plus fréquents depuis le dernier reset : pour repérer un spam. */
    busiestEvents(n = 5) { return log.busiest(n); },
    resetEvents() { log.reset(); },
    /** Affiche le rapport du profileur et le résumé dans la console du navigateur. */
    print() {
      const s = api.snapshot(20);
      console.log(formatLines(s).join("\n"));
      return s;
    },
  };

  function apply() {
    if (c.perfEl) c.perfEl.style.display = c.perfOn ? "block" : "none";
    if (c.eventsEl) c.eventsEl.style.display = c.eventsOn ? "block" : "none";
    if (c.perfOn || c.eventsOn) refresh();
  }

  game.tools = api;
  c.api = api;
  bindCommands();
  apply();
}

/** Déclare les commandes de debug dès que `game.commands` existe ; ne fait rien avant, ni après. */
function bindCommands() {
  const c = ctx;
  if (!c || c.unregisterCommands || typeof c.game.commands?.register !== "function") return;
  c.unregisterCommands = registerToolsCommands(c.game, c.api, c.log);
}

function refresh() {
  const { game, meter, log, perfEl, perfOn, eventsEl, eventsOn, top, pinned } = ctx;
  if (perfOn && perfEl) {
    const s = takeSnapshot(game, meter, { top, pinned });
    perfEl.textContent = formatLines(s).join("\n");
    perfEl.style.borderLeft = `4px solid ${COLORS[s.level]}`;
  }
  if (eventsOn && eventsEl) eventsEl.textContent = formatEventLines(log).join("\n");
}

/** Reçoit le dt RÉEL (module non pausable). */
export function update(dt) {
  if (!ctx) return;
  ctx.meter.push(dt);
  if (!ctx.unregisterCommands) bindCommands(); // le registre peut apparaître après nous : on réessaie à chaque image
  if (!ctx.perfOn && !ctx.eventsOn) return; // masqué : on ne fait que mesurer
  ctx.sinceRefresh += dt;
  if (ctx.sinceRefresh >= REFRESH_SEC) {
    ctx.sinceRefresh = 0;
    refresh();
  }
}

/** Retire l'overlay, les écouteurs et game.tools. Appelé aussi à chaque ré-init. */
export function dispose() {
  if (!ctx) return;
  const c = ctx;
  ctx = null;
  for (const off of c.offs) off();
  c.unregisterCommands?.();
  if (c.onKey) c.win?.removeEventListener?.("keydown", c.onKey);
  c.perfEl?.remove?.();
  c.eventsEl?.remove?.();
  if (c.game.tools === c.api) delete c.game.tools;
}

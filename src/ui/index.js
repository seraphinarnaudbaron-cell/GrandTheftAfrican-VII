// Module interface (Kira) : HUD minimal (santé, armure, endurance, écrans WASTED et BUSTED).
// Branchement : ligne `ui` dans src/modules.js (pausable: false). API et événements : claude/kira.md.
//
// Données lues : game.player.health / armor / stamina / status (Cleo) et événements
// player:damaged, player:death, player:busted, player:respawn.
// Sans `document` (tests sous Node, intégration), le module se charge et suit l'état sans rien afficher.

import { createHudModel, CONFIG, weaponLabel } from "./hud-model.js";
import { createHud } from "./hud.js";
import { createMinimapModel } from "./minimap-model.js";
import { createMinimap } from "./minimap.js";
import { createWheelModel } from "./wheel-model.js";
import { createWheel } from "./wheel.js";
import { renderMapImage as renderTerrainMap } from "../world/terrain/minimap.js";

export { CONFIG };

let game = null;
let model = null;
let hud = null;
let unsubs = [];
let visible = true;
let boundPlayer = null;
let minimapModel = null;
let minimap = null;
let minimapOpts = null;
let streetTimer = 0;
let poiList = [];
let poiTimer = 0;
let wheelModel = null;
let wheel = null;
let docListeners = [];
let lastDt = 0;

export function init(g, opts = {}) {
  dispose();
  game = g;
  model = createHudModel(opts.config || CONFIG, {
    activeCharacter: () => (game && game.state && game.state.get ? game.state.get("activeCharacter") : null),
    paused: () => !!(game && game.state && game.state.get && game.state.get("paused")),
    hour: () => (game && game.state && game.state.get ? game.state.get("hour") : null),     // Opale
    weekday: () => (game && game.environment ? game.environment.weekday : null),
    police: () => (game && game.police ? game.police : null),
    currentWeapon: (id) => (game && game.combat && game.combat.getCurrent ? game.combat.getCurrent(id) : null),
  });
  moneyKnown = false;
  visible = true; // l'état « caché » d'une session précédente ne doit pas survivre à un nouvel init
  streetTimer = 0;
  poiList = []; poiTimer = 0;
  boundPlayer = game.player || null;
  model.setPlayer(boundPlayer);

  const on = (name, fn) => { if (typeof game.on === "function") unsubs.push(game.on(name, fn)); };
  on("player:damaged", (d) => model.onDamaged(d));
  on("player:death", () => model.onDeath());
  on("player:busted", () => model.onBusted());
  on("player:respawn", () => model.onRespawn());
  on("economy:changed", (d) => model.onMoney(d));                 // Quentin
  for (const ev of ["weapon:ammo", "weapon:switch", "weapon:give"]) on(ev, (d) => model.onWeapon(d, ev)); // Iris
  on("weapon:confiscated", (d) => model.onWeaponGone(d));
  on("weapon:reload", (d) => model.onReload(d));
  on("dialogue:line", (d) => model.dialogue.onLine(d));           // Mona (Issue #87)
  on("dialogue:clear", () => model.dialogue.onClear());
  on("cutscene:start", (d) => model.dialogue.onCutsceneStart(d));
  on("cutscene:end", (d) => model.dialogue.onCutsceneEnd(d));
  on("player:wheel", (d) => { if (d && d.down) openWheel(); else closeWheel(); });   // Cleo : maintenir Tab / LB
  on("camera:look", (d) => { if (wheelModel && wheelModel.isOpen && d) wheelModel.move(d.dx || 0, d.dy || 0); }); // stick droit
  on("time:update", (d) => model.onTime(d));                      // Opale
  on("wanted:change", (d) => model.onWantedChange(d));            // Jules
  on("wanted:phase", (d) => model.onWantedPhase(d));
  on("wanted:lost", (d) => model.onWantedLost(d));
  on("wanted:cleared", () => model.onWantedCleared());
  on("mission:started", (d) => model.mission.onStarted(d));       // Mona
  on("mission:objective", (d) => model.mission.onObjective(d));
  on("mission:checkpoint", (d) => model.mission.onCheckpoint(d));
  on("mission:passed", (d) => model.mission.onPassed(d));
  on("mission:failed", (d) => model.mission.onFailed(d));
  on("mission:retry", () => model.mission.onRetry());
  on("mission:aborted", (d) => model.mission.onAborted(d));

  const doc = opts.document || (typeof document !== "undefined" ? document : null);
  if (doc && doc.body && opts.dom !== false) {
    hud = createHud(doc, opts.parent, {
      onRetry: () => game && game.emit("mission:retry-request", {}),
      onSkip: () => game && game.emit("mission:skip-request", {}),
    });
  }
  wheelModel = createWheelModel();
  if (hud) {
    wheel = createWheel(doc, hud.root, {
      onHover: (i) => wheelModel.choose(i),
      onPick: (i) => { wheelModel.choose(i); closeWheel(); },
    });
    // Roue : souris (verrouillée ou non), molette et chiffres 1-9 pendant qu'elle est ouverte.
    if (typeof doc.addEventListener === "function") {
      const add = (type, fn, opts) => { doc.addEventListener(type, fn, opts); docListeners.push(() => doc.removeEventListener(type, fn, opts)); };
      add("mousemove", (e) => { if (wheelModel && wheelModel.isOpen) wheelModel.move(e.movementX || 0, e.movementY || 0); });
      add("wheel", (e) => { if (wheelModel && wheelModel.isOpen) { wheelModel.scroll(e.deltaY); if (e.preventDefault) e.preventDefault(); } }, { passive: false });
      add("keydown", (e) => { if (wheelModel && wheelModel.isOpen && /^[1-9]$/.test(e.key)) wheelModel.choose(Number(e.key) - 1); });
    }
  }
  minimapOpts = { doc, enabled: opts.minimap !== false && !!hud, render: opts.renderMapImage, config: opts.minimapConfig };
  game.ui = api;
  syncInitial();
}

/** Roue d'armes : liste les armes possédées (Iris : game.combat.list) et ouvre la roue si le joueur peut s'en servir. */
function openWheel() {
  if (!game || !wheelModel || !hud) return;
  const combat = game.combat;
  if (!combat || typeof combat.list !== "function") return;
  if (game.player && game.player.status !== "alive") return;
  if (model && model.dialogue.inCutscene) return; // état courant (la vue n'est mise à jour qu'à l'image suivante)
  const cur = typeof combat.getCurrent === "function" ? combat.getCurrent() : null;
  const items = combat.list().map((w) => {
    const def = combat.WEAPONS && combat.WEAPONS[w.weaponId];
    const ammo = typeof w.mag === "number" && isFinite(w.mag) ? `${w.mag} / ${w.reserve}` : "";
    return { weaponId: w.weaponId, name: (def && def.name) || weaponLabel(w.weaponId), ammo };
  });
  wheelModel.open(items, cur && cur.weaponId);
}

/** Relâchement de la touche (ou clic) : on demande l'arme choisie à Iris. */
function closeWheel() {
  if (!wheelModel) return;
  const id = wheelModel.close();
  if (id && game) game.emit("weapon:select-request", { weaponId: id });
}

/**
 * Valeurs déjà connues avant notre démarrage (economy:changed est émis à l'init de l'économie, avant nous) :
 * on les lit sur les API. Rappelé à chaque frame tant que le solde n'est pas connu (modules enregistrés plus tard).
 */
let moneyKnown = false;
function syncInitial() {
  if (!game || !model) return;
  let eco = game.economy;
  if (!eco && typeof game.get === "function") { try { eco = game.get("economy"); } catch { eco = null; } }
  if (!moneyKnown && eco && typeof eco.getMoney === "function") {
    model.onMoney({ balance: eco.getMoney(), delta: 0 });
    moneyKnown = true;
  }
  if (game.combat && typeof game.combat.getCurrent === "function") model.onWeapon({}, "weapon:switch");
}

/** Appelé à chaque frame avec le dt réel (module non pausable). */
export function update(dt) {
  if (!model) return;
  lastDt = dt;
  // game.player peut être enregistré après nous : on le relit.
  if (game.player && game.player !== boundPlayer) { boundPlayer = game.player; model.setPlayer(boundPlayer); }
  if (!moneyKnown) syncInitial();
  const view = model.tick(dt);
  if (wheelModel && wheelModel.isOpen && (view.dialogue.cutscene || (boundPlayer && boundPlayer.status !== "alive") || (game.state && game.state.get && game.state.get("paused")))) wheelModel.cancel();
  if (wheel) wheel.render(wheelModel.view);
  if (hud && visible) hud.render(view);
  if (visible) updateMinimap();
}

function safeGet(name) { try { return game.get(name); } catch { return null; } }

/** Minimap : créée dès que le terrain (Elsa) est là ; construit sa tuile une cellule par image. */
function updateMinimap() {
  if (!minimapOpts || !minimapOpts.enabled || !hud) return;
  const t = game.terrain;
  const p = game.player;
  if (!t || !p || !p.position) return;
  if (!minimapModel) {
    const render = minimapOpts.render || ((region, size) => renderTerrainMap(t, { size, region }));
    minimapModel = createMinimapModel({ render, getBounds: () => t.bounds, config: minimapOpts.config });
    minimap = createMinimap(minimapOpts.doc, hud.root);
  }
  minimapModel.update(p.position.x, p.position.z);
  // La carte suit la caméra (comme le radar d'un GTA) si le rendu l'expose, sinon le cap du joueur.
  let view;
  const r = game.render || (typeof game.get === "function" ? safeGet("render") : null);
  const fwd = r && typeof r.getCameraForward === "function" ? r.getCameraForward() : null;
  if (fwd && isFinite(fwd.x) && isFinite(fwd.z) && (fwd.x || fwd.z)) view = Math.atan2(fwd.x, fwd.z);
  // Lieux désignés (Fidel : game.city.getPOIs) : la liste est fixe, on la relit seulement de temps en temps (la ville peut arriver après nous).
  poiTimer -= lastDt;
  if (poiTimer <= 0) {
    poiTimer = 5;
    const c = game.city || (typeof game.get === "function" ? safeGet("city") : null);
    const list = c && typeof c.getPOIs === "function" ? c.getPOIs() : null;
    poiList = Array.isArray(list) ? list : [];
  }
  const ob = model.view.mission && model.view.mission.objective;
  minimap.render(minimapModel.frame(p.position.x, p.position.z, p.heading, view, ob && ob.target ? [ob.target] : [], poiList));
  streetTimer -= lastDt;
  if (streetTimer <= 0) {
    streetTimer = 0.3; // le nom de la rue n'a pas besoin d'être recalculé à chaque image
    const city = game.city || (typeof game.get === "function" ? safeGet("city") : null);
    minimap.setStreet(city && typeof city.getStreetName === "function" ? city.getStreetName(p.position.x, p.position.z) : "");
  }
}

export function dispose() {
  for (const off of unsubs) off();
  unsubs = [];
  for (const off of docListeners) off();
  docListeners = [];
  if (wheel) wheel.dispose();
  wheel = null; wheelModel = null;
  if (minimap) minimap.dispose();
  minimap = null; minimapModel = null; minimapOpts = null;
  if (hud) hud.dispose();
  hud = null;
  if (game && game.ui === api) delete game.ui;
  model = null;
  game = null;
}

/** API exposée : game.ui */
const api = {
  /** Cache ou montre tout le HUD (cinématiques, captures). */
  setVisible(v) {
    visible = !!v;
    if (hud) hud.root.style.display = visible ? "" : "none";
  },
  get visible() { return visible; },
  /** État d'affichage courant (valeurs 0..1) : tests, debug. */
  get view() { return model ? model.view : null; },
  /** Sous-titres affichés (option d'accessibilité) ; actifs par défaut. */
  setSubtitles(v) { if (model) model.dialogue.setEnabled(v); },
  get subtitles() { return model ? model.dialogue.enabled : true; },
  /** Roue d'armes : { open, selected } (tests, debug). */
  get wheel() { return wheelModel ? { open: wheelModel.isOpen, selected: wheelModel.view.selected, items: wheelModel.view.items.length } : null; },
  /** État de la minimap : { ready, building } (tests, debug). */
  get minimap() { return minimapModel ? { ready: minimapModel.ready, building: minimapModel.building } : null; },
};

// Module menu (Rosa) : écran de chargement, menu principal, pause, sauvegarde, options.
// Branchement : ligne `menu` dans src/modules.js (pausable: false). API : claude/rosa.md.
// Sans `document` (tests sous Node, intégration), le module n'affiche rien et ne met jamais le jeu en pause.

import { createStorage } from "./storage.js";
import { createController } from "./controller.js";
import { createUi } from "./ui.js";

const SKIP_TITLE_KEY = "gta-wish:skip-title";
const LOADING_TIMEOUT = 20;   // s : on ne bloque jamais le joueur sur l'écran de chargement
const PAD = { a: 0, b: 1, start: 9, up: 12, down: 13 }; // disposition « standard »

let game = null;
let controller = null;
let ui = null;
let unsubs = [];
let loadingFor = null;        // secondes passées en chargement, null = terminé
let wantTitle = false;
let lockLostAt = 0;
let regrab = false;           // la souris était capturée avant le menu : on la reprend à la fermeture
let padHeld = new Set();

function listen(target, name, fn, capture = false) {
  target.addEventListener(name, fn, capture);
  unsubs.push(() => target.removeEventListener(name, fn, capture));
}

function togglePauseMenu() {
  if (!ui || loadingFor !== null) return;
  if (ui.visible) ui.escape();
  // Une autre pause (cinématique, outil) n'est pas la nôtre : on ne s'y superpose pas.
  else if (!game.paused) ui.show("pause");
}

/** Recharger la page est le seul moyen sûr de remettre tous les modules à zéro. */
function newGame(win) {
  try { win.sessionStorage.setItem(SKIP_TITLE_KEY, "1"); } catch { /* on repassera par le menu principal */ }
  win.location.reload();
}

function titleRequested(win) {
  try {
    if (new URLSearchParams(win.location.search).has("nomenu")) return false;
    if (win.sessionStorage.getItem(SKIP_TITLE_KEY)) {
      win.sessionStorage.removeItem(SKIP_TITLE_KEY);
      return false;
    }
  } catch { /* pas de sessionStorage : menu principal */ }
  return true;
}

/**
 * @param {object} g objet `game`
 * @param {{document?: Document, storage?: object, startMenu?: boolean}} [opts]
 */
export function init(g, opts = {}) {
  dispose();
  game = g;
  controller = createController(game, createStorage(opts.storage));
  game.menu = api;
  // Mission réussie (Mona) : sauvegarde à l'image suivante, une fois la récompense créditée.
  unsubs.push(game.on("mission:passed", () => controller.requestAutosave()));

  const doc = opts.document ?? (typeof document !== "undefined" ? document : null);
  if (!doc?.body) return;
  const win = doc.defaultView ?? globalThis;
  ui = createUi(doc, controller, { onNewGame: () => newGame(win) });
  wantTitle = opts.startMenu ?? titleRequested(win);
  loadingFor = 0;
  ui.setLoading(0);

  listen(win, "keydown", (e) => {
    if (ui.capturing) { e.preventDefault(); e.stopPropagation(); ui.captureKey(e.code); return; }
    // Menu ouvert : Entrée valide le bouton, sans atteindre le jeu (le HUD l'utilise pour « Réessayer »).
    if (ui.visible && (e.code === "Enter" || e.code === "NumpadEnter")) { e.stopPropagation(); return; }
    // Le module joueur neutralise Tab et les flèches : le menu déplace lui-même la sélection.
    const step = e.code === "ArrowDown" ? 1 : e.code === "ArrowUp" ? -1 : e.code === "Tab" ? (e.shiftKey ? -1 : 1) : 0;
    if (ui.visible && step) { e.preventDefault(); ui.move(step); return; }
    if (e.repeat || (e.code !== "Escape" && e.code !== "KeyP")) return;
    // Échap libère d'abord la souris : si ça vient d'ouvrir le menu, la même frappe ne le referme pas.
    if (Date.now() - lockLostAt < 300) return;
    e.preventDefault();
    togglePauseMenu();
  }, true);
  // Souris capturée, le navigateur garde Échap pour lui : la perte de la capture ouvre la pause.
  let locked = false;
  listen(doc, "pointerlockchange", () => {
    const now = !!doc.pointerLockElement;
    if (locked && !now && !ui.visible && !game.paused && loadingFor === null) {
      lockLostAt = Date.now();
      regrab = true;
      ui.show("pause");
    }
    locked = now;
  });
  listen(doc, "visibilitychange", () => {
    if (doc.hidden && !ui.visible && !game.paused && loadingFor === null) ui.show("pause");
  });
  unsubs.push(game.on("menu:open", () => {
    if (doc.pointerLockElement) { regrab = true; doc.exitPointerLock?.(); }
  }));
  // La fermeture vient d'un clic ou d'une touche : le navigateur autorise alors la recapture.
  unsubs.push(game.on("menu:close", () => {
    const canvas = game.render?.canvas;
    const wanted = regrab;
    regrab = false;
    if (!wanted || !canvas || doc.pointerLockElement) return;
    try { Promise.resolve(canvas.requestPointerLock?.()).catch(() => {}); } catch { /* le joueur recliquera */ }
  }));
}

function finishLoading() {
  loadingFor = null;
  ui.setLoading(null);
  if (wantTitle) ui.show("title");
  else game.state.set("mode", "playing");
  game.emit("menu:ready", {});
}

/** Manette : Start ouvre / ferme, croix = sélection, A = valider, B = retour. */
function pollGamepad() {
  const held = new Set();
  try {
    for (const pad of globalThis.navigator?.getGamepads?.() ?? []) {
      for (const [name, i] of Object.entries(PAD)) if (pad?.buttons?.[i]?.pressed) held.add(name);
    }
  } catch { /* pas de manette */ }
  const pressed = (name) => held.has(name) && !padHeld.has(name);
  const released = (name) => !held.has(name) && padHeld.has(name);
  if (pressed("start")) togglePauseMenu();
  else if (ui.visible) {
    if (pressed("up")) ui.move(-1);
    if (pressed("down")) ui.move(1);
    // Au relâchement : sinon le jeu reprendrait bouton enfoncé et le joueur sauterait.
    if (released("a")) ui.activate();
    if (released("b")) ui.escape();
  }
  padHeld = held;
}

/** dt réel (module non pausable). */
export function update(dt) {
  if (!controller) return;
  controller.apply();
  const autosaved = controller.runAutosave();
  if (!ui) return;
  ui.tick(dt);
  if (autosaved) ui.notify("Partie sauvegardée automatiquement");
  if (loadingFor !== null) {
    loadingFor += dt;
    const t = game.terrain;
    if (!t || t.ready || loadingFor > LOADING_TIMEOUT) finishLoading();
    else ui.setLoading(t.progress ?? 0);
    return;
  }
  pollGamepad();
}

export function dispose() {
  for (const off of unsubs) off();
  unsubs = [];
  ui?.dispose();
  ui = null;
  if (game?.menu === api) delete game.menu;
  controller = null;
  game = null;
  loadingFor = null;
  lockLostAt = 0;
  regrab = false;
  padHeld = new Set();
}

/** API exposée : game.menu */
const api = {
  /** Ouvre le menu pause (met le jeu en pause). */
  open() { if (ui) ui.show("pause"); else controller?.openMenu(); },
  close() { if (ui) ui.close(); else controller?.closeMenu(); },
  get isOpen() { return !!controller?.isOpen; },
  /** Sauvegarde / charge un emplacement 1..3 → { ok, error? }. */
  save: (slot) => controller.save(slot),
  load: (slot) => controller.load(slot),
  slots: () => controller.slots(),
};

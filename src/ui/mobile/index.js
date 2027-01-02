// Commandes tactiles (Bi, #767) : déplacement, regard, pause. Inactif sans écran tactile.
import { createTouch } from "./touch.js";

const CSS = `
.gwt{position:fixed;inset:0;z-index:1500;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.gwt[hidden]{display:none}
.gwt-pause{position:absolute;top:calc(52px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));width:48px;height:48px;border-radius:50%;border:2px solid #fffa;background:#0008;color:#fff;font:700 18px system-ui,sans-serif;touch-action:none}
.gwt-ring,.gwt-knob{position:absolute;border-radius:50%;pointer-events:none;transform:translate(-50%,-50%)}
.gwt-ring{width:120px;height:120px;border:2px solid #fff8;background:#0003}
.gwt-knob{width:52px;height:52px;background:#fffa}`;

let game = null, root = null, style = null, touch = null, parts = null, host = null;

export const isTouchScreen = (win) => (win.navigator?.maxTouchPoints ?? 0) > 0 && !!win.matchMedia?.("(pointer: coarse)").matches;

function send() {
  game.player?.input?.setTouch?.(touch.state());
  for (const r of ["move", "look"]) {
    const f = touch.finger(r), [ring, knob] = parts[r];
    ring.hidden = knob.hidden = !f;
    if (!f) continue;
    const dx = f.x - f.x0, dy = f.y - f.y0, k = Math.min(1, 60 / (Math.hypot(dx, dy) || 1));
    ring.style.left = f.x0 + "px"; ring.style.top = f.y0 + "px";
    knob.style.left = f.x0 + dx * k + "px"; knob.style.top = f.y0 + dy * k + "px";
  }
}
function release() { touch.reset(); send(); }

export function init(g, opts = {}) {
  const doc = opts.document ?? globalThis.document;
  const win = doc?.defaultView;
  if (!doc?.body || !isTouchScreen(win)) return;
  game = g; touch = createTouch();
  style = doc.createElement("style"); style.textContent = CSS; doc.head.append(style);
  root = doc.createElement("div"); root.className = "gwt"; root.hidden = true;
  const el = (cls) => { const e = doc.createElement("div"); e.className = cls; e.hidden = true; root.append(e); return e; };
  parts = { move: [el("gwt-ring"), el("gwt-knob")], look: [el("gwt-ring"), el("gwt-knob")] };
  const pause = doc.createElement("button");
  pause.className = "gwt-pause"; pause.textContent = "II"; pause.setAttribute("aria-label", "Pause");
  root.append(pause); doc.body.append(root);
  root.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (e.target === pause) return;
    try { root.setPointerCapture(e.pointerId); } catch { /* événement de test */ }
    touch.start(e.pointerId, e.clientX, e.clientY, win.innerWidth); send();
  });
  root.addEventListener("pointermove", (e) => { touch.move(e.pointerId, e.clientX, e.clientY); send(); });
  for (const n of ["pointerup", "pointercancel"]) root.addEventListener(n, (e) => { touch.end(e.pointerId); send(); });
  // Le menu (Rosa) ouvre la pause sur Échap : on envoie la même touche, sans toucher à son code.
  pause.addEventListener("click", () => { release(); win.dispatchEvent(new win.KeyboardEvent("keydown", { code: "Escape", key: "Escape", bubbles: true })); });
  host = win;
  host.addEventListener("blur", release);
}

export function update() {
  if (!root) return;
  const show = !game.paused && game.state.get("mode") === "playing";
  if (root.hidden === !show) return;
  root.hidden = !show;
  if (!show) release();
}

export function dispose() {
  host?.removeEventListener("blur", release);
  if (root) release();
  root?.remove(); style?.remove(); root = style = game = host = null;
}

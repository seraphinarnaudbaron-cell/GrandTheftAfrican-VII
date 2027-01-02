// Panneau de consultation des huit compétences (#698). Touche I : ouvre / ferme. Il ne met pas le jeu en pause.
import { LABELS } from "./effects.js";

export const PANEL_KEY = "KeyI";

/** Lignes du panneau (pur) : une par compétence, valeur entière bornée à 0..100. */
export function rows(skills) {
  return Object.keys(LABELS).map((k) => {
    const v = skills && Number.isFinite(skills[k]) ? skills[k] : 0;
    return { skill: k, label: LABELS[k], level: Math.floor(Math.min(100, Math.max(0, v))) };
  });
}

export function createPanel(doc) {
  let box = null, lines = null;
  const el = (tag, css, parent) => { const n = doc.createElement(tag); n.style.cssText = css; parent.appendChild(n); return n; };
  function build() {
    box = el("div", "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:1500;pointer-events:none;background:rgba(12,14,18,.92);color:#fff;font:14px system-ui,sans-serif;padding:12px 18px;border-radius:10px;width:min(320px,88vw);max-height:92vh;overflow:hidden;box-sizing:border-box", doc.body);
    box.id = "gw-skills-panel";
    el("div", "font-weight:700;font-size:16px;margin-bottom:6px", box).textContent = "Compétences (I pour fermer)";
    lines = Object.keys(LABELS).map(() => {
      const row = el("div", "margin:3px 0", box);
      const text = el("div", "display:flex;justify-content:space-between;line-height:1.25", row);
      const name = el("span", "", text), value = el("span", "", text);
      const bar = el("div", "height:4px;background:#3a3f48;border-radius:2px", row);
      return { name, value, fill: el("div", "height:4px;background:#4fc36b;border-radius:2px;width:0", bar) };
    });
    box.hidden = true;
  }
  return {
    get open() { return !!box && !box.hidden; },
    toggle() { if (!doc?.body) return; if (!box) build(); box.hidden = !box.hidden; },
    close() { if (box) box.hidden = true; },
    render(skills) {
      if (!this.open) return;
      rows(skills).forEach((r, i) => { lines[i].name.textContent = r.label; lines[i].value.textContent = `${r.level} / 100`; lines[i].fill.style.width = `${r.level}%`; });
    },
  };
}

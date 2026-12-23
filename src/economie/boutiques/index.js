// Menu d'achat des boutiques (Milo, #426). Écoute economy:shop-enter / shop-exit (Quentin, proximity.js) et achète par
// l'API publique de src/economy/. Touches : B ouvrir/fermer, flèches haut/bas choisir, Entrée acheter.
import { createMenu } from "./menu-model.js";

let game = null, el = null, offs = [], menu = null;
const eco = () => game.economy || game.get("economy");
const prix = (n) => `${n.toLocaleString("fr-FR")} $`;

function ligne(texte, style) { const d = document.createElement("div"); d.textContent = texte; d.style.cssText = style || ""; el.appendChild(d); }
function dessiner() {
  if (!el) return;
  el.textContent = ""; el.style.display = menu.shop ? "block" : "none";
  if (!menu.shop) return;
  if (!menu.ouvert) { ligne(`${menu.shop.name} — B : acheter`); return; }
  ligne(menu.shop.name, "font-weight:700;font-size:17px;margin-bottom:6px");
  for (const { item, choisi } of menu.fenetre()) {
    const acquis = !item.repeatable && eco().owns(menu.shop.id, item.id);
    ligne(`${choisi ? "▶ " : "   "}${item.name}  ·  ${acquis ? "acheté" : prix(item.price)}`, `white-space:pre;padding:2px 4px;${choisi ? "background:#2f6f3f;border-radius:4px" : ""}`);
  }
  if (menu.message) ligne(menu.message, "margin-top:6px;color:#ffd98a");
  ligne("↑ ↓ choisir · Entrée acheter · B fermer", "margin-top:6px;opacity:.7;font-size:12px");
}

function onKey(e) {
  if (!menu.shop || game.paused) return;
  if (e.code === "KeyB") { if (!e.repeat) menu.basculer(); }
  else if (!menu.ouvert) return;
  else if (e.code === "ArrowUp") menu.deplacer(-1);
  else if (e.code === "ArrowDown") menu.deplacer(1);
  else if (e.code === "Enter") { if (!e.repeat) menu.acheter((s, i) => eco().buy(s, i)); }
  else return;
  e.preventDefault(); e.stopImmediatePropagation(); // ces touches ne doivent pas déplacer le personnage
  dessiner();
}

export function init(g) {
  game = g; menu = createMenu();
  if (typeof document === "undefined") return; // sous Node (tests, serveur) : pas d'affichage
  el = document.createElement("div");
  el.id = "gwb-boutique";
  el.style.cssText = "position:fixed;left:50%;bottom:90px;transform:translateX(-50%);min-width:290px;background:rgba(14,18,24,.9);color:#fff;font:14px/1.45 system-ui,sans-serif;padding:10px 14px;border-radius:8px;z-index:50;display:none";
  document.body.appendChild(el);
  offs = [
    g.on("economy:shop-enter", ({ shopId }) => { const s = eco().getShop(shopId); if (s) menu.entrer(s); dessiner(); }),
    g.on("economy:shop-exit", () => { menu.sortir(); dessiner(); }),
  ];
  window.addEventListener("keydown", onKey, true);
}

export function dispose() {
  if (typeof window !== "undefined") window.removeEventListener("keydown", onKey, true);
  for (const off of offs) if (typeof off === "function") off();
  offs = []; el?.remove(); el = null;
}

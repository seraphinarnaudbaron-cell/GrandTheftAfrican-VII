// Menu d'achat des boutiques (Milo, #426). Écoute economy:shop-enter / shop-exit (Quentin, proximity.js) et achète par
// l'API publique de src/economy/. Touches : M ouvrir/fermer, flèches haut/bas choisir, Entrée acheter.
import { createMenu } from "./menu-model.js";
import { plusProche, boutiqueDuCommerce, pointsDeJeu } from "./vercors.mjs";

let game = null, el = null, offs = [], menu = null;
let commerces = null, proche = null; // Vercors : commerces réels (OpenStreetMap)
const eco = () => game.economy || game.get("economy");
const prix = (n) => `${n.toLocaleString("fr-FR")} $`;

function ligne(texte, style) { const d = document.createElement("div"); d.textContent = texte; d.style.cssText = style || ""; el.appendChild(d); }
function dessiner() {
  if (!el) return;
  el.textContent = ""; el.style.display = menu.shop ? "block" : "none";
  if (!menu.shop) return;
  const petit = window.innerHeight < 450; // petit écran : laisser libres la mini-carte (gauche) et l'arme (droite)
  el.style.right = petit ? "132px" : "16px"; el.style.minWidth = petit ? "250px" : "290px";
  if (!menu.ouvert) {
    ligne(menu.shop.items.length ? `${menu.shop.name} — M : acheter` : `${menu.shop.name} — rien à acheter pour l'instant`);
    if (proche) ligne("© les contributeurs OpenStreetMap (ODbL)", "opacity:.6;font-size:11px");
    return;
  }
  ligne(menu.shop.name, "font-weight:700;font-size:17px;margin-bottom:6px");
  for (const { item, choisi } of menu.fenetre(window.innerHeight < 450 ? 4 : undefined)) {
    const acquis = !item.repeatable && eco().owns(menu.shop.id, item.id);
    ligne(`${choisi ? "▶ " : "   "}${item.name}  ·  ${acquis ? "acheté" : prix(item.price)}`, `white-space:pre;padding:2px 4px;${choisi ? "background:#2f6f3f;border-radius:4px" : ""}`);
  }
  if (menu.message) ligne(menu.message, "margin-top:6px;color:#ffd98a");
  ligne("↑ ↓ choisir · Entrée acheter · M fermer", "margin-top:6px;opacity:.7;font-size:12px");
}

function onKey(e) {
  if (!menu.shop || game.paused) return;
  if (e.key?.toLowerCase() === "m" && !e.ctrlKey && !e.metaKey && !e.altKey) { if (!e.repeat) menu.basculer(); }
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
  el.style.cssText = "position:fixed;right:16px;bottom:min(96px,3vh);min-width:290px;background:rgba(14,18,24,.9);color:#fff;font:14px/1.45 system-ui,sans-serif;padding:10px 14px;border-radius:8px;z-index:50;display:none";
  document.body.appendChild(el);
  offs = [
    g.on("economy:shop-enter", ({ shopId }) => { const s = eco().getShop(shopId); if (s) menu.entrer(s); dessiner(); }),
    g.on("economy:shop-exit", () => { menu.sortir(); dessiner(); }),
  ];
  window.addEventListener("keydown", onKey, true);
  const lire = (f) => fetch(new URL(f, import.meta.url)).then((r) => r.json());
  Promise.all([lire("./points-vercors.json"), lire("./commerces-vercors.json")]).then(([jeu, osm]) => { commerces = [...pointsDeJeu(jeu), ...osm.points]; })
    .catch((e) => console.warn("[boutiques] commerces du Vercors non chargés", e));
}

/** Sur la carte par défaut (Vercors) la ville n'existe pas : proximity.js ne voit aucune boutique, on la détecte ici. */
export function update() {
  if (!el || !commerces || game.city?.getPOIs?.("ammunation")?.length || !game.player?.position) return; // Baie-Nova : proximity.js s'en charge
  const p = game.player.position, c = plusProche(commerces, p.x, p.z);
  if ((c?.id ?? null) === (proche?.id ?? null)) return;
  proche = c;
  if (c) menu.entrer(boutiqueDuCommerce(c, (id) => eco().getShop(id))); else menu.sortir();
  dessiner();
}

export function dispose() {
  if (typeof window !== "undefined") window.removeEventListener("keydown", onKey, true);
  for (const off of offs) if (typeof off === "function") off();
  offs = []; el?.remove(); el = null;
}

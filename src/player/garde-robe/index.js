// Module « garde-robe » (Do).
// Teinte les vêtements, chaussures et cheveux du protagoniste affiché ; un choix par personnage ; sauvegardé par le noyau.
// Touche O : ouvre l'écran des tenues (flèches choisir, Entrée porter, O fermer). Deux tenues de plus s'achètent à la
// boutique de vêtements (menu de Milo, touche B). API : game.gardeRobe.porter(id), .courante(), .tenues.
import { TENUES, trouver, partieDe, assainir, trouverModele, disponible, tenueAchetee, BOUTIQUE } from "./tenues.js";
import { createEcran } from "./ecran.js";

let game = null, choix = {}, offs = [], applique = "", ecran = createEcran(), el = null;

const perso = () => (game && game.state && game.state.get && game.state.get("activeCharacter")) || "michael";
export const courante = () => choix[perso()] || "origine";

/** Objet de scène du protagoniste (gardé en mémoire tant qu'il est dans la scène). */
let trouve = null;
function modele() {
  const scene = game && game.render && game.render.scene;
  const pos = game && game.player && game.player.target && game.player.target.position;
  if (!scene || !pos) return null;
  if (trouve && trouve.parent === scene) return trouve;
  trouve = trouverModele(scene.children, pos);
  return trouve;
}

/** Applique la tenue courante. Renvoie le nombre de maillages teintés (0 : modèle pas encore là). */
export function appliquer() {
  const obj = modele();
  if (!obj) return 0;
  const t = trouver(courante());
  let n = 0;
  obj.traverse((m) => {
    if (!m.isMesh) return;
    const partie = partieDe(m.name);
    if (!partie) return;
    const d = m.userData;
    if (!d.gardeRobe) {
      // Matériau copié : d'autres personnages peuvent partager l'original.
      m.material = m.material.clone();
      d.gardeRobe = m.material.color.getHex();
    }
    m.material.color.setHex(d.gardeRobe).multiply(m.material.color.clone().setHex(t.teintes[partie]));
    n++;
  });
  if (n) applique = perso() + ":" + t.id;
  return n;
}

/** L'article est-il possédé par le personnage actif ? (sans module d'économie : non) */
const eco = () => game && (game.economy || (game.get && game.get("economy")));
const possede = (itemId) => { const e = eco(); return !!(e && e.owns && e.owns(BOUTIQUE, itemId, perso())); };

/** Un achat à la boutique de vêtements : la tenue débloquée est mise aussitôt par l'acheteur. */
function onAchat(d) {
  const t = d && d.shopId === BOUTIQUE ? tenueAchetee(d.itemId) : null;
  if (!t) return;
  choix[d.characterId || perso()] = t.id;
  applique = "";
  appliquer();
}

const prix = (itemId) => { const s = eco() && eco().getShop && eco().getShop(BOUTIQUE); const i = s && s.items && s.items.get ? s.items.get(itemId) : null; return i ? i.price : undefined; };

function dessiner() {
  if (!el) return;
  el.textContent = "";
  el.style.display = ecran.ouvert ? "block" : "none";
  if (!ecran.ouvert) return;
  const ligne = (texte, style) => { const d = document.createElement("div"); d.textContent = texte; d.style.cssText = style; el.appendChild(d); };
  ligne("Garde-robe", "font-weight:700;font-size:17px;margin-bottom:6px");
  for (const l of ecran.lignes(courante(), possede, prix)) {
    ligne(`${l.choisi ? "▶ " : "   "}${l.texte}`, `white-space:pre;padding:2px 4px;${l.verrouillee ? "opacity:.6;" : ""}${l.choisi ? "background:#2f6f3f;border-radius:4px" : ""}`);
  }
  if (ecran.message) ligne(ecran.message, "margin-top:6px;color:#ffd98a");
  ligne("↑ ↓ choisir · Entrée porter · O fermer", "margin-top:6px;opacity:.7;font-size:12px");
}

export function fermer() { ecran.fermer(); dessiner(); }

/** Les touches utilisées par l'écran sont retenues : elles ne doivent pas faire marcher le personnage. */
function onKey(e) {
  if (game.paused) return;
  if (e.code === "KeyO") { if (!e.repeat) { if (ecran.ouvert) ecran.fermer(); else ecran.ouvrir(courante()); } }
  else if (!ecran.ouvert) return;
  else if (e.code === "ArrowUp") ecran.deplacer(-1);
  else if (e.code === "ArrowDown") ecran.deplacer(1);
  else if (e.code === "Enter" || e.code === "NumpadEnter") { if (!e.repeat) ecran.valider(porter); }
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
  dessiner();
}

export function porter(id) {
  if (!disponible(trouver(id), possede)) return false;
  choix[perso()] = id;
  appliquer();
  if (game && game.emit) game.emit("garde-robe:changed", { characterId: perso(), tenue: id });
  return true;
}

export function init(g) {
  dispose();
  game = g;
  g.gardeRobe = { porter, courante, tenues: TENUES };
  offs = [g.on("player:model", () => appliquer()), g.on("economy:purchase", onAchat)];
  if (typeof document !== "undefined") {
    el = document.createElement("div");
    el.id = "gwb-garde-robe";
    el.style.cssText = "position:fixed;right:16px;top:90px;min-width:270px;background:rgba(14,18,24,.9);color:#fff;font:14px/1.45 system-ui,sans-serif;padding:10px 14px;border-radius:8px;z-index:50;display:none";
    document.body.appendChild(el);
    window.addEventListener("keydown", onKey, true);
    offs.push(() => window.removeEventListener("keydown", onKey, true));
    // Pause, menu, boutique ou changement de personnage : l'écran se referme.
    for (const ev of ["core:pause", "economy:shop-enter", "character:switching"]) offs.push(g.on(ev, fermer));
  }
  appliquer();
}

/** Changement de personnage ou modèle arrivé après coup : on réapplique, sans rien faire sinon. */
export function update() {
  if (game && applique !== perso() + ":" + courante()) appliquer();
}

export function serialize() { return { choix: { ...choix } }; }
export function deserialize(d) { choix = assainir(d); applique = ""; appliquer(); }

export function dispose() {
  for (const off of offs) if (typeof off === "function") off();
  offs = []; choix = {}; applique = ""; game = null; trouve = null;
  el?.remove(); el = null; ecran = createEcran();
}

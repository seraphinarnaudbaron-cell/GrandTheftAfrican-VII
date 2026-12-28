// Module « garde-robe » (Do).
// Teinte les vêtements, chaussures et cheveux du protagoniste affiché ; un choix par personnage ; sauvegardé par le noyau.
// Touche O : ouvre l'écran des tenues (flèches choisir, Entrée porter, O fermer). Deux tenues de plus s'achètent à la
// boutique de vêtements (menu de Milo, touche B). API : game.gardeRobe.porter(id), .courante(), .tenues.
import { TENUES, trouver, partieDe, assainir, trouverModele, disponible, tenueAchetee, BOUTIQUE } from "./tenues.js";
import { createEcran } from "./ecran.js";
import { trouverCoiffure, assainirCoupes, coiffer, decoiffer } from "./coiffures.js";
import { habiller, deshabiller, taillePour } from "./habits.js";
import { boutonsTenus, actionManette } from "./commandes.js";

let game = null, choix = {}, offs = [], applique = "", ecran = createEcran({ interdit: (t) => !!t.habit && !taillePour(modele()) }), el = null;
let coupes = {}, coupePosee = "", demande = "";

const perso = () => (game && game.state && game.state.get && game.state.get("activeCharacter")) || "michael";
export const courante = () => choix[perso()] || "origine";

/** Objet de scène du protagoniste (gardé en mémoire tant qu'il est dans la scène). */
let trouve = null;
function modele() {
  const scene = game && game.render && game.render.scene;
  const pos = game && game.player && game.player.target && game.player.target.position;
  if (!scene) return null;
  const direct = game.characters?.playerModel;              // exposé par Paco ; sinon on cherche dans la scène
  if (direct) return direct;
  if (!pos) return null;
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

let verrou = false, boutons = new Set();

let habitPose = "", habitDemande = "";

/** Pose l'habit de la tenue portée (modèle donneur chargé à la demande). Même logique que poserCoiffure. */
export async function poserHabit() {
  const obj = modele();
  if (!obj) return false;
  const t = trouver(courante()), h = t && t.habit && taillePour(obj) ? t.habit : null;
  const cle = perso() + ":" + (h ? t.id : "-") + ":" + obj.uuid;
  if (cle === habitPose || cle === habitDemande) return true;
  if (!h) { habitDemande = ""; deshabiller(obj); habitPose = cle; return true; }
  const A = game.zinedine && game.zinedine.assets;
  if (!A) return false;
  habitDemande = cle;
  try {
    await A.ensure("personnage", h.donneur);
    if (habitDemande !== cle || modele() !== obj) return false;
    const mesh = habiller(obj, A.build("personnage", h.donneur, { foule: false }), h);
    habitPose = cle;
    if (!mesh) { console.warn("[garde-robe] habit impossible :", t.id); return false; }
    applique = "";                             // la teinte s'applique aussi à la greffe
    appliquer();
    return true;
  } catch (e) {
    console.warn("[garde-robe] habit non chargé :", t.id, e); habitPose = cle; return false;
  } finally { if (habitDemande === cle) habitDemande = ""; }
}

export const coiffure = () => coupes[perso()] || "origine";

/** Pose la coiffure choisie (charge le modèle donneur à la demande). Sans effet si elle est déjà posée. */
export async function poserCoiffure() {
  const obj = modele();
  if (!obj) return false;
  const c = trouverCoiffure(coiffure()), cle = perso() + ":" + c.id + ":" + obj.uuid;
  if (cle === coupePosee || cle === demande) return true;
  if (!c.donneur) { decoiffer(obj); coupePosee = cle; return true; }
  const A = game.zinedine && game.zinedine.assets;
  if (!A) return false;                        // bibliothèque pas encore prête : on réessaiera
  demande = cle;
  try {
    await A.ensure("personnage", c.donneur);
    // Entre-temps : autre choix, autre modèle ou module retiré.
    if (demande !== cle || modele() !== obj) return false;
    const mesh = coiffer(obj, A.build("personnage", c.donneur, { foule: false }), c);
    if (!mesh) { console.warn("[garde-robe] coiffure impossible :", c.id); coupePosee = cle; return false; }
    coupePosee = cle;
    applique = "";                             // la teinte des cheveux s'applique aussi à la greffe
    appliquer();
    return true;
  } catch (e) {
    console.warn("[garde-robe] coiffure non chargée :", c.id, e); coupePosee = cle; return false;
  } finally { if (demande === cle) demande = ""; }
}

export function coiffurePortee(id) {
  if (!trouverCoiffure(id)) return false;
  coupes[perso()] = id;
  demande = "";
  poserCoiffure();
  return true;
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
  // La liste dépasse les petites fenêtres : elle défile et suit la ligne choisie.
  el.style.maxHeight = "calc(100vh - 110px)"; el.style.overflowY = "auto";
  let cible = null;
  const ligne = (texte, style) => { const d = document.createElement("div"); d.textContent = texte; d.style.cssText = style; el.appendChild(d); return d; };
  ligne("Garde-robe", "font-weight:700;font-size:17px;margin-bottom:6px");
  for (const [i, l] of ecran.lignes(courante(), possede, prix, coiffure()).entries()) {
    if (l.titre) ligne(l.titre, "margin-top:6px;opacity:.7;font-size:12px;text-transform:uppercase");
    const d = ligne(`${l.choisi ? "▶ " : "   "}${l.texte}`, `white-space:pre;padding:2px 4px;cursor:pointer;${l.verrouillee ? "opacity:.6;" : ""}${l.choisi ? "background:#2f6f3f;border-radius:4px" : ""}`);
    d.dataset.i = i;
    if (l.choisi) cible = d;
  }
  if (ecran.message) ligne(ecran.message, "margin-top:6px;color:#ffd98a");
  ligne("↑ ↓ ou molette · Entrée ou clic : porter · O fermer\nManette : croix, A porter, B fermer", "margin-top:6px;opacity:.7;font-size:12px;white-space:pre-line");
  if (cible) el.scrollTop = Math.max(0, cible.offsetTop - el.clientHeight / 2);
}

/** Ouvre l'écran (à pied seulement) et retient les commandes du personnage tant qu'il est ouvert. */
export function ouvrir() {
  if (!game || game.paused || game.player?.inVehicle) return false;
  ecran.ouvrir(courante());
  if (game.player?.setInputLocked) { game.player.setInputLocked(true); verrou = true; }
  dessiner();
  return true;
}

export function fermer() {
  ecran.fermer();
  if (verrou) { verrou = false; game?.player?.setInputLocked?.(false); }   // seulement si c'est nous qui l'avons posé
  dessiner();
}

/** Les touches utilisées par l'écran sont retenues : elles ne doivent pas faire marcher le personnage. */
function onKey(e) {
  if (game.paused) return;
  if (e.code === "KeyO") { if (!e.repeat) { if (ecran.ouvert) fermer(); else if (!ouvrir()) return; } }
  else if (!ecran.ouvert) return;
  else if (e.code === "ArrowUp") ecran.deplacer(-1);
  else if (e.code === "ArrowDown") ecran.deplacer(1);
  else if (e.code === "Enter" || e.code === "NumpadEnter") { if (!e.repeat) ecran.valider(porter, coiffurePortee); }
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
  dessiner();
}

const valider = () => ecran.valider(porter, coiffurePortee);
const bloquer = (e) => { e.preventDefault?.(); e.stopImmediatePropagation(); };

/** Souris capturée : la molette choisit, clic gauche porte, clic droit ferme. Souris libre : clic sur une ligne. */
function onSouris(e) {
  if (!ecran.ouvert || game.paused) return;
  const dedans = !!el && el.contains(e.target);
  if (e.type === "wheel") { if (e.deltaY) ecran.deplacer(e.deltaY > 0 ? 1 : -1); else return; }
  else if (document.pointerLockElement) {
    if (e.type === "mousedown" && e.button === 0) valider();
    else if (e.type === "mousedown" && e.button === 2) fermer();
  } else if (!dedans) return;
  else if (e.type === "mousedown" && e.button === 0) {
    const i = e.target.closest?.("[data-i]")?.dataset.i;
    if (i !== undefined) { ecran.aller(Number(i)); valider(); }
  }
  // Sur le panneau, la molette reste retenue et le clic ne doit ni tirer ni capturer la souris.
  bloquer(e);
  if (e.type !== "click") dessiner();
}

function manette() {
  let tenus;
  try { tenus = boutonsTenus(globalThis.navigator?.getGamepads?.()); } catch { return; }
  const action = actionManette(boutons, tenus, ecran.ouvert);
  boutons = tenus;
  if (!action || game.paused) return;
  if (action === "ouvrir") ouvrir();
  else if (action === "fermer") fermer();
  else {
    if (action === "valider") valider(); else ecran.deplacer(action === "monter" ? -1 : 1);
    dessiner();
  }
}

export function porter(id) {
  if (trouver(id)?.habit && !taillePour(modele())) return false;
  if (!disponible(trouver(id), possede)) return false;
  choix[perso()] = id;
  appliquer();
  if (game && game.emit) game.emit("garde-robe:changed", { characterId: perso(), tenue: id });
  return true;
}

export function init(g) {
  dispose();
  game = g;
  g.gardeRobe = { porter, courante, tenues: TENUES, coiffer: coiffurePortee, coiffure };
  offs = [g.on("player:model", () => appliquer()), g.on("economy:purchase", onAchat)];
  if (typeof document !== "undefined") {
    el = document.createElement("div");
    el.id = "gwb-garde-robe";
    el.style.cssText = "position:fixed;right:16px;top:90px;min-width:270px;background:rgba(14,18,24,.9);color:#fff;font:14px/1.45 system-ui,sans-serif;padding:10px 14px;border-radius:8px;z-index:50;display:none";
    document.body.appendChild(el);
    window.addEventListener("keydown", onKey, true);
    offs.push(() => window.removeEventListener("keydown", onKey, true));
    for (const type of ["mousedown", "click", "wheel", "contextmenu"]) {
      window.addEventListener(type, onSouris, { capture: true, passive: false });
      offs.push(() => window.removeEventListener(type, onSouris, { capture: true }));
    }
    // Pause, menu, boutique ou changement de personnage : l'écran se referme.
    for (const ev of ["core:pause", "economy:shop-enter", "character:switching"]) offs.push(g.on(ev, fermer));
  }
  appliquer();
}

/** Changement de personnage ou modèle arrivé après coup : on réapplique, sans rien faire sinon. */
export function update() {
  if (!game) return;
  if (ecran.ouvert && game.player?.inVehicle) fermer();
  manette();
  poserHabit();
  if (applique !== perso() + ":" + courante()) appliquer();
  if (coiffure() !== "origine" || coupePosee) poserCoiffure();
}

export function serialize() { return { choix: { ...choix }, coupes: { ...coupes } }; }
export function deserialize(d) { choix = assainir(d); coupes = assainirCoupes(d); applique = ""; coupePosee = ""; demande = ""; habitPose = ""; habitDemande = ""; appliquer(); }

export function dispose() {
  if (verrou) game?.player?.setInputLocked?.(false);
  verrou = false; boutons = new Set();
  for (const off of offs) if (typeof off === "function") off();
  offs = []; choix = {}; coupes = {}; coupePosee = ""; demande = ""; habitPose = ""; habitDemande = ""; applique = ""; game = null; trouve = null;
  el?.remove(); el = null; ecran = createEcran();
}

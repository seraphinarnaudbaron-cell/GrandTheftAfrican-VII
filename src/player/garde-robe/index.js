// Module « garde-robe » (Do).
// Teinte les vêtements, chaussures et cheveux du protagoniste affiché ; un choix par personnage ; sauvegardé par le noyau.
// Touche O : tenue suivante (provisoire, avant les boutiques). API : game.gardeRobe.porter(id), .courante(), .tenues.
import { TENUES, trouver, partieDe, suivante, assainir, trouverModele } from "./tenues.js";

let game = null, choix = {}, offs = [], applique = "";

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

export function porter(id) {
  if (!trouver(id)) return false;
  choix[perso()] = id;
  appliquer();
  if (game && game.emit) game.emit("garde-robe:changed", { characterId: perso(), tenue: id });
  return true;
}

export function init(g) {
  dispose();
  game = g;
  g.gardeRobe = { porter, courante, tenues: TENUES };
  offs = [g.on("player:model", () => appliquer())];
  if (typeof window !== "undefined") {
    const touche = (e) => { if (e.code === "KeyO" && !e.repeat && !game.paused) porter(suivante(courante())); };
    window.addEventListener("keydown", touche);
    offs.push(() => window.removeEventListener("keydown", touche));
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
}

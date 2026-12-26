// Logique pure de l'écran de garde-robe (aucun DOM) : sélection, lignes affichées, validation.
import { TENUES, disponible } from "./tenues.js";
import { COIFFURES } from "./coiffures.js";

// Une seule liste : les tenues, puis les coiffures.
const TOTAL = TENUES.length + COIFFURES.length;

export function createEcran({ interdit = () => false } = {}) {
  let ouvert = false, index = 0, message = "";
  return {
    get ouvert() { return ouvert; }, get index() { return index; }, get message() { return message; },
    /** Ouvre sur la tenue portée. */
    ouvrir(courante) { ouvert = true; message = ""; index = Math.max(0, TENUES.findIndex((t) => t.id === courante)); },
    fermer() { ouvert = false; message = ""; },
    deplacer(pas) { if (!ouvert) return; index = (index + pas + TOTAL) % TOTAL; message = ""; },
    /** Va à la ligne `i` de `lignes()` (clic à la souris). */
    aller(i) { if (!ouvert || !(i >= 0 && i < TOTAL)) return; index = i; message = ""; },
    /** `porter(id)` renvoie false si la tenue est verrouillée ; `coiffer(id)` sert aux lignes de coiffure. */
    valider(porter, coiffer) {
      if (!ouvert) return false;
      if (index >= TENUES.length) {
        const c = COIFFURES[index - TENUES.length], ok = coiffer(c.id);
        message = ok ? `Coiffure : ${c.nom}` : "Coiffure indisponible";
        return ok;
      }
      const t = TENUES[index], ok = porter(t.id);
      message = ok ? `Portée : ${t.nom}` : interdit(t) ? "Pas à la taille de ce personnage" : "À acheter à la boutique de vêtements";
      return ok;
    },
    /** `possede(article)` et `prix(article)` viennent de l'économie ; `prix` peut renvoyer undefined. */
    lignes(courante, possede, prix, coupe = "origine") {
      const tenues = TENUES.map((t, i) => {
        const hors = interdit(t), libre = !hors && disponible(t, possede), p = !libre && !hors && prix(t.achat);
        const etat = t.id === courante ? "portée" : libre ? "" : hors ? "autre taille" : p ? `${p} $ en boutique` : "en boutique";
        return { id: t.id, titre: i === 0 ? "Tenue" : "", texte: etat ? `${t.nom}  ·  ${etat}` : t.nom, choisi: i === index, verrouillee: !libre };
      });
      const coiffures = COIFFURES.map((c, i) => ({
        id: c.id, titre: i === 0 ? "Coiffure" : "", texte: c.id === coupe ? `${c.nom}  ·  portée` : c.nom,
        choisi: TENUES.length + i === index, verrouillee: false,
      }));
      return [...tenues, ...coiffures];
    },
  };
}

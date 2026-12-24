// Logique pure de l'écran de garde-robe (aucun DOM) : sélection, lignes affichées, validation.
import { TENUES, disponible } from "./tenues.js";

export function createEcran() {
  let ouvert = false, index = 0, message = "";
  return {
    get ouvert() { return ouvert; }, get index() { return index; }, get message() { return message; },
    /** Ouvre sur la tenue portée. */
    ouvrir(courante) { ouvert = true; message = ""; index = Math.max(0, TENUES.findIndex((t) => t.id === courante)); },
    fermer() { ouvert = false; message = ""; },
    deplacer(pas) { if (!ouvert) return; index = (index + pas + TENUES.length) % TENUES.length; message = ""; },
    /** `porter(id)` renvoie false si la tenue est verrouillée. */
    valider(porter) {
      if (!ouvert) return false;
      const t = TENUES[index], ok = porter(t.id);
      message = ok ? `Portée : ${t.nom}` : "À acheter à la boutique de vêtements";
      return ok;
    },
    /** `possede(article)` et `prix(article)` viennent de l'économie ; `prix` peut renvoyer undefined. */
    lignes(courante, possede, prix) {
      return TENUES.map((t, i) => {
        const libre = disponible(t, possede), p = !libre && prix(t.achat);
        const etat = t.id === courante ? "portée" : libre ? "" : p ? `${p} $ en boutique` : "en boutique";
        return { id: t.id, texte: etat ? `${t.nom}  ·  ${etat}` : t.nom, choisi: i === index, verrouillee: !libre };
      });
    },
  };
}

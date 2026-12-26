// Souris et manette de l'écran de garde-robe. Logique sans DOM, testable sous Node.
// Croix haut (12) est le seul bouton que le jeu n'emploie pas (src/player/input.js) : il ouvre et ferme l'écran.
const BOUTONS = { a: 0, b: 1, haut: 12, bas: 13 };

/** Boutons enfoncés, toutes manettes confondues. */
export function boutonsTenus(manettes) {
  const tenus = new Set();
  for (const m of manettes || []) for (const [nom, i] of Object.entries(BOUTONS)) if (m?.buttons?.[i]?.pressed) tenus.add(nom);
  return tenus;
}

/**
 * Action à faire d'une image à l'autre : "ouvrir" | "fermer" | "monter" | "descendre" | "valider" | null.
 * A et B agissent au relâchement : sinon le personnage sauterait ou s'accroupirait en retrouvant ses commandes.
 */
export function actionManette(avant, maintenant, ouvert) {
  const appuye = (n) => maintenant.has(n) && !avant.has(n), lache = (n) => avant.has(n) && !maintenant.has(n);
  if (!ouvert) return appuye("haut") ? "ouvrir" : null;
  if (appuye("haut")) return "monter";
  if (appuye("bas")) return "descendre";
  if (lache("a")) return "valider";
  if (lache("b")) return "fermer";
  return null;
}

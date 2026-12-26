// Ha — pose les couleurs de devantures.json sur une devanture de `shopfrontFor` (vercors-shops.js, Walter). Pur, ne modifie pas l'entrée.
const FRAME = "0.12,0.1,0.09", PLINTH = "0.3,0.27,0.24"; // couleurs de Walter (le test échoue si elles changent)
const lineaire = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

export function appliquer(front, couleurs) {
  if (!front || !couleurs) return front;
  const store = lineaire(couleurs.store), menuiserie = lineaire(couleurs.menuiserie), soubassement = lineaire(couleurs.soubassement);
  const solids = front.solids.map((s) => { const k = s.color.join(); return { ...s, color: k === FRAME ? menuiserie : k === PLINTH ? soubassement : store }; });
  return { ...front, solids };
}

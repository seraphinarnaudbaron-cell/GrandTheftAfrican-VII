// Logique pure du menu d'achat (Milo, #426) : aucune DOM, testée sous Node. Les règles d'achat restent dans src/economy/ (Quentin).
export const RAISONS = {
  "insufficient-funds": "Pas assez d'argent", "no-vehicle": "Viens au garage avec un véhicule", "already-owned": "Déjà acheté", police: "La police te recherche",
  "armor-already-better": "Ton gilet est déjà meilleur", "unknown-item": "Article inconnu", "bad-quantity": "Quantité invalide",
};
export const VISIBLES = 8; // articles affichés à la fois

export function createMenu() {
  let shop = null, ouvert = false, index = 0, message = "";
  return {
    get shop() { return shop; }, get ouvert() { return ouvert; }, get index() { return index; }, get message() { return message; },
    entrer(s) { shop = { ...s, items: s.items instanceof Map ? [...s.items.values()] : s.items }; ouvert = false; index = 0; message = ""; },
    sortir() { shop = null; ouvert = false; index = 0; message = ""; },
    basculer() { if (shop && shop.items.length) { ouvert = !ouvert; message = ""; } return ouvert; },
    deplacer(pas) { if (!ouvert || !shop.items.length) return; const n = shop.items.length; index = (index + pas + n) % n; message = ""; },
    /** `buy(shopId, itemId)` est l'API publique de l'économie ; le résultat devient un message. */
    acheter(buy) {
      if (!ouvert) return null;
      const item = shop.items[index]; const r = buy(shop.id, item.id);
      message = r.ok ? `Acheté : ${item.name}` : (RAISONS[r.reason] || "Achat refusé");
      return r;
    },
    /** Fenêtre d'articles visibles autour de la sélection. */
    fenetre(n = VISIBLES) {
      if (!shop) return [];
      const debut = Math.max(0, Math.min(index - n + 1, shop.items.length - n));
      return shop.items.slice(debut, debut + n).map((item, i) => ({ item, choisi: debut + i === index }));
    },
  };
}

// Mission 3/5 du didacticiel (Mona) — CONTENU PROVISOIRE (Issue #184).
// L'achat est détecté par l'événement de Quentin : economy:purchase { shopId, itemId, kind, … } (src/economy) ; seul un achat
// d'ARME compte (kind: "weapon"), pas des munitions ni un gilet. Budget : argent de départ 0 $, arme la moins chère 500 $
// (src/economy/data/shops.js) : les récompenses des missions 1 et 2 (150 + 400 $) permettent de l'acheter.
export default {
  id: "equipement",
  title: "Équipement",
  requires: ["au-volant"],
  reward: { money: 150 },
  steps: [
    { id: "armurerie", text: "Rends-toi à l'armurerie", objective: { type: "goto", poi: { kind: "ammunation", index: 0 }, radius: 8 }, checkpoint: true },
    { id: "achat", text: "Achète une arme (il te faut assez d'argent)", objective: { type: "event", name: "economy:purchase", match: { shopId: "ammunation", kind: "weapon" } } },
  ],
};

// Réglages de l'économie (Quentin). Montants « à confirmer » avec le chef de projet.
export const CONFIG = {
  startingMoney: 0, // argent au démarrage d'une nouvelle partie
  marketSeed: 1,    // graine des cours de la bourse (déterministe ; « à confirmer »)
  incomeIntervalSeconds: 1200, // temps de jeu entre deux versements de revenus des propriétés (« à confirmer »)
  // Facture d'hôpital : proportionnelle à l'argent porté, plafonnée à 5 000 $ (gta.wiki « Hospitals », rapporté par D3).
  // Le POURCENTAGE n'a été trouvé dans aucune source : 10 % est un choix de jeu, à confirmer avec D3.
  hospitalBillCap: 5000,
  hospitalBillRatio: 0.1,
};

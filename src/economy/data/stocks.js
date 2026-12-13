// Valeurs boursières en données (Quentin). Entreprises fictives ; cours et volatilités de départ « à confirmer » avec D3.
// drift / vol : variation moyenne et écart-type par pas de marché (log-rendement).
export const STOCKS = [
  { id: "PETR", name: "Petrolia", price: 120, drift: 0.0004, vol: 0.012 },
  { id: "BANK", name: "Banque du Pacifique", price: 85, drift: 0.0003, vol: 0.008 },
  { id: "ARMS", name: "Armada Défense", price: 240, drift: 0.0005, vol: 0.015 },
  { id: "TECH", name: "Technova", price: 60, drift: 0.0006, vol: 0.022 },
  { id: "AUTO", name: "Autoline", price: 45, drift: 0.0002, vol: 0.01 },
];
export const MARKET_STEP_SECONDS = 30; // temps de jeu entre deux mises à jour des cours

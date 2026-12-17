// Unités de police par palier et arrestation : logique PURE (pas de véhicule ni de THREE ici).
// Valeurs de départ « à confirmer » (claude/MECANIQUES.md §6), à ajuster en jouant.

// Composition visée de la réponse, par nombre d'étoiles (index = étoiles).
//   cruisers : voitures de police ; foot : agents à pied ; helicopter : hélicoptère ;
//   heavy : unités lourdes (NOOSE, SUV) ; shootOnSight : la police tire pour tuer (2 étoiles et plus).
export const UNIT_TABLE = [
  { cruisers: 0, foot: 0, helicopter: 0, heavy: 0, shootOnSight: false },
  { cruisers: 2, foot: 2, helicopter: 0, heavy: 0, shootOnSight: false },
  { cruisers: 3, foot: 3, helicopter: 0, heavy: 0, shootOnSight: true },
  { cruisers: 4, foot: 3, helicopter: 1, heavy: 0, shootOnSight: true },
  { cruisers: 5, foot: 2, helicopter: 2, heavy: 2, shootOnSight: true },
  { cruisers: 6, foot: 2, helicopter: 3, heavy: 4, shootOnSight: true },
];

// Armes de la police par type d'unité et par palier (ids du catalogue d'Iris, src/combat/data/weapons.js).
export const POLICE_LOADOUT = {
  foot:       { 1: "pistol", 2: "combat_pistol", 3: "pump_shotgun", 4: "smg", 5: "assault_rifle" },
  heavy:      "assault_rifle",
  helicopter: "assault_rifle",      // 4★ et plus : rafales
  marksman: "advanced_rifle",     // 3★ : tir de précision annoncé (34 dégâts, 3 touches pour tuer). Pas le `sniper` d'Iris (100 = mort en un coup)
};

// Plafond global d'unités simultanées (performances navigateur) ; réduit par le budget de simulation.
export const MAX_UNITS = 12;

// Combien d'unités faut-il ajouter (ou retirer) ? `have` : { cruisers, foot, helicopter, heavy }.
// `budgetScale` (0..1, game.budget.scale) réduit les plafonds quand le jeu rame. Le plafond global `maxUnits` ne compte que les
// unités AU SOL (voitures, lourdes, agents à pied : ce sont elles qui coûtent de la physique) ; les hélicoptères, scriptés et
// sans physique, sont limités seulement par le budget. Les voitures passent en priorité, puis les lourdes, puis les agents.
// Renvoie des deltas.
export function planUnits(stars, have = {}, { budgetScale = 1, maxUnits = MAX_UNITS, table = UNIT_TABLE } = {}) {
  const want = { ...(table[Math.max(0, Math.min(stars | 0, table.length - 1))]) };
  const scale = Math.max(0, Math.min(1, budgetScale));
  let room = Math.max(0, Math.floor(maxUnits * scale));
  const target = {};
  for (const k of ["cruisers", "heavy", "foot"]) { target[k] = Math.min(want[k], room); room -= target[k]; }
  target.helicopter = Math.min(want.helicopter, Math.ceil(want.helicopter * scale));
  const delta = {};
  for (const k of ["cruisers", "heavy", "foot", "helicopter"]) delta[k] = target[k] - (have[k] || 0);
  return { target, delta, shootOnSight: !!want.shootOnSight };
}

// Arrestation (GTA V) : en véhicule le joueur se rend aussitôt ; à pied il peut résister (voir index.js : 3 étoiles) ;
// à partir de 3 étoiles la police cherche à tuer, l'arrestation à pied n'arrive plus et en véhicule elle devient très longue
// (interception).
export const ARREST = {
  range: 3,                         // m entre un agent et le joueur
  maxSpeed: 2,                      // m/s : au-delà, le joueur « se débat » et la jauge redescend
  holdFoot:    [0, 2, 2.5, Infinity, Infinity, Infinity],   // s de contact nécessaires à pied, selon les étoiles
  holdVehicle: [0, 0.6, 0.8, 8, 12, 16],                      // s de contact nécessaires en véhicule
  decay: 2,                         // la jauge redescend 2× plus vite qu'elle ne monte
  resistTime: 1.2,                  // s à bouger au contact d'un agent (à pied, moins de 3 étoiles) avant que ça compte comme résister
};

export function createArrestMeter(cfg = {}) {
  const c = { ...ARREST, ...cfg };
  let value = 0;
  return {
    // `contact` : un agent est à portée ; `speed` : vitesse du joueur (m/s) ; `inVehicle` : au volant ou passager.
    // Renvoie true quand l'arrestation aboutit.
    update(dt, { stars, contact, speed, inVehicle = false }) {
      if (stars <= 0) { value = 0; return false; }
      const table = inVehicle ? c.holdVehicle : c.holdFoot;
      const need = table[Math.min(stars, table.length - 1)];
      if (contact && speed <= c.maxSpeed && Number.isFinite(need)) value += dt; else value = Math.max(0, value - dt * c.decay);
      if (value >= need) { value = 0; return true; }
      return false;
    },
    reset() { value = 0; },
    get progress() { return value; },
  };
}

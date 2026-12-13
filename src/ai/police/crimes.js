// Données du système de recherche (réglages de départ « à confirmer », voir claude/MECANIQUES.md §6).
// Tout est en données : on ajuste ici, sans toucher à la logique de wanted.js.

// Table crimes → étoiles.
//   stars   : niveau MINIMAL que le crime impose (0..5)
//   heat    : « chaleur » ajoutée ; la chaleur cumulée peut monter le niveau au-dessus de `stars`
//   anySight: vrai = pas besoin d'un témoin ni d'un policier (zone interdite : détecté d'office)
export const CRIMES = {
  shot_fired:         { stars: 1, heat: 15 },   // coup de feu en ville
  pedestrian_hit:     { stars: 1, heat: 20 },   // piéton renversé
  pedestrian_killed:  { stars: 1, heat: 30 },
  reckless_driving:   { stars: 1, heat: 10 },   // choc violent en véhicule (vehicle:crash)
  vehicle_theft:      { stars: 1, heat: 20 },
  vehicle_explosion:  { stars: 2, heat: 40 },
  explosion:          { stars: 2, heat: 40 },   // explosion provoquée par le joueur (grenade, roquette, véhicule piégé)
  police_vehicle_theft: { stars: 2, heat: 40 },
  police_assault:     { stars: 2, heat: 50 },   // agent frappé ou visé
  police_vehicle_destroyed: { stars: 3, heat: 70 },
  police_killed:      { stars: 3, heat: 90 },
  // Ajouts (#154) : personnes protégées, commerces, aéronefs
  guard_assault:      { stars: 2, heat: 50 },   // vigile ou chien de garde attaqué
  emergency_assault:  { stars: 2, heat: 50 },   // pompier ou ambulancier attaqué
  shop_robbery:       { stars: 2, heat: 50 },   // braquage de commerce
  armored_truck_attack: { stars: 2, heat: 50 }, // fourgon blindé attaqué
  soldier_assault:    { stars: 3, heat: 80 },
  aircraft_downed:    { stars: 3, heat: 90 },   // aéronef abattu
  resist_arrest:      { stars: 3, heat: 80 },   // résister à l'arrestation à pied
  // Zones interdites échelonnées (déclarées avec police.addZone, voir zones.js)
  restricted_prison:   { stars: 2, heat: 60, anySight: true },
  restricted_airspace: { stars: 2, heat: 60, anySight: true },   // espace aérien de la base : passe à restricted_zone après 10 s
  airport_tarmac:      { stars: 3, heat: 90, anySight: true },
  restricted_zone:     { stars: 4, heat: 100, anySight: true },   // base militaire, port militaire, laboratoire gardé
};

// Qui est la victime ? Clé = `kind` d'un weapon:hit (ou rôle de la cible d'Iris) → crime commis par le joueur qui la touche.
// Les modules qui possèdent ces cibles (Hugo : vigiles, pompiers ; Dante : fourgons, aéronefs) n'ont qu'à les nommer ainsi.
export const VICTIM_CRIMES = {
  guard: "guard_assault", security_guard: "guard_assault", guard_dog: "guard_assault",
  firefighter: "emergency_assault", paramedic: "emergency_assault",
  soldier: "soldier_assault",
  armored_truck: "armored_truck_attack",
  aircraft: "aircraft_downed",
};

// Chaleur cumulée nécessaire pour atteindre chaque niveau (index = nombre d'étoiles).
export const HEAT_THRESHOLDS = [0, 1, 60, 130, 220, 340];

// Durée (s) à rester hors de vue avant de perdre la police, selon le niveau (index = étoiles).
export const SEARCH_TIME = [0, 30, 45, 60, 75, 90];   // GTA V : ≈ 30, 45, 60, 75, 90 s (D3, claude/reports/d3/2026-12-07-recherche-gta5-d3.md)

export const DEFAULTS = {
  maxStars: 5,
  sightGrace: 2,       // s hors de vue avant de passer de `chasing` à `searching`
  witnessDelay: 4,     // s entre le crime vu par un civil et l'alerte à la police
  lostHold: 3,         // s pendant lesquelles l'état `lost` reste affiché avant le retour au calme
  heatDecay: 0,        // chaleur perdue par seconde en `idle` (0 = pas de décroissance)
};

// Type de véhicule touché (weapon:hit { kind: "vehicle", id }) → crime. Dante : `game.vehicles.get(id).type`.
export const VEHICLE_TYPE_CRIMES = { armored_truck: "armored_truck_attack" };

// Zone interdite du terrain (game.terrain.restrictedZones[].kind) → crime à l'entrée. Repli selon `stars` : 4 → restricted_zone,
// 3 → airport_tarmac, 2 → restricted_prison.
export const ZONE_KIND_CRIMES = { military: "restricted_zone", port: "restricted_zone", lab: "restricted_zone", airport: "airport_tarmac", prison: "restricted_prison" };

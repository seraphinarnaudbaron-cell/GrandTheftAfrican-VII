// Balistique par arme (Lou). Clé = identifiant d'arme de `src/combat/data/weapons.js` (propriété d'Iris : on n'y écrit pas).
//
// speed : vitesse initiale en m/s. drag : coefficient de traînée quadratique k (1/m) : v(x) = v0·exp(-k·x) en tir tendu.
//
// VALEURS D'INSPIRATION : ordres de grandeur d'armes réelles (pistolet ~350 m/s, carabine ~900 m/s, chevrotine ~400 m/s).
// Elles ne viennent PAS de GTA V, ne sont pas sourcées arme par arme et n'ont pas été vérifiées en jeu : à ajuster en jouant
// (MECANIQUES §5 : pas de chiffre exact de GTA V). Les armes de mêlée, la roquette et la grenade n'y sont pas : elles ont
// leur propre simulation chez Iris (`src/combat/projectiles.js`).
export const BALLISTICS = {
  pistol:          { speed: 350, drag: 0.0025 },
  combat_pistol:   { speed: 360, drag: 0.0025 },
  ap_pistol:       { speed: 360, drag: 0.0025 },
  micro_smg:       { speed: 380, drag: 0.0022 },
  smg:             { speed: 400, drag: 0.0020 },
  assault_rifle:   { speed: 880, drag: 0.0007 },
  carbine_rifle:   { speed: 860, drag: 0.0007 },
  advanced_rifle:  { speed: 900, drag: 0.0006 },
  sniper:          { speed: 850, drag: 0.0004 },
  pump_shotgun:    { speed: 400, drag: 0.0060 },
  sawed_off:       { speed: 380, drag: 0.0070 },
  assault_shotgun: { speed: 400, drag: 0.0060 },
};

export const LIMITS = {
  maxBullets: 64,      // balles en vol en même temps ; au-delà, `fire` refuse (`projectiles:dropped`)
  reservedForPlayer: 16, // places que les tireurs autres que le joueur ne peuvent pas occuper (PNJ : 48 au plus)
  maxAge: 8,           // durée de vol maximale (s), filet de sécurité en plus de la portée
  killBelowY: -200,    // une balle qui tombe sous cette altitude est retirée (hors du monde)
};

// Catalogue d'armes piloté par les données (Iris). Les cadences (rpm) suivent GTA V d'après le rapport de recherche D3
// (`claude/reports/d3/2026-12-07-recherche-gta5-d3.md` : gta.wiki, non vérifié dans le jeu) ; chargeurs, dégâts, dispersion,
// portée et bruit sont des valeurs d'inspiration à ajuster en jouant (MECANIQUES §5). Pistolets : 240 = cadence en tapotant.
//
// kind     : "hitscan" (tir instantané), "melee" (corps à corps), "projectile" (roquette, grenade)
// damage   : dégâts par balle / coup ; les piétons ont 100 PV (Hugo) ; `pellets` balles par tir (fusil à pompe)
// rpm      : cadence (tirs/minute) ; mag : taille du chargeur ; maxAmmo : réserve maximale hors chargeur
// reload   : durée de rechargement (s) ; spread : dispersion en degrés (cône) ; range : portée en mètres
// noise    : rayon (m) dans lequel un tir est entendu (piétons, police) ; 0 = silencieux
// driveBy  : utilisable depuis un véhicule (pistolets et mitraillettes, comme dans GTA V) ; la dispersion double alors
// slot     : catégorie de la roue d'armes (ordre de GTA V : pistolets, mitraillettes, fusils d'assaut, précision,
//            mêlée, fusils à pompe, armes lourdes, lancer/explosifs)
export const SLOTS = ["pistol", "smg", "rifle", "sniper", "melee", "shotgun", "heavy", "thrown"];

export const WEAPONS = {
  fist:        { id: "fist",        name: "Poings",             slot: "melee",   kind: "melee",      damage: 12, rpm: 120, reach: 1.5, noise: 3 },   // sans arme en main (jamais dans un inventaire)
  knife:       { id: "knife",       name: "Couteau",            slot: "melee",   kind: "melee",      damage: 40, rpm: 90,  reach: 1.8, noise: 5 },
  bat:         { id: "bat",         name: "Batte",              slot: "melee",   kind: "melee",      damage: 30, rpm: 70,  reach: 2.0, noise: 8 },
  pistol:      { id: "pistol",      name: "Pistolet",           slot: "pistol",  kind: "hitscan",    damage: 26, rpm: 240, mag: 12,  maxAmmo: 120, reload: 1.6, spread: 1.2, range: 60,  noise: 55, driveBy: true, auto: false },
  combat_pistol:{ id: "combat_pistol", name: "Pistolet de combat", slot: "pistol", kind: "hitscan",  damage: 27, rpm: 240, mag: 12,  maxAmmo: 120, reload: 1.5, spread: 1.0, range: 60,  noise: 55, driveBy: true, auto: false },
  micro_smg:   { id: "micro_smg",   name: "Micro-mitraillette", slot: "smg",     kind: "hitscan",    damage: 21, rpm: 600, mag: 16,  maxAmmo: 300, reload: 1.8, spread: 2.6, range: 45,  noise: 60, driveBy: true, auto: true },
  smg:         { id: "smg",         name: "Mitraillette",       slot: "smg",     kind: "hitscan",    damage: 22, rpm: 600, mag: 30,  maxAmmo: 300, reload: 2.0, spread: 2.0, range: 55,  noise: 65, driveBy: true, auto: true },
  assault_rifle:{ id: "assault_rifle", name: "Fusil d'assaut",   slot: "rifle",   kind: "hitscan",    damage: 32, rpm: 380, mag: 30,  maxAmmo: 300, reload: 2.3, spread: 1.6, range: 120, noise: 80, auto: true },
  ap_pistol:   { id: "ap_pistol",   name: "Pistolet automatique", slot: "pistol", kind: "hitscan",  damage: 25, rpm: 600, mag: 18,  maxAmmo: 180, reload: 1.6, spread: 1.8, range: 55,  noise: 55, auto: true, driveBy: true },
  sawed_off:   { id: "sawed_off",   name: "Fusil à canon scié", slot: "shotgun", kind: "hitscan",    damage: 16, rpm: 60,  mag: 2,   maxAmmo: 32,  reload: 2.2, spread: 8,   range: 18,  noise: 85, auto: false, pellets: 8 },
  assault_shotgun:{ id: "assault_shotgun", name: "Fusil à pompe d'assaut", slot: "shotgun", kind: "hitscan", damage: 11, rpm: 200, mag: 8, maxAmmo: 48, reload: 2.8, spread: 5.5, range: 28, noise: 85, auto: true, pellets: 8 },
  carbine_rifle:{ id: "carbine_rifle", name: "Carabine",         slot: "rifle",   kind: "hitscan",    damage: 27, rpm: 444, mag: 30,  maxAmmo: 300, reload: 2.1, spread: 1.4, range: 110, noise: 80, auto: true },
  advanced_rifle:{ id: "advanced_rifle", name: "Fusil avancé",   slot: "rifle",   kind: "hitscan",    damage: 34, rpm: 500, mag: 30,  maxAmmo: 300, reload: 2.3, spread: 1.3, range: 120, noise: 80, auto: true },
  sniper:      { id: "sniper",      name: "Fusil de précision", slot: "sniper",  kind: "hitscan",    damage: 100, rpm: 50, mag: 10,  maxAmmo: 60,  reload: 2.8, spread: 0.15, range: 400, noise: 100, auto: false },
  pump_shotgun:{ id: "pump_shotgun",name: "Fusil à pompe",      slot: "shotgun", kind: "hitscan",    damage: 14, rpm: 75,  mag: 8,   maxAmmo: 40,  reload: 2.6, spread: 5.5, range: 30,  noise: 85, auto: false, pellets: 8 },
  rpg:         { id: "rpg",         name: "Lance-roquettes",    slot: "heavy",   kind: "projectile", damage: 220, rpm: 20, mag: 1,   maxAmmo: 20,  reload: 3.2, range: 250, noise: 110, speed: 45, gravity: 0, explosionRadius: 9, fuse: 6 },
  grenade:     { id: "grenade",     name: "Grenade",            slot: "thrown",  kind: "projectile", damage: 150, rpm: 40, mag: 1,   maxAmmo: 10,  reload: 0,   range: 40,  noise: 30,  speed: 16, gravity: 9.81, explosionRadius: 7, fuse: 3, throwUp: 0.25 },
};

/** Multiplicateur de dégâts à la tête, par type de cible. */
export const HEADSHOT = { ped: 4, player: 2.5, vehicle: 1 };

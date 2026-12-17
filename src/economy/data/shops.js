// Catalogue des boutiques en données (Quentin). Ajouter une boutique = ajouter un objet ici.
// Prix : armes de l'armurerie tirés de la recherche D3 (wikis et guides, non vérifiés dans le jeu) ; tout le reste
// (munitions, vêtements, coiffeur, modifications, immobilier) est une valeur de départ non recherchée.
// Armes de GTA V sans équivalent dans `src/combat/data/weapons.js` (donc absentes ici) : fusil à canon scié 300,
// carabine 2 100, fusil avancé 3 500, MG 3 000, Combat MG 3 700.
// Gilets : prix GTA V solo sourcés (gta.wiki). Prix des munitions de GTA V : introuvables (les sources trouvées parlent de GTA VI et San Andreas).
//
// Boutique : { id, name, items: [{ id, name, price, kind, data? }] }
//   kind : "weapon" | "ammo" | "clothes" | "vehicle" | "vehicle-mod" | "property" | "service" | "misc"
//   data : libre, transmis tel quel au consommateur (Iris pour les armes, Dante pour les véhicules…)
//   Les items sans `repeatable: true` ne s'achètent qu'une fois par personnage.
export const SHOPS = [
  {
    id: "ammunation",
    name: "Armurerie du Port",
    items: [
      // Prix de la recherche D3 (claude/reports/d3/2026-12-07-recherche-gta5-d3.md : game8, non vérifiés dans le jeu).
      // Le pistolet de base n'a pas de prix trouvé (n/d) : 500 reste une valeur de départ à confirmer.
      { id: "pistol", name: "Pistolet", price: 500, kind: "weapon", data: { weaponId: "pistol" } },
      { id: "combat-pistol", name: "Pistolet de combat", price: 600, kind: "weapon", data: { weaponId: "combat_pistol" } },
      { id: "micro-smg", name: "Micro-mitraillette", price: 850, kind: "weapon", data: { weaponId: "micro_smg" } },
      { id: "pump-shotgun", name: "Fusil à pompe", price: 550, kind: "weapon", data: { weaponId: "pump_shotgun" } },
      { id: "assault-rifle", name: "Fusil d'assaut", price: 1400, kind: "weapon", data: { weaponId: "assault_rifle" } },
      { id: "pistol-ammo", name: "Munitions de pistolet", price: 50, kind: "ammo", repeatable: true, data: { weaponId: "pistol", amount: 24 } },
      // Gilets : cinq niveaux de GTA V solo, 500 à 2 500 $ (gta.wiki « Body Armor », page dont l'exactitude est signalée comme contestée).
      // data.armor = niveau de protection en % ; l'effet (player.setArmor) est à la charge de Cleo : voir claude/quentin.md.
      { id: "armor-super-light", name: "Gilet super léger", price: 500, kind: "armor", repeatable: true, data: { armor: 20 } },
      { id: "armor-light", name: "Gilet léger", price: 1000, kind: "armor", repeatable: true, data: { armor: 40 } },
      { id: "armor-standard", name: "Gilet standard", price: 1500, kind: "armor", repeatable: true, data: { armor: 60 } },
      { id: "armor-heavy", name: "Gilet lourd", price: 2000, kind: "armor", repeatable: true, data: { armor: 80 } },
      { id: "armor-super-heavy", name: "Gilet super lourd", price: 2500, kind: "armor", repeatable: true, data: { armor: 100 } },
    ],
  },
  {
    id: "clothes-store",
    name: "Magasin de vêtements",
    items: [
      { id: "jacket-basic", name: "Veste", price: 150, kind: "clothes" },
      { id: "sneakers-basic", name: "Baskets", price: 80, kind: "clothes" },
    ],
  },
  {
    id: "barber",
    name: "Coiffeur",
    items: [{ id: "haircut", name: "Coupe de cheveux", price: 40, kind: "service", repeatable: true }],
  },
  {
    id: "garage-mods",
    name: "Atelier de modification",
    items: [
      { id: "respray", name: "Peinture", price: 200, kind: "vehicle-mod", repeatable: true, data: { mod: "paint" } },
      { id: "engine-1", name: "Moteur niveau 1", price: 3000, kind: "vehicle-mod", data: { mod: "engine", level: 1 } },
    ],
  },
  {
    id: "real-estate",
    name: "Agence immobilière",
    // data.income : dollars versés à chaque intervalle (config.incomeIntervalSeconds). Valeurs « à confirmer ».
    items: [
      { id: "laundromat", name: "Laverie", price: 20000, kind: "property", data: { income: 150 } },
      { id: "car-wash", name: "Station de lavage", price: 45000, kind: "property", data: { income: 400 } },
    ],
  },
];

export const CHARACTERS = ["michael", "franklin", "trevor"];

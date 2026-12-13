// Profils de piéton par quartier (tâche #164). DONNÉES pures : des poids de tirage, aucun Three.js.
// Les quartiers sont ceux d'Urus (`DISTRICTS`, src/style/) : downtown, residential, industrial, seaside.
// Les profils sont des CHOIX DE D5 (aucune mesure ni source chiffrée) : on cherche des foules qui se distinguent à
// 30-50 m par la forme (carrures, coiffures, hauts, bas, couvre-chefs) et par la dominante de couleur, pas par le détail.
// Un poids absent vaut 0 ; une clé qui n'existe pas dans le vocabulaire de spec.js est ignorée.
//
// `shirt` : poids par INDEX dans `palette.shirt` (palette d'Urus par défaut :
//   0 rouge, 1 vert, 2 jaune, 3 violet, 4 orange, 5 turquoise, 6 blanc cassé, 7 bleu acier, 8 rose, 9 kaki).
// Avec une palette injectée de longueur différente, ce biais est ignoré (tirage uniforme).

export const ZONE_IDS = ["downtown", "residential", "industrial", "seaside"];

export const ZONE_PROFILES = {
  // Centre-ville : gens en tenue de ville, silhouettes fines, manteaux, peu de couvre-chefs.
  downtown: {
    archetype: { lean: 3, average: 3, athletic: 1.5, broad: 0.7, heavy: 0.3, petite: 1.5 },
    top: { jacket: 3, longsleeve: 3, tee: 1, tank: 0.2 },
    bottom: { trousers: 6, skirt: 2, shorts: 0.2 },
    hair: { short: 3, long: 2, bun: 1.5, buzz: 1, bald: 0.5, afro: 0.7 },
    hatChance: 0.06,
    shirt: { 6: 3, 7: 3, 9: 2, 0: 1, 3: 1.2, 1: 0.5, 2: 0.3, 4: 0.3, 5: 0.7, 8: 0.7 },
  },
  // Résidentiel : mélange de familles, corpulences variées, tenues décontractées.
  residential: {
    archetype: { lean: 1.5, average: 3, athletic: 1.2, broad: 1.5, heavy: 1.3, petite: 2 },
    top: { tee: 4, longsleeve: 2, jacket: 1, tank: 1 },
    bottom: { trousers: 3, shorts: 3, skirt: 1.5 },
    hair: { short: 3, long: 2, bun: 1, buzz: 1, bald: 1, afro: 1 },
    hatChance: 0.2,
    shirt: { 0: 1.5, 1: 1.5, 2: 1.5, 3: 1, 4: 1, 5: 1.2, 6: 1.2, 7: 1.2, 8: 1.2, 9: 1 },
  },
  // Industriel : ouvriers, carrures larges, hauts de travail, casquettes et bonnets, couleurs de sécurité.
  industrial: {
    archetype: { lean: 0.8, average: 2, athletic: 2, broad: 3, heavy: 2, petite: 0.2 },
    top: { jacket: 3, longsleeve: 3, tee: 1.5, tank: 0.3 },
    bottom: { trousers: 8, shorts: 1, skirt: 0 },
    hair: { buzz: 3, short: 3, bald: 2, long: 0.5, bun: 0.3, afro: 0.7 },
    hatChance: 0.5,
    shirt: { 4: 4, 2: 3, 9: 2, 7: 2, 6: 0.8, 0: 0.5, 1: 0.4, 5: 0.3, 3: 0.1, 8: 0.1 },
  },
  // Bord de mer : tenues légères, tops sans manches, shorts, cheveux longs, couleurs vives, très peu de manteaux.
  seaside: {
    archetype: { lean: 3, average: 2, athletic: 3, broad: 0.7, heavy: 0.5, petite: 1.5 },
    top: { tank: 4, tee: 4, longsleeve: 0.3, jacket: 0 },
    bottom: { shorts: 5, skirt: 3, trousers: 0.8 },
    hair: { long: 3, short: 2, bun: 2, afro: 1, buzz: 0.7, bald: 0.5 },
    hatChance: 0.15,
    shirt: { 5: 3, 8: 3, 2: 3, 6: 2, 4: 1.5, 0: 1.5, 1: 1, 7: 1, 3: 1, 9: 0.5 },
  },
};

/** Tirage pondéré déterministe (consomme un seul rng.next()). `weights` : { clé: poids } ; ne tire que dans `keys`. */
export function weightedPick(rng, keys, weights) {
  let total = 0;
  for (const k of keys) total += Math.max(0, weights?.[k] ?? 0);
  if (total <= 0) return rng.pick(keys);
  let x = rng.next() * total;
  for (const k of keys) { x -= Math.max(0, weights?.[k] ?? 0); if (x < 0) return k; }
  return keys[keys.length - 1];
}

/** Profil d'un quartier, ou null s'il est inconnu (le tirage retombe alors sur l'uniforme historique). */
export function zoneProfile(zone) {
  return (zone && ZONE_PROFILES[zone]) || null;
}

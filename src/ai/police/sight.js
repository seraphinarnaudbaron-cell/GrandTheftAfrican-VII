// Portée de vue de la police (Jules) : facteur appliqué aux voitures et à l'hélicoptère.
// Nuit (#632) : heure de l'environnement d'Opale (game.environment.hour). Discrétion (#555) : game.skills de Paul.
// Absents (tests, modules non chargés) = aucun effet.
export const NIGHT_SIGHT = 0.6;

/** 1 le jour, NIGHT_SIGHT de 21 h à 5 h, transition linéaire à l'aube (5-7 h) et au crépuscule (19-21 h). */
export function nightSight(hour, night = NIGHT_SIGHT) {
  if (!Number.isFinite(hour)) return 1;
  const h = ((hour % 24) + 24) % 24;
  const day = h < 5 || h >= 21 ? 0 : h < 7 ? (h - 5) / 2 : h < 19 ? 1 : (21 - h) / 2;
  return night + (1 - night) * day;
}

export const sightFactor = (game) => nightSight(game.environment?.hour) * (game.skills?.multiplier?.("stealthDetection") ?? 1);

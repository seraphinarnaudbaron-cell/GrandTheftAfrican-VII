// Commerces réels du Vercors (OpenStreetMap, ODbL) : proximité et rayon vendu. Logique pure (Milo, #582).
export const RAYON_M = 12; // les points OSM sont souvent au milieu du bâtiment
// Genre OSM -> rayon existant du catalogue de Quentin. Les autres genres n'ont rien à vendre pour l'instant (#493).
const RAYONS = { clothes: "clothes-store", shoes: "clothes-store", hairdresser: "barber" };

export function plusProche(points, x, z, rayon = RAYON_M) {
  const jeu = rayon === RAYON_M && points.some((p) => p.shop) ? plusProche(points.filter((p) => p.shop), x, z, rayon + 0.001) : null;
  if (jeu) return jeu; // un point de jeu à portée passe devant un commerce sans rayon
  let best = null, d = rayon;
  for (const p of points) { const q = Math.hypot(p.x - x, p.z - z); if (q <= d) { d = q; best = p; } }
  return best;
}

/** Boutique pour le menu : nom réel, identifiant et articles du rayon (vide si le genre n'en a pas). */
export function boutiqueDuCommerce(c, getShop) {
  if (c.shop) { // point de jeu d'Io (#665) : `shop` = rayon, ou identifiant d'une propriété de "real-estate"
    const propriete = c.shop === "laundromat" || c.shop === "car-wash";
    const s = getShop(propriete ? "real-estate" : c.shop);
    const items = s ? [...(s.items instanceof Map ? s.items.values() : s.items)] : [];
    return { id: s ? s.id : c.id, name: c.nom, items: propriete ? items.filter((i) => i.id === c.shop) : items };
  }
  const r = RAYONS[c.genre] ? getShop(RAYONS[c.genre]) : null;
  return { id: r ? r.id : c.id, name: c.nom, items: r ? r.items : [] };
}

/** Points d'Io (table des rayons de jeu) convertis au format des commerces, placés avant ceux d'OpenStreetMap. */
export const pointsDeJeu = (table) => table.points.map((p) => ({ ...p, id: `jeu/${p.shop}/${p.source}`, genre: p.shop }));

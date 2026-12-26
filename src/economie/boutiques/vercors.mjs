// Commerces réels du Vercors (OpenStreetMap, ODbL) : proximité et rayon vendu. Logique pure (Milo, #582).
export const RAYON_M = 12; // les points OSM sont souvent au milieu du bâtiment
// Genre OSM -> rayon existant du catalogue de Quentin. Les autres genres n'ont rien à vendre pour l'instant (#493).
const RAYONS = { clothes: "clothes-store", shoes: "clothes-store", hairdresser: "barber" };

export function plusProche(points, x, z, rayon = RAYON_M) {
  let best = null, d = rayon;
  for (const p of points) { const q = Math.hypot(p.x - x, p.z - z); if (q <= d) { d = q; best = p; } }
  return best;
}

/** Boutique pour le menu : nom réel, identifiant et articles du rayon (vide si le genre n'en a pas). */
export function boutiqueDuCommerce(c, getShop) {
  const r = RAYONS[c.genre] ? getShop(RAYONS[c.genre]) : null;
  return { id: r ? r.id : c.id, name: c.nom, items: r ? r.items : [] };
}

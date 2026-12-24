// Départs sur la carte (Da) : « depart »: { "kind": "barber", "index": 0, "radius": 4 }. Pur, testé.
// Une mission se lance quand le joueur ENTRE dans le cercle ; il doit en ressortir pour la relancer (pas de boucle après un échec).
export const RAYON = 4;

export function creerDeparts() {
  const liste = new Map();   // id -> { x, z, radius, arme }
  return {
    liste,
    ajouter(id, x, z, radius = RAYON) { liste.set(id, { x, z, radius, arme: false }); },   // arme au premier passage hors du cercle
    /** dispo(id) : la mission peut-elle démarrer ? lancer(id) : la démarre. occupe : une mission est en cours. */
    maj(pos, { occupe, dispo, lancer }) {
      for (const [id, d] of liste) {
        const dedans = Math.hypot(pos.x - d.x, pos.z - d.z) <= d.radius;
        if (!dedans) { d.arme = true; continue; }
        if (!d.arme || occupe || !dispo(id)) continue;
        d.arme = false;
        if (lancer(id)) return id;
      }
      return null;
    },
  };
}

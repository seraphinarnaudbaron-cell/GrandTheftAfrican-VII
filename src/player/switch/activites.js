// Ce que fait un personnage quand on le retrouve (Anna, MECANIQUES.md §2, validé par D4). Fonction pure, pas encore appelée par le jeu.
// Activités et textes originaux, propres à GTA-wish.
const A = (id, texte) => ({ id, texte });
export const TABLE = {
  michael: {
    matin: [A("cafe", "boit un café devant la porte"), A("journal", "lit les nouvelles sur son téléphone")],
    jour: [A("appel", "termine un appel qui l’agace"), A("pause", "souffle un moment au soleil")],
    soir: [A("marche", "fait quelques pas avant le dîner"), A("fume", "fume en regardant la montagne")],
    nuit: [A("insomnie", "ne trouve pas le sommeil et prend l’air"), A("rentre", "rentre tard et cherche ses clés")],
  },
  franklin: {
    matin: [A("etirements", "s’étire avant d’aller courir"), A("cafe", "avale un café en vitesse")],
    jour: [A("message", "répond à un message"), A("musique", "écoute de la musique, adossé au mur")],
    soir: [A("attend", "attend quelqu’un qui est en retard"), A("repas", "mange un morceau sur le pouce")],
    nuit: [A("guette", "surveille la rue avant de rentrer"), A("appel", "parle à voix basse au téléphone")],
  },
  trevor: {
    matin: [A("reveil", "se réveille dehors sans savoir comment"), A("outil", "bricole une pièce de moteur")],
    jour: [A("dispute", "se dispute avec quelqu’un au téléphone"), A("guette", "observe l’horizon, l’air méfiant")],
    soir: [A("feu", "tisonne un feu dans un bidon"), A("repas", "mange à même la boîte")],
    nuit: [A("chante", "chantonne faux dans le noir"), A("fouille", "fouille un tas de ferraille")],
  },
};

export function moment(heure) {
  const h = ((Math.floor(heure) % 24) + 24) % 24;
  return h >= 5 && h < 11 ? "matin" : h >= 11 && h < 18 ? "jour" : h >= 18 && h < 23 ? "soir" : "nuit";
}

/** Déterministe pour (id, heure, graine). `precedente` : id à ne pas répéter. Personnage inconnu ou heure invalide : null. */
export function choisirActivite(id, heure, graine = 0, precedente = null) {
  if (!Object.hasOwn(TABLE, id) || !Number.isFinite(heure)) return null;
  const tous = TABLE[id][moment(heure)];
  const liste = tous.filter((a) => a.id !== precedente);
  return liste[Math.abs(Math.trunc(graine) || 0) % liste.length];
}

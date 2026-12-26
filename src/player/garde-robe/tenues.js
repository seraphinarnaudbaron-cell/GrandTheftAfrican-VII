// Données et logique pure de la garde-robe (Do). Aucune dépendance au navigateur : testable sous Node.
// Une teinte multiplie la texture du maillage : 0xffffff = tenue d'origine. Haut et bas sont UN seul maillage sur ce modèle.

/** Maillages du protagoniste MakeHuman (lus dans protagoniste_00.glb) rangés par partie réglable. */
export const PARTIES = {
  vetements: /casualsuit|suit|shirt|pants|jeans/i,
  chaussures: /^shoes/i,
  cheveux: /^(long|short|bob|braid|ponytail|afro)/i,
};

export const TENUES = [
  { id: "origine", nom: "Tenue d'origine", teintes: { vetements: 0xffffff, chaussures: 0xffffff, cheveux: 0xffffff } },
  { id: "nuit",    nom: "Nuit",            teintes: { vetements: 0x3a4466, chaussures: 0x222222, cheveux: 0xffffff } },
  { id: "rouge",   nom: "Sortie rouge",    teintes: { vetements: 0xd0403a, chaussures: 0x5a3a2a, cheveux: 0xffffff } },
  { id: "foret",   nom: "Randonnée",       teintes: { vetements: 0x6f8f4a, chaussures: 0x6a4a30, cheveux: 0xffffff } },
  // Tenues débloquées par un article de la boutique « clothes-store » (catalogue de Quentin, src/economy/data/shops.js).
  { id: "chemise", nom: "Chemise et jean sombre", habit: { donneur: "pieton_08", maillage: "male_casualsuit01" },
    teintes: { vetements: 0xffffff, chaussures: 0xffffff, cheveux: 0xffffff } },
  { id: "pull", nom: "Pull bleu et jean", habit: { donneur: "pieton_07", maillage: "male_casualsuit02" },
    teintes: { vetements: 0xffffff, chaussures: 0xffffff, cheveux: 0xffffff } },
  { id: "veste",   nom: "Veste cuir",      achat: "jacket-basic",   teintes: { vetements: 0x8a5a34, chaussures: 0x3a2a20, cheveux: 0xffffff } },
  { id: "baskets", nom: "Baskets bleues",  achat: "sneakers-basic", teintes: { vetements: 0xffffff, chaussures: 0x2f6fe0, cheveux: 0xffffff } },
];

export const trouver = (id) => TENUES.find((t) => t.id === id) || null;

/** Partie à laquelle appartient un maillage (ou null : peau, yeux, on n'y touche pas). */
export function partieDe(nom) {
  for (const [p, re] of Object.entries(PARTIES)) if (re.test(nom || "")) return p;
  return null;
}

export const BOUTIQUE = "clothes-store";

/** Tenue débloquée par l'achat d'un article (ou null). */
export const tenueAchetee = (itemId) => TENUES.find((t) => t.achat && t.achat === itemId) || null;

/** Vrai si la tenue est gratuite ou si son article est possédé. */
export const disponible = (t, possede) => !!t && (!t.achat || !!possede(t.achat));

/** Tenue disponible suivante (boucle). */
export function suivante(id, possede = () => false) {
  const n = TENUES.length, i = TENUES.findIndex((t) => t.id === id);
  for (let k = 1; k <= n; k++) { const t = TENUES[(i + k + n) % n]; if (disponible(t, possede)) return t.id; }
  return "origine";
}

/** Assainit une sauvegarde : ne garde que { personnage: idDeTenueConnu }. */
export function assainir(data) {
  const out = {};
  const src = data && typeof data.choix === "object" && data.choix ? data.choix : {};
  for (const [perso, id] of Object.entries(src)) if (/^[a-z]{1,20}$/.test(perso) && trouver(id)) out[perso] = id;
  return out;
}

/**
 * Modèle du joueur parmi les enfants directs de la scène : l'objet habillé le plus proche de la position du joueur (à moins de 1 m).
 * On ne se fie pas au nom du maillage de peau : il a déjà changé une fois (perso_00 puis male1591).
 */
export function trouverModele(enfants, pos) {
  let meilleur = null, dMin = 1;
  for (const o of enfants) {
    const d = Math.hypot(o.position.x - pos.x, o.position.z - pos.z);
    if (d >= dMin) continue;
    let habille = false;
    o.traverse((m) => { if (m.isMesh && partieDe(m.name) === "vetements") habille = true; });
    if (habille) { meilleur = o; dMin = d; }
  }
  return meilleur;
}

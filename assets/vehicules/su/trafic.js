// Quels véhicules reçoivent un accessoire d'office. Pur et déterministe (testé sous Node) : le même véhicule donne toujours la même réponse.
export const MAX_EQUIPES = 6;                 // plafond : limite les appels de dessin
const CHOIX = {                               // types absents (police, taxi, bus, deux-roues, sportive…) : jamais équipés
  city_hatch: ['galerie', 'porte-velos'],
  suv: ['galerie', 'porte-velos', 'attelage', 'remorque', 'caravane'],
};
export function choisir(type, id, taux = 0.15) {
  const options = CHOIX[type]; if (!options) return null;
  const h = (Math.imul(Number(id) | 0, 2654435761) >>> 0) / 4294967296;   // hachage multiplicatif -> [0, 1[
  return h < taux ? options[Math.floor((h / taux) * options.length)] : null;
}

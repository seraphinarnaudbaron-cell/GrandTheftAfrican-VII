// Emprises (index dans villard-5m.bati.json) remplacées par un bâtiment repère, avec l'arête de leur façade avant. Identifiées avec les noms d'OpenStreetMap.
export const REPERES = {
  27: { arete: 4 },                 // Le Cerf
  42: { arete: 4 },                 // Le Central Bar
  677: { arete: 1 },                // Maison du Patrimoine
  970: { arete: 20, profMax: 12 },  // épicerie (Spar)
  967: { arete: 2, largeur: 8.5 },  // chalet voisin
  968: { sans: true },              // annexe recouverte par le chalet (sinon elle dépasse)
};
export const reperesActifs = () => !(typeof location !== "undefined" && /[?&]reperes=0(&|$)/.test(location.search || ""));

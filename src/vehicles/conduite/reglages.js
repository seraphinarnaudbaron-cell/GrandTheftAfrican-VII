// Réglages de conduite par type de véhicule (« Conduite : sensations », mission de Liam, #569). Ce fichier est à Liam ; Dante l'applique.
// Format : { <type>: { <paramètre>: <valeur> } }, par exemple { sport_coupe: { grip: 1.15, steerRate: 5 } }.
// Seuls les paramètres de conduite sont réglables (voir TUNABLE_KEYS dans ../data/vehicles.js) et chaque valeur doit rester entre 0,25 fois
// et 4 fois la valeur d'origine (ou entre 0 et 1 si l'origine vaut 0). Une entrée invalide est IGNORÉE au chargement (avertissement dans la
// console) et FAIT ÉCHOUER `node src/vehicles/test/run.mjs` : le jeu ne casse pas, mais le test oblige à corriger.
// Pour de la logique (et pas seulement des valeurs), ouvrir une Issue à Dante : `model.js` n'est pas à modifier sans accord.
export const REGLAGES = {};

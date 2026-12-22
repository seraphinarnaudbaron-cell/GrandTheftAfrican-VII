// Règle de circulation sur le réseau routier RÉEL (BD TOPO IGN, Vercors ; Issue #335). Pur : aucun Three.js, aucun accès aux fichiers.
// Entrée : les attributs d'un tronçon tels qu'Elsa les convertit (`terrain.real.routes`) : { nature, importance, largeur, voies, sens }.
// Sortie : null (pas de voitures) ou { type, width, lanes, speed, oneway } au format des arêtes du graphe (voir network.js).
//
// RÈGLES (toutes les vitesses en m/s ; 1 m/s = 3,6 km/h) :
//  1. Carrossable : « Route à 1 chaussée », « Route à 2 chaussées », « Type autoroutier », « Rond-point », « Route empierrée ».
//     Exclus (aucune voiture) : « Sentier », « Chemin », « Escalier » et tout ce qui est inconnu.
//  2. Sens (`sens`) : « Sens direct » → oneway 1 (de a vers b, sens de numérisation) ; « Sens inverse » → −1 ; « Double sens » → 0 ;
//     « Sans objet » sur une route carrossable → double sens (valeur vide : on ne suppose pas un sens unique).
//     Les ronds-points de la BD TOPO sont en « Sens direct » dans le sens de numérisation : on les suit tels quels.
//  3. Voies (`voies` = nombre_de_voies, 0 si vide). Le moteur compte les voies sur les DEUX sens : lanes 2 = une voie par sens.
//     - double sens : 1 → alternat IGN, simplifié en lanes 2 sur une chaussée d'au moins 5 m et vitesse réduite ; 2 → 2 ; 3 → 2 ; 4 et + → 4 ;
//       vide → 4 pour une 2 chaussées ou un type autoroutier, sinon 2.
//     - sens unique : toutes les voies vont dans le même sens : voies si renseigné (1 à 3), sinon 2 si largeur ≥ 6,5 m, sinon 1.
//  4. Largeur : `largeur` (chaussée, m) bornée à 3 – 20 m, portée à 5 m au moins sur une route à double sens à 2 voies (voir limites) ; si vide : 12 (2 chaussées), 14 (autoroutier), 6 sinon, 4 (empierrée), 3,5 (rond-point à 1 voie).
//  5. Vitesse selon `importance` (1 = autoroute … 5 = voie de desserte, 6 = accès) puis réduite pour les routes étroites :
//       autoroutier ou importance 1 : 30 ; 2 chaussées : 25 ; importance 2 : 22 ; importance 3 : 20 ; importance 4 : 16 ; importance 5 : 12 ;
//       importance 6 ou inconnue : 6. Route empierrée : au plus 8. Rond-point : au plus 7.
//       Largeur < 4 m : au plus 6 ; largeur < 5 m : au plus 9 (routes de montagne, alternat). Le moteur ralentit déjà dans les courbes et aux carrefours.
//  6. `narrow` : chaussée de moins de 5 m. Bus et camions (longueur > 6 m) n'y apparaissent pas et la quittent dès qu'une autre sortie existe.
//  7. Route à 2 chaussées : traitée comme une avenue à 4 voies, sans terre-plein modélisé (les deux sens restent côte à côte au centre).
//
// LIMITES CONNUES : l'alternat n'est pas un vrai alternat (deux voitures peuvent se croiser lentement en débordant du bitume) ; les ponts sont exclus par le graphe d'Elsa (pas de hauteur de pont dans le jeu).

/** Natures de la BD TOPO ouvertes aux voitures. */
export const DRIVABLE = Object.freeze(["Route à 1 chaussée", "Route à 2 chaussées", "Type autoroutier", "Rond-point", "Route empierrée"]);

const SPEED_BY_IMPORTANCE = Object.freeze({ 1: 30, 2: 22, 3: 20, 4: 16, 5: 12, 6: 6 });

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * @param {{nature:string, importance?:string|number, largeur?:number, voies?:number, sens?:string}} bd
 * @returns {null | {type:string, width:number, lanes:number, speed:number, oneway:0|1|-1, narrow:boolean}}
 */
export function realRoadRule(bd) {
  if (!bd || !DRIVABLE.includes(bd.nature)) return null;
  const nature = bd.nature, imp = Number(bd.importance), voies = Number(bd.voies) || 0;
  const divided = nature === "Route à 2 chaussées" || nature === "Type autoroutier";
  const oneway = bd.sens === "Sens direct" ? 1 : bd.sens === "Sens inverse" ? -1 : 0;

  let width = Number(bd.largeur) > 0 ? clamp(Number(bd.largeur), 3, 20) : nature === "Route à 2 chaussées" ? 12 : nature === "Type autoroutier" ? 14 : nature === "Route empierrée" ? 4 : nature === "Rond-point" && voies <= 1 ? 3.5 : 6;

  let lanes;
  if (oneway) lanes = voies >= 1 ? clamp(voies, 1, 3) : width >= 6.5 ? 2 : 1;
  else if (voies === 1) { lanes = 2; width = Math.max(width, 5); } // alternat simplifié
  else if (voies === 2 || voies === 3) lanes = 2;
  else if (voies >= 4) lanes = 4;
  else lanes = divided ? 4 : 2;
  if (!oneway && lanes === 2) width = Math.max(width, 5); // deux voitures (ou un bus) doivent pouvoir se croiser : voies de 2,5 m au moins ; elles débordent du bitume étroit

  let speed = nature === "Type autoroutier" ? SPEED_BY_IMPORTANCE[1] : nature === "Route à 2 chaussées" ? 25 : SPEED_BY_IMPORTANCE[imp] ?? SPEED_BY_IMPORTANCE[6];
  if (nature === "Route empierrée") speed = Math.min(speed, 8);
  if (nature === "Rond-point") speed = Math.min(speed, 7);
  const raw = Number(bd.largeur) > 0 ? Number(bd.largeur) : width; // l'alternat élargi à 5 m reste une route étroite
  if (raw < 4) speed = Math.min(speed, 6); else if (raw < 5) speed = Math.min(speed, 9);

  const narrow = raw < 5; // chaussée trop étroite pour un bus ou un camion
  const type = divided ? "highway" : nature === "Route empierrée" ? "country" : "street";
  return { type, width, lanes, speed, oneway, narrow };
}

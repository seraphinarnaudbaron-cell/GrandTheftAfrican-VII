// Couleurs et matériaux des véhicules : LUS dans `src/style/` d'Urus (jetons de style), pas copiés.
//   peinture : `vehiclePaint(seed)` ; verre, pneu, jantes, lampes éteintes : `vehicleParts()`.
// Tout vient d'Urus : peintures, verre, pneu, jantes, lampes éteintes, gyrophare (`SIREN`) et saleté (`DIRT`).
import { vehiclePaint, vehicleParts, VEHICLE_PAINTS, hexToUnit } from '../../style/index.js';

const PARTS = vehicleParts();

/** Peinture tirée d'un nombre r de [0, 1[ (sortie du générateur de la voiture) : on en fait une graine entière pour Urus. */
export const pickPaint = (r) => vehiclePaint(Math.floor(r * 4294967296) >>> 0);

/** Peinture d'Urus par nom (`yellow`, `white`...) : livrées fixes du taxi et de la police. */
export const paintByName = (name) => { const e = VEHICLE_PAINTS.find((q) => q.name === name); if (!e) throw new Error(`palette: peinture inconnue « ${name} »`); return e.color; };

export const GLASS = PARTS.glass;                  // { color, roughness, metalness }
export const TIRE = { color: PARTS.tire.color };   // couleur par sommet (un seul matériau de roue)
export const RIMS = PARTS.rims;                    // [{ name, color (branches), dish (disque de fond) }]
export const LAMP_OFF = PARTS.lampOff;             // { head, tail, rev } : le rendu de Boris les change à chaque image
export const DIRT = hexToUnit(PARTS.dirt);          // teinte de saleté (RVB 0..1), multipliée en bas de caisse
export const SIREN = PARTS.siren;                  // { red, blue, off } : gyrophare de la voiture de police

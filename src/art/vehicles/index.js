// Véhicules lisses de D5 (Xavier). Bibliothèque pure : aucune dépendance au jeu, aucun état.
//
//   buildVehicle({ type, kind, size:{w,h,l}, color?, seed?, wear?, wheelbase? }) -> THREE.Group | null
//
// Même signature que `game.assets.buildVehicleModel` (claude/sacha.md) et `createVehicleMesh` (claude/boris.md).
// Renvoie `null` pour un type ou un genre non géré : le rendu de Boris retombe alors sur son maillage provisoire
// (`isValidVehicleModel` refuse null). `type` = clé de `src/vehicles/data/vehicles.js`, `size` = `params.size` de Dante.
import { buildCar } from './car.js';
import { buildMoto, buildBicycle } from './bike.js';
import { CITY_HATCH } from './shapes/city-hatch.js';
import { SPORT_COUPE } from './shapes/sport-coupe.js';
import { SUV } from './shapes/suv.js';
import { TAXI } from './shapes/taxi.js';
import { POLICE_CRUISER } from './shapes/police-cruiser.js';
import { VAN } from './shapes/van.js';
import { TRUCK } from './shapes/truck.js';
import { BUS } from './shapes/bus.js';
import { ARMORED_TRUCK } from './shapes/armored-truck.js';
import { STREET_BIKE } from './shapes/street-bike.js';
import { BICYCLE } from './shapes/bicycle.js';

export { countTriangles } from './geom.js';

/** Formes disponibles (clé = clé de type de Dante). À étendre : une forme par type de voiture. */
export const SHAPES = { city_hatch: CITY_HATCH, sport_coupe: SPORT_COUPE, suv: SUV, taxi: TAXI, police_cruiser: POLICE_CRUISER, van: VAN, bus: BUS, armored_truck: ARMORED_TRUCK };

/**
 * Formes terminées et testées mais **volontairement non enregistrées** : `truck`. Le test de conformité de Boris
 * (`src/render/test/render.test.js`, l. 380) prend `truck` comme exemple de type non géré et exige `null` ; l'enregistrer
 * casserait `check.mjs` (et bloquerait la fusion). Dès que Boris change son exemple (par exemple `street_bike`), déplacer
 * `truck: TRUCK` dans `SHAPES` : une seule ligne.
 */
export const HELD_BACK = { truck: TRUCK };
/** Deux-roues (`kind = 'moto'`, roues `wheel-f` / `wheel-r`) : forme + constructeur propres. */
export const BIKES = { street_bike: { shape: STREET_BIKE, build: buildMoto }, bicycle: { shape: BICYCLE, build: buildBicycle } };
/**
 * `SUPPORTED_TYPES` = types de **voitures** (`kind = 'car'`, 4 roues `wheel-fl|fr|rl|rr`) : c'est ce que suppose le test de conformité
 * de Boris (`src/render/test/render.test.js`), qui passe `kind: 'car'` à chacun. Les deux-roues sont listés à part dans
 * `SUPPORTED_BIKE_TYPES` (`kind = 'moto'`, roues `wheel-f` / `wheel-r`) : `buildVehicle` les construit tout de même.
 */
export const SUPPORTED_TYPES = Object.keys(SHAPES);
export const SUPPORTED_BIKE_TYPES = Object.keys(BIKES);

export function buildVehicle({ type, kind = 'car', size, color = null, seed = 0, wear = null, wheelbase = null } = {}) {
  if (!size || !(size.w > 0 && size.h > 0 && size.l > 0)) return null;
  const spec = { type, size, color, seed, wear, wheelbase };
  const bike = BIKES[type];
  if (bike) return kind === 'moto' ? bike.build(bike.shape, spec) : null;
  const shape = SHAPES[type];
  if (!shape || kind !== 'car') return null;
  return buildCar(shape, spec);
}

/**
 * Nom attendu par Boris (`useArt({ buildVehicleModel })`) et par `game.assets.buildVehicleModel` (Sacha) :
 * même fonction que `buildVehicle`. `color` = entier RVB ou null (alors peinture tirée de la graine) ;
 * `seed` est facultatif mais **sans lui tous les véhicules d'un même type et d'une même couleur sont identiques** :
 * l'appelant doit passer un entier propre au véhicule (identifiant haché).
 */
export const buildVehicleModel = buildVehicle;

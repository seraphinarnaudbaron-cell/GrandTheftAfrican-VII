// Choix de la vue (logique pure, sans DOM) : à pied `follow` / `first`, en voiture `car` / `cockpit`.
// Le choix est mémorisé séparément à pied et en voiture.

// Véhicules dont la vue cockpit (hauteur unique dans cameras.js) ne montre pas la route : on y garde la poursuite.
export const NO_COCKPIT = new Set(['suv', 'truck', 'van', 'bus', 'armored_truck', 'police_cruiser']);

export function createViewState() {
  return { footFirst: false, carCockpit: false, vehicleType: null };
}

export const inCar = (mode) => mode === 'car' || mode === 'cockpit';

/** Bascule la vue du contexte courant ; renvoie le mode à appliquer (null en caméra libre). */
export function toggleView(state, mode) {
  if (mode === 'free') return null;
  if (inCar(mode)) {
    if (NO_COCKPIT.has(state.vehicleType)) return null;
    state.carCockpit = !state.carCockpit; return state.carCockpit ? 'cockpit' : 'car';
  }
  state.footFirst = !state.footFirst;
  if (state.footFirst) return 'first';
  return mode === 'aim' ? 'aim' : 'follow';
}

/**
 * Mode à remettre après un événement qui a changé la vue (visée, montée, descente), ou null s'il n'y a rien à faire.
 * `driving` : le joueur est dans un véhicule (les événements de visée ne le disent pas).
 */
export function preferredMode(state, mode, driving) {
  if (mode === 'free') return null;
  const want = driving ? (state.carCockpit && !NO_COCKPIT.has(state.vehicleType) ? 'cockpit' : 'car') : (state.footFirst ? 'first' : null);
  return want && want !== mode ? want : null;
}

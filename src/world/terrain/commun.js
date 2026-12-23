// Définitions partagées par la carte du Vercors et l'ancienne carte de Baie-Nova (Issue #486) : les fichiers `vercors*.js` n'importent que d'ici,
// pour que Baie-Nova puisse être supprimée sans casser le Vercors. Une seule définition : `map.js` et `noise.js` les réexportent.

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/**
 * Zones. `traffic` et `pedestrians` : densité cible relative (0..1) pour Gaia/Hugo/Opale.
 * `drivable` : un véhicule terrestre peut y rouler. `ambience` : indice pour l'audio de Leo.
 */
export const ZONES = Object.freeze({
  military:    { id: "military",     label: "Base militaire",  drivable: true,  traffic: 0.0,  pedestrians: 0.0,  ambience: "military" },
  desert:      { id: "desert",       label: "Désert",          drivable: true,  traffic: 0.03, pedestrians: 0.01, ambience: "desert" },
  river:       { id: "river",        label: "Rivière",         drivable: false, traffic: 0.0,  pedestrians: 0.02, ambience: "river" },
  lake:        { id: "lake",         label: "Lac",             drivable: false, traffic: 0.0,  pedestrians: 0.05, ambience: "lake" },
  sea:         { id: "sea",         label: "Mer",             drivable: false, traffic: 0.0,  pedestrians: 0.0,  ambience: "sea" },
  beach:       { id: "beach",       label: "Plage",           drivable: true,  traffic: 0.1,  pedestrians: 0.5,  ambience: "beach" },
  downtown:    { id: "downtown",    label: "Centre-ville",    drivable: true,  traffic: 1.0,  pedestrians: 1.0,  ambience: "city" },
  residential: { id: "residential", label: "Résidentiel",     drivable: true,  traffic: 0.55, pedestrians: 0.5,  ambience: "suburb" },
  countryside: { id: "countryside", label: "Campagne",        drivable: true,  traffic: 0.15, pedestrians: 0.08, ambience: "country" },
  hills:       { id: "hills",       label: "Collines",        drivable: true,  traffic: 0.05, pedestrians: 0.03, ambience: "country" },
  mountain:    { id: "mountain",    label: "Montagne",        drivable: true,  traffic: 0.0,  pedestrians: 0.0,  ambience: "mountain" },
});

/** Types de routes. `flatten` : le terrain est aplani sous la route (hors ville, déjà plate). */
export const ROAD_TYPES = Object.freeze({
  avenue:   { id: "avenue",   width: 14, lanes: 4, speed: 17, flatten: false },
  street:   { id: "street",   width: 10, lanes: 2, speed: 12, flatten: false },
  highway:  { id: "highway",  width: 16, lanes: 4, speed: 30, flatten: true },
  coastal:  { id: "coastal",  width: 10, lanes: 2, speed: 20, flatten: true },
  country:  { id: "country",  width: 8,  lanes: 2, speed: 18, flatten: true },
});

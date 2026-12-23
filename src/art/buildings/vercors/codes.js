// Lecture des attributs BD TOPO des bâtiments du Vercors (module de Gaspard, Issue « Vercors : bâtiments au-delà des boîtes »).
//
// Les champs `murs` et `toit` de `terrain.real.batiments` sont des CODES à 1 ou 2 chiffres (« 10 », « 90 », « 35 »…), pas des mots :
// le rendu de remplacement d'Elsa (`roofColor`, regex sur « tuile », « ardoise »…) ne reconnaît donc aucun toit.
// Constat mesuré sur villard-5m.bati.json : 808 bâtiments sans valeur, 110 chaîne vide, 1 089 avec un code.
//
// SOURCE de la nomenclature : Cerema, « Fichiers fonciers », fiche [dmatgm, dmatto] (https://doc-datafoncier.cerema.fr/doc/export/220,
// consultée le 2026-12-20) : murs 1 pierre, 2 meulière, 3 béton, 4 briques, 5 aggloméré, 6 bois, 9 autres, 0 indéterminé ;
// toits 1 tuiles, 2 ardoises, 3 zinc-aluminium, 4 béton, 9 autres, 0 indéterminé ; un code à deux chiffres XY = matériau X (principal)
// et Y (secondaire) quand ils diffèrent, X seul quand ils sont égaux (« 10 » = « 11 » = tuiles).
// CONFIRMÉ (2026-12-20) : la documentation IGN de la BD TOPO (bdtopoexplorer.ign.fr/batiment ; descriptif de contenu v3) définit `materiaux_des_murs` et
// `materiaux_de_la_toiture` comme « code issu des informations contenues dans les fichiers fonciers » : murs = dmatgm, toit = dmatto des parties
// d'évaluation de plus grande surface. La nomenclature Cerema ci-dessus est donc la bonne. Reste NON confirmé : le rôle exact de chaque chiffre d'un code à deux chiffres.
// Pour un code à deux chiffres, le chiffre des dizaines est pris comme matériau dominant (choix de Gaspard, non confirmé).

import * as THREE from "../../../render/three.js";

export const MUR = { INDET: 0, PIERRE: 1, MEULIERE: 2, BETON: 3, BRIQUES: 4, AGGLO: 5, BOIS: 6, AUTRES: 9 };
export const TOIT = { INDET: 0, TUILES: 1, ARDOISES: 2, ZINC: 3, BETON: 4, AUTRES: 9 };

/** Matériau dominant d'un code (chiffre des dizaines, ou le chiffre seul) ; 0 si absent ou illisible. */
export function dominant(code) {
  if (code == null || code === "") return 0;
  const s = String(code).trim();
  if (!/^\d{1,2}$/.test(s)) return 0;
  return s.length === 1 ? Number(s) : Number(s[0]);
}

/** Les deux matériaux d'un code à deux chiffres (principal, secondaire) ; le secondaire vaut le principal sinon. */
export function materiaux(code) {
  const s = code == null ? "" : String(code).trim();
  if (!/^\d{1,2}$/.test(s)) return [0, 0];
  return s.length === 1 ? [Number(s), Number(s)] : [Number(s[0]), Number(s[1])];
}

/** Hex sRGB -> RVB de travail (linéaire) de THREE, comme `new THREE.Color(hex)` : sans cette conversion les couleurs sortent délavées (constaté sur les captures de survol). */
export const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

/** Couleur des murs (RVB 0-1) : d'après le matériau si connu, sinon d'après l'usage. */
const COULEUR_MUR = { 1: 0xcbbfa8, 2: 0xbdb099, 3: 0xc4c2bb, 4: 0xb0604a, 5: 0xddd6c6, 6: 0x8c6a47, 9: 0xd2cbbb };
const COULEUR_USAGE = { "Résidentiel": 0xe3d9c6, "Indifférencié": 0xdcd3c3, Annexe: 0xc9bfae, "Commercial et services": 0xcfd3d6, Agricole: 0xb89b72, Industriel: 0xa9adb0, Religieux: 0xe8e1d0, Sportif: 0xcfd3d6 };
export function couleurMur(b) {
  const m = dominant(b.murs);
  return hex(COULEUR_MUR[m] ?? COULEUR_USAGE[b.usage] ?? 0xdcd3c3);
}

/** Couleur du toit (RVB 0-1) : tuiles terre cuite, ardoises sombres, zinc gris clair, béton gris ; sinon brun neutre. */
const COULEUR_TOIT = { 1: 0xa5522f, 2: 0x4d5159, 3: 0x929aa0, 4: 0x9c9b96, 9: 0x7b6a5c };
export function couleurToit(b, t = 0) {
  const m = dominant(b.toit);
  if (COULEUR_TOIT[m] && m !== 9) return hex(COULEUR_TOIT[m]);
  // Sans code exploitable (0, 9, absent) : variation INVENTÉE pour le rendu (tuile brune, ardoise, brun), tirée de façon déterministe.
  return hex(t < 0.5 ? 0x8a4a34 : t < 0.8 ? 0x55575e : 0x7b6a5c);
}

/**
 * Pente de toit en degrés d'après le matériau (ordre de grandeur de pentes courantes : tuiles ~33°, ardoises ~40°, zinc ~20° ;
 * choix de Gaspard, non mesurés sur le terrain). `null` = toit plat (béton, toit-terrasse).
 */
export function penteToit(b) {
  switch (dominant(b.toit)) {
    case TOIT.TUILES: return 33;
    case TOIT.ARDOISES: return 40;
    case TOIT.ZINC: return 20;
    case TOIT.BETON: return null;
    default: return b.usage === "Annexe" ? 22 : 30;
  }
}

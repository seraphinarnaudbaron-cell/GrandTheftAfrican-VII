// Chaussée mouillée et flaques (Urus, D5, #512 étape 1) : valeurs de style pour le matériau des routes (`roadMat`, mesh.js, Elsa).
// Fonction PURE : aucun Three.js, aucun état. `wetness` 0 = rendu actuel STRICTEMENT inchangé (facteurs neutres), 1 = pluie établie.
// Compatible avec la décision 0011 (« stylisé de qualité ») : assombrissement et reflet de ciel analytique, pas de miroir plan.
//
// Emploi (dans le shader de la route) :
//   albédo    *= albedoScale
//   rugosité   = mix(roughness, puddleRoughness, masque de flaque)
//   masque     = flaques sur `puddleCoverage` de la surface (seuil sur un bruit, à la charge de l'appelant)
//   F          = pow(1 - dot(normale, vue), 5)
//   reflet     = min(maxSkyMix, (sky.base + sky.fresnel * F) * wetness + (puddle.base + puddle.fresnel * F) * masque)
//   couleur    = mix(couleur, couleur d'horizon (render.getSkyColors().horizon), reflet)

import { GROUND, WET_ROAD as W } from "./palettes.js";
import { luminance } from "./color.js";

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Valeurs pour un degré d'humidité 0..1 ; `out` réutilisable (aucune allocation par image). */
export function wetRoad(wetness, out = {}) {
  const w = clamp01(Number(wetness) || 0), damp = smooth(0, 0.6, w);
  out.wetness = w;
  out.albedoScale = 1 + (luminance(GROUND.asphaltWet) / luminance(GROUND.asphalt) - 1) * damp;
  out.roughness = W.dryRoughness + (W.wetRoughness - W.dryRoughness) * damp;
  out.puddleRoughness = W.puddleRoughness;
  out.puddleCoverage = W.maxPuddleCoverage * smooth(0.35, 1, w); // les flaques n'apparaissent qu'après la chaussée humide
  out.sky = W.skyMix; out.puddle = W.puddleMix; out.maxSkyMix = W.maxSkyMix;
  return out;
}

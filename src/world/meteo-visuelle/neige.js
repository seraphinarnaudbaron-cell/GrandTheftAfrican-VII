// Neige en altitude : calculs purs (testés sous Node) et morceaux de shader. Aucun import.
export const ALTITUDE_NEIGE = 1120; // m : limite visée (choix de Léa, réglable), au-dessus du village (environ 1025 m)
export const FONDU = 18;            // m de part et d'autre de la limite

/** Hauteur de jeu de la limite : y = altitude - offsetY (repère de src/world/terrain/data/villard-5m.json). */
export const limiteY = (offsetY, altitude = ALTITUDE_NEIGE) => altitude - offsetY;

export const VERTEX_DECL = 'varying vec3 vNeigeP;\nvarying float vNeigeUp;\n';
export const VERTEX_CODE = 'vNeigeP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvNeigeUp = normalize(mat3(modelMatrix) * objectNormal).y;';
export const FRAGMENT_DECL = 'varying vec3 vNeigeP;\nvarying float vNeigeUp;\nuniform float uNeigeY;\nuniform float uNeigeFondu;\nuniform float uNeigeForce;\n';
// Bord irrégulier (deux sinus), moins de neige sur les pentes raides.
export const FRAGMENT_CODE = `float neigeBruit = 9.0 * sin(vNeigeP.x * 0.071 + 2.0 * sin(vNeigeP.z * 0.033)) + 5.0 * sin(vNeigeP.z * 0.19 + vNeigeP.x * 0.11);
float neigeK = smoothstep(uNeigeY - uNeigeFondu, uNeigeY + uNeigeFondu, vNeigeP.y + neigeBruit) * smoothstep(0.70, 0.90, vNeigeUp);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.94), neigeK * uNeigeForce);`;

/** Ajoute la neige à un shader Three.js (MeshStandardMaterial). Renvoie false si un point d'accroche manque : le shader reste alors intact. */
export function patcher(shader, uniforms) {
  const v = shader.vertexShader, f = shader.fragmentShader;
  if (!v.includes('#include <begin_vertex>') || !f.includes('#include <color_fragment>')) return false;
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = VERTEX_DECL + v.replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_CODE}`);
  shader.fragmentShader = FRAGMENT_DECL + f.replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_CODE}`);
  return true;
}

export const ALTITUDE_MIN = 1060;  // m : jamais plus bas, le village (environ 1025 m) reste dégagé
export const DESCENTE = 1, REMONTEE = 0.3; // m par seconde de jeu réelle (dt), sous la pluie / au sec

/** Nouvelle limite (m) après dt secondes : descend quand il pleut (au-dessus de la limite, c'est de la neige), remonte au sec. */
export function evoluer(altitude, pluie, dt) {
  const v = pluie > 0.3 ? altitude - DESCENTE * pluie * dt : altitude + REMONTEE * dt;
  return Math.min(ALTITUDE_NEIGE, Math.max(ALTITUDE_MIN, v));
}
